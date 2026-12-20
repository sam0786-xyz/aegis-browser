# Aegis Browser · 20 December 2026

**[Public Apple Silicon test preview 0.1.0-alpha.2](https://github.com/sam0786-xyz/aegis-browser/releases/tag/v0.1.0-alpha.2)** · [Download and run instructions](../README.md#download-the-apple-silicon-preview)

**Fixed: downloaded alpha.1 could not run.** A tester could not start alpha.1 from GitHub. Reproduced with the published ZIP and a Safari-style quarantine mark on every file. Gatekeeper rejected double-clicking `Open Aegis.command`, and the quarantined browser was stopped by macOS with exit 137. The bundled instructions told testers to stop there. The app bundle also had only linker signatures, so `codesign` reported a missing resource seal. With the mark removed, the first launch took about 175 seconds with no output before the window appeared, and later launches took 2 seconds.

alpha.2 seals the bundle and libraries with a verified ad hoc signature. The launcher clears the download mark from its own folder, shows a timer during the first launch and explains exit 137. The Read Me and README say to start it once with `zsh` from Terminal. Verified on the build Mac with the alpha.2 ZIP extracted and quarantined like a Safari download. Started from Terminal, it opened after 174 seconds and exited 0 on quit. A later launch through Finder's open path took 6 seconds. The panel and smoke tests passed against that copy, with no synthetic host in 2,375 NetLog events. Double-clicking before the first Terminal run is still blocked, and that needs a Developer ID signature and notarization. Testing on a second Mac remains open.

## Local build

**Local development build verified after cleanup.** Double-click [Open Aegis.command](../Open%20Aegis.command) and leave Terminal open. It starts Shields with both experiments enabled in a new temporary profile using a mock keychain. Use synthetic data only. Try `https://tracker.example.test/` in Site Rules.

- Apple M4, Xcode 27.3, [unchanged source pins](UPSTREAM.md) and six patches on Brave Core branch `aegis/development`. The [release checklist](RELEASE.md) still blocks production release.
- From the project root, `scripts/check.sh`, `scripts/check-portable.sh`, `python3 -B scripts/replay.py` and `python3 scripts/native.py build` passed. The post-cleanup build needed zero new steps. The subsequent incremental build remapped local Rust paths for the archive. No build jobs remain.
- Six Cargo contracts, six native rules tests, 68 container tests in each configuration and 10,273 comparison cases passed. Browser smoke, panel, side-by-side and local package smoke checks exited 0. The installed Brave binary hash and default web handlers were unchanged. [Desktop capture](screenshots/site-rules.png) and [narrow capture](screenshots/site-rules-dark.png) show the final controls. The upstream content below Site Rules clips at 440 pixels.
- Removed the obsolete Brave development bundles after retesting without them, two empty checkout remnants, superseded archives, obsolete build diagnostics and 55 synthetic profiles. Kept both working Aegis copies, the source, incremental build files, local toolchain, demo profiles and verification evidence. Approximately 74 GiB remains free with a 40 GiB reserve.
- The launcher runs the executable directly. Disable both experiments by omitting its enable-features argument in an isolated test run. [Rollback and comparison](MIGRATIONS.md).
- Next release step is a newer verified stable tag with a separate disk budget. Keep this working checkout intact. Signing, notarization, service access, licensing review and update delivery remain outstanding.

## 17 December 2026 · previous verification

**S1–S6 passed for local development. S7 partially verified.** [Open Aegis.command](../Open%20Aegis.command) launched the native Apple Silicon app at 23:04 IST. It opens Shields with both experiments enabled in a fresh macOS temporary profile. No existing profile or default browser change is needed. Use synthetic data with this mock keychain. The component app requires the sibling libraries. The obsolete Brave development bundle was subsequently removed.

- Apple M4, Xcode 27.3, SDK 27.3, [pins](UPSTREAM.md) unchanged, Brave branch aegis/development. [Source changes](../patches) cover Rust policy, Shields WebUI, app identity, optional container validation and a license notice path.
- From the workspace root, scripts/check.sh and python3 scripts/native.py with build, containers and tests all exited 0. The final native build linked successfully in 37.8 seconds after incremental changes. [Reproduction commands](BUILD.md).
- Six offline policy tests, six native tests, 68 tests in each container configuration and all three browser scripts passed. Network logs contained no submitted test hosts. Bookmark isolation, restart, HTTP and HTTPS defaults and the installed Brave executable digest checked out. Layout bounds passed. [Screenshots](screenshots) recaptured after the final narrow fix. At narrow width the upstream Shields text below the Aegis card still clips on the right.
- Fixed a duplicate TypeScript lifecycle method, supplied standalone test resources and Mojo, and kept malformed bytes on the original validator after a comparison mismatch. [Migration evidence](MIGRATIONS.md). Shutdown stalls traced to backup metadata lookups under Desktop. All final browser tests and ten performance runs exited normally with private temporary profiles.
- scripts/replay.py verified same-pin source replay and rollback. [Release gates and measurements](RELEASE.md) remain open for a newer stable tag, isolated rebuild space, matched cold baseline, signing, distribution and service review. No newer stable than v1.101.66 was available. About 71 GiB free with the 40 GiB reserve. No build jobs remain. The demo initialized a fresh test profile and renderer processes. Launch Services stalled during dynamic library loading, so the launcher runs the executable directly and keeps its Terminal session attached.
- Omit the launcher feature switches to restore default behavior. For the next update, verify the next official stable tag and budget a separate clean checkout. Do not sync the modified tree.

## Earlier engineering notes, superseded by the results above

## S3 and S4 history

**S2 passed. S3 native tests passed. S4 panel build underway.** See [architecture](ARCHITECTURE.md). Local Brave branch `aegis/development` started at the pinned release after the unmodified ARM64 app passed the [baseline smoke test](BUILD.md). The executable was `src/out/Component_arm64/Brave Browser Development.app/Contents/MacOS/Brave Browser Development`, bundle ID com.brave.Browser.development, ad hoc signature. The component build passed with exit 0. Debugging used private process pipes. Fixed a missing request ID in the harness and switched the fixture download to local HTTP. No personal user data involved.

Moved the Rust policy into Brave with a Cargo path reference. `python3 scripts/native.py rules` and `python3 scripts/native.py tests` exited 0. Six AegisSiteRules GoogleTests passed through the CXX bridge including ReviewR1 and ExceptionE1. Six Cargo tests passed. Rerun after URL validator refinements. The first panel build found a Polymer class declaration omission. Fixed and retried through `python3 scripts/native.py build`, logs in `.local/panel2.log`. Verify the panel and feature-off path before branding. New code remains local only.

## S2 history

**Normal build resumed at 11:21:22 UTC.** Inspect `.local/resume.log` and `.local/resume.exit` before starting another job.  Xcode 27.3 (27C47) with SDK 27.3 (26C57) now passes `python3 scripts/native.py check` and `xcodebuild -checkFirstLaunchStatus` (both 0). The system developer path was already set to full Xcode. Clean Brave HEAD matched the pin. Internal APFS free space at start was 145 GiB, with a 40 GiB user reserve.

Initialization passed (exit 0), 07:52:49–10:28:51 UTC. From the workspace root, ran `caffeinate -i python3 -u scripts/native.py init` with shallow history. Both source SHAs verified after all hooks and patches, Brave working tree clean. Disk free after sync 88 GiB. See [upstream evidence](UPSTREAM.md).

**First ARM64 baseline attempt, 10:29:15 UTC.** Ran `caffeinate -i python3 -u scripts/native.py build`. Inspect `.local/build.log`, `.local/build.exit`, free space and active jobs before taking action. Do not repeat init. GN generated 40,196 targets. Confirmed `src/out/Component_arm64/args_generated.gni` contains is_component_build=true, is_debug=false, target_os="mac", target_cpu="arm64", use_remoteexec=false and symbol_level=0. Autoninja started with six local jobs. Verify completion and isolated launch before any product edits. The development build reports Widevine CDM host verification disabled by upstream configuration.

The first attempt exited 1 after 1,689 completed steps. ANGLE needed the missing Apple Metal Toolchain. Started `caffeinate -i xcodebuild -downloadComponent MetalToolchain` at 10:30:24 UTC. See `.local/metal.log`. At 10:41:01 UTC started one monitored incremental `pnpm run build --gn symbol_level:0 --ninja local_jobs:6 --ignore_compile_failure` from src/brave to continue unrelated steps while Apple downloads the component. This run completed 19,879 steps before intentional interruption (exit 1). Its only failure was the pending Metal compiler. The Metal installer completed (0), `xcrun metal --version` reports 32023.928, and an isolated rerun of the same shader command wrote valid LLVM bitcode to .local/angle-test.air (0). The updated preflight passed. Reran `caffeinate -i python3 -u scripts/native.py build` using normal failure handling. The guard now interrupts nested build process groups too. Disk free 77 GiB at restart. Await successful build and isolated profile smoke testing.

Added a local smoke fixture under `lab/baseline`. Its JavaScript passed Node syntax checking. Rust format, Clippy and all six offline tests passed again. No product code changes yet.

## Earlier S2 setup


- Clean detached `src/brave` at `c4afd8b28f3b3894d124b312bcddfa762919b570`, tag v1.101.66, origin only. Expected Chromium 159.0.8154.107. Local source with JS dependencies measured 2.8 GiB. Free space 149.6 GiB at final preflight, about 109.6 GiB above the agreed reserve before Xcode. No running builds.
- Created `scripts/native.py` for command-scoped Node and disk monitoring. Kept the ARM64 runtime and logs in `.local`. Recorded pins in UPSTREAM.md and reproduction steps in BUILD.md. No tracked edits in Brave. To revert tooling selection, run outside the helper. Node v22.22.3 remains the shell default. No system Xcode switch or browser configuration was made.
- Workspace root, exit 0 — remote tag lookup, shallow clone, SHA-256 verification and local Node v26.15.0 extraction. Three simulated monitor cases passed (refusal, interrupted job and exit-code forwarding). The guard starts interruption at 41 GiB to leave 1 GiB for outstanding writes.
- Workspace root — first `python3 scripts/native.py deps` interrupted with status 130 after npm registry timeouts and slow transfers. Independent sodium-native archive matched the lockfile SHA-512. Retried with cache preference and six concurrent requests, exit 0. pnpm 12.15.0 added 1,739 packages, reusing 1,736. Lockfile unchanged.
- In `src/brave` with project Node, `node build/commands/scripts/sync.ts --help` and `pnpm run build --help` exited 0. In the Rust lab, `cargo test --offline --all-targets --quiet` passed all six tests. No native test or launch attempted.
- Workspace root, `python3 scripts/native.py check` exited 1. Command Line Tools were selected. Both `xcodebuild -version` and `xcrun --sdk macosx --show-sdk-platform-path` failed. No full Xcode found by Spotlight or standard path checks. Apple's direct Xcode 27 archive request redirected to its unauthorized page. First launch and license review require the user. No internal toolchain or privileged license edits used.

---

## Session 1 archive

**S1 passed.** The offline Rust library and CLI run on this Mac. S2 is the first unverified checkpoint. No native browser has been built or modified.

| Area | Decision | Evidence |
| --- | --- | --- |
| Rust lab | Ready | ARM64 executable linked and ran. Six contract tests passed, zero failed, ignored or skipped. Formatting and Clippy passed. |
| Brave initialization | Pending | No local checkout or pinned versions. Node v22.22.3 and pnpm 12.15.0 present. Resolve compatibility and storage before large downloads. |
| Baseline build | Blocked | Full Xcode was not found. Only Command Line Tools with SDK 27.3 are active. SDK compatibility awaits the Chromium pin. |

**Next action for S2** — Verify a stable Brave desktop release against Brave Core and record its commit and Chromium pin. Use that pin to check the SDK requirement before installing Xcode. See [build notes](BUILD.md) for the installation steps and storage options.

## Evidence

- Apple M4, native arm64, 16 GiB RAM, macOS 27.4. Rust and Cargo 1.99.1. The workspace began empty, outside a Git worktree. No source revisions, remotes or local changes to preserve.
- Free space after tests was 155 GiB on the shared APFS container for the workspace and system. The lab target directory measured 11 MiB. No long-running jobs started.
- Preserved the supplied brief in `Aegis_Browser_Master_Prompt.md`. Added the [lab](../lab/aegis_site_rules/README.md) with validation, two fixed rules, CLI, lockfile, target ignore rule and contract tests. Added build and checkpoint notes in `docs/`.
- Rollback requires only stopping use of the standalone lab. No browser hooks, profiles, persistent settings or global toolchain changes were made.

## Commands and results

[Full commands and tool readings](BUILD.md) are recorded separately. The workspace probes succeeded except for `git rev-parse --is-inside-work-tree` (128, no repository), `command -v code` (1, absent from PATH) and `xcodebuild -version` (1, active directory is a Command Line Tools instance). No Xcode installation was found for a session-only override. The lab linked successfully with the available tools.

From the root, `cargo new --lib --vcs none lab/aegis_site_rules` exited 0. From that lab, the format and lint version probes, offline compile check, `cargo fmt --all`, format check, offline Clippy with warnings denied and offline all-target tests each exited 0. The six tests include 378 generated suffix cases, length boundaries, malformed inputs, rule priority, argument counts and invalid UTF-8. The CLI tests check both output streams and exit codes.

Observed with `cargo run --offline --quiet --bin site_check --` followed by each input.

| Input | stdout | stderr | Exit |
| --- | --- | --- | --- |
| `tracker.example.test` | `REVIEW R1` | empty | 0 |
| `docs.tracker.example.test` | `EXCEPTION E1` | empty | 0 |
| `nottracker.example.test` | `NO_MATCH` | empty | 0 |
| `bad..example.test` | empty | `invalid hostname: each label must contain 1–63 bytes` | 2 |

Brave checkout, dependency initialization, native integration and browser smoke tests remain outside this first session.
