"""Portable PoC bundle; static HTML is embedded by Tauri, not copied again."""
import hashlib, json, pathlib, shutil, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
desktop=ROOT/'desktop'; evidence=ROOT/'docs/tauri-evidence'
out=desktop/'deliverables'; out.mkdir(exist_ok=True)
exe=desktop/'target/release/afterimage-poc.exe'
assert exe.is_file(), 'Build Release first'
metadata=json.loads((evidence/'cargo-metadata.json').read_text(encoding='utf-8-sig'))
items={'AFTERIMAGE-PoC.exe':exe.read_bytes()}
items['README.txt']=('AFTERIMAGE Windows x64 PoC\n\n'
 'Extract the complete ZIP, then run AFTERIMAGE-PoC.exe.\n'
 'Requires an installed Microsoft Edge WebView2 Evergreen Runtime.\n'
 'Both HTML applications and their assets are embedded. No local server is needed.\n'
 'Browser saves do not migrate automatically. Use existing JSON import/export.\n'
 'This PoC has its own identity: app.afterimage.windows-poc.\n'
 'No installer, signing, updater or WebView2 offline installer is included.\n'
 'This is a packaging proof of concept, not a clinical device.\n').encode()
licenses=[]
for p in metadata['packages']:
 if not p['source']: continue
 folder=pathlib.Path(p['manifest_path']).parent
 names=[q for q in folder.iterdir() if q.is_file() and q.name.upper().startswith(('LICENSE','LICENCE','COPYING','NOTICE','COPYRIGHT'))]
 if p.get('license_file'):
  q=folder/p['license_file']
  if q.is_file() and q not in names:names.append(q)
 for q in names:items[f"licenses/{p['name']}-{p['version']}/{q.name}"]=q.read_bytes()
 licenses.append({'name':p['name'],'version':p['version'],'license':p['license'],'repository':p['repository'],'texts':[q.name for q in names]})
items['DEPENDENCIES.json']=json.dumps(licenses,indent=2).encode()
bundle=out/'AFTERIMAGE-PoC-windows-x64.zip'
with zipfile.ZipFile(bundle,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for name,data in sorted(items.items()):z.writestr(name,data)
def size(folder):return sum(p.stat().st_size for p in folder.rglob('*') if p.is_file())
report={'releaseExe':{'path':str(exe),'bytes':exe.stat().st_size,'sha256':hashlib.sha256(exe.read_bytes()).hexdigest()},
 'staticResources':{'path':str(ROOT/'source/release'),'bytes':size(ROOT/'source/release'),'embedded':True},
 'portablePackage':{'path':str(bundle),'bytes':bundle.stat().st_size,'unpackedBytes':sum(map(len,items.values())),'files':len(items),'sha256':hashlib.sha256(bundle.read_bytes()).hexdigest()},
 'debugBuildDirectory':{'path':str(desktop/'target/debug'),'bytes':size(desktop/'target/debug')},
 'rustTargetCache':{'path':str(desktop/'target'),'bytes':size(desktop/'target')},
 'cargoDownloadCache':{'path':str(desktop/'.cargo-home'),'bytes':size(desktop/'.cargo-home')},
 'freeDiskBytes':shutil.disk_usage(ROOT).free,'dependencies':len(licenses)}
(evidence/'package-size.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
