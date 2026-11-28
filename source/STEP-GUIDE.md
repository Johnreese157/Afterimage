# Optional Workbench Guide — Execution Record

## 2026-11-10 · Current guide identity

The workbench guide and player-entry copy now use `伊莉丝` / `Iris` / `イリス`, matching the current Garden heroine. Optical Lab uses the same three display names. Only names and self-introductions were relabelled; the existing procedural wording, lessons, controls, saved preferences and completion rules are unchanged. Internal CSS identifiers and historical records retain their original names for compatibility. The Paulette persona notes below describe the earlier implementation, not the current guide's identity.

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

Scope: first-save invitation, optional procedural guidance, reuse of the existing
manual/demo/inspection surfaces, and persistent player preference. No second
device controller, scoring system, automatic operation, or portrait assets.

Rollback baseline: `backup/pre-paulette-guide-20261028` / `5329a442704a9ef981543db54c68820d3ef8d28d`.
This snapshot preserves tracked work and the existing player benchmark; previous
untracked evidence remains in place. It does not include disposable resources.

Execution checklist:
- [x] Share current-eye trace/block/workpiece readiness between workflow and guide.
- [x] Version player guide metadata; migrate old progress without unsolicited invitations.
- [x] Invite only after a genuinely new player save is written and admitted.
- [x] Provide optional, dismissible Paulette guidance without obscuring machine controls.
- [x] Reuse work order, manual, demo and inspection destinations with stable identifiers.
- [x] Pause practice guidance during save dialogs, route changes and settlement; reject stale actions. During demonstrations, use the existing demo player's steps instead of practice progress.
- [x] Focused checks: modes, storage failure, restore and a real two-eye browser journey.
- [x] Inspect multilingual/theme/responsive rendering and build the single-file entry.

Integration gate: use the unchanged verification selector and the extended suite
registry (previous suites retained; `step-guide` and `step-guide-browser` added).
Final run identifiers and actual integration results belong in CHANGELOG.md.

Data ownership: player-progress schema 2 adds `guide` version 1 (choice, current
attempt ID, order-read acknowledgement). Schema 1 progress migrates to guide off.
The device session format/replay version and save envelope schema remain unchanged.
Only reading and preferences are stored; the next operation is re-derived from
current device state. New attempts retain preference, resetting reading only.
The first invitation writes its choice through the existing Save Manager. Later
choices follow manual saving and existing dirty guards. Failed writes stay dirty.

Unified entry update (2026-10-28): player-progress schema 3 adds `playerName`.
New saves use an empty name until naming succeeds; imported schema 1/2 uses null
and retains the legacy profile display name without a forced naming prompt.
Names are saved with progress, exported with player backups, and retained across
attempts. The device session and archive envelope formats are unchanged.
New users no longer select or create an operator separately. Existing internal
ownership IDs and legacy archive management remain compatible. Naming commits
through the existing revision-checked save writer before the invitation appears.
Blank/invalid names and failed writes stay on the naming screen. Returning to
the menu or reloading preserves the unnamed save for later completion.
Rollback baseline: `backup/pre-player-entry-20261028`; older readers do not
support schema 3, so application rollback must use a compatible save copy.

Implementation boundaries: practice.readiness owns shared workpiece readiness;
app.js exports a public procedure projection and controlled navigation;
step-guide.js selects authored lessons without accessing a controller;
step-guide-view.js owns DOM only; app-shell.js coordinates player metadata, modal
priority and persistence. Existing topics and demos remain the content source.
No guide operation dispatches a device event or computes a score.

Focused evidence: test-results/geometry-guides-startup/focused-916495b1 (8 browser
groups, including actual right/left processing and automatic settlement), and
test-results/final-polish/focused-bc6ccc99 (10 guide groups and existing numerical
regression). These are development evidence, not a new packaged-release certificate.

Persona source: https://hikarifield.co.jp/maitetsu_lastrun/character.html
The official profile describes Hinai Paulette as diligent, mature, cautious,
practical and skilled at coordinating relationships, with difficulty handling
sudden surprises. Dialogue here is original, patient and concrete, not game-script
quotation. The speaker label is localised as `伊莉丝`, `Paulette` and `ポーレット` in Chinese, English and Japanese respectively.
No portrait, voice, copied game dialogue or game asset is included.

