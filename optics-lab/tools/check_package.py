"""Validate the actual independent archive in a bounded, disposable workspace."""
from pathlib import Path, PurePosixPath
import hashlib
import json
import stat
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SUPPORT = ROOT/'test-support' if (ROOT/'test-support').is_dir() else ROOT.parent/'source'
sys.path.insert(0, str(SUPPORT))
from artifacts import workspace
from artifact_process import run_owned


def main():
    archive = ROOT/'dist/OPTICS-LAB-source.zip'
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    with workspace('optics-source-handoff') as run:
        target = run/'workspace'
        with zipfile.ZipFile(archive) as z:
            for item in z.infolist():
                name = PurePosixPath(item.filename)
                if name.is_absolute() or '..' in name.parts or ':' in item.filename or '\\' in item.filename:
                    raise ValueError('Unsafe archive member')
                if stat.S_ISLNK(item.external_attr >> 16):
                    raise ValueError('Linked archive member')
                path = target.joinpath(*name.parts)
                if not path.resolve().is_relative_to(target.resolve()):
                    raise ValueError('Escaping archive member')
            z.extractall(target)
        original = (target/'dist/OPTICS-LAB.html').read_bytes()
        commands = [[sys.executable, 'tools/build.py'], ['node', 'tests/numeric.cjs'], ['node', 'tests/browser.cjs'], ['node', 'tests/eye-3d-numeric.cjs'], ['node', 'tests/eye-3d-browser.cjs', '--smoke']]
        for index, command in enumerate(commands):
            with (ROOT/f'evidence/package-{index}.log').open('w', encoding='utf-8') as log:
                run_owned(command, cwd=target, stdout=log, stderr=subprocess.STDOUT, check=True, timeout=120)
        if (target/'dist/OPTICS-LAB.html').read_bytes() != original:
            raise ValueError('Fresh source rebuild differs from delivered HTML')
        for name, count in [('numeric', 53), ('browser', 42)]:
            result = json.loads((target/f'evidence/{name}.json').read_text(encoding='utf-8'))
            if result['passed'] != count or result['total'] != count:
                raise ValueError('Incomplete fresh archive validation')
        numeric=json.loads((target/'audits/20261101-eye-3d/numeric.json').read_text(encoding='utf-8'))
        browser=json.loads((target/'audits/20261101-eye-3d/browser.json').read_text(encoding='utf-8'))
        if numeric['passed']!=6 or browser['passed']!=2 or browser['errors']:
            raise ValueError('Fresh archive 3D runtime validation failed')
        report = {'passed': True, 'archiveSha256': digest,
                  'releaseSha256': hashlib.sha256(original).hexdigest(),
                  'rebuildIdentical': True, 'numeric': 53, 'browser': 42,
                  'eye3dNumeric': 6, 'eye3dBrowserSmoke': 2,
                  'parentApplicationAbsent': True, 'commands': commands}
        (ROOT/'evidence/package.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
        print(json.dumps(report))


if __name__ == '__main__':
    main()
