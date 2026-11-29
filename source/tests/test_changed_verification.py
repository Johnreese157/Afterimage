"""Scheduling is conservative; selected execution cannot weaken release evidence."""
import copy
import json
from pathlib import Path
import subprocess
import tempfile
import time
import artifact_bootstrap  # managed TEMP even for direct unittest execution
import unittest
from unittest.mock import patch

import changed_verification as cv
from verification import FLAGS, REQUIRED, source_hashes

ENV = {'python': 'test-python', 'node': 'test-node', 'edgeVersion': 'test-edge',
       'edgeExecutableSha256': 'test-edge-hash', 'platform': 'test-platform'}


def passing_reports(root):
    """Synthetic records only in test-owned directories; never real release proof."""
    output = root / 'source/test-results'
    output.mkdir(parents=True, exist_ok=True)
    target = cv.sha(root / cv.ENTRY)
    inputs = source_hashes(root / 'source')
    cv.write_json(output / 'static-checks.json', {'passed': True, 'releaseSha256': target, 'sourceHashes': inputs})
    for name, count in REQUIRED.items():
        checks = [{'topicsChecked': 51, 'headingVisible': True, 'nativeDropdown': True, 'learningNavigation': True}] * count if name == 'learning' else ['fixture'] * count
        report = {'passed': count, 'total': count, 'checks': checks, 'releaseSha256': target,
                  'browser': {'product': 'Edg/' + ENV['edgeVersion']}}
        report.update({flag: True for flag in FLAGS.get(name, ())})
        path = output / (name + '.json')
        cv.write_json(path, report)
        cv.write_json(output / (name + '.execution.json'), {'status': 'PASSED', 'exitCode': 0, 'releaseSha256': target,
            'sourceHashes': inputs, 'reportSha256': cv.sha(path), 'node': ENV['node'], 'python': ENV['python'], 'startedUtc': '2000-01-01T00:00:00+00:00'})


def make_fixture(directory):
    root = Path(directory)
    (root / 'source/src').mkdir(parents=True)
    (root / 'source/tests').mkdir()
    (root / 'source/release').mkdir()
    (root / 'source/src/lcd.js').write_bytes(b'const sample=1;\n')
    (root / cv.ENTRY).write_bytes(b'fixture html')
    (root / 'source/release' / cv.ENTRY).write_bytes(b'fixture html')
    (root / '.gitignore').write_text('source/.verification-runs/\n', encoding='utf-8')
    (root / '.gitattributes').write_text('* -text\n', encoding='utf-8')
    (root / 'CHANGELOG.md').write_text('fixture log\n', encoding='utf-8')
    (root / 'source/tests/helper.cjs').write_text('module.exports=1;\n', encoding='utf-8')
    (root / 'source/tests/locale.cjs').write_text("require('./helper.cjs');\n", encoding='utf-8')
    policy = {'version': 2, 'docsOnly': ['CHANGELOG.md'], 'full': [cv.POLICY, 'source/*.py'],
              'rules': [{'paths': ['source/src/lcd.js'], 'suites': ['lcd-profile']}],
              'suiteEntries': {name: 'source/tests/' + name + '.cjs' for name in REQUIRED}}
    cv.write_json(root / cv.POLICY, policy)
    passing_reports(root)
    repo = cv.Repository(root)
    repo.git('init', '-q')
    repo.git('config', 'user.name', 'Verification fixture')
    repo.git('config', 'user.email', 'fixture@example.invalid')
    repo.git('add', '.')
    repo.git('commit', '-qm', 'Synthetic verified fixture')
    return repo


