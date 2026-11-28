"""Build the independent source archive, including its bounded test harness.

The harness is copied from the repository's existing artifact manager; it is
not part of the application and contains no LE-9000 engine, state or saves.
"""
from pathlib import Path
import hashlib, json, zipfile
import build

ROOT=build.ROOT
def main():
    html=ROOT/'dist/OPTICS-LAB.html'
    if html.read_bytes()!=build.render(): raise ValueError('Rebuild before packaging')
    manifest=json.loads((ROOT/'dist/manifest.json').read_text(encoding='utf-8'))
    for name,count in [('numeric',53),('browser',42)]:
        r=json.loads((ROOT/f'evidence/{name}.json').read_text(encoding='utf-8'))
        if r['total']!=count or r['passed']!=count or len(r['checks'])!=count or not all(c['passed'] for c in r['checks']): raise ValueError('Incomplete '+name)
        if name=='browser' and (r['releaseSha256']!=manifest['sha256'] or r.get('errors') or r.get('testSha256')!=hashlib.sha256((ROOT/'tests/browser.cjs').read_bytes()).hexdigest()): raise ValueError('Stale browser evidence')
        if name=='numeric':
            for p,digest in r['inputs'].items():
                if hashlib.sha256((ROOT/p).read_bytes()).hexdigest()!=digest: raise ValueError('Stale numeric evidence')
    # New environment coverage supplements, never replaces, the existing gate.
    audit=ROOT/'audits/20261101-day-night'
    for name,count in [('numeric',8),('result',11)]:
        r=json.loads((audit/(name+'.json')).read_text(encoding='utf-8'))
        if r['passed']!=count or r['total']!=count or len(r['checks'])!=count or not all(c['passed'] for c in r['checks']) or r.get('errors'): raise ValueError('Incomplete environment evidence')
        if name=='result' and r['releaseSha256']!=manifest['sha256']: raise ValueError('Stale environment browser evidence')
        if not r.get('inputs'): raise ValueError('Missing environment evidence inputs')
        for p,digest in r['inputs'].items():
            if hashlib.sha256((ROOT/p).read_bytes()).hexdigest()!=digest: raise ValueError('Stale environment evidence: '+p)
    parent=ROOT.parent/'source'
    art_audit=ROOT/'audits/20261102-eye-art'
    art=json.loads((art_audit/'browser.json').read_text(encoding='utf-8'))
    if art['passed']!=6 or art['total']!=6 or len(art['checks'])!=6 or not all(c['passed'] for c in art['checks']) or art.get('errors') or art['releaseSha256']!=manifest['sha256']: raise ValueError('Incomplete or stale art evidence')
    for p,digest in art['inputs'].items():
        if hashlib.sha256((ROOT/p).read_bytes()).hexdigest()!=digest: raise ValueError('Stale art evidence: '+p)
    eye_audit=ROOT/'audits/20261101-eye-3d'
    for name,count in [('numeric',6),('browser',16)]:
        r=json.loads((eye_audit/(name+'.json')).read_text(encoding='utf-8'))
        if r['passed']!=count or r['total']!=count or len(r['checks'])!=count or not all(c['passed'] for c in r['checks']) or r.get('errors'): raise ValueError('Incomplete 3D evidence')
        if name=='browser' and r['releaseSha256']!=manifest['sha256']: raise ValueError('Stale 3D browser evidence')
        if not r.get('inputs'): raise ValueError('Missing 3D evidence inputs')
        for p,digest in r['inputs'].items():
            if hashlib.sha256((ROOT/p).read_bytes()).hexdigest()!=digest: raise ValueError('Stale 3D evidence: '+p)
    support=ROOT/'test-support' if (ROOT/'test-support').is_dir() else parent
    out=ROOT/'dist/OPTICS-LAB-source.zip'
    files=[]
    files.extend(build.media_inputs())
    files.extend(build.vendor_inputs())
    files.append(ROOT/'vendor/.gitignore')
    for folder in ('src','data','tools','tests','spec'):
        files.extend(p for p in (ROOT/folder).glob('*') if p.is_file() and p.suffix in ('.js','.css','.html','.json','.txt','.py','.cjs'))
    files.extend(p for p in ROOT.iterdir() if p.is_file() and p.suffix in ('.txt','.json','.md'))
    files.extend(ROOT/name for name in ('dist/OPTICS-LAB.html','dist/manifest.json','evidence/numeric.json','evidence/browser.json'))
    files.extend(audit/name for name in ('baseline.json','legacy-pixels.json','numeric.json','result.json','README.md'))
    files.extend(eye_audit/name for name in ('baseline.json','numeric.json','browser.json','verification.json','README.md'))
    files.extend(art_audit/name for name in ('browser.json','verification.json','README.md'))
    files.extend(p for p in (ROOT/'evidence').glob('*.png') if not p.name.startswith('failure-'))
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
        for p in sorted(files):
            if p.is_symlink() or p.is_junction(): raise ValueError('Linked input refused')
            z.write(p,p.relative_to(ROOT).as_posix())
        for name in ('artifacts.py','artifact_paths.py','artifact_process.py'):
            z.write(support/name,'test-support/'+name)
        for name in ('browser-environment.cjs','browser-resources.cjs','browser-handshake.cjs'):
            z.write(support/'tests'/name,'test-support/tests/'+name)
    with zipfile.ZipFile(out) as z:
        if z.testzip() is not None: raise ValueError('Corrupt archive')
        if hashlib.sha256(z.read('dist/OPTICS-LAB.html')).hexdigest()!=manifest['sha256']: raise ValueError('Archive mismatch')
    print(json.dumps({'file':str(out),'bytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest()}))
if __name__=='__main__': main()
