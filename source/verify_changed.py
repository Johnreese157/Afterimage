"""Plan or execute conservative development checks without replacing release evidence."""
import argparse
from contextlib import nullcontext
from pathlib import Path
import json
import math
import sys
import subprocess
from changed_verification import Repository, make_plan, run_plan, development_lock


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plan', action='store_true', help='Read-only plan: does not build or run tests.')
    parser.add_argument('--base', help='Certified ancestor commit; an unverified base forces full checks.')
    parser.add_argument('--full', action='store_true', help='Escalate to all existing checks in the isolated copy.')
    parser.add_argument('--jobs', type=int, choices=[1, 2, 3], default=3)
    parser.add_argument('--timeout', type=float, default=600)
    parser.add_argument('--json', action='store_true', help='Print the complete plan, including bound input hashes.')
    args = parser.parse_args()
    if not math.isfinite(args.timeout) or args.timeout <= 0:
        parser.error('timeout must be positive')
    repo = Repository(Path(__file__).resolve().parent.parent)
    try:
        with nullcontext() if args.plan else development_lock(repo.root):
            plan = make_plan(repo, args.base, args.full)
            shown = plan if args.json else {key: plan[key] for key in ('scope', 'baseline', 'checkpoint', 'changes', 'stagedAlternatives', 'suites', 'reasons', 'blocked', 'fingerprint', 'releaseCertification')}
            if not args.json:
                shown['reusedSuiteCount'] = len(plan['reusedCoverage'])
            print(json.dumps(shown, ensure_ascii=False, indent=2), flush=True)
            if plan['blocked']:
                return 2
            if args.plan:
                return 0
            result = run_plan(repo, plan, args.jobs, args.timeout)
            print(json.dumps({k: v for k, v in result.items() if k not in ('checks', 'evidenceHashes')}, ensure_ascii=False, indent=2))
            return 0 if result['status'] in ('PASSED', 'NOT_RUN') else 1
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print('Verification blocked: ' + str(error) + '\nSelective checks require a Git maintenance checkout; python verify.py remains the full verification entry.', file=sys.stderr)
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
