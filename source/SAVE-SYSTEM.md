# AFTERIMAGE 1.0.0 — Save Infrastructure

> 当前正式版本：**1.0.0**（2026-10-31）。当前功能、协议与验收入口见 [正式版说明](RELEASE-1.0.0.md)。下文带历史日期、版本或哈希的阶段记录保留原值，不代表当前构建验收。

## Optional garden chapter — 2026-10-30

Player envelopes may include `garden`, a bounded chapter checkpoint validated by the garden interpreter after the authoritative machine candidate is accepted. Missing or damaged chapter data must not reject valid practice data. The existing envelope capacity limit includes this field. Storage header validation accepts it, but list metadata excludes it.

Explicit manual saves and full player exports include current garden progress. Practice automatic checkpoints retain the previously stored garden value; they do not silently save new reading. Actual write success updates the captured garden baseline, leaving later edits dirty. Revision/ownership checks, transaction/backup behavior and the original device session contract remain unchanged. Old application versions may reject the added envelope field; preserve archives before rolling back. See GARDEN.md.

## User progress — current contract, updated 2026-11-11

One schema-2 user archive contains the authoritative current session and progress schema 4: the current attempt, immutable historical attempts, review permissions, modelled result summaries, existing guide/name preferences and a bounded experiment notebook. Progress versions 1–3 acquire an empty notebook on validation. Notes follow the same successful-write/dirty-state contract and travel with player backups, but are not imported into the device controller. See LEARNING-TOOLS.md for limits and rollback compatibility. The current session payload is identical in both locations. The current device contract is practice schema 1 / replay rule 23; IndexedDB is version 3. Version 3 adds a quarantine store that preserves damaged records for raw export and recovery; it does not turn a failed record into a valid save. There is one active device controller.

The work-order selection page reuses the attached slot for the same operator and saves the whole next archive before committing its candidate controller. Blank choices do not count. Direct workbench resets/case/model/custom-workorder changes retain the slot and dirty/manual-save guard. Capacity rejection restores the previous controller without truncating history. Completion saves before acknowledging the result; failure retains it as unsaved with retry. Independent results require explicit review; explore has no score/accuracy, and no mode measures learner duration.

Schema 1 loads as a legacy-origin attempt while preserving the original slot. Its first user save creates a schema-2 slot; later workorders reuse that slot. Schema-2 import and recovery retain the history as detached copies. A user archive needing an unsupported replay migration is rejected instead of losing its history. Raw practice JSON retains the existing confirmed migration path. Normalized stop events on running-work restoration remain dirty until written.

The existing IndexedDB transaction writes payload, progress, backup and header together with ownership/revision checks. Folder mode retains its previous lock, backup and readback behavior, without a new OS-atomicity claim. Lists read headers without replaying histories. Full player backups use compact JSON; ordinary practice exports contain only the current exercise. Downloads never clear dirty.

Limits: 10,000 attempts in the model and 32 MiB for the complete stored/exported envelope, including the repeated current payload; existing individual-session limits still apply. No automatic history deletion. At capacity, back up the last saved user archive and export the current practice separately. Save As copies everything and does not reset capacity. History displays eight attempts per page; operation records display 30 submitted non-animation events per page, without timing data. A recorded request does not prove device acceptance.

Rollback: `backup/pre-user-progress-20261027` (`e3408294`). Old applications cannot read schema 2. Keep original saves and player backups. PLAYER-PROGRESS.md and exact-release TEST-RESULTS.md describe current behavior; the dated sections below are historical and their single-practice/manual-only contracts are superseded by this section.

## Save-first entry — 2026-10-27

Every launch still finishes at Local Terminal. Before entering the workbench, experiment or tools, the user creates/selects an operator and either creates an initial save or loads an existing validated save. Settings, language, reference material and storage management remain accessible. Storage failure does not grant a temporary-practice bypass.

New practice now prepares an opaque candidate through the application interface using the existing `session.export()` / `session.import()` contract. The Save Manager writes its complete initial payload before the application commits that candidate as its only active controller. Failed writes retain both the original controller and form entries. Repeated activation is locked; navigation away, backend/context changes and session generations invalidate pending attachment. A completed but abandoned write remains a separate recoverable inventory entry, never a reason to redirect the user or replace newer work.

