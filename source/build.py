from pathlib import Path
import json, hashlib, difflib, argparse, base64, re, subprocess, copy, shutil
import importlib.util
from audit_map import write_code_map
from current_facts import write_facts
from modules import module_names, module_contracts
from build_publication import publication

def shared_desktop(root):
    path=root.parent/'optics-lab/tools/build.py'
    spec=importlib.util.spec_from_file_location('afterimage_optics_builder',path)
    builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
    return builder.shared_preferences()
# 維護入口：來源模組 → 有邊界標記的單一 HTML → 差異檔與人工審計索引。
# 只用 Python 標準庫，不壓縮／剝除註解，讓發布檔也能直接人工閱讀。
def render_html(root, desktop_preferences=None):
    """Pure build, also used by packaging to detect edited-but-unbuilt sources."""
    names=module_names(root)
    identity=json.loads((root/'project.json').read_text(encoding='utf-8'))
    src=root/'src'
    script=''.join('// #region AUDIT:BUNDLE-'+n.upper()+' source/src/'+n+'.js\n'+(src/(n+'.js')).read_text(encoding='utf-8')+'// #endregion AUDIT:BUNDLE-'+n.upper()+'\n' for n in names)
    script='globalThis.LAB=globalThis.LAB||{};globalThis.LAB.identity=Object.freeze('+json.dumps(identity,separators=(',',':'))+');\n'+script
    html=(src/'shell.html').read_text(encoding='utf-8')
    # Explicit dependency token: self-contained source snapshots carry this
    # generated input. The CLI publishes it from the one maintained lab source.
    token='__LAB_DESKTOP_SCRIPT__'
    if token in html:
        if desktop_preferences is None:
            desktop_preferences=(src/'media/desktop-preferences.js').read_text(encoding='utf-8')
            canonical=root.parent/'optics-lab/src/desktop-preferences.js'
            if canonical.is_file() and shared_desktop(root)!=desktop_preferences:
                raise ValueError('Stale generated desktop preferences; rebuild main HTML')
        html=html.replace(token,'\n'+desktop_preferences)
    if '__AFTERIMAGE_PREPAINT__' in html:
        prepaint=root.parent/'optics-lab/src/prepaint.js'
        if not prepaint.is_file(): prepaint=src/'media/prepaint.js'
        html=html.replace('__AFTERIMAGE_PREPAINT__',prepaint.read_text(encoding='utf-8'))
    html=html.replace('__LAB_STYLE__','\n'+(src/'styles.css').read_text(encoding='utf-8')).replace('__LAB_SCRIPT__','\n'+script)
    manifest=json.dumps({'schema':1,'modules':module_contracts()},separators=(',',':'))
    html=html.replace('__LAB_MODULE_MANIFEST__',manifest)
    html=html.replace('__LAB_DISPLAY_VERSION__',identity['displayVersion']).replace('__LAB_ENTRY_VERSION__',identity['entryVersion'])
    # Authored dialogue is data, embedded once for offline file:// use. Escaping
    # '<' also prevents an authored '</script>' from ending the bundle.
    token='__GARDEN_DIALOGUE_JSON__'
    if token in html:
        dialogue=json.loads((src/'media/garden/dialogue-v1.json').read_text(encoding='utf-8-sig'))
        html=html.replace(token,json.dumps(dialogue,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c'))
    token='__GARDEN_TRANSLATIONS_JSON__'
    if token in html:
        translations={lang:json.loads((src/'media/garden'/('dialogue-'+lang+'-v1.json')).read_text(encoding='utf-8')) for lang in ('en','ja')}
        stories={}
        for lang,catalog in translations.items():
            # A revised Chinese edition must not shift untranslated line indices
            # or speakers. Each catalog is checked against its own source edition.
            base=dialogue if dialogue['contentVersion']==catalog.get('contentVersion') else None
            if base is None:
                raise ValueError('Unknown garden translation edition: '+lang)
            if set(catalog['nodes'])!={n['id'] for n in base['nodes']} or set(catalog['topics'])!={t['id'] for t in base['topics']}:
                raise ValueError('Incomplete garden translation: '+lang)
            if base.get('character')=='iris' and catalog.get('sourceSha256')!=hashlib.sha256((src/'media/garden/dialogue-v1.json').read_bytes()).hexdigest():
                raise ValueError('Stale garden translation source: '+lang)
            story=copy.deepcopy(base)
            story['language']=lang
            for n in story['nodes']:
                local=catalog['nodes'][n['id']]
                if base.get('character')=='iris':
                    if not isinstance(local.get('title'),str) or not local['title'].strip():
                        raise ValueError('Invalid garden node title translation: '+lang+'/'+n['id'])
                    n['title']=local['title']
                if len(local['lines'])!=len(n['lines']) or set(local.get('choices',{}))!={c['id'] for c in n.get('choices',[])} or not all(isinstance(v,str) and v.strip() for v in [*local['lines'],*local.get('choices',{}).values()]):
                    raise ValueError('Invalid garden translation: '+lang+'/'+n['id'])
                for line,text in zip(n['lines'],local['lines']): line['text']=text
                for choice in n.get('choices',[]): choice['label']=local['choices'][choice['id']]
            for topic in story['topics']:
                for key in ('title','group'):
                    text=catalog['topics'][topic['id']].get(key)
                    if not isinstance(text,str) or not text.strip():
                        raise ValueError('Invalid garden topic translation: '+lang+'/'+topic['id'])
                    topic[key]=text
            if base.get('character')=='iris':
                for act in story['flow']['acts']:
                    act['title']=catalog['topics'][act['entry']]['title']
            stories[lang]=story
        html=html.replace(token,json.dumps(stories,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c'))
    # Keep editable PNG originals in the source tree; the delivered HTML remains
    # self-contained. Embed before computing CSP hashes, without recompression.
    for name in ('sunlit_greenhouse', *(f'iris_cg0{i}' for i in range(1,8))):
        token='__GARDEN_IMAGE_'+name.upper()+'__'
        if token not in html:
            continue
        image=(src/'media/garden'/(name+'.png')).read_bytes()
        if not image.startswith(b'\x89PNG\r\n\x1a\n') or len(image)>6000000 or html.count(token)!=1:
            raise ValueError('Invalid or unused garden image: '+name)
        html=html.replace(token,'data:image/png;base64,'+base64.b64encode(image).decode('ascii'))
    hashes=[]
    for attrs,text in re.findall(r'<script\b([^>]*)>(.*?)</script\s*>',html,re.S|re.I):
        if re.search(r'\bsrc\s*=',attrs,re.I):raise ValueError('Offline release cannot contain external scripts')
        if re.search(r'type\s*=\s*[\"\x27]application/(?:ld\+)?json',attrs,re.I):continue
        hashes.append("'sha256-"+base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii')+"'")
    return html.replace('__LAB_SCRIPT_HASHES__',' '.join(hashes))

def main():
    parser=argparse.ArgumentParser(description='Build the offline single-file application.')
    parser.add_argument('--sync-entry',action='store_true',help='Also update the HTML entry one directory above the source project.')
    args=parser.parse_args()
    root=Path(__file__).resolve().parent
    with publication(root.parent) as transaction:
        identity=json.loads((root/'project.json').read_text(encoding='utf-8'))
        entry=identity['entryFile']
        if Path(entry).name!=entry or not entry.endswith('.html'):
            raise ValueError('Invalid publication entry name')
        path=root/'release'/entry
        independent=root.parent/'optics-lab/dist'
        # Required independent module is validated before any live output changes.
        index=json.loads((independent/'manifest.json').read_text(encoding='utf-8'))
        payload=(independent/'OPTICS-LAB.html').read_bytes()
        if hashlib.sha256(payload).hexdigest()!=index['sha256']:
            raise ValueError('Independent optics artifact differs from its manifest')
        desktop_preferences=shared_desktop(root)
        html=render_html(root,desktop_preferences)
        encoded=html.encode('utf-8')
        candidate=transaction.stage(entry,encoded)
        outputs={path:encoded, root/'src/media/prepaint.js':(root.parent/'optics-lab/src/prepaint.js').read_bytes(), root/'src/media/desktop-preferences.js':desktop_preferences.encode('utf-8'), root/'release/optics-lab/dist/OPTICS-LAB.html':payload,
                 root/'release/optics-lab/dist/manifest.json':(independent/'manifest.json').read_bytes()}
        if args.sync_entry: outputs[root.parent/entry]=encoded
        base=(root/'baseline/LE-9000-LAB-v0.6.0.html').read_text(encoding='utf-8')
        outputs[root/'changes-v060-v100.patch']=''.join(difflib.unified_diff(base.splitlines(True),html.splitlines(True),fromfile='v0.6.0.html',tofile='v'+identity['entryVersion']+'.html')).encode('utf-8')
        facts=json.loads(subprocess.check_output(['node','facts.cjs',str(candidate)],cwd=root,text=True,encoding='utf-8'))
        facts['releaseSha256']=hashlib.sha256(encoded).hexdigest()
        write_facts(root,facts,args.sync_entry,outputs)
        write_code_map(root,candidate,args.sync_entry,outputs)
        transaction.publish(outputs)
    print(json.dumps({'file':str(path),'bytes':path.stat().st_size,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}))

if __name__=='__main__': main()
