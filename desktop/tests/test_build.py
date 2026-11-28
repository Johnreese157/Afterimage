"""Build-mode boundaries. Never compile or package in these unit tests."""
import contextlib
import io
import json
from pathlib import Path
import subprocess
import sys
import unittest
from unittest.mock import patch, MagicMock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import build


class BuildModes(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.stack = contextlib.ExitStack()
        self.addCleanup(self.stack.close)
        self.stack.enter_context(patch.object(build.subprocess, 'run', side_effect=self.run_command))
        self.stack.enter_context(patch.object(build.shutil, 'disk_usage', return_value=MagicMock(free=20 * 1024**3)))
        self.icon = self.stack.enter_context(patch.object(build, 'generate'))
        self.reuse = self.stack.enter_context(patch.object(build, 'require_current_optics'))
        self.stack.enter_context(patch.object(Path, 'stat', return_value=MagicMock(st_size=3)))
        self.read = self.stack.enter_context(patch.object(Path, 'read_bytes', return_value=b'exe'))
        self.output = self.stack.enter_context(contextlib.redirect_stdout(io.StringIO()))

    def run_command(self, command, **kwargs):
        self.calls.append((command, kwargs))

    def test_default_is_debug_and_never_packages(self):
        build.main([])
        self.assertEqual(len(self.calls), 3)
        self.assertEqual(self.calls[0][0], [sys.executable, 'tools/build.py'])
        self.assertEqual(self.calls[1][0], [sys.executable, 'build.py', '--sync-entry'])
        self.assertEqual(self.calls[2][0][:3], ['cargo', 'build', '--locked'])
        self.assertNotIn('--release', self.calls[2][0])
        result = json.loads(self.output.getvalue())
        self.assertEqual(result['profile'], 'debug')
        self.assertNotIn('sha256', result)
        self.read.assert_not_called()

    def test_main_html_only_has_no_native_or_packaging_side_effects(self):
        build.main(['--html-only', '--frontend', 'main'])
        self.reuse.assert_called_once_with()
        self.assertEqual([c for c, _ in self.calls], [[sys.executable, 'build.py', '--sync-entry']])
        self.icon.assert_not_called()
        self.read.assert_not_called()

    def test_stale_reuse_stops_before_publication(self):
        self.reuse.side_effect = ValueError('stale')
        with self.assertRaisesRegex(ValueError, 'stale'):
            build.main(['--html-only', '--frontend', 'main'])
        self.assertEqual(self.calls, [])
        self.icon.assert_not_called()

    def test_explicit_release_and_offline_keep_existing_contract(self):
        build.main(['--release', '--offline'])
        command = self.calls[-1][0]
        self.assertIn('--release', command)
        self.assertIn('--offline', command)
        self.assertEqual(json.loads(self.output.getvalue())['sha256'], build.hashlib.sha256(b'exe').hexdigest())
        self.assertIn('--remap-path-prefix=', self.calls[-1][1]['env']['CARGO_ENCODED_RUSTFLAGS'])

    def test_release_remaps_paths_with_spaces_without_losing_caller_flags(self):
        env = {'CARGO_HOME': str(build.ROOT / 'cache with spaces'),
               'CARGO_ENCODED_RUSTFLAGS': '-C\x1fopt-level=2', 'RUSTFLAGS': '--ignored'}
        result = build.release_environment(env)
        flags = result['CARGO_ENCODED_RUSTFLAGS'].split('\x1f')
        self.assertEqual(flags[:2], ['-C', 'opt-level=2'])
        self.assertNotIn('--ignored', flags)
        self.assertIn('--remap-path-prefix=' + str(build.ROOT / 'cache with spaces') + '=/cargo', flags)
        self.assertIn('--remap-path-prefix=' + str(build.ROOT) + '=/afterimage', flags)
        self.assertEqual(env['CARGO_ENCODED_RUSTFLAGS'], '-C\x1fopt-level=2')
        self.assertNotIn('--ignored', build.release_environment({**env, 'CARGO_ENCODED_RUSTFLAGS': ''})['CARGO_ENCODED_RUSTFLAGS'])

    def test_failed_frontend_never_starts_cargo(self):
        def fail(command, **kwargs):
            self.calls.append((command, kwargs))
            raise subprocess.CalledProcessError(1, command)
        with patch.object(build.subprocess, 'run', side_effect=fail):
            with self.assertRaises(subprocess.CalledProcessError):
                build.main([])
        self.assertEqual(len(self.calls), 1)
        self.icon.assert_not_called()

    def test_html_only_does_not_require_native_disk_budget(self):
        with patch.object(build.shutil, 'disk_usage', return_value=MagicMock(free=0)):
            build.main(['--html-only'])
        self.assertEqual(len(self.calls), 2)
        self.icon.assert_not_called()

    def test_native_disk_failure_stops_before_writes(self):
        with patch.object(build.shutil, 'disk_usage', return_value=MagicMock(free=0)):
            with self.assertRaisesRegex(SystemExit, '12 GiB'):
                build.main([])
        self.assertEqual(self.calls, [])
        self.icon.assert_not_called()

    def test_html_only_cannot_silently_override_release(self):
        with contextlib.redirect_stderr(io.StringIO()), self.assertRaises(SystemExit) as error:
            build.main(['--html-only', '--release'])
        self.assertEqual(error.exception.code, 2)
        self.assertEqual(self.calls, [])


class OpticalReuse(unittest.TestCase):
    def test_reuse_requires_identical_current_builder_output(self):
        builder = MagicMock()
        builder.render.return_value = b'current'
        spec = MagicMock()
        with patch.object(build.importlib.util, 'spec_from_file_location', return_value=spec), \
             patch.object(build.importlib.util, 'module_from_spec', return_value=builder), \
             patch.object(Path, 'is_file', return_value=True), \
             patch.object(Path, 'read_bytes', return_value=b'current'):
            build.require_current_optics()
            with patch.object(Path, 'read_bytes', return_value=b'stale'):
                with self.assertRaisesRegex(ValueError, 'stale'):
                    build.require_current_optics()
            with patch.object(Path, 'is_file', return_value=False):
                with self.assertRaisesRegex(ValueError, 'missing'):
                    build.require_current_optics()


if __name__ == '__main__':
    unittest.main()
