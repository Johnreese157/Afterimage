"""Execute maintained suites, retain old evidence, bind every result to inputs."""
import argparse
import ast
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
import shutil
import subprocess
import sys
import time
from verification import ROOT, LOGIC, BROWSER, source_files, source_hashes, sha
from artifact_process import run_owned
from artifacts import workspace
from artifact_evidence import archive_reports


def execute(command, cwd, log, timeout):
    """No shell or installation; bounded execution with explicit failure states."""
    started = time.monotonic()
    result = {'command': command, 'startedUtc': datetime.now(timezone.utc).isoformat()}
    with log.open('w', encoding='utf-8') as stream:
        try:
            process = run_owned(command, cwd=cwd, stdout=stream, stderr=subprocess.STDOUT, timeout=timeout)
            result.update(status='PASSED' if process.returncode == 0 else 'FAILED', exitCode=process.returncode)
        except subprocess.TimeoutExpired:
            result.update(status='FAILED', exitCode=None, reason=f'timeout after {timeout} seconds')
        except (FileNotFoundError, PermissionError, OSError) as error:
            result.update(status='BLOCKED', exitCode=None, reason=str(error))
    result['durationSeconds'] = round(time.monotonic() - started, 3)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--static-only', action='store_true', help='Does not execute or certify runtime suites.')
    parser.add_argument('--jobs', type=int, choices=[1, 2, 3], default=3)
    parser.add_argument('--timeout', type=float, default=600)
    args = parser.parse_args()
    if args.timeout <= 0: parser.error('timeout must be positive')
    def run(command): run_owned(command, cwd=ROOT, check=True, timeout=args.timeout)
    # Fresh checkouts omit generated Optical resources required by the main builder.
    # Reuse the ordered HTML build; this never compiles or packages the native app.
    run([sys.executable, str(ROOT.parent/'desktop'/'build.py'), '--html-only'])
    release = ROOT/'release'/json.loads((ROOT/'project.json').read_text(encoding='utf-8'))['entryFile']
    results = ROOT/'test-results'
    results.mkdir(exist_ok=True)
    static = results/'static-checks.json'
    archive_reports(results)
    static.unlink(missing_ok=True)
    for item in source_files():
        if item.suffix == '.py': ast.parse(item.read_text(encoding='utf-8'), filename=str(item))
        else: run(['node', '--check', str(item)])
    run([sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py'])
    static.write_text(json.dumps({'releaseSha256': sha(release), 'passed': True, 'sourceHashes': source_hashes()}, indent=2), encoding='utf-8')
    if args.static_only: return
    suites = [(name, ['node', f'tests/{name}.cjs']) for name, _ in LOGIC]
    suites += [(name, ['node', 'tests/browser.cjs', 'edge'] + ([f'--{flag}'] if flag else [])) for flag, name, _ in BROWSER]
    inputs = source_hashes()
    target = sha(release)
    node = subprocess.check_output(['node', '--version'], text=True).strip()
    def suite(item):
        name, command = item
        report = results/f'{name}.json'
        ledger = results/f'{name}.execution.json'
        report.unlink(missing_ok=True)
        ledger.write_text(json.dumps({'status': 'NOT_RUN', 'releaseSha256': target}), encoding='utf-8')
        record = execute(command, ROOT, results/f'{name}.log', args.timeout)
        record.update(releaseSha256=target, sourceHashes=inputs, node=node, python=sys.version.split()[0])
        record['reportSha256'] = sha(report) if report.exists() else None
        ledger.write_text(json.dumps(record, indent=2), encoding='utf-8')
        print(record['status']+' '+name, flush=True)
        return name, record['status']
    with ThreadPoolExecutor(max_workers=args.jobs) as pool: outcomes = list(pool.map(suite, suites))
    metadata = run_owned([sys.executable, 'package.py', '--metadata-only'], cwd=ROOT, timeout=args.timeout)
    failed = [name for name, status in outcomes if status != 'PASSED']
    if failed or metadata.returncode: raise SystemExit('Audit incomplete: '+', '.join(failed or ['see release-manifest.json']))


if __name__ == '__main__':
    with workspace('verification'): main()
