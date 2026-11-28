# LE-9000 maintenance verification

## Single update log

- Root `CHANGELOG.md` is the sole maintained AFTERIMAGE update log. Append each completed product, build, workflow or documentation change there in chronological order, with its scope, commit reference, checks actually executed, remaining limitations and evidence links. Update its date navigation and last product-change reference when applicable. Phase reports are supporting evidence; do not maintain another parallel changelog or update historical snapshots. `source/CHANGELOG.md` is a frozen historical copy with a pointer to the root log. This documentation rule does not change test selection, assertions, build levels or release requirements below.

## Development and delivery levels

- L1 is ordinary development: build affected HTML with the existing builders and run the impact-selected checks. Do not automatically build a Release EXE, portable/source ZIP, or formal acceptance report.
- L2 covers native host, windows, cross-Section navigation, storage and asynchronous lifecycle integration: use the native Debug build and appropriate isolated native tests. Build Release only when a test specifically requires Release behavior; this does not authorize packaging.
- L3 requires an explicit request for stage acceptance, a manual test package or a release candidate. Only then run applicable delivery regression, Release build, packaging, artifact hash binding and the formal report. A commit is not a delivery request.
- The verification scope below is independent of delivery level. A required full development run does not authorize L3. Reuse valid unchanged-input evidence through the existing policy, keep logs in files and summarize results, failures, changed files and commits. Use Git branches/commits/worktrees for rollback; do not routinely archive history or source ZIPs.
- Build commands and Debug test selection are in `desktop/README.md`. Do not run two builders concurrently against the same publication tree.

## Verification requirements

- Keep the existing test inventory, assertion counts and acceptance checks in `source/verification.py`. Test selection changes execution scope, not the meaning of a pass.
- Before executing verification for a change, run `python verify_changed.py --plan` in `source/`. Review the comparison checkpoint, changed files and selection reasons. Prefer the latest evidence-validated development checkpoint; otherwise use a certified ancestor. Include untracked inputs and explicitly staged alternatives. A Git commit of already-tested bytes does not itself require tests.
- For a `related` plan, run `python verify_changed.py`. For `none`, do not repeat software tests unless a concrete unresolved concern calls for escalation. `--full` can increase scope; do not invent a skip flag or silently remove selected suites.
- A `full` plan can be fulfilled by the existing `python verify.py --jobs 3 --timeout 600` when creating a formal verification baseline. Do not first run the same full suite in the development copy and then repeat it solely to obtain formal reports.
- Debug and run the affected test first, then perform any required broader verification. A test-initialization failure is not a reason to repeatedly rerun unrelated suites during debugging.
- Unknown/new inputs, missing trustworthy baselines, core/build/policy changes, corrupt evidence and unresolved interrupted runs must not be classified as safe skips. Only the exact non-product documentation exemptions in the policy may skip software checks.
- Policies are versioned in `source/verification-policy.json`. Any policy or selector change requires full verification after its focused tests pass. Do not weaken rules merely to make the current change cheaper to validate.
- Development checks run existing tests in a separate copy under `source/.verification-runs/`. Never copy their partial reports over formal release evidence or report unexecuted checks as passed. Tests exercise working-tree bytes; differing staged bytes are not thereby certified.
- A full development run can anchor subsequent development checks without becoming a release certificate. Related runs replace only their selected suite coverage and retain validated, unaffected evidence through a hash-bound chain. Report executed suites separately from reused coverage. Known failures must be retried; interrupted runs, broken evidence or changed environments cannot authorize reuse.
- Use the policy's registered presentation regions for narrow navigation/style edits only when every changed byte fits intact boundaries. Edits elsewhere use the broader file rule. New module references, controller/storage changes and unknown ownership stay full; do not manually override a planner decision to save time.
- A new user-facing HTML must still be rebuilt with `python build.py --sync-entry`. The development runner builds only its isolated copy. Before a formal release, use the unchanged full verifier and packaging gate against the delivered bytes.
- Report the selected scope, actual results, unresolved failures and any manual review needed. Visual changes need actual page inspection; teaching-information changes need source/manual review even if software tests are not selected.
- Keep Git rollback points for substantial changes. Details, limits and commands are in `VERIFICATION-POLICY.md`.
- Use the shared artifact manager for disposable test resources; see `ARTIFACT-LIFECYCLE.md`. Browser probes must use `source/tests/browser-resources.cjs`, including explicit per-run downloads. Do not introduce new unmanaged profile or extraction directories.
- Run ad-hoc commands through `python source/artifacts.py run <program> <absolute-script> ...`; keep necessary diagnostics in project evidence paths. Historical copied source under `tmp` or `.verification-runs` is evidence, not the maintenance entry point.
- Preserve referenced evidence and user data. Capacity limits stop new work; they do not authorize deleting unknown files, checkpoints, backups or user saves.
