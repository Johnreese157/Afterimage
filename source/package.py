"""Package only verified builds; partial metadata never claims an old check passed."""
import argparse
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import zipfile
from build import render_html
from verification import ROOT, collect, sha
from artifact_paths import reparse
from artifact_evidence import preflight

def optics_files(root):
    """Explicit independent module inventory: no caches, profiles or nested ZIPs."""
    module=root.parent/'optics-lab'
    files=[]
    for folder in ('src','data','tools','tests','spec'):
        for path in sorted((module/folder).glob('*')):
            if reparse(path.lstat()): raise ValueError('Linked optics input is not packaged')
            if path.is_file() and path.suffix in ('.js','.json','.py','.cjs','.txt','.md','.css','.html'): files.append(path)
    for path in sorted(module.iterdir()):
        if path.is_file() and path.suffix in ('.txt','.md','.json'): files.append(path)
    # The builder manifest owns nested artwork, music and the offline 3D vendor.
    # The old shallow extension filter silently omitted these required inputs.
    manifest=json.loads((module/'dist/manifest.json').read_text(encoding='utf-8'))
    for name in manifest['inputs']:
        from pathlib import PurePosixPath
        relative=PurePosixPath(name)
        if relative.is_absolute() or '..' in relative.parts or '\\' in name or ':' in name:
            raise ValueError('Unsafe optics input')
        path=module/relative
        if not path.is_file(): raise ValueError('Missing optics input: '+name)
        if any(reparse(p.lstat()) for p in (path,*path.parents) if p.is_relative_to(module)):
            raise ValueError('Linked optics input is not packaged')
        files.append(path)
    for name in ('dist/OPTICS-LAB.html','dist/manifest.json','evidence/numeric.json','evidence/browser.json'):
        files.append(module/name)
    for path in sorted((module/'evidence').glob('*.png')):
        if not path.name.startswith('failure-'): files.append(path)
    for path in files:
        if reparse(path.lstat()) or not path.resolve().is_relative_to(module.resolve()):
            raise ValueError('Unsafe optics artifact')
    return sorted(set(files))


def source_snapshot_files(root):
    """Maintenance inputs for both HTML builders and the desktop host; no ZIP I/O."""
    repo=root.parent
    files=set()
    def add(path):
        if not path.is_file() or not path.resolve().is_relative_to(repo.resolve()):
            raise ValueError('Missing or unsafe snapshot input: '+str(path))
        if any(reparse(p.lstat()) for p in (path,*path.parents) if p.is_relative_to(repo)):
            raise ValueError('Linked snapshot input: '+str(path))
        files.add(path)
    def tree(folder):
        if not folder.is_dir(): raise ValueError('Missing snapshot directory: '+str(folder))
        for directory,children,names in os.walk(folder):
            children[:]=sorted(n for n in children if n!='__pycache__')
            for name in children:
                if reparse((Path(directory)/name).lstat()): raise ValueError('Linked snapshot directory')
            for name in sorted(names):
                if not name.endswith(('.pyc','.pyo')): add(Path(directory)/name)
    for folder in ('src','tests','baseline'): tree(root/folder)
    # Discover maintained helpers instead of a stale hand-written Python list.
    for path in root.iterdir():
        if path.is_file() and path.suffix in ('.py','.cjs','.json','.md','.patch'): add(path)
    for path in optics_files(root): add(path)
    for folder in ('src','capabilities','permissions','icons','vendor'): tree(repo/'desktop/src-tauri'/folder)
    for name in ('Cargo.toml','Cargo.lock','build.rs','tauri.conf.json'): add(repo/'desktop/src-tauri'/name)
    tree(repo/'desktop/tests')
    for path in (repo/'desktop').iterdir():
        if path.is_file() and path.suffix in ('.py','.md'): add(path)
    for name in ('AGENTS.md','CHANGELOG.md','LICENSE','THIRD_PARTY_LICENSES.md'):
        if (repo/name).is_file(): add(repo/name)
    for path in (repo/'docs').glob('*.md'): add(path)
    return sorted(files)

