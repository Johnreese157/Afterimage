# Public source and desktop release

Prepared on 2026-11-29 (Asia/Singapore).

## Source provenance

This repository starts with a curated snapshot of the maintained Afterimage project at private development commit `2bd1e2da343c13b38601ba0a0e4d54546519cdce`. The product implementation is `f025125f3199752f07f41040e960ba204c8341fc`; the original package verification baseline is `30c0de902b400130514e7e4b117188292f6c6880`. These identities refer to retained private engineering history, not ancestors imported into this public repository.

The snapshot captures the clean working-tree bytes at that private HEAD; the file manifest is authoritative where historical Git checkout normalization differs. `SOURCE-MANIFEST.json` lists each selected original file with its original and published SHA-256. All product source, tests and assertions, build scripts, lockfiles and runtime assets remain byte-identical. The public Git attributes preserve these exact bytes across checkouts. Documentary local-user paths are redacted in a small set of historical Markdown files.

Two existing Optical reports are required by the unchanged source-snapshot and packaging gates. Their original execution dates and results are retained. The browser report replaces three local-user request-path prefixes and includes explicit `_publication` metadata plus its original hash; all checks, outcomes and artifact/test hashes are unchanged. These are historical proofs, not new test runs.

Private Git history, backup branches, audit copies, browser profiles, caches, other test logs, generated application files, local user data and unrelated projects are not part of this snapshot. No private history was deleted or rewritten. Historical references in engineering documents and CHANGELOG may point to locally retained records not included here; they do not claim a current public execution.

## Publication checks

- The exported source rebuilds both HTML applications with exactly the original delivery hashes.
- All 109 Python checks and all 73 maintained runtime suites plus the static group passed in the isolated source snapshot (74/74 formal groups). Product/test source hashes match the maintenance tree. The earlier native Release and Optical results are historical evidence, not new executions.
- This final coverage includes one unchanged serial retry: async-browser initially passed its 8 assertions but failed temporary-file cleanup with WinError 32. The retry passed including cleanup. The original failed run remains recorded; 72 unaffected suites were not rerun.
- The publication scan found no unresolved local-developer-path or recognized credential/private-key matches. Four scanner matches were inspected as literal rejection rules or synthetic negative-test inputs.
- Initial preparation failures and their resolutions are retained in the local audit trail and summarized in [PUBLICATION-CHECKS.json](PUBLICATION-CHECKS.json). No assertion was removed or weakened.
- Git staging was checked against file SHA-256 identities. Public attributes prevent automatic newline conversion of the audited bytes.
- The original ZIP and extracted EXE identities remain unchanged. GitHub upload/download verification is recorded separately after the draft assets are transferred.

The original ZIP remains unchanged. This preparation does not compile, replace or re-sign the Windows executable, create a new distribution ZIP, change application behavior or alter any test assertion.

## Identity and versioning

- Product version: `1.0.0`.
- Public release tag: `desktop-v1.0.0`, an annotated tag on the curated source snapshot.
- SHA-256 identities: [RELEASE-IDENTITY.json](../RELEASE-IDENTITY.json).
- User-download checksums: [SHA256SUMS.txt](../SHA256SUMS.txt).
- Original Windows ZIP: `b664f2edb03e7c3367de2de09d7bfdbf54b4fc407e9232ce11fea3b5d592855e`.
- Extracted `Afterimage.exe`: `8b375d945763a4578156b0136c81c3b1715f6174c19574e77c889e3a1a247edc`.

Earlier HTML `v1.0.x` tags belong to the retained development history. The `desktop-` namespace distinguishes the Windows release. Published release tags should not be moved to different commits; changed binaries require a new release identity.

Only the ZIP, SHA256SUMS.txt and RELEASE-IDENTITY.json are uploaded as release assets. The three user documents remain inside the ZIP. The application creates its own savedat directory on first use; no developer savedat is distributed.

## Boundaries

The executable is unsigned and requires preinstalled WebView2. Real Windows DPI scaling, multiple monitors, other graphics devices, screen readers, physical close-key combinations on other devices and long-duration operation are not comprehensively certified. No Steam certification is implied.

The source scan checks selected files for local developer paths and recognizable credential/private-key patterns, with manually reviewed synthetic security-test literals. It is not a mathematical proof that every possible secret or defect is absent. Hashes identify files; they are not a code signature or a safety guarantee.

The repository is public and [Windows 1.0.0](https://github.com/Johnreese157/Afterimage/releases/tag/desktop-v1.0.0) is published as the latest release. The release was prepared and reviewed privately before publication. Its tag and original package identities are unchanged. Anonymous downloads of all three release assets were verified against their SHA-256 identities after publication.
