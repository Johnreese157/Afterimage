# AFTERIMAGE BGM integration

Implementation starts at `424d2cd6` on `feature/bgm-player-20261117`.
Rollback: `backup/pre-bgm-20261117`. This is L2 Debug integration; release packaging is separate.

## Existing architecture and integration boundaries

- Editable main application: `source/src`, built by `source/build.py`; root `FE-100-LAB-v1.0.0.html` is a generated entry.
- Independent Optical Lab: `optics-lab/src`, built by `optics-lab/tools/build.py`.
- Tauri embeds both self-contained HTML outputs from `source/release`. Neither HTML needs a server or an adjacent music folder.
- Main application routes are committed in `app.js::showPage`. Menu is `menu-page`, Garden is `garden-page`; `simulations-page`, `main`, `experiment-page` and `new-page` belong to Simulations. Archives/overlays retain their originating music scene.
- Optical Lab is a document navigation within the existing native window. The outgoing controller releases its audio on `pagehide`; the incoming document loads the same shared controller implementation and preferences. No second window, permanent hidden WebView or separate player process is introduced.
- Existing BGM volume, mute and Settings Audio tab are reused. The separate device Web Audio effects are unchanged.

## One registry and controller

`optics-lab/data/music.json` is the maintained registry. `optics-lab/src/music-player.js` owns playback, modes, selection memory and the Audio panel. `desktop-preferences.js` continues to own the existing settings shell and window controls. The independent builder's `shared_preferences()` embeds registry resources, controller and settings adapter. The main builder publishes a generated snapshot of that same bundle for existing standalone source workflows.

Registry sources are hash checked inside the music directory. WAV originals in `Codex/BGM` are retained; smaller OGG derivatives and byte-identical MP3 copies are the canonical build inputs. All resources are embedded as local data audio. No runtime fetch, CDN, directory listing, media server or codec installation is required. A missing or changed source fails the build rather than silently shipping an incomplete song. Registered fallback sources are tried once each on decode failure.

Only one audio element is live per active document. Replacement pauses and detaches the previous element first. Element identity and operation generations isolate old metadata/error/play callbacks. An incomplete seek gesture carries its original generation and cannot seek a replacement track. Public status contains metadata, not repeated base64 payloads.

Default mapping is defined in the registry. Selecting a track or using Previous/Next writes only the current section override. Natural ended events never change that override. Restoring a section default leaves other overrides, volume, pause intent and modes intact. Same-section route changes and opening Settings preserve playback time; a real section change starts at zero.

Repeat One takes priority over shuffle. Repeat Off advances through the list and stops at its end. Repeat All wraps. Shuffle uses a shuffled remaining bag, avoids immediate repetition when alternatives exist, and terminates after a traversal with Repeat Off. Previous in shuffle mode uses actual history. Explicit selection/Previous/Next resumes playback; a section transition respects an explicit global pause.

## Settings and upgrade

- Existing `afterimage.audio.preferences.v1` continues to contain only volume/mute; its established default 60% is retained and valid existing preferences win.
- New `afterimage.music.preferences.v1` contains `repeat`, `shuffle`, `paused`, and `sections`. Default is Repeat One, shuffle off, unpaused, no user overrides.
- Native: both are fields of the same fixed `savedat/settings.json`. An optional validated `music` field extends the existing settings envelope; legacy four-field settings still load. Adding music preferences neither resets other settings nor changes user save/session/Garden protocols.
- HTML: existing localStorage is used, with in-memory behavior and a visible warning if writing fails. Browser storage durability on forcible process termination is not equivalent to native savedat transactions. Normal browser shutdown/restart is tested separately.
- Corrupt JSON falls back safely; unknown track IDs fall back to the section default. Native corrupt-file recovery and write failure behavior remain owned by the existing settings store.
- Current playback seconds are transient; they are not written to settings or user saves.
- Settings now previews language, theme, display and music preferences together. Confirm saves the changed fields; Cancel restores the opening preferences. Closing a changed Settings surface offers Save / Discard / Keep editing. Playback and seeking remain immediate; cancelling an unchanged music preference does not restart playback or reset shuffle traversal. Cancelling a changed section selection restores its prior selected/default track, without promising to restore the exact playback second. Outside a Settings edit session, existing controller preference calls retain their original persistence behavior.

Metadata duration drives the seek bar and MM:SS / HH:MM:SS input. Seeking without duration or with an invalid time is refused; oversized values clamp with feedback. Paused seeking does not play. A blocked autoplay attempt waits for a trusted interaction or Play, with no retry loop. Play owns its gesture to prevent pointerdown unlock from immediately being toggled back to Pause.

## Credits and verification

The Settings Audio tab includes localized controls and collapsible credits. Authors and original song titles remain proper names. See [third-party music notices](../THIRD_PARTY_MUSIC.md) for license/source/modification details and the Vaporware retrieval limitation.

Focused tests are `desktop/tests/music-core.cjs`, `music.cjs`, `music-layout.cjs`, plus the existing audio/storage/lifecycle suites. New Rust tests cover optional music field upgrade, independent values, revision conflicts and malformed/path-like IDs. The unchanged impact selector requires full development regression because shared build/controller inputs changed. Runtime logs and the final report are under `source/test-results/bgm-integration`.

Physical output listening, Windows hardware DPI changes and cross-monitor behavior remain distinct from CDP media playback and CSS viewport tests. No release/Steam-readiness claim follows from this integration.
