"""Resource ownership tests. Fixtures live inside the project, never Downloads."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import artifact_bootstrap  # managed TEMP even for direct unittest execution
import time
import unittest
import zipfile
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from artifacts import Manager, write
from artifact_paths import checked, measure, remove_tree
from artifact_process import identity, run_owned, Job, close_remote_job


class ArtifactTests(unittest.TestCase):
    def setUp(self):
        base=Path(tempfile.gettempdir())
        self.temp=tempfile.TemporaryDirectory(prefix='ownership-',dir=base)
        self.project=Path(self.temp.name)
        self.manager=Manager(self.project)

    def tearDown(self): self.temp.cleanup()

    def test_repeated_success_and_failure_do_not_accumulate(self):
        for outcome in ['passed','passed','failed','passed']:
            run=self.manager.create('fixture')
            (Path(run['directory'])/'downloads/test.json').write_text('{}')
            self.manager.finish(run['id'],os.getpid(),outcome)
            self.assertEqual(list(self.manager.runs.iterdir()),[])

    def test_active_owner_and_child_protected_and_pid_reuse_detected(self):
        run=self.manager.create('fixture');folder,lease=self.manager.read(run['id'])
        self.assertEqual(self.manager.reap()[0]['retained'],'active')
        lease['owner']['started']='not-this-process'
        lease['children']=[{'identity':identity(os.getpid())}];write(folder/'lease.json',lease)
        self.assertEqual(self.manager.reap()[0]['retained'],'active')
        lease['children']=[];write(folder/'lease.json',lease)
        self.assertEqual(self.manager.reap()[0]['removed'],'stale-owner-and-children-exited')

    def test_unknown_ownership_is_retained_and_stops_admission(self):
        run=self.manager.create('fixture');folder,lease=self.manager.read(run['id'])
        lease['home']='foreign';write(folder/'lease.json',lease)
        self.assertEqual(self.manager.reap()[0]['retained'],'ownership-or-access-unconfirmed')
        with self.assertRaises(RuntimeError): self.manager.create('next')
        self.assertTrue(folder.exists())

    def test_root_traversal_and_junction_refused(self):
        for target in [self.project,self.project.parent,self.project/'..'/'escape']:
            with self.assertRaises(ValueError): checked(self.project,target)
        outside=self.project/'outside';outside.mkdir();(outside/'keep.txt').write_text('user data')
        inside=self.project/'inside';inside.mkdir();link=inside/'junction'
        if os.name=='nt':
            # cmd's junction creation has no Python equivalent; no deletion crosses shells.
            subprocess.run(['cmd','/c','mklink','/J',str(link),str(outside)],check=True,capture_output=True)
        else: link.symlink_to(outside,target_is_directory=True)
        try:
            with self.assertRaises(ValueError): checked(inside,link/'keep.txt')
            with self.assertRaises(ValueError): remove_tree(self.project,inside)
            self.assertEqual((outside/'keep.txt').read_text(),'user data')
        finally:
            if os.name=='nt': os.rmdir(link)
            else: link.unlink()

    def test_low_space_and_capacity_refuse_creation(self):
        usage=shutil.disk_usage(self.project)
        with patch('artifacts.shutil.disk_usage',return_value=usage._replace(free=1)):
            with self.assertRaises(RuntimeError): self.manager.create('low-space')
        with patch('artifacts.MAX_RUNS',0):
            with self.assertRaises(RuntimeError): self.manager.create('capacity')
        self.assertEqual(list(self.manager.runs.iterdir()),[])

    def test_measure_tolerates_cache_removed_after_enumeration(self):
        folder=self.project/'profile';folder.mkdir()
        (folder/'keep').write_bytes(b'12345')
        cache=folder/'volatile'
        original_lstat=Path.lstat
        for point in ('lstat','scandir'):
            cache.mkdir();(cache/'cache.bin').write_bytes(b'disposable')
            original_scan=os.scandir
            def scan(p):
                if Path(p)==cache and point=='scandir':
                    (cache/'cache.bin').unlink();cache.rmdir()
                return original_scan(p)
            def lstat(p):
                if p==cache and point=='lstat':
                    # Simulate the browser removing the enumerated directory.
                    (cache/'cache.bin').unlink();cache.rmdir()
                return original_lstat(p)
            with patch('artifact_paths.os.scandir',side_effect=scan), patch.object(Path,'lstat',lstat):
                self.assertEqual(measure(self.project,folder),{'bytes':5,'files':1})
        with patch('artifact_paths.os.scandir',side_effect=PermissionError('locked')):
            with self.assertRaises(PermissionError):measure(self.project,folder)

    def test_failed_deletion_keeps_lease_for_retry(self):
        run=self.manager.create('fixture');folder=Path(run['directory'])
        with patch('artifacts.remove_tree',side_effect=PermissionError('locked')):
            with self.assertRaises(PermissionError): self.manager.finish(run['id'],os.getpid(),'failed')
        self.assertTrue((folder/'lease.json').is_file())
        self.manager.finish(run['id'],os.getpid(),'failed')

    @unittest.skipUnless(os.name=='nt','Windows lease replacement')
    def test_transient_lease_lock_retries_atomic_replace(self):
        target=self.project/'atomic.json';write(target,{'value':'old'})
        replace=os.replace;attempts=[]
        def locked_then_available(source,destination):
            attempts.append(destination)
            if len(attempts)<3:
                self.assertEqual(json.loads(target.read_text()),{'value':'old'})
                raise PermissionError('transient file lock')
            return replace(source,destination)
        with patch('artifacts.os.replace',side_effect=locked_then_available):
            write(target,{'value':'new'})
        self.assertEqual(len(attempts),3)
        self.assertEqual(json.loads(target.read_text()),{'value':'new'})

    @unittest.skipUnless(os.name=='nt','Windows lease replacement')
    def test_permanent_lease_lock_fails_without_false_success(self):
        target=self.project/'atomic.json';write(target,{'value':'old'})
        with patch('artifacts.os.replace',side_effect=PermissionError('still locked')) as replace:
            with self.assertRaises(PermissionError):write(target,{'value':'new'})
        self.assertEqual(replace.call_count,5)
        self.assertEqual(json.loads(target.read_text()),{'value':'old'})

    @unittest.skipUnless(os.name=='nt','Windows job transfer')
    def test_failed_transferred_handle_registration_closes_only_owned_job(self):
        run=self.manager.create('failed-browser-registration');transferred=[]
        original_transfer=Job.transfer
        def transfer(job,owner):
            handle=original_transfer(job,owner);transferred.append((owner,handle))
            return handle
        def fail_handle_write(path,value):
            if any(child.get('job') for child in value.get('children',[])):
                raise PermissionError('cannot record transferred job')
            return write(path,value)
        closed=[]
        def close_owned(owner,handle):
            close_remote_job(owner,handle);closed.append((owner,handle))
        try:
            with patch.object(Job,'transfer',transfer),patch('artifacts.write',side_effect=fail_handle_write),patch('artifacts.close_remote_job',side_effect=close_owned):
                with self.assertRaises(PermissionError):
                    self.manager.browser(run['id'],[sys.executable,'-c','import time;time.sleep(60)'])
            self.assertEqual(closed,transferred)
            self.assertEqual(len(closed),1)
            _,lease=self.manager.read(run['id'])
            self.assertEqual(len(lease['children']),1)
            self.assertNotEqual(identity(lease['children'][0]['identity']['pid']),lease['children'][0]['identity'])
            self.assertEqual(identity(os.getpid()),lease['owner'])
        finally:
            for owner,handle in transferred:
                if (owner,handle) not in closed:close_remote_job(owner,handle)
            self.manager.finish(run['id'],os.getpid(),'registration-failure-test')

    @unittest.skipUnless(os.name=='nt','Windows job ownership')
    def test_finish_waits_for_graceful_browser_exit_before_job_close(self):
        marker=self.project/'flushed.txt';run=self.manager.create('graceful-test')
        child=subprocess.Popen([sys.executable,'-c',"import sys,time;from pathlib import Path;time.sleep(.4);Path(sys.argv[1]).write_text('flushed')",str(marker)],creationflags=subprocess.CREATE_NO_WINDOW)
        job=Job(child.pid)
        folder,lease=self.manager.read(run['id'])
        try:
            lease['children']=[{'identity':identity(child.pid),'job':job.transfer(lease['owner'])}]
            write(folder/'lease.json',lease);job.close()
            self.manager.finish(run['id'],os.getpid(),'passed')
            self.assertEqual(child.wait(timeout=5),0)
            self.assertEqual(marker.read_text(),'flushed')
        finally:
            job.close()
            if child.poll() is None: child.kill();child.wait()

    def test_process_timeout_kills_only_owned_descendants(self):
        marker=self.project/'child.json'
        script="import subprocess,sys,time,json;from pathlib import Path;from artifact_process import identity;p=subprocess.Popen([sys.executable,'-c','import time;time.sleep(60)']);Path(sys.argv[1]).write_text(json.dumps(identity(p.pid)));time.sleep(60)"
        with self.assertRaises(subprocess.TimeoutExpired):
            run_owned([sys.executable,'-c',script,str(marker)],cwd=ROOT,timeout=1)
        child=json.loads(marker.read_text())
        self.assertNotEqual(identity(child['pid']),child)
        self.assertIsNotNone(identity(os.getpid()))

    def test_hidden_subprocess_inherits_diagnostic_streams(self):
        script="from artifact_process import run_owned;import sys;run_owned([sys.executable,'-c',\"import sys;print('child-out');print('child-error',file=sys.stderr)\"],cwd='.',timeout=5)"
        result=subprocess.run([sys.executable,'-c',script],cwd=ROOT,capture_output=True,text=True,timeout=10)
        self.assertEqual(result.returncode,0,result.stderr)
        self.assertIn('child-out',result.stdout)
        self.assertIn('child-error',result.stderr)

    def test_evidence_deduplicates_and_capacity_never_deletes_evidence(self):
        from artifact_evidence import archive_reports,preflight
        results=self.project/'results';results.mkdir();report=results/'result.json';report.write_text('{"passed":true}')
        archive_reports(results);archive_reports(results)
        self.assertEqual(len(list((results/'history/objects').iterdir())),1)
        with patch('artifact_evidence.LIMIT',1):
            with self.assertRaises(RuntimeError): preflight(results)
        self.assertTrue(report.exists())
        self.assertEqual(len(list((results/'history/objects').iterdir())),1)

    def test_failed_handoff_preserves_evidence_but_reclaims_extraction(self):
        import handoff
        from artifacts import workspace
        from verification import sha
        source=self.project/'source';out=source/'deliverables';out.mkdir(parents=True)
        archive=out/'fixture.zip';content=b'<!doctype html>unchanged fixture'
        with zipfile.ZipFile(archive,'w') as z:
            z.writestr('fixture.html',content);z.writestr('source/release/fixture.html',content)
            z.writestr('source/test-results/failure.json','{"diagnostic":"retained"}')
        import hashlib
        write(out/'package-size.json',{'zip':str(archive),'zipSha256':sha(archive)})
        write(source/'release-manifest.json',{'release':{'file':'fixture.html','sha256':hashlib.sha256(content).hexdigest()}})
        with self.assertRaises(RuntimeError):
            with workspace('handoff-failure-test') as directory:
                with patch.object(handoff,'ROOT',source),patch.object(handoff,'run_owned',return_value=subprocess.CompletedProcess([],3)):
                    handoff.main(directory)
        self.assertFalse(directory.exists())
        self.assertEqual(json.loads((out/'handoff-evidence/failure.json').read_text())['diagnostic'],'retained')
        report=json.loads((out/'HANDOFF-VALIDATION.json').read_text())
        self.assertFalse(report['passed']);self.assertTrue(report['retainedEvidence'])


if __name__=='__main__': unittest.main()
