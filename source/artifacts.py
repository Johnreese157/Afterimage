"""Short-lived test resources. Evidence and user saves are never garbage-collected.

Only directories with a matching home/run lease are reclaimable. PID, creation
time and executable identify owners. Windows jobs contain browser descendants.
"""
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
import uuid
from artifact_paths import checked, measure, remove_tree, reparse
from artifact_process import identity, alive, Job, close_remote_job, resume

GIB=1024**3
MIN_FREE=2*GIB
MAX_BYTES=8*GIB
MAX_RUNS=32
MAX_EVENTS=256
PROJECT=Path(__file__).resolve().parent.parent


def write(path, value):
    path=Path(path)
    temporary=path.with_name(path.name+'.new')
    checked(path.parent,temporary)
    temporary.write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding='utf-8')
    # Antivirus/indexing can briefly hold a lease file on Windows. A bounded
    # retry preserves atomic replacement; permanent errors still reach callers.
    for attempt in range(5):
        try:
            os.replace(temporary,path)
            break
        except PermissionError:
            if os.name!='nt' or attempt==4: raise
            time.sleep(.025*(attempt+1))


class Manager:
    def __init__(self, project=None):
        self.project=Path(project or PROJECT).absolute()
        self.home=self.project/'.artifacts'
        # A nested unpack/checkpoint may inherit the outer project's home.
        if project is None and os.environ.get('LE9000_ARTIFACT_HOME'):
            candidate=Path(os.environ['LE9000_ARTIFACT_HOME']).absolute()
            if candidate.name!='.artifacts' or not PROJECT.is_relative_to(candidate.parent):
                raise ValueError('Artifact home does not own this source tree')
            self.project=candidate.parent;self.home=checked(self.project,candidate)
        self.home=checked(self.project,self.home)
        self.home.mkdir(exist_ok=True)
        self.runs=checked(self.home,self.home/'runs');self.runs.mkdir(exist_ok=True)
        with self.lock():
            marker=self.home/'home.json'
            checked(self.home,marker)
            if not marker.exists(): write(marker,{'version':1,'project':str(self.project),'id':uuid.uuid4().hex})
            self.marker=json.loads(marker.read_text(encoding='utf-8'))
            if self.marker.get('version')!=1 or self.marker.get('project')!=str(self.project):
                raise ValueError('Artifact home identity mismatch')

    @contextmanager
    def lock(self):
        lock=checked(self.home,self.home/'manager.lock')
        with lock.open('a+b') as stream:
            if os.fstat(stream.fileno()).st_size==0: stream.write(b'0');stream.flush()
            stream.seek(0)
            if os.name=='nt':
                import msvcrt
                deadline=time.monotonic()+60
                while True:
                    try: msvcrt.locking(stream.fileno(),msvcrt.LK_NBLCK,1);break
                    except OSError:
                        if time.monotonic()>deadline: raise RuntimeError('Artifact manager is busy; no unsafe concurrent cleanup')
                        time.sleep(.1)
            else:
                import fcntl
                fcntl.flock(stream,fcntl.LOCK_EX)
            try: yield
            finally:
                stream.seek(0)
                if os.name=='nt': msvcrt.locking(stream.fileno(),msvcrt.LK_UNLCK,1)
                else: fcntl.flock(stream,fcntl.LOCK_UN)

    def read(self, run):
        if len(run)!=32 or any(c not in '0123456789abcdef' for c in run): raise ValueError('Invalid run ID')
        folder=checked(self.runs,self.runs/run)
        lease=json.loads(checked(self.runs,folder/'lease.json').read_text(encoding='utf-8'))
        if lease.get('id')!=run or lease.get('home')!=self.marker['id'] or lease.get('version')!=1:
            raise ValueError('Unknown resource ownership')
        return folder,lease

    def event(self, value):
        file=checked(self.home,self.home/'lifecycle.json')
        items=json.loads(file.read_text(encoding='utf-8')) if file.exists() else []
        items.append({'utc':datetime.now(timezone.utc).isoformat(),**value})
        write(file,items[-MAX_EVENTS:])

    def _reap(self):
        results=[]
        for entry in self.runs.iterdir():
            try:
                folder,lease=self.read(entry.name)
                if alive(lease['owner']) or any(alive(c['identity']) for c in lease['children']):
                    results.append({'id':entry.name,'retained':'active','bytes':lease.get('reservation',0)});continue
                size=measure(self.runs,folder)
                remove_tree(self.runs,folder)
                result={'id':entry.name,'removed':'stale-owner-and-children-exited',**size}
                self.event(result);results.append(result)
            except (OSError,ValueError,KeyError,TypeError) as error:
                results.append({'id':entry.name,'retained':'ownership-or-access-unconfirmed','error':str(error)})
        return results

    def reap(self):
        with self.lock(): return self._reap()

    def create(self, purpose, owner=None, reservation=128*1024**2):
        owner=identity(owner or os.getpid())
        if not owner: raise ValueError('Owner has exited')
        with self.lock():
            reclaimed=self._reap()
            if any(r.get('retained')=='ownership-or-access-unconfirmed' for r in reclaimed):
                raise RuntimeError('Unconfirmed artifact directory; inspect lifecycle resources before starting more tests')
            entries=list(self.runs.iterdir())
            if len(entries)>=MAX_RUNS: raise RuntimeError('Too many live artifact runs')
            # Only managed runs are measured, never historical test-results or the disk.
            used=sum(measure(self.runs,p)['bytes'] for p in entries)
            reserved=sum(self.read(p.name)[1].get('reservation',0) for p in entries)
            free=shutil.disk_usage(self.home).free
            if free<MIN_FREE+reservation or max(used,reserved)+reservation>MAX_BYTES:
                raise RuntimeError(f'Artifact capacity preflight refused: free={free}, used={used}, reserved={reserved}')
            run=uuid.uuid4().hex;folder=checked(self.runs,self.runs/run);folder.mkdir()
            lease={'version':1,'home':self.marker['id'],'id':run,'purpose':purpose,
                   'owner':owner,'children':[],'created':time.time(),'reservation':reservation}
            write(folder/'lease.json',lease)
            for name in ['profile','downloads','tmp','workspace']: (folder/name).mkdir()
            self.event({'id':run,'created':str(folder),'purpose':purpose,'freeBefore':free})
            return {'id':run,'directory':str(folder),'home':str(self.home),'reclaimed':reclaimed}

    def stop(self, run, owner):
        with self.lock():
            folder,lease=self.read(run)
            if identity(owner)!=lease['owner']: raise ValueError('Only the matching live owner may stop its children')
            for child in lease['children']:
                if child.get('job'):
                    handle=child.pop('job')
                    child['jobClosing']=True;write(folder/'lease.json',lease)
                    close_remote_job(lease['owner'],handle)
                    child.pop('jobClosing');write(folder/'lease.json',lease)
                elif os.name!='nt' and alive(child['identity']):
                    import signal
                    os.killpg(child['identity']['pid'],signal.SIGTERM)
            return lease['children']

    def finish(self, run, owner, outcome):
        # Browser.close is an acknowledgement, not an exit notification. Let the
        # registered browser flush/exit before terminating lingering descendants.
        _,lease=self.read(run)
        if identity(owner)!=lease['owner']: raise ValueError('Owner identity changed')
        graceful_deadline=time.monotonic()+10
        while any(alive(c['identity']) for c in lease['children']):
            if time.monotonic()>=graceful_deadline: break
            time.sleep(.05)
        children=self.stop(run,owner)
        deadline=time.monotonic()+15
        while any(alive(c['identity']) for c in children):
            if time.monotonic()>deadline: raise RuntimeError('Owned browser has not exited; resources retained')
            time.sleep(.05)
        with self.lock():
            folder,lease=self.read(run)
            size=measure(self.runs,folder)
            free=shutil.disk_usage(self.home).free
            remove_tree(self.runs,folder)
            result={'id':run,'outcome':outcome,'removed':str(folder),**size,
                    'freeBefore':free,'freeAfter':shutil.disk_usage(self.home).free,
                    'remainingRuns':len(list(self.runs.iterdir()))}
            self.event(result)
            return result

    def browser(self, run, command):
        folder,lease=self.read(run)
        if not alive(lease['owner']): raise RuntimeError('Browser owner has exited')
        flags={'creationflags':subprocess.CREATE_NO_WINDOW|4} if os.name=='nt' else {'start_new_session':True}
        env=os.environ.copy();env.update(TEMP=str(folder/'tmp'),TMP=str(folder/'tmp'),TMPDIR=str(folder/'tmp'))
        child=subprocess.Popen(command,env=env,stdout=sys.stdout,stderr=sys.stderr,**flags)
        job=None;transferred=False;registered=False;remote_job=None
        try:
            job=Job(child.pid)
            with self.lock():
                folder,lease=self.read(run)
                record={'identity':identity(child.pid)};lease['children'].append(record)
                write(folder/'lease.json',lease)
                remote_job=record['job']=job.transfer(lease['owner']);transferred=True
                write(folder/'lease.json',lease)
                registered=True
            job.close();resume(child)
            return child.wait()
        finally:
            try:
                # Until the second lease write succeeds, the owner cannot find
                # the transferred handle. Close exactly that handle on failure.
                if transferred and not registered:
                    close_remote_job(lease['owner'],remote_job)
            finally:
                if job: job.close()
                if child.poll() is None: child.kill();child.wait()


