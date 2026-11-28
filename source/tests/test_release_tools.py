"""Negative release checks use isolated copies; never tamper with delivered evidence."""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import artifact_bootstrap  # managed TEMP even for direct unittest execution
import unittest
import zipfile
from unittest.mock import patch
from verification import ROOT, collect, sha, source_hashes, REQUIRED
from package import candidate
from verify import execute
from audit_map import validate_code_map
from handoff import extract_checked
from changed_verification import source_input


class ReleaseToolsTests(unittest.TestCase):
    def test_handoff_retains_distinct_logic_and_browser_logs(self):
        import handoff
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);out=root/'deliverables';out.mkdir()
            archive=out/'candidate.zip';entry='candidate.html';payload=b'<html>fixture</html>'
            with zipfile.ZipFile(archive,'w') as z:
                z.writestr(entry,payload);z.writestr('source/release/'+entry,payload)
            import hashlib
            digest=hashlib.sha256(payload).hexdigest()
            (root/'release-manifest.json').write_text(json.dumps({'release':{'sha256':digest,'file':entry}}),encoding='utf-8')
            (out/'package-size.json').write_text(json.dumps({'zip':str(archive),'zipSha256':sha(archive)}),encoding='utf-8')
            def command_fixture(command,**kwargs):
                kwargs['stdout'].write(json.dumps(command)+'\n')
                return subprocess.CompletedProcess(command,0)
            with patch.object(handoff,'ROOT',root),patch.object(handoff,'run_owned',side_effect=command_fixture):
                handoff.main(root/'owned-run')
            report=json.loads((out/'HANDOFF-VALIDATION.json').read_text('utf-8'))
            records=report['commands'];self.assertTrue(report['passed'])
            for name in ['garden','learning-tools']:
                self.assertTrue(any('tests/'+name+'.cjs' in r['command'] for r in records))
                self.assertTrue(any('--'+name in r['command'] for r in records))
            self.assertEqual(len({r['log'] for r in records}),len(records),'Logic and browser logs must coexist')
            for record in records:
                self.assertEqual(sha(out/record['log']),record['logSha256'])

    def test_package_includes_new_guides_without_duplicating_special_map(self):
        from package import documentation_files
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for name in ['README.md','GARDEN.md','STEP-GUIDE.md','RELEASE-1.0.0.md','CODE-MAP.md','private.txt']:
                (root/name).write_text('fixture',encoding='utf-8')
            docs=documentation_files(root)
            self.assertEqual(docs,['GARDEN.md','README.md','RELEASE-1.0.0.md','STEP-GUIDE.md',
                                   'release-manifest.json','current-facts.json','repair-issues.json'])
            self.assertEqual(len(docs),len(set(docs)))

    def test_candidate_rejects_unbuilt_missing_and_changed_bytes(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)/'source';root.mkdir()
            for folder in ['src','baseline','release']: shutil.copytree(ROOT/folder,root/folder)
            for name in ['project.json','baseline.json','current-facts.json']: shutil.copy2(ROOT/name,root/name)
            entry=root.parent/'FE-100-LAB-v1.0.0.html';shutil.copy2(ROOT/'release'/entry.name,entry)
            candidate(root)
            self.assertIn('src/media/garden/sunlit_greenhouse.png',source_hashes(root))
            self.assertTrue(source_input('source/src/media/garden/sunlit_greenhouse.png'))
            for target in [entry,root/'release'/entry.name,root/'src/styles.css',root/'src/media/garden/sunlit_greenhouse.png',root/'baseline/repair-rule17/LE-9000-LAB-v0.7.0.html']:
                before=target.read_bytes();target.write_bytes(before+b' ')
                with self.assertRaises(ValueError): candidate(root)
                target.write_bytes(before)
            entry.unlink()
            with self.assertRaises(ValueError): candidate(root)
            shutil.copy2(ROOT/'release'/entry.name,entry)
            for item in ROOT.glob('*.py'): shutil.copy2(item,root/item.name)
            run=subprocess.run([sys.executable,'package.py','--metadata-only'],cwd=root,capture_output=True,timeout=15)
            self.assertEqual(run.returncode,1,run.stderr)
            metadata=json.loads((root/'release-manifest.json').read_text(encoding='utf-8'))
            identity=json.loads((root/'project.json').read_text(encoding='utf-8'))
            self.assertEqual(metadata['version'],identity['displayVersion'])
            self.assertEqual(metadata['entryVersion'],identity['entryVersion'])
            self.assertEqual(metadata['release']['file'],identity['entryFile'])
            self.assertFalse(metadata['verificationComplete'])
            self.assertTrue(all(r['status']=='unverified' for r in metadata['tests'].values()))

    def test_execution_ledger_rejects_failed_missing_corrupt_stale_and_changed_inputs(self):
        with tempfile.TemporaryDirectory() as temp, patch('verification.REQUIRED',{'sample':2}):
            root=Path(temp);results=root/'test-results';results.mkdir()
            (root/'src').mkdir();(root/'src/example.js').write_text('const x=1;',encoding='utf-8')
            report=results/'sample.json';report.write_text(json.dumps({'releaseSha256':'target','passed':2,'total':2,'checks':['one','two']}),encoding='utf-8')
            ledger=results/'sample.execution.json'
            record={'status':'PASSED','releaseSha256':'target','sourceHashes':source_hashes(root),'reportSha256':sha(report)}
            def save(): ledger.write_text(json.dumps(record),encoding='utf-8')
            save();self.assertEqual(collect(root,'target')['sample']['status'],'passed')
            for status in ['FAILED','BLOCKED','NOT_RUN']:
                record['status']=status;save();r=collect(root,'target')['sample'];self.assertEqual(r['status'],'unverified');self.assertEqual(r['executionStatus'],status)
            record['status']='PASSED';save()
            self.assertEqual(collect(root,'one-byte-different')['sample']['status'],'unverified')
            original=report.read_bytes()
            for bad in [b'{broken',b'{}']:
                report.write_bytes(bad);self.assertEqual(collect(root,'target')['sample']['status'],'unverified')
            report.unlink();self.assertEqual(collect(root,'target')['sample']['status'],'unverified')
            report.write_bytes(original);ledger.unlink();self.assertEqual(collect(root,'target')['sample']['executionStatus'],'NOT_RUN')
            save();(root/'src/example.js').write_text('const x=2;',encoding='utf-8')
            self.assertEqual(collect(root,'target')['sample']['status'],'unverified')

    def test_static_only_does_not_certify_runtime(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);(root/'test-results').mkdir();(root/'src').mkdir();(root/'src/example.js').write_text('const x=1;',encoding='utf-8')
            (root/'test-results/static-checks.json').write_text(json.dumps({'releaseSha256':'x','passed':True,'sourceHashes':source_hashes(root)}),encoding='utf-8')
            results=collect(root,'x');self.assertEqual(results['static-checks']['status'],'passed')
            self.assertTrue(all(results[n]['status']=='unverified' for n in REQUIRED))

    def test_executor_actual_timeout_failure_and_missing_tool(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            timeout=execute([sys.executable,'-c','import time;time.sleep(5)'],root,root/'timeout.log',.15)
            self.assertEqual(timeout['status'],'FAILED');self.assertIn('timeout',timeout['reason'])
            failed=execute([sys.executable,'-c','raise SystemExit(3)'],root,root/'failed.log',5)
            self.assertEqual(failed['exitCode'],3);self.assertEqual(failed['status'],'FAILED')
            missing=execute([str(root/'no-such-tool.exe')],root,root/'blocked.log',5)
            self.assertEqual(missing['status'],'BLOCKED')

    def test_generated_map_actual_lines_and_hash(self):
        self.assertGreater(validate_code_map(ROOT/'CODE-MAP.md',ROOT/'release/FE-100-LAB-v1.0.0.html'),100)

    def test_code_map_covers_every_runtime_source(self):
        text=(ROOT/'CODE-MAP.md').read_text(encoding='utf-8')
        for source in (ROOT/'src').glob('*.js'):
            self.assertTrue('### '+source.name in text, 'Missing source in map: '+source.name)

    def test_build_rejects_unregistered_missing_and_duplicate_modules(self):
        from build import render_html
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            shutil.copytree(ROOT/'src',root/'src')
            for name in ['project.json','baseline.json']: shutil.copy2(ROOT/name,root/name)
            expected=render_html(root)
            extra=root/'src/unregistered.js';extra.write_text('// must not silently disappear',encoding='utf-8')
            with self.assertRaisesRegex(ValueError,'unregistered'): render_html(root)
            extra.unlink()
            missing=root/'src/storage.js';content=missing.read_bytes();missing.unlink()
            with self.assertRaisesRegex(ValueError,'missing'): render_html(root)
            missing.write_bytes(content)
            import modules
            with patch('modules.MODULES',modules.MODULES+('storage',)):
                with self.assertRaisesRegex(ValueError,'Duplicate'): render_html(root)
            self.assertEqual(render_html(root),expected)

    def test_unpack_rejects_traversal_and_private_profiles(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for name in ['../escaped.txt','C:/escape.txt','source/test-results/browser-profile-private/token.json']:
                archive_path=root/'bad.zip'
                with zipfile.ZipFile(archive_path,'w') as archive: archive.writestr(name,'no')
                with zipfile.ZipFile(archive_path) as archive:
                    with self.assertRaises(ValueError): extract_checked(archive,root/'unpacked')
            self.assertFalse((root/'escaped.txt').exists())

    def test_packaging_never_descends_into_private_browser_profiles(self):
        import os
        from package import result_files
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for name in ['ok.json','notes.txt','browser-profile-export.json','history/check.log','history/screen.png',
                         'browser-profile-private/secret.json','history/browser-profile-old/secret.log']:
                path=root/name;path.parent.mkdir(parents=True,exist_ok=True);path.write_text('fixture',encoding='utf-8')
            scandir=os.scandir
            def guarded(path):
                self.assertFalse(any(part.startswith('browser-profile-') for part in Path(path).parts),
                                 'Packaging entered a private browser profile')
                return scandir(path)
            with patch('os.scandir',guarded):
                actual={p.relative_to(root).as_posix() for p in result_files(root)}
            self.assertEqual(actual,{'ok.json','history/check.log','history/screen.png'})

    def test_new_suites_registered_in_real_runner(self):
        from verification import LOGIC, BROWSER
        logic=dict(LOGIC);browser={flag:name for flag,name,_ in BROWSER}
        for name in ['power-cycle','lifecycle','security']: self.assertIn(name,logic)
        for flag in ['power-cycle','security','render-projections','repair-style']: self.assertIn(flag,browser)
        runner=(ROOT/'tests/browser.cjs').read_text(encoding='utf-8')
        for flag in browser: self.assertIn("'--"+flag+"'",runner) if flag else None

    def test_formatter_preserves_templates_regex_asi_and_for_headers(self):
        program="const {format,parse,normalized}=require('./format.cjs');const a=require('node:assert/strict');for(const s of ['function f(){return;\\n/hi/.test(\"hi\");}', 'for(let i=0;i<3;i++){let x=`a ${i} b`;}','let x={a:1,b:[2,3]}; // audit\\n x.a++;'])a.deepEqual(normalized(parse(s)),normalized(parse(format(s))));"
        subprocess.run(['node','-e',program],cwd=ROOT,check=True,timeout=10)


if __name__=='__main__': unittest.main()