Admission is metadata for the current operator/backend visit, reset at launch and on operator/backend changes. After successful entry, ordinary edits, reset and recovery retain their existing dirty/manual-save behavior. Imported or migrated copies on a fresh visit remain in memory and require a real save before entry. No schema, replay rule or database version changes. No directory permission is requested during boot. Rollback source point: `backup/pre-save-onboarding-20261027` (`460c1095`); this change requires no storage migration.

## Dependency repair update — 2026-10-26

At the time of this 2026-10-26 repair, the browser database was version 2. A single upgrade transaction builds owner-indexed save and recovery headers from existing records; subsequent mutations update the payload and its derived header atomically. The AFTERIMAGE envelope and practice schemas remain 1, with replay rule 22. Git rollback does not downgrade this database, and old code that explicitly opens version 1 cannot access it. The new behavioral fingerprint is also not readable by the old parser. Keep the pre-upgrade environment for a complete rollback; do not clear browser data to force a downgrade. See [repair details and limits](DEPENDENCY-REPAIRS-2026-10-26.md).

Inventory refresh reads headers without loading or replaying every practice. Save and recovery lists render up to 24 cards per page; search covers all returned headers. Continue chooses the latest header and validates its actual payload only on load. A damaged payload reports an error and preserves the current session; it never silently chooses another save.

Folder inventory caches headers by modification time and size, with a 4,096-entry bound. It still enumerates files, and its first scan reads the legacy envelopes. Cached headers are advisory: destructive operations reread actual ownership and revision. Deleting an operator also bypasses the display cache. Native folder authorization remains unverified; simulated capability tests are identified separately from actual IndexedDB browser tests.


## Save inventory and Continue audit - 2026-10-23

The original clean-profile Continue path was successfully exercised with actual mouse input, both before and after reloading the offline HTML. The user's own browser storage was not inspected, so the screenshot alone does not establish the cause of that particular failed click. Two source-confirmed weaknesses were corrected: the archive inventory appeared below all administration controls, and cached Continue information could remain usable after a failed storage recheck or stale after an external deletion.

Local Terminal now shows the number of saves for the selected operator and refreshes its recent-save candidate when entered. Continue is disabled while reading or when storage is unavailable. A failed load leaves the current controller intact, refreshes the inventory and reports the failure; it never silently loads another slot. A successful recheck replaces the previous failure notice. Save acknowledgement still requires the original transaction/stream completion and exact captured session revision.

If a successful inventory read confirms that the currently attached slot was removed elsewhere, only that checked attachment is detached and the retained practice is marked unsaved. Loading another save then requires the normal Save / Discard / Cancel decision. Failed reads do not prove deletion, and a stale inventory read cannot detach a newer attachment. The external-deletion acceptance check verifies both the dirty flag and cancellation before an explicit discard.

Open **Profiles and saves** to see the inventory first. **Save as new slot** creates an independent record; **Save current slot** overwrites only the attached slot (or creates its first record). The list shows names, localized local update times, short IDs and the current slot, sorted newest first. Search filters by name or ID. Deletion confirms the chosen name and retains its recovery copy. Connection and operator administration remain available in expandable sections below the list. No fixed ten-slot cap was introduced; usable capacity depends on storage availability. User names and archive schema remain unchanged.

Targeted acceptance for the 2026-10-23 inventory change used fresh Windows headless Edge profiles, offline `file://` and trusted CDP mouse events: create ten distinct slots with differing settings, load slot 04, cancel then confirm deletion of slot 07, compare the remaining nine IDs and unchanged current practice, completely restart the browser, and continue slot 10. Additional checks delete a record through a second IndexedDB connection, inject storage denial, restore access, and exercise the inventory at 1440 and 360 pixels in Chinese, English and Japanese. Current suite counts and exact-release results are in TEST-RESULTS.md; these historical observations do not certify a later build.

This confirms multi-save browser-local storage in the tested Edge setup; it does not validate the user's personal archive, other browsers, native folder authorization, private-mode retention or an EXE. Browser storage and ordinary chosen folders are different backends. Platform references: [storage quotas and retention](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), [user-authorized File System Access](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access). JSON backup import/export remains available.

