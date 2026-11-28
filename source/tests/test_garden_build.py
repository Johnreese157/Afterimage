"""Translation editions remain strict when languages are updated separately."""
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import render_html


class GardenBuildTests(unittest.TestCase):
    def rejects(self, mutate, error, language):
        read = Path.read_text

        def altered(path, *args, **kwargs):
            text = read(path, *args, **kwargs)
            if path.name == f'dialogue-{language}-v1.json':
                catalog = json.loads(text)
                mutate(catalog)
                return json.dumps(catalog)
            return text

        with patch.object(Path, 'read_text', altered), self.assertRaisesRegex(ValueError, error):
            render_html(ROOT)

    def test_unknown_edition_is_rejected(self):
        from import_iris_garden import extract
        current = json.loads((ROOT/'src/media/garden/dialogue-v1.json').read_text(encoding='utf-8'))
        current.pop('staging')
        self.assertEqual(current, extract()[0], 'Every Chinese line, choice and conditional route matches the supplied manuscript')
        for language in ['en', 'ja']:
            with self.subTest(language=language):
                self.rejects(lambda c: c.update(contentVersion='missing'), 'Unknown garden translation edition', language)

    def test_checkpoint_source_matches_immutable_manuscript(self):
        from import_iris_garden import extract
        old, _, _ = extract(ROOT/'src/media/garden/manuscripts/iris-zh-20261110.html')
        current = json.loads((ROOT/'src/media/garden/dialogue-v1.json').read_text(encoding='utf-8'))
        source = current['checkpointUpgrade']['source']
        self.assertEqual(source['contentVersion'], old['contentVersion'])
        for key in ['entry', 'flow', 'topics']:
            self.assertEqual(source[key], old[key])
        for a, b in zip(source['nodes'], old['nodes'], strict=True):
            self.assertEqual(len(a['lines']), len(b['lines']))
            self.assertEqual({k: v for k, v in a.items() if k not in ['title', 'lines']},
                             {k: v for k, v in b.items() if k not in ['title', 'lines']})

    def test_wrong_edition_cannot_relabel_current_lines(self):
        for language in ['en', 'ja']:
            with self.subTest(language=language):
                for edition in ['1.2.1', '1.3.1']:
                    self.rejects(lambda c: c.update(contentVersion=edition), 'Unknown garden translation edition', language)
                # Even after removing the newly added branch, old sentence layouts
                # must still reject the current text rather than relabel it.
                def old_graph(c):
                    c.update(contentVersion='1.2.1')
                    del c['nodes']['T8_AUTHOR']
                    del c['nodes']['T8_A']['choices']
                self.rejects(old_graph, 'Unknown garden translation edition', language)

    def test_missing_lines_choices_and_topics_are_rejected(self):
        for language in ['en', 'ja']:
            for mutate in [lambda c: c['nodes']['ENTRY_FIRST']['lines'].pop(),
                           lambda c: c['nodes']['ENTRY_FIRST']['choices'].pop('A'),
                           lambda c: c['topics']['ENTRY_FIRST'].update(title='')]:
                with self.subTest(language=language, mutate=mutate):
                    self.rejects(mutate, 'Invalid garden', language)

    def test_iris_source_and_titles_are_required(self):
        for language in ['en', 'ja']:
            with self.subTest(language=language):
                for mutate in [lambda c: c.pop('sourceSha256'), lambda c: c.update(sourceSha256='0' * 64)]:
                    self.rejects(mutate, 'Stale garden translation source', language)
                self.rejects(lambda c: c['nodes']['ENTRY_FIRST'].update(title=''), 'Invalid garden node title', language)


if __name__ == '__main__':
    unittest.main()
