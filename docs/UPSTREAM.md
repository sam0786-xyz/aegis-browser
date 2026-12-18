# Native baseline · 17 December 2026

The [stable desktop release v1.101.66](https://github.com/brave/brave-browser/releases/tag/v1.101.66) was published 16 December 2026. The GitHub releases API marked it as a published release, with macOS packages. The annotated [Brave Core tag](https://api.github.com/repos/brave/brave-core/git/tags/45841d38829f89bcc77c486b7fd68eea5609f550) has a valid signature according to GitHub. Its peeled commit matches the Git remote.

| Source | Pin |
| --- | --- |
| Brave Core tag object | `45841d38829f89bcc77c486b7fd68eea5609f550` |
| [Brave Core commit](https://github.com/brave/brave-core/commit/c4afd8b28f3b3894d124b312bcddfa762919b570) | `c4afd8b28f3b3894d124b312bcddfa762919b570` |
| [Chromium tag selected by Brave](https://github.com/brave/brave-core/blob/v1.101.66/package.json) | `159.0.8154.107` |
| [Expected Chromium commit from Gitiles](https://chromium.googlesource.com/chromium/src/+/159.0.8154.107) | `2a7b1f031fc4b877e64bbd3fd319b8ebe3d95db2` |

Verify both local HEADs after initialization. Do not run an independent Chromium clone.

## Apple toolchain

The pinned [mac_sdk.gni](https://chromium.googlesource.com/chromium/src/+/159.0.8154.107/build/config/mac/mac_sdk.gni) specifies SDK 27.0 build 26A425 for official ARM64 builds. That value is a reference for the component build, not a minimum. The local Command Line Tools supply SDK 27.3 build 26C57 but no Xcode platform directory. In the system Xcode path, [sdk_info.py](https://chromium.googlesource.com/chromium/src/+/159.0.8154.107/build/config/apple/sdk_info.py) invokes `xcodebuild -version` and requests the SDK platform path. [find_sdk.py](https://chromium.googlesource.com/chromium/src/+/159.0.8154.107/build/mac/find_sdk.py) expects a full Xcode SDK directory. Both local probes failed with exit 1.

Use full [Xcode from Apple](https://developer.apple.com/xcode/system-requirements) with a compatible macOS SDK. Complete first launch, then verify with a shell-local developer directory as in [BUILD.md](BUILD.md). Do not change the system selection.

## Node runtime

The pinned manifest sets devEngines to Node `>=26.13.1 <27.0.0` and pnpm `>=11.28.11`. The existing Node v22.22.3 falls outside the range. Installed the [official ARM64 Node v26.15.0 archive](https://nodejs.org/dist/v26.15.0/) under `.local`. Verified SHA-256 against [SHASUMS256.txt](https://nodejs.org/dist/v26.15.0/SHASUMS256.txt) before unpacking.

```text
6de622de10ad1bd66a25d6d5d9cef09aafc9b9985a79e83dfa0d52f0c93be406  node-v26.15.0-darwin-arm64.tar.gz
```

## Local checkout and build entry points

From the workspace root, the initial clone was made with the following command. Do not repeat this over the existing checkout.

```sh
git clone --depth 1 --single-branch --branch v1.101.66 https://github.com/brave/brave-core.git src/brave
```

The single worktree is shallow, detached at the recorded commit, with remote `origin`. The [pinned README](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/README.md) specifies `src/brave`, `pnpm run init` and the default component build. No top-level .nvmrc, .node-version or VERSION file was present. [package.json](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/package.json) reports version 1.101.66 and leaves top-level engines and packageManager unset. Existing pnpm 12.15.0 satisfies devEngines. [pnpm-lock.yaml](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/pnpm-lock.yaml) uses lockfile format 9.0. [pnpm-workspace.yaml](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/pnpm-workspace.yaml) sets build permissions, version overrides and an isolated layout.

- [sync.ts](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/build/commands/scripts/sync.ts) supports `--no-history`. Init uses a frozen pnpm install followed by this script with `--init`. It sets up depot_tools, syncs the sources, applies patches and runs hooks.
- [DEPS](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/DEPS) and [EXTRA_DEPS](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/EXTRA_DEPS) define further dependencies including an ARM64 Rust toolchain overlay and a separate Node 26.13.1 build dependency. The bootstrap Node remains local to this workspace. Brave's [Xcode download hook](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/build/mac/download_hermetic_xcode.py) is gated by an internal toolchain setting and can write system license preferences. Leave it disabled. The ordinary system toolchain requires Apple’s Xcode setup.
- [build.ts](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/build/commands/scripts/build.ts) handles component compilation. The wrapper accepts extra Ninja options, but [config.ts](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/build/commands/lib/config.ts) special-cases the jobs parameter for Siso. Verify the effective local limit before relying on it.
- [start.js](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/build/commands/lib/start.js) reads the generated brave_helper on macOS. The named-directory option uses the normal Brave application support location. Prefer a verified executable with an explicit absolute `--user-data-dir` under a fresh private `.local` directory and the wrapper’s development `--use-mock-keychain` option. Check the actual binary, architecture and version-page profile before smoke tests. See BUILD.md for the subsequent isolated runs.
- [test.ts](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/build/commands/scripts/test.ts) is the native test command entry point. See STATUS.md for native test results.

## Live checkout verification

At 08:42 UTC on 17 December 2026, `git -C src rev-parse HEAD` returned the expected Chromium SHA above, `src/chrome/VERSION` read 159.0.8154.107 and `git -C src/brave rev-parse HEAD` still matched the pinned release. Both repositories were shallow. Bootstrap used depot_tools commit `6c365a2e3ff5e78c24a658d46fd88f355773c0e3`. The pins need another check after dependencies, patches and hooks finish.

### After initialization

Both HEADs verified again at 10:28 UTC. All hooks and patch application completed, exit 0. The initializer reported 1,383 patch applications across the repositories. In the parent Chromium repository alone, `git diff --shortstat` reported 1,347 files, 6,297 insertions and 2,402 deletions. Brave Core itself was clean. The patched chrome/VERSION reads 159.1.101.0 after Brave's version step. The original chrome/VERSION.chromium reads 159.0.8154.107. Do not reset these upstream changes.

Local evidence in `.local/` includes init.log, baseline-status.txt and upstream.patch (parent tracked binary diff, SHA-256 `d4a46560a626aeadb12b54bc3b4c58a78ef2415910c507d84163f88a891f584e`). The diff excludes nested checkouts and untracked outputs. Free space fell from 145 to 88 GiB during initialization, including unrelated changes on the shared volume.
