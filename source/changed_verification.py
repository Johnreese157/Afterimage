"""Conservative development-test selection; never certifies a partial release.

The full registry and evidence validator remain authoritative. This module only
selects existing suites and runs them in a disposable, byte-checked work copy.
"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath
import fnmatch
import hashlib
import json
import platform
import re
import shutil
import subprocess
import sys
import uuid

from verification import BROWSER, LOGIC, REQUIRED, collect, sha, source_hashes, validate_report
from verify import execute
from artifacts import workspace
from artifact_evidence import checkpoint_preflight, checkpoint_finished

ALL = set(REQUIRED)
BROWSERS = {name for _, name, _ in BROWSER}
POLICY = 'source/verification-policy.json'
RUNS = 'source/.verification-runs'
ENTRY = 'FE-100-LAB-v1.0.0.html'
HTML = {ENTRY, 'source/release/' + ENTRY}
OUTPUTS = {'TEST-RESULTS.md', 'release-manifest.json', 'CURRENT-FACTS.md',
           'current-facts.json', 'CODE-MAP.md', 'changes-v060-v100.patch'}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encoded(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_bytes(encoded(value))
    temporary.replace(path)


def output_file(name):
    return (name.startswith(('source/test-results/', RUNS + '/', 'source/deliverables/'))
            or name in OUTPUTS or (name.startswith('source/') and name[7:] in OUTPUTS))


def safe_file(root, name):
    parts = PurePosixPath(name)
    if parts.is_absolute() or any(p in ('..', '') for p in parts.parts) or '\\' in name or ':' in name:
        raise ValueError('Unsafe repository path: ' + repr(name))
    path = root.joinpath(*parts.parts)
    if not path.resolve().is_relative_to(root.resolve()):
        raise ValueError('Path escapes repository: ' + name)
    for item in (path, *path.parents):
        if item == root:
            break
        if item.is_symlink() or getattr(item, 'is_junction', lambda: False)():
            raise ValueError('Linked inputs are not supported: ' + name)
    return path


class Repository:
    def __init__(self, root):
        self.root = Path(root).resolve()

    def git(self, *args, data=None):
        return subprocess.run(['git', '-c', 'safe.directory=' + self.root.as_posix(), *args],
                              cwd=self.root, input=data, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, check=True, timeout=60).stdout

    def resolve(self, ref):
        return self.git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').decode().strip()

    def names(self):
        if self.git('ls-files', '-u'):
            raise ValueError('Resolve Git conflicts before verification')
        return sorted(set(self.git('ls-files', '-z', '--cached', '--others', '--exclude-standard').decode('utf-8').strip('\0').split('\0')) - {''})

    def blobs(self, revision, names):
        names = list(dict.fromkeys(names))
        if any('\n' in name or '\r' in name for name in names):
            raise ValueError('Unsupported newline in Git object path')
        result = self.git('cat-file', '--batch', data=''.join(revision + ':' + name + '\n' for name in names).encode('utf-8'))
        offset, values = 0, {}
        for name in names:
            end = result.index(b'\n', offset)
            header = result[offset:end].split()
            offset = end + 1
            if header[-1] == b'missing':
                values[name] = None
            else:
                if header[-2] != b'blob':
                    raise ValueError('Expected Git blob: ' + name)
                size = int(header[-1])
                values[name] = result[offset:offset + size]
                offset += size + 1
        return values

    def changes(self, baseline):
        # Disabling rename folding keeps BOTH sides of renames in the plan.
        names = self.git('diff', '--no-ext-diff', '--name-only', '-z', '--no-renames', baseline, '--').decode('utf-8').split('\0')
        names += self.git('diff', '--cached', '--no-ext-diff', '--name-only', '-z', '--no-renames', baseline, '--').decode('utf-8').split('\0')
        names += self.git('ls-files', '--others', '--exclude-standard', '-z').decode('utf-8').split('\0')
        return sorted(set(names) - {''})

    def index_hash(self):
        return digest(self.git('ls-files', '--stage', '-z'))


def source_input(name):
    path = PurePosixPath(name)
    if not name.startswith('source/'):
        return False
    relative = PurePosixPath(name[7:])
    return ((len(relative.parts) == 1 and relative.suffix in ('.py', '.cjs'))
            or (len(relative.parts) == 2 and relative.parts[0] == 'src' and relative.suffix in ('.js', '.css', '.html'))
            or (len(relative.parts) == 2 and relative.parts[0] == 'tests' and relative.suffix in ('.py', '.cjs'))
            or name.startswith('source/tests/fixtures/')
            or name.startswith('source/src/media/')
            or path.name in ('baseline.json', 'project.json', 'verification-policy.json') and len(relative.parts) == 1)


def certified_baseline(repo, revision):
    """Verify committed blobs, not a user-editable 'verified: true' marker."""
    try:
        repo.git('merge-base', '--is-ancestor', revision, 'HEAD')
        parents = repo.git('show', '-s', '--format=%P', revision).decode().split()
        if parents:
            changed = set(repo.git('diff', '--name-only', '-z', '--no-renames', parents[0], revision, '--', 'source/test-results').decode('utf-8').split('\0'))
            # A documentation-only commit carrying old reports is not a new
            # verification checkpoint, even when the runtime bytes match.
            if not {f'source/test-results/{name}.execution.json' for name in REQUIRED} <= changed:
                return False
        names = repo.git('ls-tree', '-r', '--name-only', '-z', revision, '--', 'source').decode('utf-8').split('\0')
        inputs = [name for name in names if source_input(name)]
        reports = ['source/test-results/static-checks.json']
        for name in REQUIRED:
            reports += [f'source/test-results/{name}.json', f'source/test-results/{name}.execution.json']
        blobs = repo.blobs(revision, inputs + reports + sorted(HTML))
        if not blobs[ENTRY] or blobs[ENTRY] != blobs['source/release/' + ENTRY]:
            return False
        target = digest(blobs[ENTRY])
        hashes = {name[7:]: digest(blobs[name]) for name in inputs}
        static = json.loads(blobs[reports[0]])
        if not hashes or static.get('passed') is not True or static.get('releaseSha256') != target or static.get('sourceHashes') != hashes:
            return False
        for name, expected in REQUIRED.items():
            data = blobs[f'source/test-results/{name}.json']
            record = json.loads(blobs[f'source/test-results/{name}.execution.json'])
            if validate_report(json.loads(data), name, expected, target):
                return False
            if record.get('status') != 'PASSED' or record.get('exitCode') != 0 or record.get('sourceHashes') != hashes or record.get('releaseSha256') != target or record.get('reportSha256') != digest(data):
                return False
        return True
    except (OSError, ValueError, TypeError, KeyError, AttributeError, subprocess.SubprocessError):
        return False


def find_baseline(repo, requested=None):
    if requested:
        revision = repo.resolve(requested)
        return revision if certified_baseline(repo, revision) else None
    head = repo.resolve('HEAD')
    candidates = [head] + repo.git('log', '--first-parent', '-20', '--format=%H', '--', 'source/test-results/save-system.execution.json').decode().splitlines()
    for revision in dict.fromkeys(candidates):
        if certified_baseline(repo, revision):
            return revision
    return None


def load_policy(root):
    policy = json.loads((root / POLICY).read_text(encoding='utf-8'))
    if policy.get('version') != 2 or set(policy.get('suiteEntries', {})) != ALL:
        raise ValueError('Policy version or suite inventory does not match the unchanged registry')
    if not policy.get('full') or not isinstance(policy.get('docsOnly'), list):
        raise ValueError('Missing conservative policy rules')
    for name in policy['docsOnly']:
        if any(c in name for c in '*?[') or not name.endswith('.md'):
            raise ValueError('Documentation exemptions must be exact Markdown paths')
    for rule in policy['rules']:
        if not rule.get('paths') or not rule.get('suites'):
            raise ValueError('Empty selection rule')
        expand(rule['suites'])
    for rule in policy.get('regions', []):
        safe_file(root, rule['path'])
        if not rule.get('start') or not rule.get('end') or not rule.get('suites'):
            raise ValueError('Regions need unique, unchanged boundaries and suite ownership')
        expand(rule['suites'])
    for name in policy['suiteEntries'].values():
        if not name.startswith('source/tests/') or not name.endswith('.cjs'):
            raise ValueError('Invalid suite entry')
        safe_file(root, name)
    return policy


def expand(names):
    result = set()
    for name in names:
        if name == '$browser':
            result.update(BROWSERS)
        elif name in ALL:
            result.add(name)
        else:
            raise ValueError('Unknown suite: ' + name)
    return result


def matches(name, pattern):
    if pattern.endswith('/**'):
        return name.startswith(pattern[:-2])
    a, b = name.split('/'), pattern.split('/')
    return len(a) == len(b) and all(fnmatch.fnmatchcase(x, y) for x, y in zip(a, b))


def test_owners(root, policy):
    """Literal local require graph. Unmapped files always fall back to FULL.

    This is an over-approximating scheduling aid, not a JS parser or a security
    proof. Shared drivers and fixtures additionally have explicit broad rules.
    """
    owners = {}
    for suite, entry in policy['suiteEntries'].items():
        pending, seen = [entry], set()
        while pending:
            name = pending.pop()
            if name in seen:
                continue
            seen.add(name)
            owners.setdefault(name, set()).add(suite)
            path = safe_file(root, name)
            if not path.is_file():
                continue
            for child in re.findall(r"require\(\s*['\"](\./[^'\"]+)['\"]\s*\)", path.read_text(encoding='utf-8')):
                resolved = (path.parent / child).resolve()
                if resolved.suffix != '.cjs' or not resolved.is_relative_to(root / 'source/tests'):
                    continue
                pending.append(resolved.relative_to(root).as_posix())
    return owners


def scoped_suites(name, before, after, policy):
    """Only narrow a file when ALL changed bytes lie within registered regions.

    Missing/duplicate/reordered boundaries and outside edits retain the broad
    file rule. This is explicit ownership, not speculative JS dependency analysis.
    """
    if before is None or after is None or before == after:
        return None
    selected = set()
    for rule in policy.get('regions', []):
        if rule['path'] != name:
            continue
        start, end = rule['start'].encode(), rule['end'].encode()
        if any(data.count(start) != 1 or data.count(end) != 1 for data in (before, after)):
            return None
        def split(data):
            a = data.index(start) + len(start)
            b = data.index(end)
            if b < a:
                raise ValueError('Reordered region boundaries')
            return data[:a], data[a:b], data[b:]
        try:
            left, right = split(before), split(after)
        except ValueError:
            return None
        if left[1] != right[1]:
            selected.update(expand(rule['suites']))
        before, after = left[0] + left[2], right[0] + right[2]
    return selected if selected and before == after else None


def select(changes, policy, owners, baseline, failures=(), force=False, contents=None):
    reasons, selected = [], set(failures) & ALL
    full = force or not baseline or any(name not in ALL for name in failures)
    if force:
        reasons.append({'path': '*', 'reason': 'Explicit full verification'})
    if not baseline:
        reasons.append({'path': '*', 'reason': 'No certified ancestor baseline'})
    for name in changes:
        if output_file(name) or name in HTML:
            reasons.append({'path': name, 'reason': 'Generated output; source inputs and HTML drift checked separately'})
            continue
        if any(matches(name, pattern) for pattern in policy['full']):
            full = True
            reasons.append({'path': name, 'reason': 'Shared infrastructure or high-impact input: full verification'})
            continue
        if name in policy['docsOnly']:
            reasons.append({'path': name, 'reason': 'Exact non-product documentation exemption'})
            continue
        if contents and name in contents and name.startswith('source/src/') and name.endswith('.js'):
            before, after = contents[name]
            def dependencies(data):
                return set(re.findall(rb'\bLAB\.[A-Za-z_$][\w$]*|\brequire\s*\([^)]*\)|\bimport\s*[^;\n]*', data or b''))
            if dependencies(before) != dependencies(after):
                full = True
                reasons.append({'path': name, 'reason': 'Module references changed; dependency ownership needs review'})
                continue
        narrowed = scoped_suites(name, *contents[name], policy) if contents and name in contents else None
        if narrowed:
            selected.update(narrowed)
            reasons.append({'path': name, 'reason': 'All edits inside registered presentation regions', 'suites': sorted(narrowed)})
            continue
        matched = set(owners.get(name, ()))
        for rule in policy['rules']:
            if any(matches(name, pattern) for pattern in rule['paths']):
                matched.update(expand(rule['suites']))
        if matched:
            selected.update(matched)
            reasons.append({'path': name, 'reason': 'Declared impacted suites', 'suites': sorted(matched)})
        else:
            full = True
            reasons.append({'path': name, 'reason': 'Unknown or unmapped input: full verification'})
    if failures:
        reasons.append({'path': '*', 'reason': 'Unresolved failures or interrupted verification', 'suites': sorted(failures)})
    return {'scope': 'full' if full else 'related' if selected else 'none',
            'suites': sorted(ALL if full else selected), 'reasons': reasons}


def environment():
    result = {'python': platform.python_version(), 'platform': platform.platform()}
    try:
        result['node'] = subprocess.check_output(['node', '--version'], timeout=15).decode().strip()
    except (OSError, subprocess.SubprocessError):
        result['node'] = 'unavailable'
    edge = Path(r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe')
    result['edgeExecutableSha256'] = sha(edge) if edge.is_file() else 'unavailable'
    try:
        result['edgeVersion'] = subprocess.check_output(['powershell.exe', '-NoProfile', '-NonInteractive', '-Command',
            "(Get-Item -LiteralPath 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe').VersionInfo.ProductVersion"], timeout=15).decode().strip()
    except (OSError, subprocess.SubprocessError):
        result['edgeVersion'] = 'unavailable'
    return result


def inventory(repo):
    result = {}
    # Generated entries may be gitignored in source-only distributions, but
    # existing copies still need the same drift checks as tracked entries.
    for name in sorted(set(repo.names()) | HTML):
        if output_file(name):
            continue
        path = safe_file(repo.root, name)
        if path.is_file():
            result[name] = sha(path)
        elif path.exists():
            raise ValueError('Unsupported non-file input: ' + name)
    return result


def changed_inputs(before, after):
    return sorted(name for name in before.keys() | after.keys() if before.get(name) != after.get(name))


def evidence_hashes(snapshot, suites):
    names = ['static-checks.json'] + [n + suffix for n in sorted(suites) for suffix in ('.json', '.execution.json')]
    return {n: sha(snapshot / 'test-results' / n) if (snapshot / 'test-results' / n).is_file() else None for n in names}


def git_checkpoint(repo, revision):
    if not revision or not certified_baseline(repo, revision):
        raise ValueError('Unverified Git checkpoint')
    paths = repo.git('ls-tree', '-r', '--name-only', '-z', revision).decode('utf-8').strip('\0').split('\0')
    blobs = repo.blobs(revision, [p for p in paths if p and not output_file(p)])
    return {'inputs': {p: digest(b) for p, b in blobs.items()},
            'reference': {'kind': 'git', 'revision': revision}, 'baseline': revision,
            'coverage': {n: {'kind': 'git', 'revision': revision} for n in ALL}, 'pending': []}


def development_checkpoint(root, pointer, seen=None):
    """Validate the evidence chain, never a summary flag alone.

    A full run is the root. Related runs retain only unaffected coverage and
    replace selected suites with their own evidence. They never certify a release.
    """
    seen = set() if seen is None else seen
    name = pointer['run']
    if not re.fullmatch(r'[0-9TZ-]+-[0-9a-f]{8}', name) or name in seen or len(seen) >= 32:
        raise ValueError('Invalid, cyclic or overlong development evidence chain')
    seen.add(name)
    directory = safe_file(root, RUNS + '/' + name)
    report = directory / 'result.json'
    if sha(report) != pointer['sha256']:
        raise ValueError('Changed development report')
    result = json.loads(report.read_text(encoding='utf-8'))
    if (result.get('schemaVersion') not in (1, 2) or result.get('run') != name
            or result.get('scope') not in ('related', 'full')
            or result.get('status') not in ('PASSED', 'FAILED')
            or not isinstance(result.get('pendingFailures'), list)):
        raise ValueError('Incomplete development run')
    version = result['schemaVersion']
    if version == 1 and (result['status'] != 'PASSED' or result['scope'] != 'full'):
        raise ValueError('Legacy partial runs cannot establish cumulative coverage')
    if '*' in result['pendingFailures'] or set(result['pendingFailures']) - ALL:
        raise ValueError('Unbounded failure in development run')
    if version == 2 and sha(directory / 'plan.json') != result.get('planSha256'):
        raise ValueError('Changed development plan')
    plan = json.loads((directory / 'plan.json').read_text(encoding='utf-8'))
    if plan['scope'] != result['scope'] or set(plan['suites']) - ALL:
        raise ValueError('Invalid executed scope')
    snapshot = directory / 'worktree/source'
    inputs = dict(plan['sourceHashes'])
    for path, expected_hash in inputs.items():
        if path not in HTML and sha(safe_file(snapshot.parent, path)) != expected_hash:
            raise ValueError('Previous snapshot input changed: ' + path)
    for path in HTML:
        if sha(snapshot.parent / path) != result['builtReleaseSha256']:
            raise ValueError('Previous built HTML changed')
        # Always verify built evidence above; only retain actual input entries.
        # A source-only checkout need not acquire generated working-tree files.
        if path in inputs:
            inputs[path] = result['builtReleaseSha256']
    expected = {p[7:]: h for p, h in inputs.items() if source_input(p)}
    if source_hashes(snapshot) != expected:
        raise ValueError('Previous run inputs changed')
    statuses = collect(snapshot, result['builtReleaseSha256'])
    suites = ALL if result['scope'] == 'full' else set(plan['suites'])
    if version == 2 and evidence_hashes(snapshot, suites) != result.get('evidenceHashes'):
        raise ValueError('Previous suite evidence changed')
    if statuses['static-checks']['status'] != 'passed':
        raise ValueError('No valid static gate')
    failed = {n for n in suites if statuses[n]['status'] != 'passed'}
    if failed != set(result['pendingFailures']) or (result['status'] == 'PASSED') != (not failed):
        raise ValueError('Failure ledger does not match evidence')
    reference = {'kind': 'development', 'run': name, 'sha256': pointer['sha256']}
    if result['scope'] == 'full':
        if suites != set(plan['suites']):
            raise ValueError('Incomplete full selection')
        coverage, baseline = {}, 'development:' + name
    else:
        parent_ref = plan['checkpoint']
        repo = Repository(root)
        parent = (development_checkpoint(root, parent_ref, seen)['_checkpoint'] if parent_ref['kind'] == 'development'
                  else git_checkpoint(repo, parent_ref['revision']))
        policy = load_policy(snapshot.parent)
        delta = changed_inputs(parent['inputs'], inputs)
        if any(p not in parent['inputs'] and p not in HTML and p not in policy['docsOnly'] for p in delta if p in inputs):
            raise ValueError('Partial checkpoint introduced an unverified input')
        before_root = checkpoint_root(root, parent_ref)
        contents = comparison_contents(repo, parent_ref, before_root, delta)
        # Compare against the actual saved inputs, not the live working tree.
        for path in contents:
            after = safe_file(snapshot.parent, path)
            contents[path] = (contents[path][0], after.read_bytes() if after.is_file() else None)
        needed = select(delta, policy, test_owners(snapshot.parent, policy), True, parent['pending'], contents=contents)
        if needed['scope'] == 'full' or not set(needed['suites']) <= suites:
            raise ValueError('Partial run omitted impacted or failed suites')
        if parent_ref['kind'] == 'development' and plan['environment'] != parent['environment']:
            raise ValueError('Partial run changed environment')
        coverage, baseline = dict(parent['coverage']), parent['baseline']
    for suite in suites:
        coverage.pop(suite, None)
        if suite not in failed:
            coverage[suite] = {**reference, 'startedUtc': result['startedUtc']}
    if set(coverage) | failed != ALL:
        raise ValueError('Incomplete inherited coverage')
    result['_checkpoint'] = {'inputs': inputs, 'reference': reference, 'coverage': coverage, 'baseline': baseline,
                             'environment': plan['environment'], 'pending': sorted(failed)}
    return result


def checkpoint_root(root, reference):
    return safe_file(root, RUNS + '/' + reference['run'] + '/worktree') if reference['kind'] == 'development' else None


def comparison_contents(repo, reference, before_root, paths):
    # Presentation regions and module-reference changes need actual input bytes.
    candidates = [p for p in paths if p in ('source/src/styles.css', 'source/src/shell.html') or p.startswith('source/src/') and p.endswith('.js')]
    old = repo.blobs(reference['revision'], candidates) if reference['kind'] == 'git' else {
        p: safe_file(before_root, p).read_bytes() if safe_file(before_root, p).is_file() else None for p in candidates}
    return {p: (old[p], safe_file(repo.root, p).read_bytes() if safe_file(repo.root, p).is_file() else None) for p in candidates}


def previous_run(root):
    path = root / RUNS / 'latest.json'
    if not path.exists():
        return None
    try:
        return development_checkpoint(root, json.loads(path.read_text(encoding='utf-8')))
    except (OSError, ValueError, KeyError, TypeError, AttributeError, subprocess.SubprocessError) as error:
        return {'status': 'INVALID', 'pendingFailures': ['*'], 'reason': str(error)}


def pending_failures(root, previous):
    result = set(previous.get('pendingFailures', [])) if previous else set()
    if previous and previous.get('status') in ('RUNNING', 'INVALID', 'INPUTS_CHANGED'):
        result.add('*')
    for name in REQUIRED:
        covered = previous.get('_checkpoint', {}).get('coverage', {}).get(name, {}) if previous else {}
        resolved = bool(covered) or previous and previous.get('status') == 'PASSED' and (previous.get('fullSnapshotVerified') or previous.get('checks', {}).get(name, {}).get('status') == 'PASSED')
        cutoff = covered.get('startedUtc', '') or (previous.get('startedUtc', '') if resolved else '')
        path = root / 'source/test-results' / (name + '.execution.json')
        if not path.exists():
            continue
        try:
            record = json.loads(path.read_text(encoding='utf-8'))
            report = path.with_name(name + '.json')
            invalid = record.get('status') != 'PASSED' or record.get('exitCode') != 0 or not report.exists()
            if not invalid:
                invalid = record.get('reportSha256') != sha(report) or validate_report(json.loads(report.read_text(encoding='utf-8')), name, REQUIRED[name], record.get('releaseSha256'))
            if invalid and (not cutoff or record.get('startedUtc', 'z') >= cutoff):
                result.add(name)
        except (OSError, ValueError, AttributeError):
            result.add(name)
    return result


def make_plan(repo, requested=None, force=False):
    hashes = inventory(repo)
    old_run = previous_run(repo.root)
    checkpoint = old_run.get('_checkpoint') if old_run and requested is None else None
    baseline = checkpoint['baseline'] if checkpoint else find_baseline(repo, requested)
    if baseline and not checkpoint:
        checkpoint = git_checkpoint(repo, baseline)
    changes = changed_inputs(checkpoint['inputs'], hashes) if checkpoint else sorted(hashes)
    # An explicitly staged alternative is never certified by testing working bytes.
    staged = repo.git('diff', '--cached', '--no-ext-diff', '--name-only', '-z', '--no-renames', 'HEAD', '--').decode('utf-8').strip('\0').split('\0')
    staged_blobs = repo.blobs('', [p for p in staged if p and not output_file(p)])
    staged_alternatives = sorted(p for p, b in staged_blobs.items() if (digest(b) if b is not None else None) != hashes.get(p))
    changes = sorted(set(changes) | set(staged_alternatives))
    failures = pending_failures(repo.root, old_run)
    contents = comparison_contents(repo, checkpoint['reference'], checkpoint_root(repo.root, checkpoint['reference']), changes) if checkpoint else {}
    try:
        policy = load_policy(repo.root)
        plan = select(changes, policy, test_owners(repo.root, policy), baseline, failures, force, contents)
        if checkpoint:
            added = sorted(name for name in changes if name in hashes and name not in checkpoint['inputs'] and not output_file(name) and name not in HTML and name not in policy['docsOnly'])
            if added:
                plan.update(scope='full', suites=sorted(ALL))
                plan['reasons'].append({'path': '*', 'reason': 'New input requires full verification', 'paths': added})
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as error:
        plan = {'scope': 'full', 'suites': sorted(ALL), 'reasons': [{'path': POLICY, 'reason': 'Invalid policy: ' + str(error)}]}
    plan.update(schemaVersion=2, baseline=baseline, checkpoint=checkpoint['reference'] if checkpoint else None,
                head=repo.resolve('HEAD'), indexSha256=repo.index_hash(), changes=changes, stagedAlternatives=staged_alternatives,
                sourceHashes=hashes, environment=environment(), pendingFailures=sorted(failures),
                releaseCertification=False, blocked=[])
    if old_run and old_run.get('status') == 'INVALID':
        plan['reasons'].append({'path': RUNS, 'reason': 'Unusable evidence: ' + old_run.get('reason', '')})
    if checkpoint and checkpoint['reference']['kind'] == 'development':
        if checkpoint['environment'] != plan['environment'] or any(v == 'unavailable' for v in plan['environment'].values()):
            plan.update(scope='full', suites=sorted(ALL))
            plan['reasons'].append({'path': '*', 'reason': 'Environment differs from verified development checkpoint or is unavailable'})
    elif baseline:
        blobs = repo.blobs(baseline, ['source/test-results/save-system.execution.json', 'source/test-results/edge-browser.json'])
        record = json.loads(blobs['source/test-results/save-system.execution.json'])
        browser = json.loads(blobs['source/test-results/edge-browser.json']).get('browser', {})
        product = browser.get('product', '') if isinstance(browser, dict) else browser
        current = plan['environment']
        if record.get('node') != current['node'] or record.get('python') != current['python'] or product != 'Edg/' + current['edgeVersion'] or current['edgeVersion'] == 'unavailable':
            plan.update(scope='full', suites=sorted(ALL))
            plan['reasons'].append({'path': '*', 'reason': 'Runtime versions differ from the baseline or cannot be verified'})
    # A hand-edited generated entry must not disappear silently in the copy's build.
    changed_html = set(changes) & HTML
    if changed_html:
        try:
            from build import render_html
            expected = digest(render_html(repo.root / 'source').encode('utf-8'))
            for name in sorted(changed_html):
                if hashes.get(name) != expected:
                    plan['blocked'].append('Generated HTML differs from source: ' + name)
        except (OSError, ValueError, KeyError) as error:
            plan['blocked'].append('Cannot validate generated HTML: ' + str(error))
    # Git identity is an execution-time race guard, not post-run content identity.
    plan['fingerprint'] = digest(encoded({k: plan[k] for k in ('sourceHashes', 'environment')}))
    plan['reusedCoverage'] = {n: checkpoint['coverage'][n] for n in sorted(checkpoint['coverage']) if n not in plan['suites']} if checkpoint and plan['scope'] != 'full' else {}
    if plan['scope'] == 'none' and checkpoint:
        plan['reusedRun'] = checkpoint['reference'].get('run')
        plan['reasons'].append({'path': '*', 'reason': 'Verified coverage remains valid for these contents; Git commits alone do not rerun tests'})
    return plan


@contextmanager
def development_lock(root):
    """OS-owned lock: a crashed process cannot leave a permanent lock behind."""
    path = root / RUNS / 'execution.lock'
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open('a+b') as handle:
        handle.seek(0, 2)
        if not handle.tell():
            handle.write(b'0')
            handle.flush()
        handle.seek(0)
        if sys.platform == 'win32':
            import msvcrt
            acquire = lambda: msvcrt.locking(handle.fileno(), msvcrt.LK_NBLCK, 1)
            release = lambda: msvcrt.locking(handle.fileno(), msvcrt.LK_UNLCK, 1)
        else:
            import fcntl
            acquire = lambda: fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            release = lambda: fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
        try:
            acquire()
        except OSError as error:
            raise ValueError('Another development verification is running') from error
        try:
            yield
        finally:
            handle.seek(0)
            release()


def commands():
    result = {name: ['node', f'tests/{name}.cjs'] for name, _ in LOGIC}
    result.update({name: ['node', 'tests/browser.cjs', 'edge'] + ([f'--{flag}'] if flag else []) for flag, name, _ in BROWSER})
    return result


def run_plan(repo, plan, jobs=3, timeout=600):
    if plan['scope'] == 'none': return _run_plan(repo, plan, jobs, timeout)
    checkpoint_preflight(repo.root / RUNS)
    with workspace('development-verification'):
        return _run_plan(repo, plan, jobs, timeout)


def _run_plan(repo, plan, jobs=3, timeout=600):
    if plan['blocked']:
        raise ValueError('; '.join(plan['blocked']))
    if plan['scope'] == 'none':
        if inventory(repo) != plan['sourceHashes'] or repo.resolve('HEAD') != plan['head'] or repo.index_hash() != plan['indexSha256'] or environment() != plan['environment']:
            raise ValueError('Inputs changed after the no-test plan')
        recheck_reused_evidence(repo, plan)
        return {'status': 'NOT_RUN', 'scope': 'none', 'executedSuites': [],
                'reusedSuiteCount': len(plan['reusedCoverage']), 'reusedRun': plan.get('reusedRun'), 'releaseCertification': False}
    run_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:8]
    directory = repo.root / RUNS / run_id
    directory.mkdir(parents=True)
    snapshot = directory / 'worktree'
    snapshot.mkdir()
    result = {'schemaVersion': 2, 'run': run_id, 'scope': plan['scope'], 'status': 'RUNNING',
              'fingerprint': plan['fingerprint'], 'baseline': plan['baseline'],
              'startedUtc': datetime.now(timezone.utc).isoformat(), 'pendingFailures': plan['pendingFailures'],
              'releaseCertification': False, 'checks': {}, 'executedSuites': [],
              'reusedSuiteCount': len(plan['reusedCoverage'])}

    def save():
        write_json(directory / 'result.json', result)
        write_json(repo.root / RUNS / 'latest.json', {'run': run_id, 'sha256': sha(directory / 'result.json')})

    write_json(directory / 'plan.json', plan)
    result['planSha256'] = sha(directory / 'plan.json')
    save()  # An interrupted run remains visible; it cannot authorize a skip.
    try:
        if inventory(repo) != plan['sourceHashes'] or repo.resolve('HEAD') != plan['head'] or repo.index_hash() != plan['indexSha256'] or environment() != plan['environment']:
            raise ValueError('Inputs changed after planning')
        recheck_reused_evidence(repo, plan)
        for name, expected in plan['sourceHashes'].items():
            source = safe_file(repo.root, name)
            destination = safe_file(snapshot, name)
            destination.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, destination)
            if sha(destination) != expected:
                raise ValueError('Input changed while copying: ' + name)
        source = snapshot / 'source'
        output = source / 'test-results'
        output.mkdir(exist_ok=True)
        if plan['scope'] == 'full':
            record = execute([sys.executable, 'verify.py', '--jobs', str(jobs), '--timeout', str(timeout)], source, directory / 'full.log', timeout * (len(ALL) + 2))
            result['checks']['full'] = record
            release = source / 'release' / ENTRY
            statuses = collect(source, sha(release)) if release.exists() else {}
            passed = record['status'] == 'PASSED' and len(statuses) == len(ALL) + 1 and all(r['status'] == 'passed' for r in statuses.values())
            result['fullSnapshotVerified'] = passed
            failed = sorted(n for n in ALL if statuses.get(n, {}).get('status') != 'passed')
            bounded = record.get('exitCode') is not None and statuses.get('static-checks', {}).get('status') == 'passed' and bool(failed)
            result['pendingFailures'] = [] if passed else failed if bounded else ['*']
            result['executedSuites'] = sorted(n for n in ALL if (output / (n + '.execution.json')).exists())
        else:
            basic = execute([sys.executable, 'verify.py', '--static-only', '--timeout', str(timeout)], source, directory / 'basic.log', timeout)
            result['checks']['basic'] = basic
            passed = basic['status'] == 'PASSED'
            if passed:
                inputs = source_hashes(source)
                target = sha(source / 'release' / ENTRY)

                def suite(name):
                    report = output / (name + '.json')
                    record = execute(commands()[name], source, output / (name + '.log'), timeout)
                    record.update(releaseSha256=target, sourceHashes=inputs, node=plan['environment']['node'], python=platform.python_version())
                    try:
                        reason = validate_report(json.loads(report.read_text(encoding='utf-8')), name, REQUIRED[name], target)
                    except (OSError, ValueError, TypeError, AttributeError):
                        reason = 'Missing or invalid suite report'
                    if reason:
                        record.update(status='FAILED', reason=reason)
                    record['reportSha256'] = sha(report) if report.exists() else None
                    write_json(output / (name + '.execution.json'), record)
                    print(record['status'] + ' ' + name, flush=True)
                    return name, record

                with ThreadPoolExecutor(max_workers=jobs) as pool:
                    result['checks'].update(dict(pool.map(suite, plan['suites'])))
                result['executedSuites'] = list(plan['suites'])
                failed = {name for name in plan['suites'] if result['checks'][name]['status'] != 'PASSED'}
                statuses = collect(source, sha(source / 'release' / ENTRY))
                failed.update(name for name in set(plan['suites']) | {'static-checks'} if statuses[name]['status'] != 'passed')
                passed = not failed
                result['pendingFailures'] = sorted((set(plan['pendingFailures']) - set(plan['suites'])) | failed)
            else:
                result['pendingFailures'] = ['*']
        if any(sha(safe_file(snapshot, name)) != expected for name, expected in plan['sourceHashes'].items() if name not in HTML):
            raise ValueError('Test execution changed copied inputs')
        if sha(snapshot / ENTRY) != sha(source / 'release' / ENTRY):
            raise ValueError('Built HTML copies diverged during verification')
        recheck_reused_evidence(repo, plan)
        if inventory(repo) != plan['sourceHashes'] or repo.resolve('HEAD') != plan['head'] or repo.index_hash() != plan['indexSha256'] or environment() != plan['environment']:
            result.update(status='INPUTS_CHANGED', pendingFailures=['*'])
        else:
            result['status'] = 'PASSED' if passed else 'FAILED'
        release = source / 'release' / ENTRY
        result['builtReleaseSha256'] = sha(release) if release.exists() else None
        result['evidenceHashes'] = evidence_hashes(source, ALL if plan['scope'] == 'full' else plan['suites'])
    except (Exception, KeyboardInterrupt) as error:
        result.update(status='FAILED', pendingFailures=['*'], error=str(error) or type(error).__name__)
    result['finishedUtc'] = datetime.now(timezone.utc).isoformat()
    save()
    checkpoint_finished(directory)
    return result


def recheck_reused_evidence(repo, plan):
    """A plan cannot authorize reuse after its evidence changes or disappears."""
    ref = plan.get('checkpoint')
    if plan['scope'] == 'full' or not ref:
        return
    if ref['kind'] == 'development':
        development_checkpoint(repo.root, ref)
    elif not certified_baseline(repo, ref['revision']):
        raise ValueError('Git evidence changed after planning')
