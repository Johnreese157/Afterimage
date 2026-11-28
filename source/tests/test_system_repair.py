"""Failure paths must preserve publications and original evidence."""
import hashlib
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import artifact_bootstrap
from build_publication import publication
from checkpoint_archive import candidates, archive_one, restore_one, protected
from artifact_evidence import checkpoint_finished


class PublicationTests(unittest.TestCase):
    def test_success_and_failed_preparation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);a=root/'a.html';b=root/'b.json';a.write_bytes(b'old')
            with self.assertRaises(ValueError):
                with publication(root) as tx:
                    tx.stage('candidate',b'new');raise ValueError('facts failure')
            self.assertEqual(a.read_bytes(),b'old');self.assertFalse(b.exists())
            with publication(root) as tx: tx.publish({a:b'new',b:b'manifest'})
            self.assertEqual((a.read_bytes(),b.read_bytes()),(b'new',b'manifest'))

    def test_replacement_failure_rolls_back_entire_set(self):
        import os
        replace=os.replace
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);a=root/'a';b=root/'b';a.write_bytes(b'old');b.write_bytes(b'old-b')
            def fail(source,target):
                if Path(source).parent.name=='new' and target==b: raise OSError('injected write failure')
                return replace(source,target)
            with self.assertRaises(OSError), publication(root) as tx, patch('build_publication.os.replace',fail):
                tx.publish({a:b'new',b:b'new-b'})
            self.assertEqual((a.read_bytes(),b.read_bytes()),(b'old',b'old-b'))

    def test_next_build_recovers_crash_and_rejects_foreign_paths(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);a=root/'a';a.write_bytes(b'new')
            with self.assertRaises(RuntimeError):
                with publication(root) as tx:
                    tx.stage('backup/0',b'old')
                    tx.stage('journal.json',json.dumps([dict(path='a',backup='backup/0',old=hashlib.sha256(b'old').hexdigest(),new=hashlib.sha256(b'new').hexdigest())]).encode())
                    raise RuntimeError('simulated process loss')
            with publication(root) as tx:
                self.assertEqual(a.read_bytes(),b'old')
                with self.assertRaises(ValueError): tx.publish({root.parent/'outside':b'bad'})

    def test_invalid_or_missing_independent_module_never_publishes(self):
        import build
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'source';source.mkdir()
            (source/'project.json').write_text(json.dumps({'entryFile':'test.html'}))
            release=source/'release';release.mkdir();(release/'test.html').write_bytes(b'old')
            with patch.object(build,'__file__',str(source/'build.py')),patch('sys.argv',['build.py','--sync-entry']):
                with self.assertRaises(FileNotFoundError): build.main()
                optics=root/'optics-lab/dist';optics.mkdir(parents=True)
                (optics/'manifest.json').write_text('{"sha256":"bad"}')
                (optics/'OPTICS-LAB.html').write_bytes(b'candidate')
                with self.assertRaises(ValueError): build.main()
            self.assertEqual((release/'test.html').read_bytes(),b'old')


class CheckpointArchiveTests(unittest.TestCase):
    def fixture(self,root,name,parent=None):
        d=root/'source/.verification-runs'/name;d.mkdir(parents=True)
        (d/'plan.json').write_text(json.dumps({'checkpoint':parent}))
        (d/'result.json').write_text('{"status":"FAILED"}')
        (d/'worktree').mkdir();(d/'worktree/evidence.txt').write_bytes(b'preserve evidence'*100)
        checkpoint_finished(d);return d

    def test_lossless_archive_restore_and_protected_chain(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);old=self.fixture(root,'old');self.fixture(root,'parent')
            self.fixture(root,'latest',{'kind':'development','run':'parent'})
            (old.parent/'latest.json').write_text('{"run":"latest"}')
            self.assertEqual([x['run'] for x in candidates(root)],['old'])
            with self.assertRaises(ValueError): archive_one(root,'parent')
            payload=(old/'worktree/evidence.txt').read_bytes()
            archive_one(root,'old')
            self.assertFalse((old/'worktree').exists());self.assertTrue((old/'result.json').exists())
            restore_one(root,'old');self.assertEqual((old/'worktree/evidence.txt').read_bytes(),payload)
            self.assertFalse((old/'archive.json').exists())

    def test_directory_archive_preserves_all_bytes_and_detects_tampering(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);old=self.fixture(root,'old');self.fixture(root,'latest')
            (old.parent/'latest.json').write_text('{"run":"latest"}')
            payload=(old/'worktree/evidence.txt').read_bytes()
            archive_one(root,'old','directory')
            self.assertFalse((old/'worktree').exists());self.assertFalse(list((root/'verification-archives').glob('*.zip')))
            cold=root/'verification-archives/old/worktree/evidence.txt'
            self.assertEqual(cold.read_bytes(),payload)
            cold.write_bytes(b'tampered')
            with self.assertRaises(ValueError): restore_one(root,'old')
            self.assertFalse((old/'worktree').exists())
            cold.write_bytes(payload);restore_one(root,'old')
            self.assertEqual((old/'worktree/evidence.txt').read_bytes(),payload)
            self.assertEqual(cold.read_bytes(),payload)
            with self.assertRaises(ValueError): archive_one(root,'latest','directory')

    def test_full_boundary_requires_evidence_validation_and_keeps_failed_latest(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);old=self.fixture(root,'old')
            full=self.fixture(root,'full',{'kind':'development','run':'old'})
            (full/'result.json').write_text('{"scope":"full","status":"PASSED"}')
            self.fixture(root,'latest',{'kind':'development','run':'full','sha256':'bound'})
            (old.parent/'latest.json').write_text('{"run":"latest"}')
            with patch('checkpoint_archive.development_checkpoint',side_effect=ValueError('invalid')):
                self.assertEqual(protected(old.parent),{'latest','full','old'})
            with patch('checkpoint_archive.development_checkpoint') as validate:
                self.assertEqual(protected(old.parent),{'latest','full'})
                validate.assert_called_once_with(root,{'kind':'development','run':'full','sha256':'bound'})

    def test_directory_cold_storage_obeys_capacity_and_refuses_existing_target(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);self.fixture(root,'old')
            with patch('checkpoint_archive.LIMIT',1):
                with self.assertRaises(RuntimeError): archive_one(root,'old','directory')
            self.assertTrue((root/'source/.verification-runs/old/worktree/evidence.txt').exists())
            (root/'verification-archives/old').mkdir()
            with self.assertRaises(ValueError): archive_one(root,'old','directory')


if __name__=='__main__': unittest.main()
