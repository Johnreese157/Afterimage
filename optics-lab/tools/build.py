"""Independent offline builder; parent application is not an input."""
from pathlib import Path
import hashlib, json, re, base64
ROOT = Path(__file__).resolve().parents[1]
MODULES = ['domain','display-context','surface-math','eye-model','eye-refraction','lens','spectacle','optics','scene-office','scene-office-art','scene-office-depth','scene-environments','scene','files','render-light','render-cpu','render','locale','structural-copy','surface-copy','display-copy','eye-geometry','eye-view-data','eye-view-3d','lens-learning-copy','lens-learning','structural-experiments','learning-support','learning-copy','structural-learning-copy','learning-view','ui']

def music_inputs():
    registry=json.loads((ROOT/'data/music.json').read_text(encoding='utf-8'))
    paths=[]; ids=set(); sections=set()
    for track in registry['tracks']:
        if track['id'] in ids: raise ValueError('Duplicate music ID')
        ids.add(track['id'])
        if track.get('defaultSection'):
            if track['defaultSection'] in sections: raise ValueError('Duplicate default music section')
            sections.add(track['defaultSection'])
        for asset in track['sources']:
            p=ROOT/asset['file']
            if not p.resolve().is_relative_to((ROOT/'src/media/music').resolve()) or any(v.is_symlink() or v.is_junction() for v in (p,*p.parents) if v!=ROOT.parent): raise ValueError('Invalid music resource path')
            if hashlib.sha256(p.read_bytes()).hexdigest()!=asset['sha256']: raise ValueError('Music hash mismatch: '+p.name)
            paths.append(p)
    if sections!={'menu-page','simulations-page','optical','garden-page'}: raise ValueError('Incomplete music section defaults')
    return paths

def shared_preferences():
    # One maintained registry/controller, embedded in each independently movable HTML.
    music_inputs()
    registry=json.loads((ROOT/'data/music.json').read_text(encoding='utf-8'))
    for track in registry['tracks']:
        for asset in track['sources']:
            asset['url']='data:'+asset['mime']+';base64,'+base64.b64encode((ROOT/asset['file']).read_bytes()).decode('ascii')
    return 'globalThis.AfterimageMusicRegistry='+json.dumps(registry,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c')+';\n'+(ROOT/'src/music-player.js').read_text(encoding='utf-8')+'\n'+(ROOT/'src/disclaimer-data.js').read_text(encoding='utf-8')+'\n'+(ROOT/'src/first-use.js').read_text(encoding='utf-8')+'\n'+(ROOT/'src/desktop-preferences.js').read_text(encoding='utf-8')

def vendor_inputs():
    directory=ROOT/'vendor'
    manifest=json.loads((directory/'manifest.json').read_text(encoding='utf-8'))
    paths=[directory/'manifest.json']
    for name,digest in manifest['inputs'].items():
        p=directory/name
        if not p.resolve().is_relative_to(directory.resolve()) or any(v.is_symlink() or v.is_junction() for v in (p,*p.parents) if v!=ROOT.parent): raise ValueError('Invalid vendor path')
        if hashlib.sha256(p.read_bytes()).hexdigest()!=digest: raise ValueError('Vendor hash mismatch: '+name)
        paths.append(p)
    return paths

def media_inputs():
    paths=[]
    for metadata in ('office-art','night-road'):
        asset=json.loads((ROOT/f'data/{metadata}.json').read_text(encoding='utf-8'))['asset']
        for name in (asset['file'],asset['prompt']):
            p=ROOT/name
            if not p.resolve().is_relative_to((ROOT/'src/media').resolve()): raise ValueError('Media outside source directory')
            if any(v.is_symlink() or v.is_junction() for v in (p,*p.parents) if v!=ROOT.parent): raise ValueError('Linked media refused')
            paths.append(p)
        if hashlib.sha256(paths[-2].read_bytes()).hexdigest()!=asset['sha256']: raise ValueError('Artwork hash mismatch')
    return paths
def render():
    data = {p.stem:json.loads(p.read_text(encoding='utf-8')) for p in sorted((ROOT/'data').glob('*.json'))}
    media=media_inputs()
    assets={key:'data:image/png;base64,'+base64.b64encode(media[i].read_bytes()).decode('ascii') for key,i in [('officeV3',0),('nightRoadV1',2)]}
    script = 'globalThis.OpticsLab={assets:'+json.dumps(assets)+',data:'+json.dumps(data,ensure_ascii=True,separators=(',',':')).replace('<','\\u003c')+'};\n'
    vendor_inputs()
    script += (ROOT/'vendor/three-runtime.js').read_text(encoding='utf-8')+'\n'
    script += shared_preferences()+'\n'
    for name in MODULES:
        p=ROOT/'src'/f'{name}.js'
        script += '\n// optics-lab/src/'+p.name+'\n'+p.read_text(encoding='utf-8')+'\n'
    if '</script' in script.lower(): raise ValueError('Unescaped script closing tag')
    html=(ROOT/'src/shell.html').read_text(encoding='utf-8').replace('__STYLE__',(ROOT/'src/styles.css').read_text(encoding='utf-8')).replace('__SCRIPT__',script).replace('__AFTERIMAGE_PREPAINT__',(ROOT/'src/prepaint.js').read_text(encoding='utf-8'))
    hashes=["'sha256-"+base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()+"'" for s in re.findall(r'<script>(.*?)</script>',html,re.S)]
    html=html.replace('__SCRIPT_HASHES__',' '.join(hashes))
    return html.encode('utf-8')
def main():
    output=render(); (ROOT/'dist').mkdir(exist_ok=True)
    (ROOT/'dist/OPTICS-LAB.html').write_bytes(output)
    inputs=[p for folder in ('src','data') for p in sorted((ROOT/folder).glob('*')) if p.is_file()]+media_inputs()+music_inputs()+vendor_inputs()
    manifest={'version':'1.0.0','sha256':hashlib.sha256(output).hexdigest(),'bytes':len(output),'inputs':{p.relative_to(ROOT).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}}
    (ROOT/'dist/manifest.json').write_text(json.dumps(manifest,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in manifest.items() if k!='inputs'}))
if __name__=='__main__': main()