Phase II hardening: operator renames now compare the expected profile inside the actual IndexedDB transaction or shared folder lock. A delayed rename cannot recreate a deleted profile or overwrite a newer name. Folder initialization must actually acquire a Web Lock before probing files; missing API or rejected acquisition reports UNAVAILABLE instead of falling back to uncoordinated writes. Rechecking storage holds the existing busy guard throughout initialization and refresh. See PHASE-II-AUDIT.md for failures reproduced before the fixes and current verification.

## Contract

`source/src/app.js` owns the single active session controller. Its narrow `LAB.application` interface captures `session.export()` JSON and prepares an opaque, fully validated candidate with `session.import()` before committing. The shell never mutates device data. Operator identity is unrelated to the existing device `profile` field.

`save-manager.js` uses `AFTERIMAGE-SAVE` schema 2 with slot/operator IDs, display name, creation/update times, storage revision, user progress and the authoritative practice JSON string. Schema 1 envelopes remain readable. Practice schema remains 1; current replay rule is 23. Rules 5–22 require confirmed replay as a copy; the stored PLB-2R model identifier remains a compatibility identifier for the current FE-100 presentation. Actual groove assessment can change earlier verdicts. The original file stays unchanged. See RELEASE-POLISH-1.0.3.md. The storage adapter has no device rules. A future desktop adapter can implement the same record operations in an application data directory without replacing the simulator or serializer; no desktop runtime is implemented.

## Independent Optical Lab experiments

Optical Lab uses its own experiment export/import contract, not the device session or user archive. Changed optical state, scene, A/B snapshots and learning records prompt before returning to the host. Native beforeunload protection covers refresh/back/close when the browser allows it after user interaction. Export starts a download and leaves the unsaved warning active: a requested download does not prove a file was stored. Cancelling preserves the current experiment. Confirming departure discards it; unchanged host-linked reloads still return to Local Terminal. Theme/language preferences alone do not make the experiment dirty. No cross-module controller or shared device storage was introduced.

## Manual browser storage

`afterimage-v01` IndexedDB holds `profiles`, `saves`, `backups` and settings `meta`. Slot writes check owner existence and expected revision, preserve the previous record in `backups`, and write the new record in one transaction. Success is acknowledged only on transaction completion. Concurrent stale overwrites are rejected. Names are text, 1–60 characters, and never filenames; IDs use `crypto.randomUUID()`.

Explicit Create save and begin, Save, and Save As write practice data. Subsequent practice changes are not automatically saved. Metadata actions can persist operator settings. JSON download does not prove a successful disk save and never clears dirty. Before replacement, the native dialog offers Save / Discard / Cancel; failed saving preserves the current controller. Navigation preserves the in-memory practice. The browser unload warning covers unsaved content, including the practice backed up during a demonstration.

Loading is read → envelope/ownership validation → existing session validation → guarded controller replacement. Both request generation and the app session generation reject stale reads. A late save acknowledges only the exact captured revision; edits made while saving remain dirty. Demonstration controllers cannot be saved. Experiment drafts remain an isolated, separately exported sandbox and are not added to the practice format.

Overwrite/delete keeps one previous Slot record. RECOVERY loads a copy; the user manually saves it to a new Slot. Old replay versions requiring recomputation still require explicit confirmation; the original record is not overwritten. Backups and legacy practice JSON import into memory and require a manual save to attach them to the selected operator/backend.

## Verified Phase B checkpoint

Build plus 11 real Edge/headless/offline `file://` browser groups passed: routing, reload persistence, operators, save/load, same-name identities, explicit cancellation, quota failure, JSON dirty behavior, delete/recovery, 480 px layout. The retained synchronous device UI and stale-read suites also passed (11 + 8 groups). The full integrated regression run is still pending at this checkpoint.

Browser-local data belongs to the browser profile and its origin/storage policy, not a Windows folder. A different browser, launch address or profile can expose a different archive. Clearing browser data can remove it. Export JSON backups; permanent persistence is not promised. The tested Edge exposes a directory picker, but that alone is not evidence of actual authorized disk-folder access.

