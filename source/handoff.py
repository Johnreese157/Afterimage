"""Verify a locally produced archive in a fresh workspace-owned directory."""
from datetime import datetime, timezone
import json
from pathlib import Path
import stat
import subprocess
import sys
import shutil
from artifacts import workspace
from artifact_process import run_owned
from artifact_evidence import preflight, archive_reports
import zipfile
from verification import ROOT, sha


def extract_checked(archive, destination):
    destination=destination.resolve()
    for item in archive.infolist():
        name=item.filename
        if '\\' in name or ':' in name or stat.S_ISLNK(item.external_attr >> 16):
            raise ValueError('Unsafe archive entry')
        target=(destination/name).resolve()
        if not target.is_relative_to(destination) or any(p.startswith('browser-profile-') or p=='.git' for p in Path(name).parts):
            raise ValueError('Archive entry escapes package boundary')
    archive.extractall(destination)


def main(destination):
    deliverables=ROOT/'deliverables'
    package=json.loads((deliverables/'package-size.json').read_text(encoding='utf-8'))
    archive_path=Path(package['zip'])
    if not archive_path.resolve().is_relative_to(deliverables.resolve()) or sha(archive_path)!=package['zipSha256']:
        raise ValueError('Archive identity changed')
    manifest=json.loads((ROOT/'release-manifest.json').read_text(encoding='utf-8'))
    expected=manifest['release']['sha256']
    preflight(deliverables)
    archive_reports(deliverables)
    destination=destination/'workspace'
    retained=deliverables/'handoff-evidence';retained.mkdir(exist_ok=True)
    records=[]
    report={'releaseSha256':expected,'zipSha256':sha(archive_path),'directory':str(destination),
            'startedUtc':datetime.now(timezone.utc).isoformat(),'passed':False,'commands':records}
    evidence=deliverables/'HANDOFF-VALIDATION.json'
    try:
        with zipfile.ZipFile(archive_path) as archive:
            if archive.testzip() is not None: raise ValueError('Archive CRC failure')
            extract_checked(archive,destination)
        source=destination/'source'
        for item in [destination/manifest['release']['file'],source/'release'/manifest['release']['file']]:
            if sha(item)!=expected: raise ValueError('Extracted HTML identity mismatch')
        def run(command, name):
            # Logic and browser suites can share a name. Keep every execution's
            # log distinct so later checks cannot invalidate earlier records.
            log=deliverables/(f'handoff-{len(records)+1:02d}-'+name+'.log')
            with log.open('w',encoding='utf-8') as stream:
                result=run_owned(command,cwd=source,stdout=stream,stderr=subprocess.STDOUT,timeout=600)
            records.append({'command':command,'exitCode':result.returncode,'log':log.name,'logSha256':sha(log)})
            if result.returncode: raise RuntimeError('Clean unpack check failed: '+name)
        run([sys.executable,'build.py','--sync-entry'],'build')
        if sha(source/'release'/manifest['release']['file'])!=expected or sha(destination/manifest['release']['file'])!=expected:
            raise ValueError('Clean source did not rebuild exact candidate')
        report['byteIdenticalRebuild']=True
        run([sys.executable,'package.py','--metadata-only'],'metadata')
        for name in ['groove-assessment','save-system','player-progress','player-storage','garden','learning-tools']:
            run(['node','tests/'+name+'.cjs'],name)
        for flag in ['shell','player','demos','polishing','power-cycle','tracing','maintenance','security','rc-closure','diagrams','locale','workspace','release-journey','garden','step-guide','learning-tools']:
            run(['node','tests/browser.cjs','edge','--'+flag],flag)
        if any(sha(deliverables/record['log'])!=record['logSha256'] for record in records):
            raise ValueError('Handoff log changed after its command completed')
        report['passed']=True
    except Exception as error:
        report['error']=str(error)
        raise
    finally:
        report['retainedEvidence']=[]
        results=destination/'source/test-results'
        if results.exists():
            from package import result_files
            for item in result_files(results):
                relative=item.relative_to(results);target=retained/relative;target.parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(item,target)
                report['retainedEvidence'].append({'file':target.relative_to(deliverables).as_posix(),'sha256':sha(target)})
        report['temporaryDirectory']=report.pop('directory')
        report['cleanup']='managed; consult artifact lifecycle ledger for completion'
        evidence.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'passed':True,'directory':str(destination),'zipSha256':report['zipSha256'],'releaseSha256':expected}))


if __name__=='__main__':
    with workspace('handoff',reservation=1024**3) as directory: main(directory)
