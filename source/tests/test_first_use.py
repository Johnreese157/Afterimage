import hashlib, json, subprocess, unittest
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]

class FirstUseContract(unittest.TestCase):
    def test_unchanged_legal_content(self):
        text=(ROOT/'optics-lab/src/disclaimer-data.js').read_text(encoding='utf-8')
        copy=json.loads(text.split('copy:',1)[1].rsplit('});',1)[0])
        expected=json.loads((ROOT/'source/tests/fixtures/disclaimer-sha256.json').read_text())
        self.assertEqual(set(copy),{'zh-CN','en','ja'})
        for lang,notice in copy.items():
            self.assertEqual(len(notice['paragraphs']),7)
            digest=hashlib.sha256(json.dumps(notice,ensure_ascii=False,sort_keys=True).encode()).hexdigest()
            self.assertEqual(digest,expected[lang])
        self.assertNotIn('disclaimerCopy',(ROOT/'source/src/credits.js').read_text(encoding='utf-8'))

    def test_shared_prepaint_source_and_fallback_are_identical(self):
        self.assertEqual((ROOT/'source/src/media/prepaint.js').read_bytes(),(ROOT/'optics-lab/src/prepaint.js').read_bytes())

    def test_native_preferences_commit_contract(self):
        subprocess.run(['node',str(ROOT/'source/tests/first-use-preferences.cjs')],check=True,timeout=30)

    def test_browser_first_use(self):
        # The unchanged verifier builds its isolated HTML before unittest.
        # Register this additional gate without replacing the original suite
        # inventory or its assertion counts / previously certified baseline.
        subprocess.run(['node',str(ROOT/'source/tests/browser.cjs'),'edge','--first-use'],cwd=ROOT/'source',check=True,timeout=180)

if __name__=='__main__':unittest.main()