Teaching references remain the existing topic source links: tracing (manual
4-4–4-10), layout (4-11–4-14), blocking (4-18–4-20), processing (4-21–4-23)
and safety. External marking/blocking instructions describe an action to perform;
they do not claim the simulator senses unmodeled physical work.

Acceptance: opting out leaves all manuals and examples available. Reading an
instruction never completes a machine step. Independent practice receives public
procedure, not hidden target answers. Exploration remains unscored and untimed.
Guide changes use the player save/dirty guard; failed writes remain unsaved.

## Paulette / existing teaching integration — 2026-10-28

Rollback: `backup/pre-guide-integration-20261028` / `d0f56dff`.
Implementation branch: `feature/paulette-integration-20261028`.
No session, save-envelope or player-progress schema changes are involved.

```mermaid
flowchart TD
  A[Real controls] --> B[Existing session / engine]
  B --> C[practice.procedure + readiness]
  C --> D[Public projection in app.js]
  E[Existing guidance topic mapping] --> D
  D --> F[step-guide selects current cue]
  F --> G[Paulette + targeted control + existing manual]
  G --> H[Existing demo-player]
  H --> I[Existing demo step / target / check]
  I --> G
  H --> J[Existing backup / restore]
  J --> B
```

Execution sequence and ownership:

1. `practice.procedure` resolves real tracing, loading, blocking, mounting,
   chuck, cover and processing gates. The original practice guide and Paulette
   both consume this resolver. Dialogue cannot advance a device.
2. `step-guide` adds learning-only reading cues. It distinguishes setup,
   installing, supported tracing, manual stylus placement, removal, DATA SET,
   layout checks, marking checks and actual blocking. The other-eye handoff
   follows open-cover / release / remove / R/L as separate actual conditions.
3. `app-shell` owns temporary reading acknowledgements, keyed to the current
   slot/attempt and relevant public inputs. New inputs invalidate applicable
   checks. They are not persisted as completed physical operations; restoring
   a save re-derives the actual step from the session.
4. Starting guidance opens the existing work order. The same guide view docks
   inside that modal so its acknowledgement stays accessible. Closing it uses
   the existing history-aware workspace close path. Async follow-up navigation
   checks the current context and cue before acting.
5. Explicit requests reveal the actual controls. Automatic changes follow only
   when the user has not pinned a view or selected manual reading. Background
   ticks do not repeatedly redirect or focus the user. Guide highlighting has
   its own class and never clears the demonstration's highlight.
6. At layout checks, the existing `guidance` topic mapping follows the selected
   panel field/action. Demo recommendations use the existing catalog, including
   height and monocular PD examples. Reading pages retain their manual pin.
7. Watch / try actions use `startDemo`; return uses `exitDemo`. Paulette reads
   the original demo step/error text and the original player retains playback,
   checking and target highlighting. Original description returns when guidance
   is off. Demo watching never completes or saves the player's real work.
8. Actual device feedback is shown beside the current cue without interpreting
   localized strings as error codes. Feedback expires when the gate/eye changes
   or a controller is replaced. Independent evaluation text remains hidden.
9. Chinese, English and Japanese cues describe one immediate action at a time.
   Busy installation/tracing/processing cues collapse; the next actionable cue
   reopens. No portrait, voice, extra timer or new scoring mechanism is added.

Reviewed teaching sources: local extracted manufacturer manual
`tmp/release-manual-extracted.txt`, printed 4-5–4-10 (semi-auto tracing, high-wrap
support, patterns/dummy lenses and removal), 4-18–4-23 (blocking, clamping and
processing), and 2-10 (cover safety). Key distinctions retained: dummy lenses
use the opposite tracing key; patterns use the matching side; high-wrap frames
need continuous support; DATA SET is separate from obtaining an outline;
reading acknowledgement does not sense lens markings or attach a cup.

Validation extends the existing 10 logic and 8 browser groups without lowering
their acceptance counts. It covers failed saves, real operations, direct/manual
demos, restoring the original payload, read-only acknowledgements, changed
inputs, shared gates, manual reading pins, three modes, reload, three languages,
themes and narrow windows. The unchanged verification selector determines the
broader scope; actual final results are recorded separately in CHANGELOG.md.
