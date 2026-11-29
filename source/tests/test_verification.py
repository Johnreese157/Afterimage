"""Evidence gates must reject stale, partial and failed audit results."""
import copy
import json
from pathlib import Path
import tempfile
import shutil
import sys
import artifact_bootstrap  # managed TEMP even for direct unittest execution
import unittest
from unittest.mock import patch
import verify
from verification import validate_report, collect
from build import render_html
from modules import MODULES

class EvidenceTests(unittest.TestCase):
    def setUp(self):
        self.report={'releaseSha256':'current','passed':2,'total':2,'checks':[{'passed':True},{'passed':True}]}
    def test_current(self):
        self.assertIsNone(validate_report(self.report,'sample',2,'current'))
    def test_stale(self):
        self.assertIsNotNone(validate_report(self.report,'sample',2,'changed'))
    def test_partial(self):
        self.report['checks'].pop()
        self.assertIsNotNone(validate_report(self.report,'sample',2,'current'))
    def test_failed_assertion(self):
        self.report['checks'][1]['passed']=False
        self.assertIsNotNone(validate_report(self.report,'sample',2,'current'))
    def test_totals(self):
        self.report['passed']=1
        self.assertIsNotNone(validate_report(self.report,'sample',2,'current'))
    def test_measurement_and_errors(self):
        for key,value in [('measurementOnly',True),('errors',['failure']),('error','failure')]:
            report=copy.deepcopy(self.report);report[key]=value
            self.assertIsNotNone(validate_report(report,'sample',2,'current'))
    def test_missing_feature_checks(self):
        self.assertIsNotNone(validate_report(self.report,'themes-browser',2,'current'))
    def test_invalid_and_missing_files(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'test-results').mkdir()
            (root/'test-results/regression.json').write_text('{invalid',encoding='utf-8')
            statuses=collect(root,'current')
            self.assertTrue(all(s['status']=='unverified' for s in statuses.values()))
    def test_build_detects_unbuilt_css(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'src').mkdir()
            (root/'project.json').write_text(json.dumps({'entryVersion':'0.7.0','displayVersion':'0.8.0'}),encoding='utf-8')
            (root/'baseline.json').write_text(json.dumps({'modules':['engine','app']}),encoding='utf-8')
            for name in MODULES:
                (root/'src'/f'{name}.js').write_text('// sample\n',encoding='utf-8')
            (root/'src/shell.html').write_text('<style>__LAB_STYLE__</style><script>__LAB_SCRIPT__</script>',encoding='utf-8')
            css=root/'src/styles.css';css.write_text('body{color:black}',encoding='utf-8')
            before=render_html(root)
            self.assertEqual(before,render_html(root),'Build must be deterministic')
            css.write_text('body{color:white}',encoding='utf-8')
            self.assertNotEqual(before,render_html(root),'Unbuilt CSS must invalidate the release')

    def test_verifier_bootstraps_missing_optical_outputs_without_native_build(self):
        """A clean source checkout must create prerequisites before verification."""
        with tempfile.TemporaryDirectory() as directory:
            repo=Path(directory); root=repo/'source'; root.mkdir()
            desktop=repo/'desktop'; desktop.mkdir()
            optics=repo/'optics-lab'; (optics/'tools').mkdir(parents=True)
            shutil.copyfile(Path(__file__).resolve().parents[2]/'desktop/build.py',desktop/'build.py')
            (desktop/'icon.py').write_text('def generate():\n    raise AssertionError("Native build forbidden in verification")\n',encoding='utf-8')
            (optics/'tools/build.py').write_text(
                'from pathlib import Path\np=Path("dist");p.mkdir()\n'
                '(p/"manifest.json").write_text("{}")\n(p/"OPTICS-LAB.html").write_text("optical")\n',encoding='utf-8')
            (root/'build.py').write_text(
                'from pathlib import Path\nimport sys\nassert "--sync-entry" in sys.argv\n'
                'assert Path("../optics-lab/dist/manifest.json").is_file()\n'
                'Path("release").mkdir()\nPath("release/main.html").write_text("main")\n'
                'Path("../main.html").write_text("main")\n',encoding='utf-8')
            (root/'project.json').write_text('{"entryFile":"main.html"}',encoding='utf-8')
            run=verify.run_owned
            def bounded_run(command,**kwargs):
                # Do not recursively run this test inside its miniature repository.
                if command[1:4]==['-m','unittest','discover']: return None
                return run(command,**kwargs)
            with patch.object(verify,'ROOT',root), patch.object(sys,'argv',['verify.py','--static-only']), \
                 patch.object(verify,'source_files',return_value=[]), patch.object(verify,'source_hashes',return_value={}), \
                 patch.object(verify,'archive_reports'), patch.object(verify,'run_owned',side_effect=bounded_run):
                verify.main()
            self.assertTrue((optics/'dist/manifest.json').is_file())
            self.assertEqual((optics/'dist/OPTICS-LAB.html').read_text(),'optical')
            self.assertEqual((repo/'main.html').read_bytes(),(root/'release/main.html').read_bytes())
            self.assertTrue(json.loads((root/'test-results/static-checks.json').read_text())['passed'])
            self.assertFalse((desktop/'target').exists())

if __name__=='__main__': unittest.main()
