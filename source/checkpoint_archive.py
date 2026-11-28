"""Explicit, lossless cold storage for completed development checkpoints.

The latest checkpoint and its required evidence ancestors stay expanded. Archived checkpoints
cannot be reused as verification evidence until explicitly restored. No eviction.
"""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
import zipfile
from artifact_paths import checked, measure, remove_tree
from artifact_evidence import checkpoint_finished, LIMIT
from artifacts import write
from changed_verification import development_lock, development_checkpoint, RUNS


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def protected(runs):
    names=set()
    ref=read(runs/'latest.json') if (runs/'latest.json').exists() else {}
    while ref.get('run'):
        name=ref['run']
        if name in names: raise ValueError('Cyclic checkpoint chain')
        directory=checked(runs,runs/name)
        names.add(name)
        # Even failed evidence stays protected when it is the active reference.
        result=read(directory/'result.json')
        if result.get('scope')=='full' and result.get('status')=='PASSED' and ref.get('sha256'):
            # The verifier treats a complete full snapshot as a root. Revalidate
            # its files and suite evidence before releasing older dependencies.
            # A claimed summary flag alone can never shorten the protected chain.
            try: development_checkpoint(runs.parent.parent,ref)
            except (OSError,ValueError,KeyError): pass
            else: break
        ref=read(directory/'plan.json').get('checkpoint') or {}
        if ref.get('kind')!='development': break
    return names


def candidates(repo):
    runs=repo/RUNS
    keep=protected(runs)
    result=[]
    for directory in sorted(runs.iterdir()):
        checked(runs,directory)
        if not directory.is_dir() or directory.name in keep or (directory/'archive.json').exists(): continue
        if not (directory/'result.json').exists(): continue
        status=read(directory/'result.json').get('status')
        if status not in {'PASSED','FAILED','INPUTS_CHANGED'}: continue
        size=read(directory/'artifact-size.json') if (directory/'artifact-size.json').exists() else measure(runs,directory)
        result.append(dict(run=directory.name,status=status,bytes=size['bytes']))
    return result


def verify_zip(path, expected=None):
    with zipfile.ZipFile(path) as archive:
        manifest=json.loads(archive.read('__archive_manifest__.json'))
        if expected is not None and manifest!=expected: raise ValueError('Archive manifest changed')
        if len(archive.namelist())!=len(manifest)+1 or set(archive.namelist())!=set(manifest)|{'__archive_manifest__.json'}:
            raise ValueError('Archive entries differ from manifest')
        for name, digest in manifest.items():
            if hashlib.sha256(archive.read(name)).hexdigest()!=digest:
                raise ValueError('Archive checksum failed: '+name)
        return manifest


def directory_manifest(directory):
    measure(directory.parent,directory)
    return {p.relative_to(directory).as_posix():hashlib.sha256(p.read_bytes()).hexdigest()
            for p in sorted(directory.rglob('*')) if p.is_file() and p!=directory/'__archive_manifest__.json'}


def verify_directory(directory, expected=None):
    manifest=read(checked(directory,directory/'__archive_manifest__.json'))
    if expected is not None and manifest!=expected: raise ValueError('Archive manifest changed')
    if directory_manifest(directory)!=manifest: raise ValueError('Archive directory checksum failed')
    return manifest