def check_optics(root):
    """Validate the separate release against its source and independent evidence."""
    import importlib.util
    module=root.parent/'optics-lab'
    spec=importlib.util.spec_from_file_location('independent_optics_build',module/'tools/build.py')
    builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
    artifact=module/'dist/OPTICS-LAB.html'
    if builder.render()!=artifact.read_bytes(): raise ValueError('Optics sources changed since build')
    manifest=json.loads((module/'dist/manifest.json').read_text(encoding='utf-8'))
    if manifest['sha256']!=sha(artifact): raise ValueError('Optics artifact hash mismatch')
    for name,digest in manifest['inputs'].items():
        if sha(module/name)!=digest: raise ValueError('Optics input changed: '+name)
    for name,total in [('numeric',53),('browser',42)]:
        report=json.loads((module/f'evidence/{name}.json').read_text(encoding='utf-8'))
        if report.get('passed')!=total or report.get('total')!=total or len(report.get('checks',[]))!=total or not all(c.get('passed') for c in report['checks']): raise ValueError('Incomplete optics evidence: '+name)
        if name=='numeric':
            for path,digest in report['inputs'].items():
                if sha(module/path)!=digest: raise ValueError('Stale optics numeric evidence: '+path)
        elif report.get('releaseSha256')!=sha(artifact) or report.get('testSha256')!=sha(module/'tests/browser.cjs') or report.get('errors'):
            raise ValueError('Stale optics browser evidence')
    delivered=root/'release/optics-lab/dist/OPTICS-LAB.html'
    if sha(delivered)!=sha(artifact): raise ValueError('Release menu target is missing or stale')
    return {'file':'optics-lab/dist/OPTICS-LAB.html','sha256':sha(artifact),'numericChecks':53,'browserChecks':42,'independentState':True}

def documentation_files(root):
    """Include maintained guides and reviews; new guides must not silently vanish."""
    docs=[]
    for path in sorted(root.glob('*.md')):
        if reparse(path.lstat()): raise ValueError('Linked documentation is not packaged')
        if path.is_file() and path.name!='CODE-MAP.md': docs.append(path.name)
    return docs+['release-manifest.json','current-facts.json','repair-issues.json']

def result_files(root):
    """Prune temporary browser profiles before traversal, not after materializing them."""
    for directory, children, files in os.walk(root):
        children[:] = sorted(name for name in children if not name.startswith('browser-profile-'))
        for name in children+files:
            if reparse((Path(directory)/name).lstat()): raise ValueError('Linked evidence is not packaged')
        for name in sorted(files):
            path=Path(directory)/name
            if not name.startswith('browser-profile-') and path.suffix in ['.json','.log','.png'] and path.is_file():
                yield path

