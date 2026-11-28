"""Read-only attribution of existing exports using isolated browser download ledgers."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import sqlite3
from artifact_paths import checked, reparse

ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'.artifacts/audit/20261027-cleanup'


def inspect(profile):
    database=profile/'Default/History'
    try:
        checked(ROOT,database)
        if not database.is_file(): return []
        db=sqlite3.connect(database.as_uri()+'?mode=ro&immutable=1',uri=True,timeout=1)
        try:
            db.execute('PRAGMA temp_store=MEMORY')
            db.row_factory=sqlite3.Row
            return [{'profile':str(profile),**dict(row)} for row in db.execute('SELECT * FROM downloads')]
        finally: db.close()
    except (OSError,ValueError,sqlite3.Error): return []


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    downloads=Path.home()/'Downloads'
    external=[]
    for entry in os.scandir(downloads):
        if not entry.is_file(follow_symlinks=False) or reparse(entry.stat(follow_symlinks=False)): continue
        if not entry.name.startswith(('LE9000-session-','LE9000-report-')): continue
        p=Path(entry.path);info=p.stat();data=p.read_bytes()
        try:
            content=json.loads(data)
            shape=list(content) if isinstance(content,dict) else type(content).__name__
        except ValueError: shape='invalid JSON'
        external.append({'path':str(p),'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),
                         'created':info.st_birthtime,'modified':info.st_mtime,'fields':shape})
    profiles=[]
    # Prune profiles before descending; never traverse their millions of cache files.
    for base in [ROOT/'source/test-results',ROOT/'source/.verification-runs',ROOT/'tmp']:
        stack=[base]
        while stack:
            folder=stack.pop()
            try:
                for entry in os.scandir(folder):
                    if not entry.is_dir(follow_symlinks=False) or reparse(entry.stat(follow_symlinks=False)): continue
                    if entry.name.startswith('browser-profile-'): profiles.append(Path(entry.path))
                    elif entry.name not in {'.git','node_modules','src','assets','fonts'}: stack.append(Path(entry.path))
            except (FileNotFoundError,PermissionError): pass
    records=[]
    with ThreadPoolExecutor(max_workers=4) as pool:
        for rows in pool.map(inspect,profiles): records.extend(rows)
    for item in external:
        matches=[r for r in records if os.path.normcase(r.get('target_path',''))==os.path.normcase(item['path'])]
        item['downloadRecords']=matches
        item['decision']='retain-unproven'
        for r in matches:
            completed=r.get('end_time',0)/1_000_000-11644473600
            page=r.get('tab_url','')
            if (r.get('state')==1 and r.get('total_bytes')==item['bytes'] and
                abs(item['modified']-completed)<5 and '/LE-9000/' in page and
                any(part in page for part in ['/source/release/','/worktree/','/handoff-'])):
                item['decision']='test-export-candidate'
    report={'utc':datetime.now(timezone.utc).isoformat(),'downloadsRoot':str(downloads),
            'files':external,'isolatedDownloadRecords':records,'profilesInspected':len(profiles)}
    (OUT/'external-downloads.json').write_text(json.dumps(report,ensure_ascii=False,indent=2,default=lambda v:v.hex() if isinstance(v,bytes) else str(v)),encoding='utf-8')
    print(json.dumps({'files':len(external),'bytes':sum(r['bytes'] for r in external),
                      'downloadRecords':len(records),'provenCandidates':sum(r['decision']=='test-export-candidate' for r in external)}))


if __name__=='__main__': main()
