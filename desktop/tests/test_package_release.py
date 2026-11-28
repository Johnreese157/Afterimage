"""Release wrapper gates: exact reviewed payload and no stale native proof."""
import importlib.util
import json
from pathlib import Path
import sys
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'source'))
from artifacts import workspace

spec = importlib.util.spec_from_file_location('release_package', ROOT / 'desktop/package-release.py')
package = importlib.util.module_from_spec(spec)
spec.loader.exec_module(package)


class ReleasePackageTests(unittest.TestCase):
    def test_payload_exact_and_named(self):
        with workspace('release-package-unit') as run:
            folder = run / 'workspace'
            exe = folder / 'input.exe'
            exe.write_bytes(b'MZ-test-executable-bytes')
            output = folder / 'output'
            output.mkdir()
            for name in package.DOCUMENTS:
                (output / name).write_text('Reviewed ' + name, encoding='utf-8')
            (output / 'personal-save.json').write_text('not distributed', encoding='utf-8')
            binary, bundle = package.write_payload(exe, output)
            self.assertEqual(binary.name, 'Afterimage.exe')
            self.assertEqual(binary.read_bytes(), exe.read_bytes())
            with zipfile.ZipFile(bundle) as archive:
                self.assertEqual(archive.namelist(), list(package.PAYLOAD_NAMES))
                self.assertEqual(archive.read('Afterimage.exe'), exe.read_bytes())
                for name in package.DOCUMENTS:
                    self.assertEqual(archive.read(name), (output / name).read_bytes())
            before = bundle.read_bytes()
            (output / 'README.txt').unlink()
            with self.assertRaises(FileNotFoundError):
                package.write_payload(exe, output)
            self.assertEqual(bundle.read_bytes(), before)

    def test_private_build_paths_cannot_enter_distribution(self):
        with workspace('release-privacy-unit') as run:
            output = run / 'workspace'
            exe = output / 'input.exe'
            for name in package.DOCUMENTS:
                (output / name).write_text('Reviewed ' + name, encoding='utf-8')
            for encoding in ('utf-8', 'utf-16le'):
                exe.write_bytes('MZ C:\\Users\\Build Tester\\project\\main.rs'.encode(encoding))
                with self.assertRaisesRegex(ValueError, 'Build-user path'):
                    package.write_payload(exe, output)
            exe.write_bytes(b'MZ /cargo/registry/library/src/lib.rs')
            (output / 'README.txt').write_bytes(b'-----BEGIN PRIVATE KEY-----')
            with self.assertRaisesRegex(ValueError, 'Private-key marker'):
                package.write_payload(exe, output)

    def test_certificate_rejects_failures_and_stale_binary(self):
        with workspace('release-certificate-unit') as run:
            file = run / 'workspace' / 'certificate.json'
            hashes = {'main': 'main', 'optical': 'optical', 'exe': 'exe'}
            report = {'passed': True, 'checks': [{'passed': True}],
                      'cleanup': {'provenance': hashes.copy()}}
            file.write_text(json.dumps(report), encoding='utf-8')
            self.assertEqual(package.certificate(file, hashes, True), package.sha(file))
            with self.assertRaises(ValueError):
                package.certificate(file, {**hashes, 'exe': 'new-exe'}, True)
            report['cleanup'] = [report['cleanup']]
            file.write_text(json.dumps(report), encoding='utf-8')
            self.assertEqual(package.certificate(file, hashes, True), package.sha(file))
            report['checks'][0]['passed'] = False
            file.write_text(json.dumps(report), encoding='utf-8')
            with self.assertRaises(ValueError):
                package.certificate(file, hashes, True)
            report['checks'] = []
            file.write_text(json.dumps(report), encoding='utf-8')
            with self.assertRaises(ValueError):
                package.certificate(file, hashes, True)


if __name__ == '__main__':
    unittest.main()