def candidate(root):
    """Gate the real bytes, parent entry and two preserved baselines before reports."""
    identity=json.loads((root/'project.json').read_text(encoding='utf-8'))
    html=root/'release'/identity['entryFile']
    if render_html(root).encode('utf-8') != html.read_bytes():
        raise ValueError('Sources changed since build')
    baseline=json.loads((root/'baseline.json').read_text(encoding='utf-8'))
    if sha(root/'baseline/LE-9000-LAB-v0.6.0.html') != baseline['sha256']:
        raise ValueError('Baseline hash mismatch')
    repair=root/'baseline/repair-rule17/LE-9000-LAB-v0.7.0.html'
    if sha(repair) != '456fc9963ce29ab1ebd21c917fdf267c8e91947adb63d6d97afff0c77e82e176':
        raise ValueError('Repair baseline hash mismatch')
    entry=root.parent/html.name
    if not entry.exists() or sha(entry) != sha(html):
        raise ValueError('Entry HTML is missing or out of sync')
    facts=json.loads((root/'current-facts.json').read_text(encoding='utf-8'))
    if facts.get('releaseSha256') != sha(html) or any(facts.get(k)!=v for k,v in identity.items()):
        raise ValueError('Generated facts are out of sync')
    return html,entry,baseline,facts

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--metadata-only',action='store_true',help='Refresh evidence report, without creating a ZIP; incomplete verification exits nonzero.')
    args=parser.parse_args()
    html,entry,baseline,facts=candidate(ROOT)
    release_sha=sha(html)
    tests=collect(ROOT,release_sha)
    missing=[name for name,result in tests.items() if result['status'] != 'passed']
    now=datetime.now(timezone.utc)
    manifest={'version':facts['displayVersion'],'entryVersion':facts['entryVersion'],'displayVersion':facts['displayVersion'],'replayVersion':facts['replayVersion'],
              'auditDate':now.date().isoformat(),'verifiedAtUtc':now.isoformat(),
              'baseline':baseline,'release':{'file':html.name,'bytes':html.stat().st_size,'sha256':release_sha},
              'verificationComplete':not missing,'verificationScope':'maintained automated suites on Windows Edge file://',
              'notVerified':['manual double-click','browser toolbar zoom 100/125/150','Chrome','Firefox','Safari','physical equipment'],
              'schemaVersion':facts['schemaVersion'],'profileId':facts['profileId'],
              'facts':facts,'tests':tests,'demonstrationCount':facts['demonstrations']}
    rows=[]
    for name,result in tests.items():
        count=str(result.get('expected','—'))
        status='PASSED' if result['status']=='passed' else result.get('executionStatus','NOT_RUN')+'：'+result.get('reason','来源变动或缺少结果')
        rows.append(f"| [{name}]({result['report']}) | {count} | {status} |")
    report=f'''# 当前版本代码审计结果

生成时间（UTC）：{manifest['verifiedAtUtc']}。显示版本 V {manifest['displayVersion']}；入口文件 `{html.name}`；重放规则 {manifest['replayVersion']}。

发布 HTML：{html.stat().st_size:,} 字节。SHA-256：`{release_sha}`。

审计状态：{'全部维护中的检查通过' if not missing else '尚未完整验证，禁止打包'}。

| 检查 | 预期组数 | 当前发布结果 |
| --- | ---: | --- |
{chr(10).join(rows)}

所有通过结果必须匹配上方 HTML 哈希、完整断言数量及无失败记录。每个运行套件另有 execution.json，绑定实际命令、退出码、时间、Node/Python、源码和测试哈希及报告字节。旧报告先归档；缺失、损坏、失败、超时和过期证据均不能继续计为通过。verificationComplete 仅表示维护中的自动套件范围，不包括下文未执行的人工及其他浏览器验收。

覆盖加工与截面流程、{manifest['demonstrationCount']} 组教材示范、存档与异步恢复、装夹顺序、真实浏览器动画、51 个教材主题、响应式布局、三套主题、WORKFLOW 吸顶与键盘滚动，以及重复帧的 DOM 写入。每项详细断言见对应 JSON；组数不等于所有参数组合。

渲染效率检查比较相同状态连续刷新 60 次的 DOM 变更，并验证加工期间列表节点稳定。测得的写入减少不代表整页帧率或 CPU 提升百分比；它不修改加工计算、事件记录或动画节奏。

历史一轮优化基线见 render-efficiency-before.json：重复帧 1,260 次写入、文字替换 300 次，列表 500ms 内替换 4 次；这是历史证据。本轮相同口径的五种投影与实际加工控件测量见 [render-projections-before.json](test-results/render-projections-before.json) 和 [render-projections.json](test-results/render-projections.json)。前后报告绑定各自 HTML 哈希，旧测量不计入当前通过套件。变化计数不是整页 CPU 或 FPS 指标。

浏览器检查使用独立 Edge 无头配置及真实 file:// HTML，并在首载前禁用页面网络。主题检查包含 18 种主题／宽度组合与代表性文字对比度；布局专项覆盖桌面和窄屏。自动截图由相应套件生成，截图文件本身不等于人工验收。

历史 annotations、styles、lcd-alignment 和 workorder-baseline 报告保留各自原始哈希，不计入本次通过项。旧 CSS 等价夹具不能用于判定有意改版后的布局；当前以主题、工单、面板及教材布局检查为准。

维护功能对应手册页的定向原图核对见 MANUAL-AUDIT.md；本报告不宣称重新逐页核验整本手册，manual-audit 运行的是已建立的规则回归。机械运动与材料渐变仍属教学近似。真实设备、真实扬声器音色、浏览器工具栏缩放、人工双击离线使用和 Chrome／Firefox／Safari 未在本报告中宣称验证。

在 source 目录运行 `python verify.py` 可构建、同步入口、检查语法及审计工具、执行全部维护中的套件并刷新本报告。`python package.py --metadata-only` 只读取证据和同步报告；缺失当前证据时以非零状态退出。`python package.py` 只有全部检查通过才生成 ZIP。
'''
    (ROOT/'release-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    (ROOT/'TEST-RESULTS.md').write_text(report,encoding='utf-8')
    # The standalone maintenance archive also works without a parent repository.
    if (ROOT.parent/'source').resolve()==ROOT and entry.exists():
        (ROOT.parent/'release-manifest.json').write_bytes((ROOT/'release-manifest.json').read_bytes())
        (ROOT.parent/'TEST-RESULTS.md').write_text(report.replace('](test-results/','](source/test-results/'),encoding='utf-8')
    print(json.dumps({'verified':len(tests)-len(missing),'total':len(tests),'unverified':missing}))
    if missing: raise SystemExit(1)
    if args.metadata_only: return
    optics=check_optics(ROOT)
    out=ROOT/'deliverables';out.mkdir(exist_ok=True)
    preflight(out)
    zip_path=out/('AFTERIMAGE-FE-100-LAB-v'+facts['displayVersion']+'.zip')
    docs=documentation_files(ROOT)
    with zipfile.ZipFile(zip_path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as archive:
        archive.write(html,html.name)
        for name in docs:
            if name=='TEST-RESULTS.md': archive.writestr(name,report.replace('](test-results/','](source/test-results/'))
            else: archive.write(ROOT.parent/name if name=='CHANGELOG.md' and (ROOT.parent/name).is_file() else ROOT/name,name)
        archive.writestr('CODE-MAP.md',(ROOT/'CODE-MAP.md').read_text(encoding='utf-8').replace('(src/','(source/src/').replace('(release/','(').replace('`test-results/','`source/test-results/'))
        for path in source_snapshot_files(ROOT):
            name=path.relative_to(ROOT.parent).as_posix()
            if name in archive.namelist():
                if archive.read(name)!=path.read_bytes(): raise ValueError('Conflicting snapshot member: '+name)
                continue
            archive.write(path,name)
        for folder in ['audits']:
            for path in sorted((ROOT/folder).rglob('*')):
                if path.is_file() and '__pycache__' not in path.parts:
                    archive.write(path,'source/'+path.relative_to(ROOT).as_posix())
        archive.write(html,'source/release/'+html.name)
        for name in ('OPTICS-LAB.html','manifest.json'):
            archive.write(ROOT/'release/optics-lab/dist'/name,'source/release/optics-lab/dist/'+name)
        for path in result_files(ROOT/'test-results'):
            archive.write(path,'source/'+path.relative_to(ROOT).as_posix())
    with zipfile.ZipFile(zip_path) as archive:
        if __import__('hashlib').sha256(archive.read(html.name)).hexdigest()!=release_sha:
            raise SystemExit('Archive HTML mismatch')
    summary={'html':str(html),'htmlBytes':html.stat().st_size,'zip':str(zip_path),'zipBytes':zip_path.stat().st_size,'zipSha256':sha(zip_path),'independentOptics':optics}
    (out/'package-size.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary))

if __name__=='__main__': main()
