"""Explicit, recorded cleanup of legacy test profiles; never a name-only sweep."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import sqlite3
from functools import lru_cache
from artifact_paths import checked, measure, remove_tree, reparse

ROOT = Path(__file__).resolve().parent.parent
AUDIT = ROOT / '.artifacts/audit/20261027-cleanup'
SCOPES = [ROOT/'source/test-results', ROOT/'source/.verification-runs', ROOT/'tmp']
SKIPPED=[]


@lru_cache(maxsize=1)
def historical_driver():
    return subprocess.check_output(['git','-c','safe.directory='+ROOT.as_posix(),'show',
        'backup/pre-artifact-lifecycle-20261027:source/tests/browser.cjs'],cwd=ROOT)


def processes():
    command = "@(Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,CommandLine,@{Name='StartedUtc';Expression={$_.CreationDate.ToUniversalTime().ToString('o')}}) | ConvertTo-Json -Compress"
    result = subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',command],
                            capture_output=True, text=True, encoding='utf-8', timeout=30)
    if result.returncode:
        raise RuntimeError('Process inspection unavailable; cleanup refused: '+result.stderr)
    data = json.loads(result.stdout.lstrip('\ufeff'))
    return data if isinstance(data, list) else [data]


def active(path, table):
    name = str(path).casefold()
    return [p['ProcessId'] for p in table if name in (p.get('CommandLine') or '').casefold()]


def candidates(nested=False):
    for scope in (SCOPES[1:] if nested else SCOPES[:1]):
        if not scope.exists():
            continue
        checked(ROOT, scope)
        stack = [scope]
        while stack:
            folder = stack.pop()
            try: entries=list(os.scandir(folder))
            except PermissionError as error:
                SKIPPED.append({'path':str(folder),'reason':str(error)});continue
            for entry in entries:
                if reparse(entry.stat(follow_symlinks=False)):
                    continue
                if not entry.is_dir(follow_symlinks=False):
                    continue
                path = Path(entry.path)
                if entry.name.startswith('browser-profile-'):
                    yield scope, path
                elif entry.name not in {'.git', 'node_modules', 'src', 'assets', 'fonts'}:
                    stack.append(path)


def proof(scope, path, table):
    checked(scope, path)
    if path.parent.name != 'test-results' or not re.fullmatch(r'browser-profile-(edge|chrome|--locale|--shell)-\d+(?:-\d+)?', path.name):
        raise ValueError('Not the known test driver layout')
    producer = path.parent.parent/'tests/browser.cjs'
    data=producer.read_bytes()
    source = data.decode('utf-8')
    if "'browser-profile-'" not in source and producer==ROOT/'source/tests/browser.cjs':
        data=historical_driver();source=data.decode('utf-8')
    if "'browser-profile-'" not in source or "'--user-data-dir='+profile" not in source or "'test-results'" not in source:
        raise ValueError('Matching profile-producing test driver is absent')
    ports = (path/'DevToolsActivePort').read_text().splitlines()
    if len(ports)!=2 or not ports[0].isdigit() or not 0<int(ports[0])<65536 or not ports[1].startswith('/devtools/browser/'):
        raise ValueError('Missing valid debugging profile marker')
    state = json.loads((path/'Local State').read_text(encoding='utf-8'))
    if not isinstance(state.get('profile'),dict):
        raise ValueError('Browser profile structure is not recognized')
    if (path/'Default/Preferences').exists():
        prefs=json.loads((path/'Default/Preferences').read_text(encoding='utf-8'))
        if not isinstance(prefs.get('profile'),dict): raise ValueError('Unknown browser preferences')
    else:
        history=checked(scope,path/'Default/History')
        db=sqlite3.connect(history.as_uri()+'?mode=ro&immutable=1',uri=True)
        try:
            urls=[r[0] for r in db.execute('SELECT url FROM urls')]
            if not any(u.startswith('file:') and 'LE-9000-LAB-v0.7.0.html' in u for u in urls):
                # Startup failures can leave only the browser's uninitialized
                # cache skeleton. Require independent browser identity and an
                # empty profile registry, in addition to driver+debug markers.
                executable=(path/'Last Browser').read_bytes().decode('utf-16-le').rstrip('\0')
                version=(path/'Last Version').read_text().strip()
                if (state['profile'].get('info_cache')!={} or state['profile'].get('profiles_order')!=[]
                    or Path(executable).name.lower() not in {'msedge.exe','chrome.exe'}
                    or not re.fullmatch(r'\d+(\.\d+){3}',version) or urls):
                    raise ValueError('Incomplete profile ownership cannot be established')
        finally: db.close()
    live = active(path, table)
    if live:
        raise ValueError('Profile is referenced by live processes: '+str(live))
    info = path.stat()
    return {'producer':str(producer), 'producerSha256':hashlib.sha256(data).hexdigest(),
            'identity':[info.st_dev,info.st_ino,info.st_ctime_ns]}


def plan(nested=False):
    AUDIT.mkdir(parents=True, exist_ok=True)
    table=processes()
    # An active runner without a profile yet may be about to create/reuse one.
    live=[p for p in table if p['ProcessId']!=os.getpid() and p['Name'].lower() in {'node.exe','python.exe'}
          and any(k in (p.get('CommandLine') or '') for k in ['tests/browser.cjs','verify_changed.py','handoff.py','verify.py'])]
    if live:
        raise RuntimeError('Active test runners; inspection deferred: '+str(live))
    rows=[]
    def inspect(pair):
        scope,path=pair
        row={'path':str(path),'allowedRoot':str(scope),'purpose':'legacy isolated automated-browser profile'}
        try:
            row.update(proof(scope,path,table));row.update(measure(scope,path));row['decision']='delete'
        except (OSError,ValueError,sqlite3.Error) as error:
            row.update(decision='retain',reason=str(error))
        return row
    with ThreadPoolExecutor(max_workers=6) as pool:
        for i,row in enumerate(pool.map(inspect,candidates(nested)),1):
            rows.append(row)
            if i%200==0: print(json.dumps({'inspected':i,'bytes':sum(r.get('bytes',0) for r in rows)}),flush=True)
    report={'schema':1,'root':str(ROOT),'utc':datetime.now(timezone.utc).isoformat(),
            'diskBefore':shutil.disk_usage(ROOT)._asdict(),'rows':rows,'unreadable':SKIPPED}
    target=AUDIT/'legacy-profile-plan.json';target.write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({'plan':str(target),'delete':sum(r['decision']=='delete' for r in rows),
                      'retain':sum(r['decision']=='retain' for r in rows),'bytes':sum(r.get('bytes',0) for r in rows)}),flush=True)


def apply():
    report=json.loads((AUDIT/'legacy-profile-plan.json').read_text(encoding='utf-8'))
    if report.get('schema')!=1 or report.get('root')!=str(ROOT):
        raise ValueError('Plan identity mismatch')
    table=processes();results=[];start=shutil.disk_usage(ROOT)._asdict()
    log=AUDIT/'legacy-profile-cleanup.jsonl'
    with log.open('a',encoding='utf-8') as stream:
        for i,row in enumerate(report['rows'],1):
            if i%100==1: table=processes()
            result={'path':row['path'],'plannedBytes':row.get('bytes',0)}
            if row['decision']!='delete':
                result.update(status='skipped',reason=row.get('reason'))
            else:
                try:
                    scope,path=Path(row['allowedRoot']),Path(row['path'])
                    if scope not in SCOPES: raise ValueError('Unapproved cleanup root')
                    if not path.exists(): raise ValueError('Already absent; not counted as this cleanup')
                    current=proof(scope,path,table)
                    if any(current[k]!=row[k] for k in ['identity','producerSha256']):
                        raise ValueError('Directory or producer changed since preview')
                    remove_tree(scope,path);result['status']='deleted'
                except (OSError,ValueError,sqlite3.Error) as error:
                    result.update(status='skipped',reason=str(error))
            results.append(result);stream.write(json.dumps(result)+'\n');stream.flush()
            if i%100==0: print(json.dumps({'processed':i,'deleted':sum(r['status']=='deleted' for r in results),
                                         'free':shutil.disk_usage(ROOT).free}),flush=True)
    summary={'diskBefore':start,'diskAfter':shutil.disk_usage(ROOT)._asdict(),
             'deleted':sum(r['status']=='deleted' for r in results),'skipped':sum(r['status']!='deleted' for r in results),
             'logicalBytes':sum(r['plannedBytes'] for r in results if r['status']=='deleted')}
    (AUDIT/'legacy-profile-summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary),flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('action',choices=['plan','apply']);parser.add_argument('--nested',action='store_true');args=parser.parse_args()
    if args.action=='plan': plan(args.nested)
    else: apply()
