"""Source inventory checks do not build a release or create a delivery ZIP."""
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from package import source_snapshot_files, optics_files
from verification import source_hashes

class SnapshotInputsTests(unittest.TestCase):
    def test_all_builder_and_native_inputs_are_retained(self):
        paths={p.relative_to(ROOT.parent).as_posix() for p in source_snapshot_files(ROOT)}
        self.assertTrue({'source/'+p for p in source_hashes(ROOT)} <= paths)
        manifest=json.loads((ROOT.parent/'optics-lab/dist/manifest.json').read_text(encoding='utf-8'))
        self.assertTrue({'optics-lab/'+p for p in manifest['inputs']} <= paths)
        for p in ['source/modules.py','source/tests/artifact_bootstrap.py','desktop/build.py',
                  'desktop/src-tauri/src/main.rs','desktop/src-tauri/Cargo.lock',
                  'desktop/src-tauri/vendor/tauri-api.js']:
            self.assertIn(p,paths)
        self.assertEqual(len(paths),len(source_snapshot_files(ROOT)))
        self.assertFalse(any('/target/' in p or '/.cargo-home/' in p or '/__pycache__/' in p for p in paths))

    def test_missing_declared_asset_is_rejected(self):
        original=Path.is_file
        target=ROOT.parent/'optics-lab/vendor/three-runtime.js'
        with patch.object(Path,'is_file',lambda p:False if p==target else original(p)):
            with self.assertRaisesRegex(ValueError,'Missing optics input'):
                optics_files(ROOT)

    def test_manifest_cannot_escape_its_module(self):
        original=Path.read_text
        target=ROOT.parent/'optics-lab/dist/manifest.json'
        for bad in ['../outside.js','/outside.js','C:/outside.js','..\\outside.js']:
            with self.subTest(path=bad),patch.object(Path,'read_text',lambda p,*a,**kw:json.dumps({'inputs':{bad:'unused'}}) if p==target else original(p,*a,**kw)):
                with self.assertRaisesRegex(ValueError,'Unsafe optics input'):
                    optics_files(ROOT)

if __name__=='__main__': unittest.main()
