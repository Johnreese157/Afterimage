"""Verify and execute the actual delivered ZIP in a managed extraction."""
import hashlib,json,os,pathlib,subprocess,sys,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'source'))
from artifacts import workspace
bundle=pathlib.Path(sys.argv[1]).resolve();evidence=pathlib.Path(sys.argv[2]).resolve();evidence.mkdir(parents=True,exist_ok=True)
with workspace('phase2-portable') as run:
    destination=run/'workspace'/'portable';destination.mkdir()
    with zipfile.ZipFile(bundle) as archive:
        for member in archive.infolist():
            if not (destination/member.filename).resolve().is_relative_to(destination.resolve()):raise ValueError('Unsafe ZIP member')
        archive.extractall(destination)
    identity=json.loads((destination/'BUILD-IDENTITY.json').read_text());exe=destination/'AFTERIMAGE-PhaseII-Rev2.exe'
    digest=hashlib.sha256(exe.read_bytes()).hexdigest();assert digest==identity['hashes']['exe']
    env={**os.environ,'AFTERIMAGE_EVIDENCE':str(evidence),'AFTERIMAGE_TEST_EXE':str(exe)}
    for test in ('sections','close-busy'):
        subprocess.run(['node',str(ROOT/f'desktop/tests/{test}.cjs'),'native'],env=env,cwd=destination,check=True)
    (evidence/'portable-identity.json').write_text(json.dumps({'zipSha256':hashlib.sha256(bundle.read_bytes()).hexdigest(),'exeSha256':digest,'passed':True},indent=2))
