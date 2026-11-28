"""Actual Windows browser lifecycle probes, separate from product pass counts."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from artifacts import Manager, write, workspace
from artifact_process import run_owned, identity

ROOT=Path(__file__).resolve().parent


def downloads():
    directory=Path.home()/'Downloads'
    return {p.name:[p.stat().st_size,p.stat().st_mtime_ns] for p in directory.iterdir()
            if p.is_file() and p.name.startswith('LE9000-')}


def main():
    manager=Manager();before=downloads();records=[]
    evidence=ROOT/'test-results/artifact-lifecycle';evidence.mkdir(parents=True,exist_ok=True)
    for number,mode in enumerate(['success','success','success','fail','launch-fail']):
        log=evidence/f'{number}-{mode}.log'
        with log.open('w',encoding='utf-8') as output:
            result=run_owned(['node','tests/artifact-probe.cjs',mode],cwd=ROOT,timeout=30,stdout=output,stderr=subprocess.STDOUT)
        assert (result.returncode==0)==(mode=='success'),log.read_text()
        assert list(manager.runs.iterdir())==[]
        records.append({'mode':mode,'exitCode':result.returncode,'remainingRuns':0,'log':str(log)})
    for mode in ['timeout','forced-interruption']:
        log=evidence/f'{mode}.log'
        with log.open('w',encoding='utf-8') as output:
            if mode=='timeout':
                try: run_owned(['node','tests/artifact-probe.cjs','hang'],cwd=ROOT,timeout=5,stdout=output,stderr=subprocess.STDOUT)
                except subprocess.TimeoutExpired: pass
                else: raise AssertionError('Timeout did not occur')
            else:
                child=subprocess.Popen(['node','tests/artifact-probe.cjs','hang'],cwd=ROOT,stdout=output,stderr=subprocess.STDOUT,creationflags=subprocess.CREATE_NO_WINDOW)
                try:
                    deadline=time.monotonic()+20
                    while 'READY ' not in log.read_text():
                        if child.poll() is not None or time.monotonic()>deadline: raise AssertionError('Probe failed to become ready')
                        time.sleep(.05)
                    # A real active directory must survive an explicit sweep.
                    sweep=manager.reap();assert any(r.get('retained')=='active' for r in sweep)
                    child.kill();child.wait(timeout=10)
                finally:
                    if child.poll() is None: child.kill();child.wait()
        assert 'READY ' in log.read_text(),log.read_text()
        deadline=time.monotonic()+15;reaped=[]
        while list(manager.runs.iterdir()):
            reaped.extend(manager.reap())
            if time.monotonic()>deadline: raise AssertionError('Stale resources were not reclaimed: '+str(reaped))
            time.sleep(.05)
        records.append({'mode':mode,'remainingRuns':0,'recovery':reaped,'log':str(log)})
    def concurrent_probe(number):
        log=evidence/f'parallel-{number}.log'
        with log.open('w',encoding='utf-8') as output:
            result=run_owned(['node','tests/artifact-probe.cjs','success'],cwd=ROOT,timeout=60,stdout=output,stderr=subprocess.STDOUT)
        assert result.returncode==0,log.read_text()
        return {'mode':'parallel-success','number':number,'exitCode':0,'log':str(log)}
    with ThreadPoolExecutor(max_workers=3) as pool: records.extend(pool.map(concurrent_probe,range(12)))
    assert list(manager.runs.iterdir())==[]
    assert downloads()==before,'System Downloads changed during isolated export probes'
    write(ROOT/'test-results/artifact-lifecycle.json',{'passed':True,'records':records,
          'systemDownloadsUnchanged':True,'browser':'installed Windows Edge; offline file navigation; fresh profiles',
          'fullProfilesRetained':0})
    print(json.dumps({'passed':True,'scenarios':len(records),'systemDownloadsUnchanged':True}))


if __name__=='__main__': main()
