"""Rebuild both standalone HTMLs from the actual complete Git source archive."""
import hashlib,json,pathlib,subprocess,sys,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'source'))
from artifacts import workspace
from artifact_process import run_owned
from verification import source_hashes
bundle=pathlib.Path(sys.argv[1]).resolve();evidence=pathlib.Path(sys.argv[2]).resolve()
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
expected={name:sha(ROOT/name) for name in ('source/release/FE-100-LAB-v1.0.0.html','optics-lab/dist/OPTICS-LAB.html')}
with workspace('phase2-source-roundtrip') as run:
    destination=run/'workspace'/'source';destination.mkdir()
    with zipfile.ZipFile(bundle) as archive:
        for member in archive.infolist():
            if not (destination/member.filename).resolve().is_relative_to(destination.resolve()):raise ValueError('Unsafe ZIP member')
        archive.extractall(destination)
    assert source_hashes(destination/'source')==source_hashes(ROOT/'source'),'Source archive input mismatch'
    with (evidence/'source-roundtrip.log').open('w',encoding='utf-8') as log:
        run_owned([sys.executable,'optics-lab/tools/build.py'],cwd=destination,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=180)
        run_owned([sys.executable,'build.py','--sync-entry'],cwd=destination/'source',stdout=log,stderr=subprocess.STDOUT,check=True,timeout=180)
    actual={name:sha(destination/name) for name in expected};assert actual==expected
    report={'passed':True,'archiveSha256':sha(bundle),'archiveBytes':bundle.stat().st_size,'rebuildHashes':actual,'sourceInputsMatch':True,'vendorIncluded':(destination/'optics-lab/vendor/three-runtime.js').is_file(),'artworkIncluded':(destination/'optics-lab/src/media').is_dir()}
    (evidence/'source-roundtrip.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report))
