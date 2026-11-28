# AFTERIMAGE Windows x64 PoC

This directory contains only the Tauri host, its build adapter and native acceptance tests. Business source remains in `source/` and `optics-lab/`.

## Development, integration and delivery

Builds, verification and packaging are separate operations. A Git commit does not trigger a delivery. Follow root `AGENTS.md` for impact analysis and required tests at every level; a `full` test selection does not authorize Release or ZIP output.

| Level | Use | Output |
| --- | --- | --- |
| L1 | Ordinary HTML/source development | Affected HTML and development test logs |
| L2 | Native host, window, cross-Section, storage or async integration | Debug EXE and targeted native test evidence |
| L3 | Explicit stage acceptance, manual test package or release candidate | Applicable full regression, Release, package and formal evidence |

### L1: HTML and impact-selected checks

From the repository root:

```powershell
Push-Location source
python verify_changed.py --plan
Pop-Location
# Main UI only; rejects missing/stale Optical output before publication:
python desktop/build.py --html-only --frontend main
# If Optical inputs also changed, rebuild both with the original builders:
python desktop/build.py --html-only
Push-Location source
python verify_changed.py > development-checks.log 2>&1
Pop-Location
```

Choose the one applicable build command. The original independent commands remain valid: `python optics-lab/tools/build.py`, then `python build.py --sync-entry` from `source/`. An Optical-only preview can use its builder alone; rebuild the main output before cross-Section/native integration to synchronize embedded resources.

`--frontend main` uses the Optical builder's existing in-memory renderer to confirm that current Optical source/vendor/media reproduce the existing HTML. It does not publish Optical output or reuse stale bytes. The main builder retains its manifest, CSP and publication checks. No Cargo invocation, native disk-budget check, icon write, native EXE or package occurs with `--html-only`.

Keep logs in files. Use the existing development checkpoint chain for unchanged inputs; do not copy partial results into formal release evidence. Do not run builders concurrently against the same tree.

### L2: native Debug build and isolated tests

```powershell
python desktop/build.py --frontend main --offline > native-build.log 2>&1
if ($LASTEXITCODE -ne 0) { throw 'Debug build failed; do not test an older EXE.' }
$env:AFTERIMAGE_TEST_EXE = Join-Path $PWD 'desktop/target/debug/afterimage-poc.exe'
$env:AFTERIMAGE_EVIDENCE = Join-Path $PWD '.artifacts/development-evidence'
New-Item -ItemType Directory -Force $env:AFTERIMAGE_EVIDENCE | Out-Null
node desktop/tests/sections.cjs native > native-sections.log 2>&1
if ($LASTEXITCODE -ne 0) { throw 'Section checks failed.' }
node desktop/tests/close-busy.cjs native > native-close.log 2>&1
if ($LASTEXITCODE -ne 0) { throw 'Close checks failed.' }
Remove-Item Env:AFTERIMAGE_TEST_EXE
Remove-Item Env:AFTERIMAGE_EVIDENCE
```

Select tests by the affected feature; the examples do not replace required storage/lifecycle/display tests. The existing `Host` driver accepts `AFTERIMAGE_TEST_EXE` and uses isolated profiles/downloads; its L3 default still points to Release. Always set the Debug path explicitly for L2. Do not run portable-package checks at L2.

Native persistence uses the fixed `%LOCALAPPDATA%/AFTERIMAGE/savedat` directory.
Settings and user saves are independent; normal saving updates the same record.
The [savedat contract](../docs/DESKTOP-SAVEDAT.md) documents first migration,
recovery and isolation. `desktop/tests/savedat.cjs` and `settings-failure.cjs`
exercise the actual Debug host with disposable data. An explicit
`WEBVIEW2_USER_DATA_FOLDER` override also isolates `savedat` inside that profile.

Review-fix regression entry points are `desktop/tests/import-atomicity.cjs`
(real shell/device preparation with confirmation/DOM doubles),
`desktop/tests/preferences-core.cjs` (migration/cache with IPC boundary double),
`desktop/tests/music-core.cjs` (audio event ordering), and
`desktop/tests/review-fixes.cjs` (real native migration, byte recovery and file
import). Run the first three through `python source/artifacts.py run node
<absolute-script>`; run the last with the L2 Debug/evidence environment above.
Native Rust savedat tests cover interrupted recovery, read-only files and absent
or invalid backups. `desktop/tests/music.cjs native` and `html` exercise real
audio, including user-gesture recovery after late metadata events.

This repository's native development path is Cargo Debug with Tauri's existing embedded custom protocol. It does not currently configure a live `tauri dev` server or install a Tauri CLI. This preserves the production origin and navigation behavior without adding a second frontend build system. HTML-only iterations use the independent builders; native integration rebuilds the Debug host. Avoid directly launching a development EXE against real PoC data; use the existing isolated test driver.

### L3: explicit delivery only