## Recovery deletion in 1.0.3

Both IndexedDB and the authorized-folder adapter support permanent recovery deletion with slot, owner and expected revision checks. The UI names the record and requires irreversible-delete confirmation. Failures retain the record and report the error. Deleting a normal slot still creates a recovery copy; after all slots and recoveries are removed, the operator can be deleted. Recovery metadata is limited to the existing slot name, operator and original timestamps; no creation-reason field was invented.

## Folder adapter and recovery

SELECT SAVE LOCATION calls the native picker from the user click, then verifies read/write access in `selected parent/Save Data`. The adapter creates `profiles/`, `saves/`, `backups/` and settings `meta/`; controlled IDs are filenames. A prior Slot is closed and read back in `backups` before overwriting its file. The new file must close successfully and read back identically before acknowledging Save. This is not an OS-level atomic multi-file transaction guarantee. The folder adapter requires Web Locks and a successful lock acquisition; unavailable or rejected locks prevent its use. Within a browser origin the lock serializes writes, and revision checks reject stale Slot data. External programs or another origin are outside that lock.

The chosen handle/backend preference is stored in IndexedDB when possible; failure to remember it is reported. On restart, only `queryPermission` is used. Missing access shows AUTH REQUIRED and a RECONNECT action; permission is requested only on that click. There is no automatic fallback to another archive. Explicit backend switching keeps current memory, detaches its old Slot and requires selecting an operator/manual saving in the new backend. It does not migrate or merge libraries.

File enumeration reads individual records without an indispensable central index. Invalid records are isolated with warnings. A record's file ID and embedded ID must agree. Deleting an operator with Slots or recovery records is refused; no cascading deletion is implemented. RECOVERY loads a validated copy for explicit saving. One previous version is kept per Slot, not a permanent version history. There is no whole-library ZIP/import or automatic cross-backend migration in v0.1; individual JSON backups remain available.

## Actual environment findings and limits

- Real tests use Windows, a fresh headless Edge profile, network offline before loading the actual `file://` release. IndexedDB write/read/delete transactions work, survive page reload and a complete browser process shutdown/relaunch. In this tested profile, root HTML and `source/release` HTML see the same file-origin archive. This observation is not a guarantee for other browsers, origins, profiles or launch policies.
- The actual context reports `file://`, a secure context and an exposed `showDirectoryPicker`. Native Windows directory selection/authorization was **not manually completed**. Folder behavior (permission denial, close failure, backup ordering, enumeration, corrupt files and path restrictions) is tested with an API contract double, not claimed as successful real-folder use.
- The real `navigator.storage.getDirectory()` probe failed with **SecurityError** at this file origin. Browser-private filesystem access is therefore not claimed as working. It is not the IndexedDB backend and is not used as a hidden fallback.
- IndexedDB quota/error injection, multi-connection stale revision rejection, delayed acknowledgements and complete browser reopening were actually tested. The directory-picker cancel test is simulated; native picker persistence and reconnect still need an interactive target-browser check.
- No Chrome, Firefox, Safari, incognito retention, Windows EXE, Electron or Tauri build is claimed. No autosave, cloud service, online account or Career Mode was added. The v0.1 reliable manual backend is BROWSER LOCAL; optional folder code validates actual access only when the user chooses it.

For follow-up validation, choose a disposable real parent folder through the application, create an operator and Slot, overwrite it, close/reopen Edge, reconnect if requested, then restore a recovery copy. Verify ordinary files under `Save Data` and test denied access. This is the next targeted test, not a prerequisite for using the already verified browser-local backend.

Phase I validation at `ea4af20`: 59/59 registered gates, including 13 save-system logic groups and 28 actual Edge shell groups. The browser was `Edg/155.0.4283.62`; this identifies the tested runtime, not a promise about other installed versions. Phase II expands those suites to 16 and 30 groups; current execution status and release hash are recorded in PHASE-II-AUDIT.md and TEST-RESULTS.md. The additional Phase I UI acceptance report is `source/test-results/afterimage-acceptance.json` in the repository, or `test-results/afterimage-acceptance.json` in the standalone source bundle; it retains its original release hash.
