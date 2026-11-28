"""Negative checks for assembly contracts; no release files are written."""
import copy
import hashlib
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from modules import MODULES, module_contracts, module_names, validate_module_contracts, validate_source_dependencies


class ModuleContracts(unittest.TestCase):
    def test_source_loader_materialises_media_without_writing_release(self):
        release=ROOT/'release/FE-100-LAB-v1.0.0.html'
        before=hashlib.sha256(release.read_bytes()).hexdigest()
        script="const assert=require('node:assert/strict');const {LAB}=require('./tests/core-boundaries.cjs').loadSources();assert.ok(LAB.garden);assert.ok(LAB.learning);assert.ok(LAB.session);"
        subprocess.run(['node','-e',script],cwd=ROOT,check=True,timeout=60,capture_output=True)
        self.assertEqual(hashlib.sha256(release.read_bytes()).hexdigest(),before)

    def test_current_inventory_and_order(self):
        self.assertEqual(module_names(ROOT), MODULES)
        self.assertEqual(validate_module_contracts(), MODULES)

    def test_eager_dependency_cannot_be_loaded_late(self):
        names = list(MODULES)
        names.remove('state-access')
        names.append('state-access')
        with self.assertRaisesRegex(ValueError, 'Initialization order'):
            validate_module_contracts(names)

    def test_duplicate_module_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'Duplicate runtime module'):
            validate_module_contracts(MODULES + ('engine',))

    def test_undeclared_module_is_rejected(self):
        records = copy.deepcopy(module_contracts())
        records[0]['calls'] = ('nonexistent',)
        with self.assertRaisesRegex(ValueError, 'Invalid dependency'):
            validate_module_contracts(contracts=records)
        records = copy.deepcopy(module_contracts())
        save = next(row for row in records if row['name'] == 'save-manager')
        save['calls'] = tuple(name for name in save['calls'] if name != 'storage')
        with self.assertRaisesRegex(ValueError, 'save-manager -> storage'):
            validate_source_dependencies(ROOT, records)

    def test_foreign_or_bootstrap_export_is_rejected(self):
        for export in ['engine', 'identity']:
            records = copy.deepcopy(module_contracts())
            records[0]['exports'] = (export,)
            with self.assertRaisesRegex(ValueError, 'Duplicate or reserved LAB export'):
                validate_module_contracts(contracts=records)

    def test_incomplete_contract_inventory_is_rejected(self):
        with self.assertRaisesRegex(ValueError, 'contract inventory mismatch'):
            validate_module_contracts(contracts=module_contracts()[:-1])

    def test_eager_dependencies_must_also_be_declared_calls(self):
        records = copy.deepcopy(module_contracts())
        target = next(row for row in records if row['name'] == 'engine')
        target['calls'] = tuple(name for name in target['calls'] if name != 'state-access')
        with self.assertRaisesRegex(ValueError, 'Undeclared initialization dependency'):
            validate_module_contracts(contracts=records)

    def test_composition_roots_require_their_live_services(self):
        by_name = {row['name']: row for row in module_contracts()}
        for module, dependency in [('app', 'workspace'), ('app', 'lcd-view'),
                                   ('app-shell', 'app'), ('app-shell', 'storage'),
                                   ('locale-ui', 'locale')]:
            self.assertIn(dependency, by_name[module]['initialize'])
            names = list(MODULES)
            names.remove(module)
            names.insert(names.index(dependency), module)
            with self.assertRaisesRegex(ValueError, 'Initialization order'):
                validate_module_contracts(names)

    def test_deferred_cycles_are_not_mistaken_for_init_cycles(self):
        by_name = {row['name']: row for row in module_contracts()}
        self.assertIn('tracing', by_name['engine']['calls'])
        self.assertIn('engine', by_name['tracing']['calls'])
        self.assertNotIn('engine', by_name['tracing']['initialize'])
        self.assertEqual(validate_module_contracts(), MODULES)


if __name__ == '__main__':
    unittest.main()
