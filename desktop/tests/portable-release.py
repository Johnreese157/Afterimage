"""Verify all four delivered files and run the EXE with isolated user data."""
import hashlib
import json
import os
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'source'))
from artifacts import workspace
from artifact_process import run_owned
from verification import sha

bundle, identity_file, evidence = map(lambda p: Path(p).resolve(), sys.argv[1:4])
identity = json.loads(identity_file.read_text(encoding='utf-8'))
expected_zip = next(p['sha256'] for p in identity['products'] if p['path'].endswith('.zip'))
assert sha(bundle) == expected_zip, 'ZIP changed since packaging'
evidence.mkdir(parents=True, exist_ok=True)
checks = []
with workspace('afterimage-portable-release', reservation=1024**3) as run:
    destination = run / 'workspace' / 'portable'
    destination.mkdir()
    with zipfile.ZipFile(bundle) as archive:
        names = ['Afterimage.exe', 'README.txt', 'LICENSE.txt', 'THIRD_PARTY_NOTICES.txt']
        assert archive.namelist() == names == identity['zipFiles'], 'Unexpected portable payload'
        payload = archive.read('Afterimage.exe')
        assert hashlib.sha256(payload).hexdigest() == identity['hashes']['exe']
        exe = destination / 'Afterimage.exe'
        exe.write_bytes(payload)
        for name in names[1:]:
            data = archive.read(name)
            assert hashlib.sha256(data).hexdigest() == identity['documents'][name]
            (destination / name).write_bytes(data)
    env = {**os.environ, 'AFTERIMAGE_EVIDENCE': str(evidence), 'AFTERIMAGE_TEST_EXE': str(exe)}
    for test in ('sections', 'close-busy', 'music'):
        with (evidence / (test + '.log')).open('w', encoding='utf-8') as log:
            result = run_owned(['node', str(ROOT / f'desktop/tests/{test}.cjs'), 'native'],
                               cwd=destination, env=env, stdout=log, stderr=-2, timeout=360)
        assert result.returncode == 0, f'Portable {test} failed; see log'
        checks.append(test)
    assert sha(exe) == identity['hashes']['exe'] and sha(bundle) == expected_zip
# Only mark passed after owned extraction/profile cleanup has completed.
(evidence / 'portable-identity.json').write_text(json.dumps({
    'passed': True, 'checks': checks, 'zipSha256': expected_zip,
    'exeSha256': identity['hashes']['exe'], 'gitRevision': identity['gitRevision'],
    'profile': 'isolated', 'workingDirectory': 'unrelated managed extraction',
    'cleanup': 'completed',
}, indent=2), encoding='utf-8')
print('Portable release passed:', ', '.join(checks))