class SelectionTests(unittest.TestCase):
    def setUp(self):
        self.policy = cv.load_policy(Path(__file__).resolve().parents[2])

    def test_registry_and_counts_unchanged(self):
        # Preserve the 71 existing suites and their acceptance counts; add two
        # learning suites without replacing any original entry.
        additions = {'learning-tools': 16, 'learning-tools-browser': 7}
        self.assertEqual(len(set(REQUIRED) - set(additions)), 71)
        self.assertEqual({name: REQUIRED[name] for name in additions}, additions)
        self.assertEqual({name: REQUIRED[name] for name in ['player-progress', 'player-storage', 'player-browser']},
                         {'player-progress': 19, 'player-storage': 13, 'player-browser': 12})
        self.assertEqual({name: REQUIRED[name] for name in ['step-guide', 'step-guide-browser']},
                         {'step-guide': 10, 'step-guide-browser': 8})
        self.assertEqual(set(self.policy['suiteEntries']), set(REQUIRED))
        self.assertEqual({name: REQUIRED[name] for name in ['garden', 'garden-browser']},
                         {'garden': 8, 'garden-browser': 8})

    def test_no_change_and_exact_docs_only(self):
        for changes in ([], ['CHANGELOG.md'], ['VERIFICATION-POLICY.md']):
            self.assertEqual(cv.select(changes, self.policy, {}, 'baseline')['scope'], 'none')
        self.assertEqual(cv.select(['README.md'], self.policy, {}, 'baseline')['scope'], 'full')

    def test_unknown_missing_baseline_and_force_full(self):
        for changes, base, force in [(['unknown.js'], 'base', False), ([], None, False), ([], 'base', True)]:
            self.assertEqual(set(cv.select(changes, self.policy, {}, base, force=force)['suites']), cv.ALL)

    def test_union_and_existing_failure(self):
        plan = cv.select(['source/src/lcd.js', 'source/tests/sample.cjs'], self.policy,
                         {'source/tests/sample.cjs': {'save-system'}}, 'base', ['security'])
        self.assertEqual(plan['scope'], 'related')
        self.assertTrue({'save-system', 'security', 'locale-browser', 'themes-browser'} <= set(plan['suites']))

    def test_empty_diff_does_not_hide_failures(self):
        self.assertEqual(cv.select([], self.policy, {}, 'base', ['security'])['suites'], ['security'])
        self.assertEqual(cv.select([], self.policy, {}, 'base', ['*'])['scope'], 'full')

    def test_full_rules_do_not_swallow_owned_test_helpers(self):
        plan = cv.select(['source/tests/lcd-conditions-browser.cjs'], self.policy,
                         {'source/tests/lcd-conditions-browser.cjs': {'locale-browser'}}, 'base')
        self.assertEqual(plan['suites'], ['locale-browser'])
        self.assertTrue(cv.matches('source/tests/fixtures/deep/a.json', 'source/tests/fixtures/**'))
        self.assertFalse(cv.matches('source/tests/helper.cjs', 'source/*.cjs'))

    def test_transitive_helper_ownership(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'source/tests').mkdir(parents=True)
            for name, text in [('a.cjs', "require('./b.cjs')"), ('b.cjs', "require('./c.cjs')"), ('c.cjs', "require('./b.cjs')")]:
                (root / 'source/tests' / name).write_text(text, encoding='utf-8')
            owners = cv.test_owners(root, {'suiteEntries': {'locale': 'source/tests/a.cjs'}})
            self.assertEqual(owners['source/tests/c.cjs'], {'locale'})

    def test_actual_lcd_helper_and_public_browser_driver(self):
        root = Path(__file__).resolve().parents[2]
        owners = cv.test_owners(root, self.policy)
        self.assertIn('locale-browser', owners['source/tests/lcd-conditions-browser.cjs'])
        for entry in ['source/tests/browser.cjs', 'source/tests/onboarding-browser.cjs']:
            selected = cv.select([entry], self.policy, owners, 'base')
            self.assertTrue(cv.BROWSERS <= set(selected['suites']), entry)

    def test_scheduling_changes_require_full(self):
        for name in ['source/verification-policy.json', 'source/verify.py', 'source/tests/test_verification.py', '.gitignore', 'AGENTS.md']:
            self.assertEqual(cv.select([name], self.policy, {}, 'base')['scope'], 'full')

    def test_navigation_regions_are_narrow_but_global_styles_are_not(self):
        root = Path(__file__).resolve().parents[2]
        name = 'source/src/styles.css'
        before = (root / name).read_bytes()
        start = before.index(b'.top-nav {') + len(b'.top-nav {')
        after = before[:start] + b'\n  /* local selection fixture */' + before[start:]
        plan = cv.select([name], self.policy, {}, True, contents={name: (before, after)})
        self.assertEqual(plan['scope'], 'related')
        self.assertEqual(len(plan['suites']), 10)
        self.assertTrue({'themes-browser', 'locale-browser', 'workspace-browser'} <= set(plan['suites']))
        broad = cv.select([name], self.policy, {}, True, contents={name: (before, after + b'\nbody{color:red}')})
        self.assertTrue(cv.BROWSERS <= set(broad['suites']))

    def test_ui_mapping_never_downgrades_core_or_new_dependencies(self):
        for name in ['source/src/session.js', 'source/src/app-shell.js', 'source/src/save-manager.js', 'source/src/tracer-calibration.js']:
            self.assertEqual(cv.select([name], self.policy, {}, True)['scope'], 'full')
        name = 'source/src/workspace.js'
        self.assertEqual(cv.select([name], self.policy, {}, True)['scope'], 'related')
        plan = cv.select([name], self.policy, {}, True, contents={name: (b'LAB.locale.get()', b'LAB.session.reset()')})
        self.assertEqual(plan['scope'], 'full')

    def test_regions_require_unique_intact_boundaries(self):
        policy = {'regions': [{'path': 'file', 'start': '<a>', 'end': '</a>', 'suites': ['locale']}]}
        for after in [b'<a>new</a>outside', b'<a><a>new</a>', b'<b>new</a>', b'</a>new<a>']:
            self.assertIsNone(cv.scoped_suites('file', b'<a>old</a>', after, policy))

    def test_unsafe_paths_and_external_symlinks(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name in ['../secret', 'C:/secret', '/secret', 'source\\secret']:
                with self.assertRaises(ValueError):
                    cv.safe_file(root, name)

    def test_lock_contention_and_release(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with cv.development_lock(root):
                with self.assertRaises(ValueError):
                    with cv.development_lock(root):
                        pass
            with cv.development_lock(root):
                pass


class RepositoryTests(unittest.TestCase):
    def cleanup_directory(self):
        # Windows may briefly retain the fixture directory after Git exits.
        # Retry sharing violations only; persistent failures still fail tests.
        for attempt in range(10):
            try:
                self.directory.cleanup()
                return
            except PermissionError as error:
                if getattr(error, 'winerror', None) != 32 or attempt == 9:
                    raise
                time.sleep(0.1)

    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.cleanup_directory)
        self.repo = make_fixture(self.directory.name)
        self.root = self.repo.root
        self.base = self.repo.resolve('HEAD')
        self.environment = patch.object(cv, 'environment', return_value=ENV)
        self.environment.start()
        self.addCleanup(self.environment.stop)

    def test_baseline_uses_git_blobs_and_rejects_tampered_proof(self):
        self.assertTrue(cv.certified_baseline(self.repo, self.base))
        record = self.root / 'source/test-results/locale.execution.json'
        data = json.loads(record.read_text())
        data['reportSha256'] = 'tampered'
        cv.write_json(record, data)
        self.repo.git('add', '.')
        self.repo.git('commit', '-qm', 'Corrupt fixture proof')
        self.assertFalse(cv.certified_baseline(self.repo, self.repo.resolve('HEAD')))
        self.assertEqual(cv.find_baseline(self.repo), self.base)

    def test_baseline_rejects_missing_inputs_and_nonancestor(self):
        (self.root / 'source/src/lcd.js').unlink()
        self.repo.git('add', '-u')
        self.repo.git('commit', '-qm', 'Remove a verified input')
        later = self.repo.resolve('HEAD')
        self.assertFalse(cv.certified_baseline(self.repo, later))
        self.repo.git('checkout', '--detach', self.base)
        self.assertFalse(cv.certified_baseline(self.repo, later))

    def test_unverified_commit_carrying_old_reports_is_not_a_checkpoint(self):
        (self.root / 'unknown-input.dat').write_bytes(b'unverified')
        self.repo.git('add', '.')
        self.repo.git('commit', '-qm', 'Unknown input without new verification')
        self.assertFalse(cv.certified_baseline(self.repo, self.repo.resolve('HEAD')))
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_accumulates_committed_staged_unstaged_and_untracked(self):
        code = self.root / 'source/src/lcd.js'
        code.write_text('const sample=2;\n', encoding='utf-8')
        self.repo.git('add', '.')
        self.repo.git('commit', '-qm', 'Unverified product change')
        (self.root / 'source/tests/helper.cjs').write_text('module.exports=2;\n', encoding='utf-8')
        self.repo.git('add', 'source/tests/helper.cjs')
        (self.root / 'CHANGELOG.md').write_text('changed log\n', encoding='utf-8')
        (self.root / 'new-file.js').write_text('new input\n', encoding='utf-8')
        plan = cv.make_plan(self.repo)
        self.assertEqual(plan['baseline'], self.base)
        self.assertTrue({'source/src/lcd.js', 'source/tests/helper.cjs', 'CHANGELOG.md', 'new-file.js'} <= set(plan['changes']))
        self.assertEqual(plan['scope'], 'full')

    def test_rename_and_delete_are_not_lost(self):
        (self.root / 'source/src/lcd.js').rename(self.root / 'source/src/renamed.js')
        changes = self.repo.changes(self.base)
        self.assertIn('source/src/lcd.js', changes)
        self.assertIn('source/src/renamed.js', changes)

    def test_staged_change_restored_in_worktree_is_still_reported(self):
        code = self.root / 'source/src/lcd.js'
        original = code.read_bytes()
        code.write_bytes(b'staged variant')
        self.repo.git('add', 'source/src/lcd.js')
        code.write_bytes(original)
        plan = cv.make_plan(self.repo)
        self.assertIn('source/src/lcd.js', plan['changes'])
        self.assertEqual(plan['scope'], 'related')

    def test_unrelated_success_does_not_clear_failed_suite(self):
        path = self.root / 'source/test-results/security.execution.json'
        record = json.loads(path.read_text())
        record['status'] = 'FAILED'
        cv.write_json(path, record)
        previous = {'status': 'PASSED', 'startedUtc': '2026-01-01', 'finishedUtc': '2026-01-02',
                    'pendingFailures': [], 'checks': {'locale': {'status': 'PASSED'}}}
        self.assertIn('security', cv.pending_failures(self.root, previous))
        previous['checks']['security'] = {'status': 'PASSED'}
        self.assertNotIn('security', cv.pending_failures(self.root, previous))

    def test_plan_is_read_only_and_known_change_is_related(self):
        (self.root / 'source/src/lcd.js').write_text('const sample=3;\n', encoding='utf-8')
        before = cv.inventory(self.repo)
        plan = cv.make_plan(self.repo)
        self.assertEqual(plan['scope'], 'related')
        self.assertEqual(plan['suites'], ['lcd-profile'])
        self.assertEqual(before, cv.inventory(self.repo))
        self.assertFalse((self.root / cv.RUNS).exists())

    def test_no_test_plan_cannot_skip_a_later_edit(self):
        plan = cv.make_plan(self.repo)
        self.assertEqual(plan['scope'], 'none')
        (self.root / 'source/src/lcd.js').write_bytes(b'new edit after planning')
        with self.assertRaises(ValueError):
            cv.run_plan(self.repo, plan)

    def test_changed_environment_and_invalid_policy_require_full(self):
        with patch.object(cv, 'environment', return_value={**ENV, 'node': 'another-node'}):
            self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')
        (self.root / cv.POLICY).write_text('{broken', encoding='utf-8')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_manual_generated_html_edit_blocks_execution(self):
        (self.root / cv.ENTRY).write_bytes(b'hand edited')
        with patch('build.render_html', return_value='fixture html'):
            plan = cv.make_plan(self.repo)
        self.assertTrue(plan['blocked'])
        with self.assertRaises(ValueError):
            cv.run_plan(self.repo, plan)

    def test_conflicts_do_not_produce_a_skip(self):
        # Conflict detection is independent from classification.
        original = self.repo.git
        def git(*args, **kwargs):
            return b'unmerged entry' if args == ('ls-files', '-u') else original(*args, **kwargs)
        with patch.object(self.repo, 'git', side_effect=git):
            with self.assertRaises(ValueError):
                cv.make_plan(self.repo)

    def fake_execute(self, command, cwd, log, timeout):
        self.assertNotEqual(cwd, self.root / 'source')
        passing_reports(cwd.parent)
        log.write_text('fixture execution', encoding='utf-8')
        return {'status': 'PASSED', 'exitCode': 0}

    def test_ignored_generated_entries_still_reject_manual_edits(self):
        self.repo.git('rm', '--cached', *sorted(cv.HTML))
        with (self.root/'.gitignore').open('a', encoding='utf-8') as f:
            f.write('\n'+'\n'.join('/'+p for p in sorted(cv.HTML))+'\n')
        self.repo.git('add', '.gitignore')
        self.repo.git('commit', '-qm', 'Synthetic source-only layout')
        self.assertTrue(cv.HTML <= cv.inventory(self.repo).keys())
        (self.root/cv.ENTRY).write_bytes(b'hand edited ignored entry')
        with patch('build.render_html', return_value='fixture html'):
            plan=cv.make_plan(self.repo)
        self.assertIn('Generated HTML differs from source: '+cv.ENTRY, plan['blocked'])
        with self.assertRaises(ValueError): cv.run_plan(self.repo, plan)

    def test_source_only_checkpoint_does_not_invent_working_tree_inputs(self):
        self.repo.git('rm', '--cached', *sorted(cv.HTML))
        with (self.root/'.gitignore').open('a', encoding='utf-8') as f:
            f.write('\n'+'\n'.join('/'+p for p in sorted(cv.HTML))+'\n')
        for name in cv.HTML: (self.root/name).unlink()
        self.repo.git('add', '.gitignore')
        self.repo.git('commit', '-qm', 'Synthetic fresh source checkout')
        def build_and_execute(command, cwd, log, timeout):
            for name in cv.HTML:
                target=cwd.parent/name;target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(b'fixture html')
            return self.fake_execute(command, cwd, log, timeout)
        with patch.object(cv, 'find_baseline', return_value=None):
            plan=cv.make_plan(self.repo)
        self.assertEqual(plan['scope'], 'full')
        self.assertFalse(plan['blocked'])
        with patch.object(cv, 'execute', side_effect=build_and_execute):
            result=cv.run_plan(self.repo, plan)
        self.assertEqual(result['status'], 'PASSED', result)
        self.assertFalse(any((self.root/name).exists() for name in cv.HTML))
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'none')
        self.assertFalse(cv.make_plan(self.repo)['blocked'])
        built=self.root/cv.RUNS/result['run']/'worktree'/cv.ENTRY
        built.write_bytes(b'tampered generated evidence')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def related_plan(self):
        (self.root / 'source/src/lcd.js').write_text('const sample=4;\n', encoding='utf-8')
        return cv.make_plan(self.repo)

    def test_execution_isolated_and_identical_pass_can_be_reused(self):
        plan = self.related_plan()
        formal = self.root / 'source/test-results/lcd-profile.json'
        before = formal.read_bytes()
        with patch.object(cv, 'execute', side_effect=self.fake_execute):
            result = cv.run_plan(self.repo, plan)
        self.assertEqual(result['status'], 'PASSED', result)
        self.assertFalse(result['releaseCertification'])
        self.assertEqual(formal.read_bytes(), before)
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'none')
        # Reusing requires intact suite reports, not only a summary status.
        report = self.root / cv.RUNS / result['run'] / 'worktree/source/test-results/lcd-profile.json'
        report.write_text('{}', encoding='utf-8')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_success_exit_with_missing_or_failed_assertions_is_failure(self):
        plan = self.related_plan()
        def execute(command, cwd, log, timeout):
            result = self.fake_execute(command, cwd, log, timeout)
            if command[0] == 'node':
                (cwd / 'test-results/lcd-profile.json').write_text('{}', encoding='utf-8')
            return result
        with patch.object(cv, 'execute', side_effect=execute):
            result = cv.run_plan(self.repo, plan)
        self.assertEqual(result['status'], 'FAILED')
        self.assertIn('lcd-profile', cv.make_plan(self.repo)['suites'])

    def test_midrun_change_invalidates_success(self):
        plan = self.related_plan()
        def execute(command, cwd, log, timeout):
            result = self.fake_execute(command, cwd, log, timeout)
            (self.root / 'source/src/lcd.js').write_text('newer edit', encoding='utf-8')
            return result
        with patch.object(cv, 'execute', side_effect=execute):
            result = cv.run_plan(self.repo, plan)
        self.assertEqual(result['status'], 'INPUTS_CHANGED', result)
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_interrupted_and_corrupt_runs_cannot_authorize_skip(self):
        pointer = self.root / cv.RUNS / 'latest.json'
        cv.write_json(pointer, {'run': '../../outside', 'sha256': 'invalid'})
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')
        name = '20261026T010000Z-12345678'
        result = self.root / cv.RUNS / name / 'result.json'
        cv.write_json(result, {'schemaVersion': 1, 'run': name, 'scope': 'related', 'status': 'RUNNING', 'pendingFailures': []})
        cv.write_json(pointer, {'run': name, 'sha256': cv.sha(result)})
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_index_changed_after_planning_prevents_execution(self):
        plan = self.related_plan()
        self.repo.git('add', 'source/src/lcd.js')
        with patch.object(cv, 'execute') as execute:
            result = cv.run_plan(self.repo, plan)
        execute.assert_not_called()
        self.assertEqual(result['status'], 'FAILED')

    def test_full_delegates_to_original_runner_and_rejects_incomplete_evidence(self):
        plan = cv.make_plan(self.repo, force=True)
        calls = []
        def execute(command, cwd, log, timeout):
            calls.append(command)
            return self.fake_execute(command, cwd, log, timeout)
        with patch.object(cv, 'execute', side_effect=execute):
            result = cv.run_plan(self.repo, plan)
        self.assertTrue(result['fullSnapshotVerified'])
        self.assertEqual(calls[0][1], 'verify.py')
        self.assertFalse(result['releaseCertification'])
        def incomplete(command, cwd, log, timeout):
            record = self.fake_execute(command, cwd, log, timeout)
            (cwd / 'test-results/security.json').unlink()
            return record
        with patch.object(cv, 'execute', side_effect=incomplete):
            result = cv.run_plan(self.repo, plan)
        self.assertEqual(result['status'], 'FAILED')

    def full_run(self):
        with patch.object(cv, 'execute', side_effect=self.fake_execute):
            result = cv.run_plan(self.repo, cv.make_plan(self.repo, force=True))
        self.assertEqual(result['status'], 'PASSED', result)
        return result

    def test_full_development_checkpoint_survives_git_commit(self):
        (self.root / 'source/src/lcd.js').write_bytes(b'new tested bytes')
        run = self.full_run()
        self.repo.git('add', '.')
        self.repo.git('commit', '-qm', 'Commit identical tested bytes')
        plan = cv.make_plan(self.repo)
        self.assertEqual(plan['scope'], 'none')
        self.assertEqual(plan['baseline'], 'development:' + run['run'])
        self.assertEqual(len(plan['reusedCoverage']), len(REQUIRED))
        self.assertEqual(cv.run_plan(self.repo, plan)['executedSuites'], [])

    def test_consecutive_related_edits_keep_unaffected_coverage(self):
        self.full_run()
        for number in (10, 11):
            (self.root / 'source/src/lcd.js').write_bytes(str(number).encode())
            plan = cv.make_plan(self.repo)
            self.assertEqual(plan['scope'], 'related')
            self.assertEqual(plan['suites'], ['lcd-profile'])
            self.assertEqual(len(plan['reusedCoverage']), len(REQUIRED) - 1)
            with patch.object(cv, 'execute', side_effect=self.fake_execute):
                result = cv.run_plan(self.repo, plan)
            self.assertEqual(result['status'], 'PASSED', result)
            self.assertEqual(cv.make_plan(self.repo)['scope'], 'none')
        (self.root / 'source/tests/helper.cjs').write_bytes(b'changed helper')
        self.assertEqual(cv.make_plan(self.repo)['suites'], ['locale'])

    def test_failed_full_run_retries_only_known_failures(self):
        def fail_security(command, cwd, log, timeout):
            record = self.fake_execute(command, cwd, log, timeout)
            path = cwd / 'test-results/security.execution.json'
            data = json.loads(path.read_text())
            data.update(status='FAILED', exitCode=1)
            cv.write_json(path, data)
            return {**record, 'status': 'FAILED', 'exitCode': 1}
        with patch.object(cv, 'execute', side_effect=fail_security):
            result = cv.run_plan(self.repo, cv.make_plan(self.repo, force=True))
        self.assertEqual(result['pendingFailures'], ['security'])
        plan = cv.make_plan(self.repo)
        self.assertEqual(plan['scope'], 'related')
        self.assertEqual(plan['suites'], ['security'])
        self.assertEqual(len(plan['reusedCoverage']), len(REQUIRED) - 1)
        with patch.object(cv, 'execute', side_effect=self.fake_execute):
            self.assertEqual(cv.run_plan(self.repo, plan)['status'], 'PASSED')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'none')

    def test_parent_evidence_and_plan_tampering_require_full(self):
        parent = self.full_run()
        with patch.object(cv, 'execute', side_effect=self.fake_execute):
            child = cv.run_plan(self.repo, self.related_plan())
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'none')
        path = self.root / cv.RUNS / parent['run'] / 'worktree/source/test-results/security.json'
        path.write_bytes(b'{}')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')
        # A recomputed plan is not silently accepted without its bound digest.
        path = self.root / cv.RUNS / child['run'] / 'plan.json'
        path.write_bytes(b'{}')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_checkpoint_does_not_hide_staged_alternative_or_new_file(self):
        self.full_run()
        path = self.root / 'source/src/lcd.js'
        original = path.read_bytes()
        path.write_bytes(b'staged-only bytes')
        self.repo.git('add', 'source/src/lcd.js')
        path.write_bytes(original)
        plan = cv.make_plan(self.repo)
        self.assertEqual(plan['scope'], 'related')
        self.assertEqual(plan['stagedAlternatives'], ['source/src/lcd.js'])
        (self.root / 'source/tests/new.cjs').write_bytes(b'// new input')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_checkpoint_environment_and_core_changes_require_full(self):
        self.full_run()
        with patch.object(cv, 'environment', return_value={**ENV, 'edgeExecutableSha256': 'changed'}):
            self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')
        (self.root / 'source/verify.py').write_bytes(b'# changed build gate')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_evidence_deleted_after_no_test_plan_cannot_skip(self):
        run = self.full_run()
        plan = cv.make_plan(self.repo)
        (self.root / cv.RUNS / run['run'] / 'worktree/source/test-results/security.json').unlink()
        with self.assertRaises(ValueError):
            cv.run_plan(self.repo, plan)

    def test_git_commit_during_execution_still_invalidates_run(self):
        plan = self.related_plan()
        def commit_during(command, cwd, log, timeout):
            result = self.fake_execute(command, cwd, log, timeout)
            if command[0] == 'node':
                self.repo.git('add', '.')
                self.repo.git('commit', '-qm', 'Concurrent commit')
            return result
        with patch.object(cv, 'execute', side_effect=commit_during):
            result = cv.run_plan(self.repo, plan)
        self.assertEqual(result['status'], 'INPUTS_CHANGED')
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')

    def test_full_runner_failure_without_named_suite_failure_stays_full(self):
        def package_failure(command, cwd, log, timeout):
            result = self.fake_execute(command, cwd, log, timeout)
            return {**result, 'status': 'FAILED', 'exitCode': 1}
        with patch.object(cv, 'execute', side_effect=package_failure):
            result = cv.run_plan(self.repo, cv.make_plan(self.repo, force=True))
        self.assertEqual(result['pendingFailures'], ['*'])
        self.assertEqual(cv.make_plan(self.repo)['scope'], 'full')


if __name__ == '__main__':
    unittest.main()
