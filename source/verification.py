"""Single registry for audit execution and exact-release evidence validation."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
LOGIC = [('save-system',22), ('polishing',17), ('diagrams',24), ('security',6), ('lifecycle',8), ('power-cycle',7), ('geometry-evidence',12), ('menu-completion',10), ('tracing',25), ('maintenance',17), ('guidance',10), ('regression',28), ('ui-integration',12), ('manual-audit',17),
         ('demos',7), ('demos-advanced',11), ('async-state',8), ('lcd-flow',8),
         ('lcd-profile',6), ('lcd-processes',9), ('handling-order',10), ('size-adjustment',12), ('bevel-adjustment',12), ('rc-closure',10)]
# flag, report stem, expected assertion groups. Historical migration/style proofs
# deliberately stay outside this registry: they describe an older release.
BROWSER = [('shell','shell-browser',45), ('polishing','polishing-browser',8), ('diagrams','diagrams-browser',17), ('rc-closure','rc-closure-browser',6), ('readability','readability',5), ('render-projections','render-projections',3), ('repair-style','repair-style',16), ('security','security-browser',5), ('power-cycle','power-cycle-browser',3), ('geometry-evidence','geometry-evidence-browser',6), ('menu-completion','menu-completion-browser',6), ('tracing','tracing-browser',18), ('maintenance','maintenance-browser',12), ('guidance','guidance-browser',9), ('', 'edge-browser',9), ('themes','themes-browser',18),
           ('handling','handling-browser',9), ('handling-order','handling-order-browser',7),
           ('handling-process','handling-process-browser',8), ('workorder-layout','workorder-layout',22),
           ('panel-alignment','panel-alignment',22), ('learning','learning',3),
           ('learning-layout','learning-layout',27), ('demos','demos-browser',12),
           ('advanced-demos','demos-advanced-browser',22), ('async-audit','async-browser',8),
           ('lcd-flow','lcd-flow-browser',8), ('lcd-profile','lcd-profile-browser',5),
           ('lcd-processes','lcd-processes-browser',8), ('lcd-menu','lcd-menu-browser',6),
           ('render-efficiency','render-efficiency',4), ('workflow-sticky','workflow-sticky',5), ('size-adjustment','size-adjustment-browser',7), ('bevel-adjustment','bevel-adjustment-browser',7)]
LOGIC.append(('groove-assessment',14))
LOGIC.append(('player-progress',19))
LOGIC.append(('player-storage',13))
BROWSER.append(('player','player-browser',12))
LOGIC.append(('locale',23))
BROWSER.append(('locale','locale-browser',20))
BROWSER.append(('workspace','workspace-browser',18))
BROWSER.append(('visual-layout','visual-layout',10))
BROWSER.append(('release-journey','release-journey',5))
LOGIC.append(('step-guide',10))
BROWSER.append(('step-guide','step-guide-browser',8))
LOGIC.append(('garden',8))
BROWSER.append(('garden','garden-browser',8))
LOGIC.append(('learning-tools',16))
BROWSER.append(('learning-tools','learning-tools-browser',7))
REQUIRED = dict(LOGIC + [(name,count) for _,name,count in BROWSER])
FLAGS = {'themes-browser':['persistence','pausedDemo','storageDenied'],
         'learning-layout':['keyboard','readingReopens','machiningStatePreserved'],
         'workorder-layout':['keyboardScroll','workflowActions'],
         'workflow-sticky':['keyboardScroll','blockButtonReachable','demoOffsetRestored','collapsedNotes','workbenchBoundary']}

def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()

def source_files(root=ROOT):
    return sorted([*root.glob('*.py'), *root.glob('*.cjs'), *root.glob('src/*.js'),
                   *root.glob('tests/*.cjs'), *root.glob('tests/*.py')])

def source_hashes(root=ROOT):
    paths=source_files(root)+list(root.glob('src/*.css'))+list(root.glob('src/*.html'))+list(root.glob('baseline.json'))+list(root.glob('project.json'))+list(root.glob('verification-policy.json'))
    paths+=sorted(p for p in (root/'tests/fixtures').rglob('*') if p.is_file())
    paths+=sorted(p for p in (root/'src/media').rglob('*') if p.is_file())
    return {p.relative_to(root).as_posix():sha(p) for p in paths}

def validate_report(data, name, expected, release_sha):
    """Never infer success merely from the presence of an old JSON file."""
    if not isinstance(data,dict): return 'invalid report object'
    if data.get('releaseSha256') != release_sha: return 'different release hash'
    if data.get('errors') or data.get('error') or data.get('measurementOnly'): return 'failure or measurement-only report'
    checks = data.get('checks',data.get('results',[]))
    if not isinstance(checks,list) or len(checks) != expected: return 'missing or incomplete assertions'
    if any(isinstance(c,dict) and c.get('passed') is False for c in checks): return 'failed assertion'
    if ('passed' in data or 'total' in data) and (data.get('passed') != expected or data.get('total') != expected): return 'failed totals'
    if any(data.get(key) is not True for key in FLAGS.get(name,[])): return 'missing feature verification'
    if name == 'learning' and not all(c.get('topicsChecked') == 51 and all(c.get(k) for k in ['headingVisible','nativeDropdown','learningNavigation']) for c in checks):
        return 'incomplete topic verification'
    return None

def collect(root, release_sha):
    statuses = {}
    inputs = source_hashes(root)
    for name, expected in REQUIRED.items():
        path = root/'test-results'/f'{name}.json'
        try:
            reason = validate_report(json.loads(path.read_text(encoding='utf-8')),name,expected,release_sha)
        except (OSError, ValueError, TypeError, AttributeError) as error:
            reason = f'unreadable report: {type(error).__name__}'
        execution = 'NOT_RUN'
        try:
            record=json.loads((root/'test-results'/f'{name}.execution.json').read_text(encoding='utf-8'))
            execution=record.get('status','NOT_RUN')
            if execution not in ['PASSED','FAILED','BLOCKED','NOT_RUN']: execution='NOT_RUN'
            if execution != 'PASSED': reason=record.get('reason',execution)
            elif record.get('releaseSha256') != release_sha or record.get('sourceHashes') != inputs or not path.exists() or record.get('reportSha256') != sha(path):
                reason='execution inputs or report changed'; execution='NOT_RUN'
            elif reason: execution='FAILED'
        except (OSError,ValueError,AttributeError): reason=reason or 'no execution ledger'
        statuses[name] = {'status':'unverified' if reason else 'passed','executionStatus':execution,'expected':expected,'report':f'test-results/{name}.json'}
        if reason: statuses[name]['reason'] = reason
    try:
        data = json.loads((root/'test-results/static-checks.json').read_text(encoding='utf-8'))
        current = source_hashes(root)
        valid = bool(current) and data.get('releaseSha256') == release_sha and data.get('sourceHashes') == current and data.get('passed') is True
    except (OSError,ValueError,AttributeError): valid = False
    statuses['static-checks'] = {'status':'passed' if valid else 'unverified','report':'test-results/static-checks.json'}
    return statuses
