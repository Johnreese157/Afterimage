"""Extract the actual ZIP into an owned temporary folder and test its EXE."""
import hashlib,json,os,pathlib,subprocess,sys,zipfile
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'source'))
from artifacts import workspace
bundle=ROOT/'desktop/deliverables/AFTERIMAGE-PoC-windows-x64.zip'
with workspace('tauri-portable') as run:
 destination=run/'workspace'/'portable';destination.mkdir()
 with zipfile.ZipFile(bundle) as archive:
  for member in archive.infolist():
   if not (destination/member.filename).resolve().is_relative_to(destination.resolve()):raise ValueError('Unsafe ZIP member')
  archive.extractall(destination)
 exe=destination/'AFTERIMAGE-PoC.exe'
 expected=json.loads((ROOT/'docs/tauri-evidence/package-size.json').read_text(encoding='utf-8'))['releaseExe']['sha256']
 assert hashlib.sha256(exe.read_bytes()).hexdigest()==expected
 env={**os.environ,'AFTERIMAGE_EVIDENCE_NAME':'portable-acceptance'}
 subprocess.run(['node',str(ROOT/'desktop/tests/native-smoke.cjs'),str(exe)],env=env,cwd=destination,check=True)
