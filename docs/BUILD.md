# Aegis build notes

## Session 1 · 17 December 2026

The checks ran locally in the empty Aegis_Browser workspace. There was no enclosing Git worktree or Brave source. No package installation, system setting change or browser launch was needed.

| Check | Observed on this Mac |
| --- | --- |
| OS and hardware | macOS 27.4 (26D5036g), Apple M4, native arm64 shell, 17,179,869,184 bytes (16 GiB) RAM |
| Project and system volume | APFS Data and root volumes, 460 GiB container, 155 GiB available on each view of the same pool (166.0 GB decimal) |
| Swap snapshot | 1,557 MiB used out of 2,048 MiB allocated |
| Active developer directory | `/Library/Developer/CommandLineTools`, no DEVELOPER_DIR override |
| Apple tools | macOS SDK 27.3, Apple Clang 21.0.0 at `/Library/Developer/CommandLineTools/usr/bin/clang`, arm64 target |
| Full Xcode | `xcodebuild -version` exited 1 because the active directory contains Command Line Tools. Spotlight and checks of both Applications folders found no Xcode app. No alternate developer directory available to test. |
| Git and Python | `/usr/bin/git` 2.54.0 (Apple Git-157), Python 3.14.4 from `/Library/Frameworks/Python.framework/Versions/3.14/bin/python3`. Conda active at level 1, framework Python first on PATH. |
| Rust | rustup stable-aarch64-apple-darwin, rustc 1.99.1 (58cf8f9c3), Cargo 1.99.1, rustfmt 1.10.0, Clippy 0.1.99. Rust front ends resolve under `~/.cargo/bin`. |
| JavaScript tools | ARM64 Node v22.22.3 via fnm, ARM64 pnpm 12.15.0 via local installation. Compatibility pending the Brave pin. |
| Other tools | Homebrew on PATH at `/opt/homebrew/bin/brew`. No `code` command on PATH or VS Code app found in standard folders or Spotlight. A custom location is possible. |

## Reproduce the probes

Run from the workspace root in zsh. Each probe is independent. For a new session, inspect the Node and pnpm paths before version checks to avoid auto-installing through a shim.

```sh
pwd
ls -la
git rev-parse --is-inside-work-tree
uname -s
sw_vers
uname -m
arch
sysctl -n machdep.cpu.brand_string
sysctl -n hw.memsize
sysctl vm.swapusage
df -h . /
for volume in . /; do
  diskutil info "$(df -P "$volume" | awk 'NR == 2 {print $1}')" |
    grep -E 'File System Personality|Volume Free Space|Container Free Space|APFS Container Reference|Container Total Space'
done
xcode-select -p
xcodebuild -version
xcrun --sdk macosx --show-sdk-version
xcrun --find clang
clang --version
mdfind 'kMDItemCFBundleIdentifier == "com.apple.dt.Xcode"'
mdfind 'kMDItemCFBundleIdentifier == "com.microsoft.VSCode"' -count
for tool in git python3 rustc cargo rustup node pnpm brew code clang rustfmt cargo-clippy; do
  command -v "$tool"
done
echo "Conda: ${CONDA_DEFAULT_ENV:+active} level ${CONDA_SHLVL:-0}"
git --version
python3 --version
rustup toolchain list
rustup component list --installed
rustc -vV
cargo --version
ls -l "$(command -v pnpm)" "$(command -v node)"
file -L "$(command -v pnpm)" "$(command -v node)"
node --version
COREPACK_ENABLE_NETWORK=0 npm_config_offline=true npm_config_manage_package_manager_versions=false pnpm --version
```

## Reproduce the lab

The one-time creation command was `cargo new --lib --vcs none lab/aegis_site_rules` from the workspace root. For the existing crate, start here.

```sh
cd lab/aegis_site_rules
cargo fmt --version
cargo clippy --version
cargo check --offline --all-targets
cargo fmt --all -- --check
cargo clippy --offline --all-targets -- -D warnings
cargo test --offline --all-targets
cargo run --offline --quiet --bin site_check -- tracker.example.test
cargo run --offline --quiet --bin site_check -- docs.tracker.example.test
cargo run --offline --quiet --bin site_check -- nottracker.example.test
cargo run --offline --quiet --bin site_check -- bad..example.test
echo "exit $?"
```