Only after an explicit stage-delivery request, run the existing full verifier and packaging gate on the intended final inputs. `desktop/package-release.py --evidence <current-release-evidence>` retains the Phase II regression/native requirements and adds savedat, BGM, settings transactions and recovery checks. It writes `desktop/deliverables/Afterimage-1.0.0-windows-x64/Afterimage.exe` and a ZIP containing exactly that EXE, `README.txt`, `LICENSE.txt` and `THIRD_PARTY_NOTICES.txt`. The three reviewed UTF-8 documents must already exist in the output directory. An optional `--certificates <directory>` separates existing native proof from the new packaging record; every certificate must still match the actual EXE and HTML hashes. WebView2 must already be installed. Internal identity and `%LOCALAPPDATA%/AFTERIMAGE/savedat` remain unchanged. `desktop/package-phase2.py` is historical. Release-specific tests may also justify a Release build at L2, but do not authorize ZIP output. Do not routinely create source archives, backup ZIPs or hash manifests during development.

Release compilation remaps the builder's home, project and Cargo source paths to neutral diagnostic prefixes. The packaging gate also rejects Windows user-directory paths in the actual public payload; compiler remapping alone is not treated as proof that every embedded resource is clean. Debug builds keep their existing diagnostics.

Use `python verify.py --jobs 3 --timeout 600` in `source` for the formal baseline, without first duplicating it in a development checkpoint. After packaging, run `python desktop/tests/portable-release.py <ZIP> <package-identity.json> <portable-evidence-directory>` to verify and execute the actual renamed EXE from an unrelated managed extraction. Evidence and hashes stay outside the user ZIP; personal savedat and standalone HTML copies are not included.

## Native build reference

From the repository root, with Windows SDK, MSVC x64 Build Tools, Rust MSVC and WebView2 installed:

```powershell
python desktop/build.py
python desktop/build.py --frontend main --offline
# Explicit stage delivery or a test requiring Release behavior only:
python desktop/build.py --release
# After the locked Windows dependencies have been downloaded:
python desktop/build.py --release --offline
```

By default the adapter runs the existing Optical Lab builder, then the main builder with `--sync-entry`, then Cargo Debug with `--locked`. `--frontend main` verifies and reuses current Optical output; `--html-only` stops before Cargo. `--release` is explicit and cannot be combined with `--html-only`. Tauri embeds `source/release/` (the two HTML files and the Optical manifest); the directory name does not make an HTML development build a release certificate. No business implementation is copied into this directory. Cargo's `custom-protocol` feature is enabled in both debug and release; no development web server is required.

Outputs:

- Debug EXE: `desktop/target/debug/afterimage-poc.exe`
- Release EXE: `desktop/target/release/afterimage-poc.exe`
- Downloaded Rust dependencies: `desktop/.cargo-home/`
- Build intermediates, PDB and incremental data: `desktop/target/`
- Portable package: `desktop/deliverables/Afterimage-1.0.0-windows-x64/Afterimage-1.0.0-windows-x64.zip`
- Current delivery evidence: `source/test-results/afterimage-release-20261119/`; historical PoC evidence: `docs/tauri-evidence/`

The target/cache directories are reusable, ignored by Git and excluded from the portable package. The build refuses to start with less than 12 GiB free. No per-run timestamped build copy is created. Review these regenerable caches when changing toolchains; do not treat them as release size or delete active build files.

## Historical PoC package commands (L3 only)

Generate Windows-only dependency metadata for the package's notice inventory:

```powershell
$env:CARGO_HOME = Join-Path $PWD 'desktop/.cargo-home'
$env:CARGO_TARGET_DIR = Join-Path $PWD 'desktop/target'
cargo metadata --locked --offline --filter-platform x86_64-pc-windows-msvc --format-version 1 --manifest-path desktop/src-tauri/Cargo.toml | Out-File -Encoding utf8 docs/tauri-evidence/cargo-metadata.json
python desktop/package.py
node desktop/tests/native-smoke.cjs
python desktop/tests/portable.py
```

The native test launches the actual EXE in a Windows job with an isolated WebView2 profile, redirects downloads, and controls the WebView through its test-only CDP port. `portable.py` extracts the real ZIP into an owned temporary directory, verifies the EXE hash, and runs the same native checks from that unrelated working directory. The existing artifact manager closes owned processes and removes profiles, downloads and extracted files. No debug port or test bridge is enabled in the delivered EXE itself.

Follow root `AGENTS.md` for additional regression selection. Native checks supplement rather than replace existing assertions.

## Historical PoC host boundaries

The following describes the original PoC. For the current Phase II restricted native display/close commands and lifecycle protocol, use [DESKTOP-SETTINGS-LIFECYCLE.md](../docs/DESKTOP-SETTINGS-LIFECYCLE.md).

- App identity: `app.afterimage.windows-poc`; origin: `https://tauri.localhost`. Keep both stable to retain this PoC's local data identity.
- Browser IndexedDB is separate. Use the existing JSON import/export to transfer supported data; there is no automatic browser-profile migration.
- Only the two embedded application pages are allowed as top-level navigation. External HTTP(S) new-window requests are handed to the system browser through the official opener plugin. Other new-window requests are denied.
- No JavaScript native commands or filesystem capabilities are granted. The existing browser file and save APIs remain unchanged.
- Native close invokes the page's existing `beforeunload` listeners and asks for confirmation when they report unsaved changes. It does not independently infer or clear dirty state.
- The portable ZIP includes the EXE, usage notes and Rust dependency notices. HTML/assets are inside the EXE. It requires an already installed WebView2 Evergreen runtime; it is not an installer or a signed production release.

See [handoff](../docs/TAURI-HANDOFF.md) and [validation](../docs/TAURI-VALIDATION.md) for measured results and untested scope.