@contextmanager
def workspace(purpose, reservation=128*1024**2):
    manager=Manager();run=manager.create(purpose,reservation=reservation)
    prior={k:os.environ.get(k) for k in ['LE9000_ARTIFACT_HOME','LE9000_PYTHON','TEMP','TMP','TMPDIR']}
    folder=Path(run['directory'])
    os.environ.update(LE9000_ARTIFACT_HOME=run['home'],LE9000_PYTHON=sys.executable,
                      TEMP=str(folder/'tmp'),TMP=str(folder/'tmp'),TMPDIR=str(folder/'tmp'))
    import tempfile
    previous_temp=tempfile.tempdir;tempfile.tempdir=str(folder/'tmp')
    outcome='failed'
    try:
        yield folder
        outcome='completed'
    finally:
        tempfile.tempdir=previous_temp
        for k,v in prior.items():
            if v is None: os.environ.pop(k,None)
            else: os.environ[k]=v
        result=manager.finish(run['id'],os.getpid(),outcome)
        print('ARTIFACTS '+json.dumps(result),flush=True)


def main():
    action=sys.argv[1]
    if action=='run':
        # Explicit ad-hoc command; relative outputs and tempfile stay in this run.
        from artifact_process import run_owned
        with workspace('ad-hoc-command') as directory:
            result=run_owned(sys.argv[2:],cwd=directory/'workspace',timeout=600)
            if result.returncode: raise subprocess.CalledProcessError(result.returncode,sys.argv[2:])
        return
    manager=Manager()
    if action=='create': result=manager.create(sys.argv[2],int(sys.argv[3]))
    elif action=='finish': result=manager.finish(sys.argv[2],int(sys.argv[3]),sys.argv[4])
    elif action=='stop': result=manager.stop(sys.argv[2],int(sys.argv[3]))
    elif action=='reap': result=manager.reap()
    elif action=='browser': raise SystemExit(manager.browser(sys.argv[2],sys.argv[3:]))
    else: raise ValueError('Unknown artifact command')
    print(json.dumps(result))


if __name__=='__main__': main()