def archive_one(repo, name, storage='zip'):
    if storage not in {'zip','directory'}: raise ValueError('Unsupported archive storage')
    runs=repo/RUNS
    if name not in {r['run'] for r in candidates(repo)}: raise ValueError('Active, unfinished or unknown checkpoint refused: '+name)
    directory=checked(runs,runs/name)
    measure(runs,directory)  # refuse reparse points before traversing
    cold=checked(repo,repo/'verification-archives');cold.mkdir(exist_ok=True)
    target=checked(cold,cold/(name+'.zip' if storage=='zip' else name))
    if target.exists(): raise ValueError('Archive already exists; inspect or restore it first')
    total=measure(repo,cold)['bytes']
    size=measure(runs,directory)['bytes']
    if total+size>LIMIT: raise RuntimeError('Cold evidence capacity reached; review archives before continuing')
    manifest={}
    pending=checked(cold,cold/(name+'.partial'))
    if pending.exists(): raise ValueError('Unfinished archive exists; preserve and inspect it first')
    try:
        if storage=='directory':
            manifest=directory_manifest(directory)
            if '__archive_manifest__.json' in {p.name for p in directory.rglob('*')}: raise ValueError('Reserved archive manifest name in source')
            shutil.copytree(directory,pending)
            write(pending/'__archive_manifest__.json',manifest)
            verify_directory(pending,manifest)
        else:
            with zipfile.ZipFile(pending,'x',zipfile.ZIP_DEFLATED,compresslevel=6) as archive:
                for path in sorted(directory.rglob('*')):
                    checked(directory,path)
                    if not path.is_file(): continue
                    name_in_zip=path.relative_to(directory).as_posix()
                    data=path.read_bytes()
                    manifest[name_in_zip]=hashlib.sha256(data).hexdigest()
                    archive.writestr(name_in_zip,data)
                archive.writestr('__archive_manifest__.json',json.dumps(manifest,sort_keys=True))
            verify_zip(pending,manifest)
        pending.replace(target)
    except BaseException:
        if pending.is_dir(): remove_tree(cold,pending)
        else: pending.unlink(missing_ok=True)
        raise
    # Keep the original plan/report and a locator at the original directory.
    # Write locator before removal: a failed cleanup remains recoverable.
    hashed=target/'__archive_manifest__.json' if storage=='directory' else target
    write(directory/'archive.json',dict(schema=1,storage=storage,file=target.relative_to(repo).as_posix(),
          sha256=hashlib.sha256(hashed.read_bytes()).hexdigest(),files=len(manifest),expandedBytes=size))
    keep={'plan.json','result.json','archive.json','artifact-size.json'}
    for child in directory.iterdir():
        checked(directory,child)
        if child.name in keep: continue
        if child.is_dir(): remove_tree(directory,child)
        else: child.unlink()
    checkpoint_finished(directory)
    return dict(run=directory.name,storage=storage,expandedBytes=size,archiveBytes=measure(cold,target)['bytes'] if target.is_dir() else target.stat().st_size,files=len(manifest))


def restore_one(repo,name):
    runs=repo/RUNS;directory=checked(runs,runs/name)
    locator=read(directory/'archive.json')
    target=checked(repo,repo/locator['file'])
    storage=locator.get('storage','zip')
    if storage not in {'zip','directory'}: raise ValueError('Unsupported archive storage')
    hashed=checked(target,target/'__archive_manifest__.json') if storage=='directory' else target
    if hashlib.sha256(hashed.read_bytes()).hexdigest()!=locator['sha256']: raise ValueError('Archive file changed')
    manifest=verify_directory(target) if storage=='directory' else verify_zip(target)
    from artifact_evidence import evidence_size
    total=sum(read(d/'artifact-size.json')['bytes'] for d in runs.iterdir() if d.is_dir())
    if total+locator['expandedBytes']+256*1024**2>LIMIT: raise RuntimeError('Not enough checkpoint capacity to restore')
    from contextlib import nullcontext
    with nullcontext() if storage=='directory' else zipfile.ZipFile(target) as archive:
        for name_in_zip,digest in manifest.items():
            path=checked(directory,directory/name_in_zip)
            if path.exists() and path.name!='artifact-size.json' and hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
                raise ValueError('Restore would overwrite changed evidence: '+str(path))
        for name_in_zip in manifest:
            path=checked(directory,directory/name_in_zip)
            data=checked(target,target/name_in_zip).read_bytes() if storage=='directory' else archive.read(name_in_zip)
            path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
    (directory/'archive.json').unlink()
    checkpoint_finished(directory)
    # Keep the independently verified cold copy; never evict evidence automatically.


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true')
    parser.add_argument('--restore')
    parser.add_argument('--storage',choices=('zip','directory'),default='zip')
    parser.add_argument('runs',nargs='*')
    args=parser.parse_args();repo=Path(__file__).resolve().parent.parent
    with development_lock(repo):
        if args.restore: restore_one(repo,args.restore)
        elif args.apply:
            if not args.runs: parser.error('Name the reviewed checkpoints explicitly')
            for name in args.runs: print(json.dumps(archive_one(repo,name,args.storage)),flush=True)
        else: print(json.dumps(candidates(repo),indent=2))


if __name__=='__main__': main()