The last example intentionally exits 2. See [the status report](STATUS.md) for observed outputs.

## Native build prerequisites

1. Resolve a [stable desktop release](https://github.com/brave/brave-browser/releases) to a verified [Brave Core](https://github.com/brave/brave-core) commit. Read that revision's README, package manifest including devEngines, engines and packageManager, lockfile, version files and dependency declarations. Confirm its Chromium pin before selecting Node, pnpm or an SDK. No versions have been selected for the browser yet.
2. Compare that Chromium revision's `mac_sdk_official_version` in mac_sdk.gni with the available SDK. The [Chromium Mac guide](https://chromium.googlesource.com/chromium/src/+/main/docs/mac_build_instructions.md#system-requirements) identifies APFS and Xcode as prerequisites. Use [Apple’s Xcode compatibility table](https://developer.apple.com/xcode/system-requirements) to choose a release that runs on this Mac and provides the appropriate SDK. Install full Xcode from Apple, open it once, review the license and finish installing required components. If installed at the standard path, test in one shell with the following commands. These are pending.

   ```sh
   export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
   xcodebuild -version
   xcrun --sdk macosx --show-sdk-version
   xcrun --find clang
   ```
3. Recheck free space after Xcode and its SDKs. The current 155 GiB is already about 45 GiB below the low end of the **200–250 GiB** planning range after toolchain setup. This estimate is neither a guaranteed fit nor an upstream minimum.

| Storage consumer | Plan |
| --- | --- |
| Xcode and SDKs | Budget separately before measuring usable build space. Include installation staging. |
| Brave, Chromium and dependencies | Prefer a separate APFS SSD with enough free space for source and build together. Measure after checkout and initialization. |
| Compiled objects and symbols | Keep one component output. A smaller target can test compilation but cannot prove browser startup. |
| Temporary files | Leave room for downloads, extraction, patches and linking. Check both volumes during a build. |
| macOS and swap | Preserve a separate system reserve even with an external SSD. Agree on the reserve before the build and monitor memory pressure. |

No source or build footprint has been measured for this release. Avoid concurrent large builds on this 16 GiB machine.

## Session 2 · project-local build commands

The user chose the internal APFS volume and a **40 GiB free-space reserve**. The [native helper](../scripts/native.py) monitors the smaller free-space reading for the project and system volumes once per second. It starts interrupting its process group at 41 GiB to allow time for disk writes to stop. A large write, another app or a detached process can still cross the reserve. Review the checkout and disk state after an interruption before resuming.

Use these steps individually from the workspace root. The helper places local Node first on PATH only for its children. It honors an existing DEVELOPER_DIR, otherwise uses the standard full Xcode installation when available. For another location, set DEVELOPER_DIR in this shell only.

| Step | Command | Expected result |
| --- | --- | --- |
| Check | `python3 scripts/native.py check` | Prints disk, Node, pnpm, Xcode, SDK and platform. All checks must exit 0 for compilation. |
| JS dependencies | `python3 scripts/native.py deps` | Runs the frozen pnpm install from Brave's init script without starting gclient. |
| Fresh initialization | `python3 scripts/native.py init` | Runs `pnpm run init --no-history` from src/brave to reduce history storage. Includes Chromium, third-party dependencies, hooks and patching. |
| Component build | `python3 scripts/native.py build` | Runs `pnpm run build --gn symbol_level:0 --ninja local_jobs:6` after both local source revisions match [UPSTREAM.md](UPSTREAM.md). |

After init, inspect `git -C src status --short --branch` and `git -C src/brave status --short --branch`, verify both HEADs, record upstream patches, review hook output and check `df -h . /` and `sysctl vm.swapusage`. Do this before starting the single component build. The initial checkout can consume tens of gigabytes even without history. Compiled objects, symbols and temporary link files require additional space. The completed local baseline and disk usage are recorded below.

The pinned init script forces synchronization. The helper refuses fresh init over an existing Chromium repository or modified Brave checkout. If interrupted, check the first error, current Git state and Brave's sync options before choosing recovery. Never blindly rerun a forced checkout.

### Faster local build

Use the pinned Component configuration with `--gn symbol_level:0` for the baseline and follow-up builds. This reduces debug information and linking work at the cost of less detail in native debugger backtraces. The pinned Brave argument parser returned target `brave`, `is_component_build=true`, `is_debug=false` and `symbol_level=0` in a local dry run. Verify the actual args.gn after generation. Remove the GN override in scripts/native.py if symbolized debugging is needed, expecting a rebuild. The flag has no effect on downloads. Source initialization already uses `--no-history`.

The 16 GiB Mac was using about 4 GiB of swap by the end of dependency sync. Start with six local jobs to limit memory pressure. The pinned Brave command parser passes `--ninja local_jobs:6` as `-local_jobs 6`, supported by the local Siso Ninja frontend. Do not use Brave’s special `j` option to infer the local job count.

### Metal shader compiler

Test with `xcrun metal --version`. Xcode 27.3 can pass first-launch and SDK checks without the separate Metal compiler. The ANGLE target `//third_party/angle/src/libANGLE/renderer/metal:angle_metal_internal_shaders_to_air` requires this compiler. If missing, Apple's command is `xcodebuild -downloadComponent MetalToolchain`. Verify the compiler again and resume the same component build. The helper now checks Metal before compilation.

## Baseline run

From the project root, `caffeinate -i python3 -u scripts/native.py init` completed in 2h36m02s. The internal disk had 145 GiB free before init and 88 GiB afterward. The first build exposed the missing Metal component. Apple's `xcodebuild -downloadComponent MetalToolchain` installed 27C47. The shader compiled in isolation, then both ANGLE steps succeeded in the resumed build.

The final `caffeinate -i python3 -u scripts/native.py build` completed 41,599 steps in 3h35m39s of active build time. The entire build interval was approximately 5h26m on the wall clock, including an earlier interrupted run, tool installation and sleep. Component_arm64 used 11 GiB. Free space at completion was 73 GiB, a net decrease of about 72 GiB from pre-init on a shared system volume. The development app depends on sibling libraries in the output directory. Moving the app alone is unsupported.

The baseline command `.local/node-v26.15.0-darwin-arm64/bin/node scripts/smoke.mjs` exited 0 using a private pipe, mock keychain and fresh `.local/test-*` directory. Verified version-page binary and profile, HTTPS at example.com, a loopback-only HTML and JavaScript fixture, tab switching, back and forward, byte-identical text download, settings, Shields, extensions management, clean shutdown, bookmark creation and survival after restart. The test does not install an extension or establish store access. Development Widevine host verification is unavailable. No store credentials or personal profiles were used.

To follow a running job, redirect output to `.local/NAME.log`, write its numeric exit status to `.local/NAME.exit` at completion, and run `python3 scripts/progress.py NAME` in a separate terminal. Use a fresh NAME each time. The watcher writes [LIVE.md](LIVE.md) every 30 seconds.

## Current Aegis development build

Double-click **Open Aegis.command** in the project folder. Keep its Terminal window open while using the demo. Quit from Aegis with Command-Q. It opens Site Rules in Shields with two development switches. Try `https://tracker.example.test/` for review and `https://docs.tracker.example.test/` for the exception. Use test data only. Every launch creates a fresh private folder under the macOS temporary directory. Data can remain on disk until cleaned by macOS. The first test profiles under .local were subject to intermittent stalls in macOS backup metadata lookups during SQLite work. Moving disposable profiles to the system temporary directory resolved the observed shutdown issue. The obsolete upstream development bundles were removed after testing the current app independently.

The current executable is `src/out/Component_arm64/Aegis Browser.app/Contents/MacOS/Aegis Browser`. The surrounding output is about 11 GiB. The normal product data directory configured in the plist is Aegis/Aegis-Browser-Development under Application Support. The launcher overrides that path. Settings use the development bundle ID. The default storage service and account names are scoped to Aegis Development. No real keychain entry was tested. The launcher sets --use-mock-keychain. No installer ran. The application, helper bundles, local source and generated files stay in the project. Profiles and OS-managed caches or preferences are separate. Never remove upstream Brave data when retiring this demo.

To recreate the source after a fresh, successful pinned init, check patches/SHA256SUMS from the project root and apply patches/01 through 06 in order with `git -C src/brave apply` and an absolute patch path. Skip this step in the already patched workspace. scripts/icon.sh regenerates artwork from the Swift source into .local/art. The macOS patch already includes the generated files.

Run these commands one at a time from the project root. The identity test also needs the installed upstream Brave Browser.app.

```sh
scripts/check.sh
python3 scripts/native.py check
python3 scripts/native.py build
python3 scripts/native.py tests
python3 scripts/native.py containers
src/out/Component_arm64/aegis_site_rules_tests '--gtest_filter=AegisSiteRules.*'
src/out/Component_arm64/aegis_container_tests --single-process-tests --enable-features=AegisRustContainerNames
src/out/Component_arm64/aegis_container_tests --single-process-tests --disable-features=AegisRustContainerNames
.local/node-v26.15.0-darwin-arm64/bin/node scripts/smoke.mjs
.local/node-v26.15.0-darwin-arm64/bin/node scripts/panel.mjs
.local/node-v26.15.0-darwin-arm64/bin/node scripts/identity.mjs
```

To disable both experiments, omit the launcher enable-features argument in a separate isolated test run. The compiled defaults leave both off. Stable rustfmt may report ignored nightly-only configuration directives from Chromium. The bridge formatting check uses the pinned native rustfmt.

### Test profiles and package checks

Only the automated test harness removes profiles after a successful exit. It checks that the folder identity still matches the one it created and that the browser closed normally. To keep test logs, set `AEGIS_KEEP_TESTS=1`. Demo profiles are never selected by this automation. The optional local test package can be checked with `AEGIS_PACKAGE=1 .local/node-v26.15.0-darwin-arm64/bin/node scripts/smoke.mjs` if dist/Aegis-Browser-test exists. The package is excluded from Git. Keep the libraries alongside the app.

## Apple Silicon test archive

After a successful patched build, run `python3 -B scripts/package-preview.py` with Python 3.11 or newer. This stages the app, adjacent libraries, launcher and notices, checks for broken links and local paths, then creates the ZIP and SHA-256 file in `dist`. It refuses to overwrite an existing archive, so bump `version` in the script for each new package. Packaging seals the app bundle and libraries with an ad hoc signature and verifies it with `codesign --verify --deep --strict`. It does not apply a Developer ID signature, notarize or upload the app.

To reproduce a browser download, add a quarantine mark to every extracted file before testing, for example `find "$AEGIS_PREVIEW_DIR" -exec xattr -w com.apple.quarantine "0083;$(printf %x $(date +%s));Safari;$(uuidgen)" {} +`. Then run `zsh "$AEGIS_PREVIEW_DIR/Open Aegis.command"`. Quarantined copies started any other way are stopped by macOS with exit 137.

To verify the archive, extract to a fresh directory and run the browser checks against that copy. The smoke test connects to example.com. Quit the test browser before removing the temporary extraction.

```sh
set -e
name=Aegis-Browser-0.1.0-alpha.2-macOS-arm64
(cd dist && shasum -a 256 -c "$name.zip.sha256")
work="$(mktemp -d)"
ditto -x -k "dist/$name.zip" "$work/"
export AEGIS_PREVIEW_DIR="$work/$name"
(cd "$AEGIS_PREVIEW_DIR/Notices" && shasum -a 256 -c patches/SHA256SUMS)
test -x "$AEGIS_PREVIEW_DIR/Open Aegis.command"
.local/node-v26.15.0-darwin-arm64/bin/node scripts/smoke.mjs
.local/node-v26.15.0-darwin-arm64/bin/node scripts/panel.mjs
unset AEGIS_PREVIEW_DIR
```
