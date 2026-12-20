# Aegis Browser

Aegis is an experimental desktop browser for macOS on Apple Silicon. It is built as a small patch series on top of [Brave Core](https://github.com/brave/brave-core) and the Chromium revision Brave selects.

## Download the Apple Silicon preview

**[Download Aegis 0.1.0-alpha.2 for macOS (ZIP, 986 MiB)](https://github.com/sam0786-xyz/aegis-browser/releases/download/v0.1.0-alpha.2/Aegis-Browser-0.1.0-alpha.2-macOS-arm64.zip)** · [SHA-256](https://github.com/sam0786-xyz/aegis-browser/releases/download/v0.1.0-alpha.2/Aegis-Browser-0.1.0-alpha.2-macOS-arm64.zip.sha256) · [Release notes](https://github.com/sam0786-xyz/aegis-browser/releases/tag/v0.1.0-alpha.2)

> **For testing only.** This prerelease has no Developer ID signature, notarization or automatic browser updates. Use made-up data and avoid personal accounts. [Open release checks](docs/RELEASE.md)

You need an Apple Silicon Mac (M1 or later). Intel Macs are not supported. The app declares macOS 13 as its minimum, and testing so far covers an M4 running macOS 27.4. GitHub's **Code → Download ZIP** contains only the project source, not the app.

1. Extract the entire release ZIP into a writable folder, such as Downloads. Keep the `Runtime` folder next to **Open Aegis.command**.
2. **Start it from Terminal the first time.** macOS blocks double-clicking downloads that aren't notarized ("Apple could not verify…"). Open Terminal, type `zsh ` with a trailing space, drag **Open Aegis.command** into the window and press Return.
3. The launcher removes the macOS download mark from the Aegis folder only, then starts the browser. **The first launch can take up to 5 minutes** while macOS checks the app's libraries; Terminal shows a timer. Later launches take seconds, and double-clicking the launcher works from then on. Leave Terminal open while Aegis runs.
4. In **Settings → Shields → Site Rules**, paste `https://tracker.example.test/` and select **Check locally**. Expect review rule **R1**. Try `https://docs.tracker.example.test/` for exception **E1**.
5. Quit with **Command-Q**. Each launch starts a new temporary profile. Bookmarks and settings do not carry over.

If Aegis exits with code 137, macOS stopped it because the download mark is still present: start the launcher from Terminal as in step 2. The ZIP's `Read Me.txt` lists other messages and what they mean.

Site Rules checks the hostname against two local demo rules without visiting the URL. It does not block pages or decide whether a site is safe. Other browser features can make ordinary background network requests.

Aegis is an independent project. It is not affiliated with or endorsed by Brave Software or Google.

![Site Rules panel](docs/screenshots/site-rules.png)

## What's in this repository

This repo holds the Aegis changes and tooling, not the browser source. The Brave and Chromium checkout is about 48 GB and is fetched from upstream at a pinned revision.

| Path | Contents |
| --- | --- |
| [patches/](patches) | The six patches applied to Brave Core v1.101.66, with a SHA-256 manifest |
| [scripts/](scripts) | Build helper (`native.py`), patch replay (`replay.py`), browser tests and measurements |
| [lab/](lab) | Rust contract tests for Site Rules, plus a local smoke-test page |
| [docs/](docs) | Architecture, build notes, upstream pins, status, migrations and release checklist |
| [Open Aegis.command](Open%20Aegis.command) | Launches a local build in a fresh temporary profile |
| [Aegis_Browser_Master_Prompt.md](Aegis_Browser_Master_Prompt.md) | The original project brief and checkpoint plan |

### Patches

| Patch | Change |
| --- | --- |
| `01-site-rules` | New `components/aegis_site_rules`: safe Rust policy, CXX bridge, C++ URL adapter and GoogleTests |
| `02-shields` | Site Rules panel in the Shields settings page, behind the `AegisSiteRules` feature |
| `03-mac-identity` | Separate app name, bundle ID, icon and profile location |
| `04-container-names` | Optional Rust validator for container names, behind `AegisRustContainerNames` |
| `05-license-path` | Fixes a license file path in the credits generator |
| `06-reproducible-paths` | Removes local checkout paths from Rust diagnostics in the macOS package |

## Upstream pins

| Source | Pin |
| --- | --- |
| Brave Core | v1.101.66, commit `c4afd8b28f3b3894d124b312bcddfa762919b570` |
| Chromium | 159.0.8154.107 |

Details and verification steps are in [docs/UPSTREAM.md](docs/UPSTREAM.md).

## Requirements for building from source

- Apple Silicon Mac
- Full Xcode with a current macOS SDK, and the Metal toolchain (`xcodebuild -downloadComponent MetalToolchain`)
- Rust (stable), Python 3, Git
- pnpm 11.28.11 or later, and the official ARM64 Node v26.15.0 unpacked into `.local/node-v26.15.0-darwin-arm64` (checksum in [docs/UPSTREAM.md](docs/UPSTREAM.md))
- About 100 GB of free disk space for the checkout and build

## Build

Run these from the repository root. [docs/BUILD.md](docs/BUILD.md) has the full, verified sequence and what each step should print.

```sh
# Pinned Brave Core into src/brave
git clone --depth 1 --branch v1.101.66 https://github.com/brave/brave-core.git src/brave

python3 scripts/native.py deps       # JavaScript dependencies
python3 scripts/native.py check      # toolchain and disk preflight
python3 scripts/native.py init       # Chromium and third-party sources (about 2.5 hours, ~57 GB)

# Apply the Aegis patches to Brave Core
shasum -a 256 -c patches/SHA256SUMS
for p in patches/0*.patch; do git -C src/brave apply --check "../../$p" && git -C src/brave apply "../../$p"; done

python3 scripts/native.py build      # ARM64 component build in src/out/Component_arm64
```

## Run a local build

```sh
./"Open Aegis.command"
```

The launcher opens `brave://settings/shields` in a new temporary profile with a mock keychain, so it never touches your normal browser data. Try `https://tracker.example.test` (review rule R1) and `https://docs.tracker.example.test` (exception E1).

To turn the features off, launch without `--enable-features=AegisSiteRules,AegisRustContainerNames`, or pass `--disable-features=AegisSiteRules`.

## Test

```sh
sh scripts/check-portable.sh        # patch contract tests without Chromium
sh scripts/check.sh                 # syntax, formatting, Clippy, Rust tests, patch checksums
python3 scripts/native.py tests     # native GoogleTests for Site Rules
python3 -B scripts/replay.py        # regenerate patches; check clean apply and reversal
.local/node-v26.15.0-darwin-arm64/bin/node scripts/smoke.mjs
.local/node-v26.15.0-darwin-arm64/bin/node scripts/panel.mjs
```

The Rust lab in `lab/aegis_site_rules` reads its library from the patched Brave tree (`src/brave/components/aegis_site_rules/policy/lib.rs`), so apply the patches before running `cargo test` there.

The portable check needs Git, shasum, Node and Rust with rustfmt and Clippy. It applies the policy patch in a temporary folder and runs the contract tests offline. See [docs/STATUS.md](docs/STATUS.md) for the latest results.

## How Site Rules works

```
Settings WebUI (TypeScript)
  └─ DefaultBraveShieldsHandler (C++)  parses the URL, rejects IPs, takes the canonical host
       └─ site_rules.cc  →  bridge.rs (CXX)  →  policy/lib.rs (safe Rust, no network)
```

| Rule | Hostname | Result |
| --- | --- | --- |
| R1 | `tracker.example.test` and its subdomains | Review |
| E1 | `docs.tracker.example.test` (exact) | Exception, takes precedence |

Everything else returns "no match". The two rules are for demonstration only. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Updating to a new Brave release

Use a separate clean checkout of the new stable tag. Build and measure it unmodified, then apply the patches in order with `git apply --check`, resolve any drift, rebuild and rerun all checks. Don't sync over a modified tree. The full procedure is in [docs/RELEASE.md](docs/RELEASE.md).

## License

Brave Core is licensed under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/), and Chromium under a [BSD-style license](https://chromium.googlesource.com/chromium/src/+/main/LICENSE) plus third-party licenses. The patches modify MPL-2.0 files and fall under the same terms. A license for the remaining project files has not been chosen yet.
