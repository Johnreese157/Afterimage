"""Separate Phase II test package, gated by current regression/native evidence."""
import argparse, hashlib, json, os, pathlib, subprocess, sys, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'source'))
from verification import collect, sha
from package import check_optics

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--evidence',type=pathlib.Path,required=True);parser.add_argument('--output',type=pathlib.Path,required=True);args=parser.parse_args()
    evidence=args.evidence.resolve();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    main=ROOT/'source/release/FE-100-LAB-v1.0.0.html';optics=ROOT/'optics-lab/dist/OPTICS-LAB.html';exe=ROOT/'desktop/target/release/afterimage-poc.exe'
    hashes={'main':sha(main),'optical':sha(optics),'exe':sha(exe)}
    regression=collect(ROOT/'source',hashes['main'])
    assert len(regression)==74 and all(r['status']=='passed' for r in regression.values()),'Incomplete current formal regression'
    check_optics(ROOT/'source')
    names=['native-close-busy','native-lifecycle','native-sections','native-display','native-audio','native-transactions','native-files','edge-journey','native-journey','native-preferences-matrix','native-resources']
    certificates={}
    for name in names:
        file=evidence/(name+'.json');r=json.loads(file.read_text(encoding='utf-8'))
        assert not r.get('failure') and not r.get('error') and not r.get('errors'),name
        assert r.get('passed',True) and r.get('checks',r.get('cases')),name
        provenance=r['cleanup']['provenance']
        for key in ('main','optical'):assert provenance[key]==hashes[key],name+' stale '+key
        if name.startswith('native-'):assert provenance['exe']==hashes['exe'],name+' stale EXE'
        certificates[name]=sha(file)
    for kind in ('edge','native'):
        file=evidence/'evidence'/(kind+'-main-operations.json');r=json.loads(file.read_text(encoding='utf-8'))
        assert not r.get('failure') and not r.get('errors') and len(r['checks'])==3 and all(c['passed'] for c in r['checks'])
        assert r['cleanup']['provenance']['main']==hashes['main']
        if kind=='native':assert r['cleanup']['provenance']['exe']==hashes['exe']
        certificates[kind+'-main-operations']=sha(file)
    metadata=json.loads(subprocess.check_output(['cargo','metadata','--locked','--offline','--filter-platform','x86_64-pc-windows-msvc','--format-version','1','--manifest-path',str(ROOT/'desktop/src-tauri/Cargo.toml')],env=os.environ))
    items={'AFTERIMAGE-PhaseII-Rev2.exe':exe.read_bytes()};dependencies=[]
    for p in metadata['packages']:
        if not p['source']:continue
        folder=pathlib.Path(p['manifest_path']).parent
        texts=[q for q in folder.iterdir() if q.is_file() and q.name.upper().startswith(('LICENSE','LICENCE','COPYING','NOTICE','COPYRIGHT'))]
        if p.get('license_file') and (folder/p['license_file']).is_file() and folder/p['license_file'] not in texts:texts.append(folder/p['license_file'])
        for q in texts:items[f"licenses/{p['name']}-{p['version']}/{q.name}"]=q.read_bytes()
        dependencies.append({k:p.get(k) for k in ('name','version','license','repository')})
    for name in ('LICENSE-MIT','LICENSE-APACHE-2.0','manifest.json'):items['licenses/tauri-api/'+name]=(ROOT/'desktop/src-tauri/vendor'/name).read_bytes()
    for q in (ROOT/'optics-lab/vendor').rglob('*'):
        if q.is_file() and any(s in q.name.lower() for s in ('license','notice')):items['licenses/optics/'+str(q.relative_to(ROOT/'optics-lab/vendor')).replace('\\','/')]=q.read_bytes()
    items['DEPENDENCIES.json']=json.dumps(dependencies,indent=2).encode()
    items['README.txt']=('AFTERIMAGE Phase II Rev.2 - Windows x64 TEST BUILD\n\nExtract the complete ZIP and run AFTERIMAGE-PhaseII-Rev2.exe.\nRequires the Microsoft Edge WebView2 Evergreen Runtime already installed.\nBoth independent HTML applications/assets are embedded; no local server.\nIdentity remains app.afterimage.windows-poc. This test build shares the PoC data container when launched normally; back up existing data using JSON export first. Automated tests use isolated profiles.\nBrowser data does not automatically migrate. Business save schemas are unchanged.\nDisplay: Windowed/Maximized/Fullscreen, logical client size clamped to the live work area. Does not change Windows resolution.\nAudio preferences are implemented; no production BGM track is supplied.\nManual DPI/multi-monitor/file-dialog acceptance remains listed in the report.\nUnsigned portable test build; no installer/updater/offline WebView2 installer/Steamworks/Cloud/Achievements. NOT Steam release certification.\n').encode()
    identity={'hashes':hashes,'certificates':certificates,'gitRevision':subprocess.check_output(['git','-c','safe.directory='+ROOT.as_posix(),'rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'manualAcceptance':'PENDING - see Phase II report','regressionGroups':74,'opticalNumeric':53,'opticalBrowser':42}
    items['BUILD-IDENTITY.json']=json.dumps(identity,indent=2).encode()
    bundle=out/'AFTERIMAGE-PhaseII-Rev2-windows-x64.zip'
    with zipfile.ZipFile(bundle,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,data in sorted(items.items()):
            info=zipfile.ZipInfo(name,(2026,11,12,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;z.writestr(info,data)
    (out/'AFTERIMAGE-PhaseII-Rev2.exe').write_bytes(exe.read_bytes())
    standalone=out/'standalone-html';(standalone/'optics-lab/dist').mkdir(parents=True,exist_ok=True)
    (standalone/main.name).write_bytes(main.read_bytes());(standalone/'optics-lab/dist/OPTICS-LAB.html').write_bytes(optics.read_bytes())
    report={**identity,'products':[{ 'path':str(p),'bytes':p.stat().st_size,'sha256':sha(p)} for p in (out/'AFTERIMAGE-PhaseII-Rev2.exe',bundle,standalone/main.name,standalone/'optics-lab/dist/OPTICS-LAB.html')],'zipFiles':len(items),'unpackedBytes':sum(map(len,items.values()))}
    (evidence/'phase2-package.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
