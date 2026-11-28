# Learning tools implementation — 2026-10-31

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

Scope: settlement-linked revision, evidence-based skill summaries, offline search,
persistent experiment notes, process-route guidance, and inspection/retouch exercises.
No new device state, machining equations, scoring rules, timers, or NPC system.

Rollback: `backup/pre-learning-tools-20261031` (`0c6baa75`) preserves the pre-existing
working tree, including the current garden translations. The working branch and
normal Git index were not reset.

Execution order and acceptance:

1. Link failed checks to existing topics/demonstrations; return from the isolated
   exercise to the original work order without altering its result/history.
2. Summarise recent completed attempts by skill, mode and scoring version. Unknown
   checks are not failures; missing samples are not passes. Exploration has no score.
3. Search existing topics, demonstrations, tools and fault codes locally in all
   three UI languages. Opening a result must reach the actual existing destination.
4. Save bounded experiment records with user progress. Validate before replacing,
   migrate older user archives, preserve dirty state on write failure, and isolate
   notes between saves. Never import an experiment snapshot into the device.
5. Present a route based on public work-order conditions and existing supported
   modes. Independent practice must not reveal contextual answers before submission.
6. Add optional inspection/retouch decisions using explicitly supplied hypothetical
   observations; feedback links to existing lessons and never predicts real fit.
7. Test focused state/storage/UI boundaries, then follow `verify_changed.py --plan`.
   Review three-language layouts and offline entry; rebuild the user-facing HTML.

Teaching basis: FE-100, September 2006, 40341-P902K, Appendix A (printed A-1–A-6),
§4.4–4.7, especially printed 4-60–4-61. Existing model limitations remain in force.
Manual source: https://usedsantinelli.com/wp-content/uploads/2014/06/LE9000SX-OME-K.pdf

Architecture: learning selectors and search read existing authored data/results;
the shell owns save admission and navigation; the existing demo player owns temporary
practice isolation. Notebook metadata belongs to user progress, not session events.
No current-work-order answers are inferred from unsubmitted independent results.

## User entry points

- The top navigation opens **Find lessons and tools**. The overlay also contains
  the process-route guide, four inspection decisions and the experiment notebook.
- Settlement cards link failed checks to existing lessons and isolated demonstrations.
- The player overview groups skill records by practice mode and assessment version,
  with a suggested revision item based on recent failed checks.
- The experiment bench's existing record action adds notes to the current player
  save; its notebook button opens review, export and individually confirmed deletion.

## Contextual experiment entry — 2026-10-31

The terminal explains the bench as parameter comparison rather than an isolated-copy
implementation detail. PD, height, blocking, blank coverage, section and groove
lessons link to the relevant experiment. Related failed-check cards and revision
pages expose the same links. Chinese, English and Japanese labels, questions and
observation prompts are authored together in `learning.js`.

Opening a link captures the **current** workbench conditions, starts a single-variable
comparison and selects the relevant topic. It does not replay a historical result,
change a device setting, dispatch a machine event or load another save. The previous
experiment draft, topic and section can be restored with Undo; recorded notes remain.
Independent practice retains its existing pre-submission answer restriction. Active
demonstrations and pending save/load transitions reject contextual entry.

The existing controller owns capture and routing. The shell checks admission and
closes its own overlays; the learning module supplies only static questions and
selectors. No new module dependency, storage schema or processing equation was added.
Rollback: `refs/backup/20261031-experiment-links` (`82f593f8`).

Regression coverage extends the existing learning suites: actual lesson and result
button clicks, draft Undo, session/result preservation, independent-mode protection,
language switching and 360-pixel layouts. Existing suite groups remain unchanged.

Validation: `python verify_changed.py --plan` selected `full` with no blockers.
Focused learning logic (16 groups), diagram logic (24 groups), locale logic
(23 groups) and real Edge learning tools (7 groups) passed. The final single-build
run `python verify.py --jobs 3 --timeout 600` returned 0: 31 logic suites,
42 real Edge suites and the static gate passed (74/74, no unverified suites).
The static phase passed 91 Python tool checks. All three 360-pixel experiment
screenshots were visually reviewed. Temporary resources reported `remainingRuns: 0`.
The delivered HTML SHA-256 is
`fa03d8b9cca4f59b802243b9f6ecf4b73f71262600b4f933fce632a98899e354`;
root and `source/release` copies match. See `TEST-RESULTS.md` for suite evidence.

## Data and compatibility

Player progress is schema 4; versions 1–3 migrate with an empty notebook. The outer
user archive remains schema 2; device session schema/replay, scoring rules and
IndexedDB version are unchanged. Notes contain frozen experiment snapshots and
results, not another live controller. Changing work orders keeps this notebook;
loading another user save replaces its notes and clears the old live experiment.
Existing A/B comparison retains its same-baseline restriction.

Notebook limits are 20 records and 4 MiB, within the existing 32 MiB user archive
limit. Reaching a limit rejects the new entry; it never deletes old notes. Recording
changes memory and marks the user save dirty. Only a successful existing storage
write clears that flag. Player exports/recovery include notes; raw practice JSON
does not. Standalone notebook export is a portable record, not a device-state import.
Older application builds can reject schema 4. Keep a pre-upgrade archive when using
the source rollback point; source rollback alone does not downgrade saved data.

The added learning strings have Chinese, British English and Japanese versions.
Device labels/abbreviations, user-authored titles and file-format keys retain their
existing identities. Inspection exercises are optional, unscored, and carry manual
references. No new claim of physical fit, cord tension or optical certification is made.

## Verification

The selector requires full verification because this change adds modules and changes
the user-progress schema and test registry. New focused suites retain all existing
test acceptance criteria: 16 logic groups and 7 offline browser groups. They cover
revision isolation, tri-language search, bounded notes, legacy migration, write
failure/retry, reload and slot isolation, theme/narrow-screen layouts, and independent
practice's submission boundary. Final run evidence is recorded after execution.

Final delivered entry: `8f4fff3befff4800840c5b9b667d115f94e8f2120ce5344fc3dca5d320cb606c`
(6,280,422 bytes). Root entry and `source/release` match byte-for-byte.

- `python verify.py --jobs 3 --timeout 600`: **74/74 gates passed**, including all
  73 maintained runtime suites and the static gate. Static tooling ran 85 tests.
- Added logic: **16/16**; actual offline Edge learning workflow: **7/7**.
  Runtime: Windows, Edge 156.0.4314.50, fresh isolated profiles, network disabled.
- Reviewed actual screenshots for the route at desktop width and notebook in all
  three languages at 360px. Numeric cells and column headings stay on one line;
  English dates use British ordering. Existing theme checks also passed.
- The first full pass had 72/74 gates: one obsolete page-memory assertion and one
  legacy fixture containing the new notebook field. Both tests were corrected to
  exercise the new contract without changing their assertion-group counts. They
  passed focused retesting and the final full pass. An earlier focused browser run
  also caught a stale-language notebook caption; the final suite checks that case.
- Managed browser profiles/downloads were reclaimed; the final verifier reported
  zero remaining managed runs. Evidence and screenshots remain in `test-results`.

Evidence: `TEST-RESULTS.md`, `release-manifest.json`,
`test-results/learning-tools.json`, `test-results/learning-tools-browser.json`,
and their final execution ledgers. Older evidence retains its own hashes and is
not counted as final verification. No new ZIP/EXE, real-device validation, native
directory-permission validation, or other-browser validation is claimed.
