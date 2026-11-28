"""Import the supplied Chinese manuscript as data, never execute its scripts.

The checked-in manuscript is the authority for words and routes. Staging is
maintained separately, since the editor's old span numbers may precede edits.
"""
from html.parser import HTMLParser
from pathlib import Path
import argparse
import hashlib
import json

ROOT = Path(__file__).resolve().parent
MEDIA = ROOT / 'src/media/garden'
MANUSCRIPT = MEDIA / 'manuscripts/iris-zh-20261110-repaired.html'


class Element:
    def __init__(self, tag='', attrs=()):
        self.tag, self.attrs, self.children = tag, dict(attrs), []

    def text(self):
        return ''.join(c.text() if isinstance(c, Element) else c for c in self.children)

    def find(self, tag=None, cls=None):
        result = []
        for c in self.children:
            if not isinstance(c, Element):
                continue
            if (tag is None or c.tag == tag) and (cls is None or cls in c.attrs.get('class', '').split()):
                result.append(c)
            result.extend(c.find(tag, cls))
        return result


class Document(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.root = Element()
        self.stack = [self.root]
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        child = Element(tag, attrs)
        self.stack[-1].children.append(child)
        if tag not in ('area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'):
            self.stack.append(child)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag:
                del self.stack[i:]
                break

    def handle_data(self, text):
        self.stack[-1].children.append(text)


def extract(path=MANUSCRIPT):
    raw = path.read_bytes()
    doc = Document(raw.decode('utf-8-sig')).root
    scripts = {s.attrs.get('id'): s.text() for s in doc.find('script')}
    flow = json.loads(scripts['iris-story-data'])
    stage = json.loads(scripts['iris-stage-data'])
    nodes = []
    for article in doc.find('article', 'node'):
        node = {'id': article.attrs['id'], 'title': article.find('h3')[0].text(), 'lines': []}
        for line in article.find('div', 'line'):
            speaker = 'narrator' if 'narrator' in line.attrs['class'].split() else 'iris'
            node['lines'].append({'speaker': speaker, 'text': line.find('p')[0].text(), 'expression': ''})
        choices = article.find('a', 'choice')
        if choices:
            node['choices'] = [{'id': c.attrs.get('data-choice-id', chr(65+i)), 'label': c.find('span', 'choice-label')[0].text(), 'next': c.attrs['data-to'],
                                **({'action': c.attrs['data-action']} if 'data-action' in c.attrs else {})} for i, c in enumerate(choices)]
        else:
            footer = article.find('footer')[0]
            key = 'end' if 'data-end' in footer.attrs else 'next'
            node[key] = footer.attrs['data-'+key]
        nodes.append(node)
    version = json.loads(scripts['ge-meta'])['scriptRevision'] if 'iris-checkpoint-upgrade' in scripts else '2.0.1-zh-20261110'
    story = {'schemaVersion': 1, 'storyId': 'le9000_garden_iris', 'contentVersion': version,
             'language': 'zh-CN', 'character': 'iris', 'entry': {'first': flow['start'], 'return': flow['start']},
             'topics': [{'id': a['entry'], 'title': a['title'], 'group': '来访回看', 'startNode': a['entry']} for a in flow['acts']],
             'flow': flow, 'nodes': nodes}
    for key in ['TOPIC_HUB', 'L_OPEN', 'REST_AFTER', 'EXIT']:
        n = next(n for n in nodes if n['id'] == key)
        story['topics'].append({'id': key, 'title': n['title'], 'group': '独立回看', 'startNode': key})
    if 'iris-checkpoint-upgrade' in scripts:
        story['checkpointUpgrade'] = json.loads(scripts['iris-checkpoint-upgrade'])
    return story, stage, hashlib.sha256(raw).hexdigest()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--write', action='store_true', help='Import words/routes; preserve reviewed staging only when the text has not changed.')
    args = parser.parse_args()
    story, stage, digest = extract()
    path = MEDIA / 'dialogue-v1.json'
    if not args.write:
        current = json.loads(path.read_text(encoding='utf-8'))
        current.pop('staging', None)
        if current != story:
            raise SystemExit('Chinese manuscript differs from shipped story')
    else:
        if path.exists():
            previous = json.loads(path.read_text(encoding='utf-8'))
            staging = previous.pop('staging', None)
            if staging:
                if previous != story:
                    raise SystemExit('Review changed text and its staging before replacing the current edition')
                story['staging'] = staging
        path.write_text(json.dumps(story, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
        (MEDIA / 'iris-author-staging.json').write_text(json.dumps(stage, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({'sourceSha256': digest, 'nodes': len(story['nodes']), 'lines': sum(len(n['lines']) for n in story['nodes']),
                      'choices': sum(len(n.get('choices', [])) for n in story['nodes'])}))


if __name__ == '__main__':
    main()
