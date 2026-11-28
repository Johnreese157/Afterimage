# Desktop savedat contract

Implementation baseline: `f716388e`; rollback: `backup/pre-native-savedat-20261114`.
This is L2 development, not a release certificate. Product save envelopes, session
serialization, Garden data, optical calculations and existing assertions remain authoritative.

## Ownership and layout

The Windows host owns `%LOCALAPPDATA%/AFTERIMAGE/savedat`, independent of the EXE
location, build number and current working directory. An explicitly overridden
`WEBVIEW2_USER_DATA_FOLDER` owns its own `savedat` child instead, so existing isolated
native tests never touch ordinary user data. No path is accepted from page JavaScript.

- `settings.json`: one current versioned settings record; language, theme, audio, display and the optional BGM music preferences described in [BGM-SYSTEM](BGM-SYSTEM.md).
- `profiles/<operatorId>.json`, `saves/<slotId>.json`: existing identity and envelope bytes/values.
- `backups/<slotId>.json`: at most one pre-overwrite/pre-delete recovery per slot.
- `backups/settings.json`: at most one previous settings record.
- `meta/last-operator.json`, `meta/migration.json`: fixed metadata records.
- `quarantine/<id>.json`: preserved damaged records, never ordinary disposable cache.
- `meta/pending.json` and fixed `.next` files: bounded transaction recovery material;
  removed on successful completion or recovered before subsequent access.

Normal save updates the same ID. Only explicit creation or Save As allocates a new
slot. Resetting preferences cannot delete saves; loading a save cannot restore
preferences. Optical Lab only shares preferences and retains existing explicit
experiment JSON import/export. No experimental autosave or new save schema is added.

## Commit and recovery

All host storage operations serialize under one lock. Existing revision/ownership
checks precede writes. Reparse points, invalid keys, unsupported operations and
oversized input are rejected. Writes use a same-directory temporary file, flush,
verification and replacement. A fixed write-ahead record coordinates backup/current
changes and is replayed before any subsequent read after interruption. A caller
receives success only after readback and journal cleanup. Failure is visible and
does not silently change backends or clear dirty state.

Settings recovery validates the previous copy before replacing damaged current
settings, including invalid UTF-8. Ordinary damaged JSON is preserved verbatim.
Invalid UTF-8 is preserved in the existing quarantine record's `text` as a JSON
`AFTERIMAGE-BINARY-RECOVERY-1` envelope (`encoding: "hex"`, `data`, `byteLength`,
`sha256`, `source`). Decode each pair of hex digits to recover the exact original
bytes; verify its length and SHA-256. This is recovery/export metadata, not a
change to settings or player-save schemas. A missing/invalid backup, unsafe path,
unreadable source or capacity refusal does not authorize resetting current data.

Initial migration sanitizes invalid legacy music fields before native validation,
preserving valid selections, language, theme, volume and display values. Native
settings remain authoritative when present; normal preference writes remain
strictly validated.

This does not promise survival of arbitrary physical disk failure. Error paths,
interrupted commits and recovery must be tested with isolated data.

## Migration

The first main-page boot inventories the previously selected browser/authorized-folder
store, including profiles, saves, recovery and quarantine. Bodies are read one at a
time; a second source inventory detects changes before activation. A fixed manifest binds
source, IDs and content hashes. Imports are idempotent and refuse different existing
records; activation follows full target verification. Original data remains intact.
Missing folder permission or changed/conflicting input stops migration visibly.
Save envelope text and embedded opaque session payloads retain their serializer's
bytes and property ordering; native serialization does not reconstruct them.
Already completed migration never imports the old store again. External browser
origins still use existing explicit JSON transfer; no unrelated browser profiles are read.

Global preferences use a separate initialization path. Existing localStorage keys
are migration inputs and optional presentation cache, not a second authoritative
desktop store. Writes and startup failure participate in visible error/close handling.
HTML continues to use its existing localStorage, IndexedDB and authorized-folder adapters.

Settings editing uses a presentation-side draft shared by the main application and
Optical Lab. Preview does not write the native cache or file. Confirm batches changed
fields through the existing `update` operation and its expected-value comparison;
there is no new on-disk format. Cancel restores previewed language, theme, sound and
window state. A failed native commit may leave a recovery journal, so explicit retry
first rehydrates the native store; discarding a failed draft restores its original
fields through the same acknowledged transaction before closing. Practice/Garden
departure protection remains a separate decision after resolving settings changes.

## Validation

Run the unchanged impact selector, focused native storage/recovery tests, required
development regression and isolated Debug integration. Preserve failures and exact
input/EXE bindings; do not build Release or package ZIPs. Verify repeated updates
leave fixed record counts, settings/save independence, migration idempotence,
write refusal, pending-write close protection, interrupted recovery, import/export,
three languages/themes and HTML compatibility. Hardware/real-power-loss checks are
distinct from simulated interruption tests.

Native API references: [Tauri path resolver](https://docs.rs/tauri/latest/tauri/path/struct.PathResolver.html)
and [Windows MoveFileExW](https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw).
