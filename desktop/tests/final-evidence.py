"""Cross-check retained evidence against current files without rerunning suites."""
import hashlib,json,pathlib,shutil,sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'source'))
import verification
E=ROOT/'docs/tauri-evidence'
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
expected={
 'FE-100-LAB-v1.0.0.html':'5085fe15294e44962f6cea381e9ebc210da06b5ab467aa7752b59e7f2b8ab4f1',
 'optics-lab/dist/OPTICS-LAB.html':'e120459892e77a0c089b2c29cfb5379fefb40f07fc7f5f6dd4a11d80e792a317'}
actual={p:sha(ROOT/p) for p in expected};assert actual==expected,'Business HTML changed'
native={}
for name,total in [('native-acceptance',13),('portable-acceptance',15)]:
 report=json.loads((E/(name+'.json')).read_text(encoding='utf-8'))
 assert len(report['checks'])==total and all(c['passed'] for c in report['checks'])
 assert not report['errors'] and not report.get('failure') and not report.get('cleanupError')
 native[name]={'passed':total,'started':report['started'],'finished':report['finished']}
regression=verification.collect(ROOT/'source',actual['FE-100-LAB-v1.0.0.html'])
assert len(regression)==74 and all(r['status']=='passed' for r in regression.values())
size=json.loads((E/'package-size.json').read_text(encoding='utf-8'))
assert sha(pathlib.Path(size['releaseExe']['path']))==size['releaseExe']['sha256']
assert sha(pathlib.Path(size['portablePackage']['path']))==size['portablePackage']['sha256']
assert json.loads((E/'portable-acceptance.json').read_text(encoding='utf-8'))['exeSha256']==size['releaseExe']['sha256']
for key in ['debugBuildDirectory','rustTargetCache','cargoDownloadCache']:
 folder=pathlib.Path(size[key]['path']);size[key]['bytes']=sum(p.stat().st_size for p in folder.rglob('*') if p.is_file())
size['freeDiskBytes']=shutil.disk_usage(ROOT).free
(E/'package-size.json').write_text(json.dumps(size,indent=2),encoding='utf-8')
summary={'businessHtmlUnchanged':actual,'native':native,'regression':regression,
 'runtimeExeSha256':size['releaseExe']['sha256'],'portableZipSha256':size['portablePackage']['sha256'],
 'remainingManagedRuns':[p.name for p in (ROOT/'.artifacts/runs').iterdir() if p.is_dir()]}
(E/'final-evidence.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
print(json.dumps({'nativeChecks':native,'regressionGroups':len(regression),'managedRuns':summary['remainingManagedRuns']}))
