# Afterimage

A quiet world of lenses and light. Step into an interactive optical workshop, explore how light behaves, and work at your own pace.

**Windows x64 · Offline · 中文 / English / 日本語**

## Download and start

Download `Afterimage-1.0.0-windows-x64.zip` from [Releases](https://github.com/Johnreese157/Afterimage/releases), extract it, and run `Afterimage.exe`. Downloads become available when the release is published; the automatically generated GitHub source archives are for developers.

Microsoft Edge WebView2 Runtime must already be installed. It is not bundled. The executable is unsigned. The application and its music work offline.

On first use, read the disclaimer, actively check the acknowledgement box and confirm. New users start with the black theme; existing theme preferences are preserved. Settings and user saves are created under `%LOCALAPPDATA%/AFTERIMAGE/savedat` and are not included in the download.

See [README.txt](README.txt) for the complete Chinese, English and Japanese user guide and disclaimer. The software is a fictional entertainment experience, not a source of real-world operating instructions, medical guidance or professional reference.

## Verify the download

The release includes `SHA256SUMS.txt`. On Windows:

```powershell
Get-FileHash .\Afterimage-1.0.0-windows-x64.zip -Algorithm SHA256
```

Compare the result with the ZIP entry in the checksum file. The `Afterimage.exe` entry applies to the executable after extraction. Hashes establish byte identity, not a guarantee of safety or a Windows code signature.

## Build from source

This is a curated source snapshot of the maintained application. Original product code, build scripts, test assertions, lockfiles, bundled assets and required historical test fixtures are retained. Private development history, generated application files, caches and raw audit logs are excluded. See [SOURCE-MANIFEST.json](SOURCE-MANIFEST.json), [RELEASE-IDENTITY.json](RELEASE-IDENTITY.json) and [publication notes](docs/PUBLICATION.md) for provenance and verification boundaries.

The maintained application source is in `source/src/`, shared optical and preference code in `optics-lab/src/`, and the Windows host in `desktop/src-tauri/`. Builds use Python, Node.js and, for Windows native builds, Rust MSVC plus the Visual Studio C++ tools and Windows SDK.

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

Read [AGENTS.md](AGENTS.md) and [desktop/README.md](desktop/README.md) before changing code. The existing full verification entry is `python verify.py --jobs 3 --timeout 600` from `source/`; it requires Windows and Edge for browser tests. This initial public snapshot does not import the private certified Git ancestry, so the impact selector may require a fresh baseline. Historical evidence references in retained engineering documents identify local historical records, not new public test executions.

## License and credits

Original software and documentation: **MIT License, Copyright (c) 2026 V**. Retain the copyright and license notice when redistributing copies or substantial portions.

Music, fonts and third-party components retain their own licenses. See [LICENSE.txt](LICENSE.txt), [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt) and [THIRD_PARTY_MUSIC.md](THIRD_PARTY_MUSIC.md).

## Compatibility status

The shipped Windows package has recorded automated and isolated native verification. Real Windows DPI scaling, multiple monitors, other hardware and long-duration use are not comprehensively certified. See [publication notes](docs/PUBLICATION.md) for checks performed during publication preparation. This release does not constitute Steam certification.
