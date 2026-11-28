"""Chromium startup races must be handled without rerunning application tests."""
from pathlib import Path
import subprocess
import unittest


class BrowserHandshakeTests(unittest.TestCase):
    def test_port_publication_and_target_readiness(self):
        script = Path(__file__).with_name('browser-handshake-test.cjs')
        result = subprocess.run(
            ['node', str(script)], capture_output=True, text=True,
            encoding='utf-8', timeout=20, cwd=script.parent.parent,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn('Browser handshake checks: 5/5', result.stdout)
        self.assertIn('Browser readiness checks: 3/3', result.stdout)


if __name__ == '__main__':
    unittest.main()
