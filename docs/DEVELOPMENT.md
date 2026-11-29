# Afterimage development guide

[Back to the project homepage](../README.md) · [Download the Windows application](https://github.com/Johnreese157/Afterimage/releases)

## Repository layout

| Path | Purpose |
|---|---|
| `source/src/` | Main application source and runtime assets |
| `optics-lab/src/` | Optical Lab, shared optical and preference code |
| `desktop/src-tauri/` | Tauri Windows host |
| `desktop/` | Desktop build, packaging and native verification tools |
| `source/tests/` | Main application tests and fixtures |
| `docs/` | Engineering guides and publication notes |
| `README.txt` | Full Chinese, English and Japanese user guide and disclaimer |
| `CHANGELOG.md` | Maintained development history |

The prebuilt Windows ZIP is attached to [Releases](https://github.com/Johnreese157/Afterimage/releases), not committed into the source tree. GitHub's automatically generated source archives contain this repository and require building before use as a desktop application.

## Build from source

Builds use Python, Node.js and, for Windows native builds, Rust MSVC plus the Visual Studio C++ tools and Windows SDK. Read [AGENTS.md](../AGENTS.md) and [desktop/README.md](../desktop/README.md) before changing code.

From the repository root, build both self-contained HTML applications without compiling an EXE:

```powershell
python desktop/build.py --html-only
```

Outputs: `FE-100-LAB-v1.0.0.html` and `optics-lab/dist/OPTICS-LAB.html`. The historical main HTML filename is retained for compatibility. All required runtime music and artwork are included in source; original download paths recorded in the music registry are provenance, not build dependencies.

For a Windows Debug build:

```powershell
python desktop/build.py
```

The first native build may download locked Cargo dependencies. Once cached, `--offline` is available. This build-time dependency download is separate from offline application use. The native development executable is `desktop/target/debug/afterimage-poc.exe`.

## Verification and delivery

From `source/`, inspect the impact plan before running checks:

```powershell
python verify_changed.py --plan
```

Run the selected checks in an isolated source copy:

```powershell
python verify_changed.py
```

The full verifier now builds Optical Lab first, then the main HTML, through the existing `desktop/build.py --html-only` entry. A clean checkout does not need pre-generated `optics-lab/dist/manifest.json`; no native executable is compiled. The impact runner keeps generated HTML and test evidence inside its isolated checkpoint.

Checkpoint-only outputs do not become required working-tree inputs. If generated HTML is present locally, the selector checks it against source even when Git ignores it; manually edited or stale output still blocks verification.

For a deliberate full run directly in the current checkout (which writes its generated HTML and test evidence), use:

```powershell
python verify.py --jobs 3 --timeout 600
```

Browser tests require Windows and Edge. Follow the unchanged [verification policy](../VERIFICATION-POLICY.md), [artifact lifecycle](../ARTIFACT-LIFECYCLE.md) and [maintenance instructions](../AGENTS.md). A documentation commit does not itself authorize a Release build or new distribution package.

The initial source import does not contain private certified Git ancestry, so the impact selector may require a fresh baseline. Historical evidence references in retained engineering documents identify local historical records, not new public test executions. Do not claim that unexecuted checks passed.

## Source provenance and release identity

This repository began with a curated source snapshot at commit `285e12f850b6b60ce3b709ef1f67a42d5eb6ca5f`, tagged `desktop-v1.0.0`. Product source, build scripts, test assertions, lockfiles, bundled assets and required historical test fixtures were retained; private Git history, caches and non-delivery audit files were not imported. Development history remains documented in [CHANGELOG.md](../CHANGELOG.md).

- [SOURCE-MANIFEST.json](../SOURCE-MANIFEST.json) records the original imported file identities. It is a historical snapshot, not a moving checksum list for later maintenance commits.
- [RELEASE-IDENTITY.json](../RELEASE-IDENTITY.json) identifies the unchanged Windows 1.0.0 package and its original implementation/verification revisions.
- [SHA256SUMS.txt](../SHA256SUMS.txt) contains the Windows ZIP and extracted EXE hashes. Download the matching copy with the release.
- [PUBLICATION.md](PUBLICATION.md) describes source preparation, actual checks and their limitations.

Later documentation or verification-tool updates may advance `main` without moving the release tag or changing its ZIP. Use the tag for the source associated with that release and the Git history for subsequent changes. Do not move an existing release tag to make it match a later maintenance commit.

## Compatibility boundaries

The shipped Windows package has recorded automated and isolated native verification. Real Windows DPI scaling, multiple monitors, other hardware, accessibility tools and long-duration use are not comprehensively certified. The executable is unsigned and requires preinstalled WebView2. No Steam certification is implied.
