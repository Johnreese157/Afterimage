"""Evidence has an admission limit, not an automatic eviction policy.

Size indexes avoid rescanning historical files on every test. Historical legacy
browser directories are pruned. They are handled only by the explicit audit.
"""
import hashlib
import json
import os
from pathlib import Path
import shutil
from artifact_paths import checked, reparse
from artifacts import write, GIB

LIMIT=4*GIB
FILE_LIMIT=50000


def evidence_size(root):
    total=count=0
    if not root.exists(): return {'bytes':0,'files':0}
    checked(root.parent,root)
    for directory,children,files in os.walk(root,followlinks=False):
        children[:]=[n for n in children if not n.startswith('browser-profile-') and n not in {'__pycache__','.artifacts','.git'}]
        for name in children+files:
            item=Path(directory)/name
            if reparse(item.lstat()): raise ValueError('Linked evidence refused: '+str(item))
        for name in files:
            total+=(Path(directory)/name).stat().st_size;count+=1
            if count>FILE_LIMIT: raise RuntimeError('Evidence file limit exceeded; preserve and review evidence before more tests')
    return {'bytes':total,'files':count}


def preflight(root, reserve=256*1024**2):
    size=evidence_size(root)
    if size['bytes']+reserve>LIMIT:
        raise RuntimeError('Evidence capacity reached; archive reviewed evidence explicitly, never automatically delete it')
    return size


def archive_reports(results):
    """Deduplicate identical reports by content. Historical links remain intact."""
    preflight(results)
    objects=results/'history/objects';objects.mkdir(parents=True,exist_ok=True)
    for item in results.iterdir():
        if item.is_file() and item.suffix in {'.json','.log'}:
            digest=hashlib.sha256(item.read_bytes()).hexdigest()
            target=checked(results,objects/(digest+'-'+item.name))
            if not target.exists(): shutil.copy2(item,target)


def checkpoint_preflight(root):
    """One small cached size per finished checkpoint; no cache/profile walk."""
    total=0
    if not root.exists(): return
    checked(root.parent,root)
    for directory in root.iterdir():
        if not directory.is_dir(): continue
        checked(root,directory)
        index=checked(root,directory/'artifact-size.json')
        if index.exists(): size=json.loads(index.read_text(encoding='utf-8'))
        else:
            size=evidence_size(directory);write(index,size)
        total+=size['bytes']
    if total+256*1024**2>LIMIT: raise RuntimeError('Checkpoint evidence limit reached; keep references intact and archive explicitly')


def checkpoint_finished(directory):
    write(directory/'artifact-size.json',evidence_size(directory))
