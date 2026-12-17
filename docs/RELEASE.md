# Aegis Browser · local development only

**Public release blocked.** This ARM64 component build depends on the surrounding output directory and uses an ad hoc signature. Keep it in place. The test launcher uses a mock keychain and a new temporary profile each time. Use synthetic data and avoid personal sign-ins.

| Check | Result | Evidence or remaining work |
| --- | --- | --- |
| Baseline and local patches | Pass | [Source pins](UPSTREAM.md), [five patches](../patches), SHA-256 manifest, verified same-revision replay and reversal |
| Next upstream release and security fixes | Blocked | On 17 December 2026 the latest stable was still [v1.101.66](https://github.com/brave/brave-browser/releases/tag/v1.101.66). No newer stable target to test. No independent security audit. |
| Identity and profile isolation | Pass | Aegis Browser.app, local.aegis.Browser.development, separate helpers, profile locations and persistent isolated bookmark. Upstream binary digest and HTTP/HTTPS defaults unchanged. |
| Site Rules and native regression subset | Pass | Six Cargo, six native policy and 68 container tests in each feature configuration. Browser smoke and panel checks passed. [Scope](ARCHITECTURE.md) |
| Whole browser suite, accessibility and external services | Untested | No complete Chromium suite, manual VoiceOver review or store installation. Actual Safe Browsing, filter updates and per-site blocking require separate fixtures. |
| License notices and source obligations | Blocked | [Brave notices](../src/brave/LICENSE) and [Chromium notices](../src/LICENSE) preserved. Distribution rights, trademarks, source provision and bundled dependency notices need review. |
| Dependency inventory | Untested | Git pins, DEPS and pnpm lockfile recorded. Complete per-binary inventory and license audit outstanding. |
| macOS signing, notarization and clean installation | Blocked | Local identity only. No controlled production ID, Developer ID, notarized installer or clean-machine verification. |
| Updates, signature verification, failure recovery | Blocked | No app feed in the application plist. Sparkle and Chrome updater disabled for this build. No signed staging update, tamper test or recovery rehearsal. Component and extension services are separate. |
| Privacy and support | Blocked | Define retention, service disclosures, support ownership, patch response and vulnerability reporting. Demo folders can remain on disk after quit. |
| Performance comparison | Untested | See measurements below. A matched clean baseline and cold boot measurements are missing. |

## External capabilities

No independent production credentials or service agreements were configured. Widevine host verification is disabled in the upstream development configuration. DRM streaming, paid VPN, rewards, wallet providers, search and translation integrations, sync, crash reporting, push, signed extension installation, component delivery and reputation services are unverified for distribution. Some upstream labels and service URLs remain. The local checker uses two demo rules. It does not block sites. The rest of the browser can make ordinary background requests.

## Replay and next update

1. Verify the recorded SHA-256 manifest with `shasum -a 256 -c patches/SHA256SUMS`. The five patches add the Rust library, trusted settings UI, macOS identity, optional name validator and a license notice path fix. From this modified workspace `python3 -B scripts/replay.py` regenerates those patches and checks application and reversal using a separate temporary index. It leaves the real index and working files intact. The pinned tree was `b7fa4b785e012cf9cbadf11350fd5230800b12e9`, the patched tree `8e1644f373e09a0fd6718da9609948fc70512582`. Reversal reproduced the pinned tree.
2. For the next stable release, review the official notes, tag signature and Chromium revision. Use an independent clean checkout, recheck that revision's build procedure, update the helper pins there and verify space before sync. The current 71 GiB free leaves about 31 GiB usable above the reserve. The first initialization consumed roughly 57 GiB before compilation. Do not force a sync over this workspace.
3. Build and measure the clean baseline first. Apply the patches in order with git apply --check followed by git apply in the new Brave Core tree. Review drift per patch, rebuild and repeat all [checks](BUILD.md). Validate a signed staging update and recovery from an interrupted or invalid update on disposable data before release. Revert only in the isolated checkout. Never downgrade a personal profile.

No CI service, paid runner, external publication or signing job was configured. Use scripts/check.sh for the local quick checks. Reserve native jobs for a trusted ARM64 runner after toolchain and disk preflight. Keep release credentials out of changes from untrusted sources.

## Aegis measurements

The local `scripts/measure-browser.mjs` script used five independent profile pairs on AC power with the development flags. Values are medians with ranges in parentheses. Each restart reused its paired test profile. The OS file cache stayed warm. This measures a fresh profile and its restart. Cold boot and unmodified component comparisons remain open. The prior component shares rebuilt dynamic libraries with the fork, so it is no longer a valid baseline. A future unmodified build can be measured before patching with AEGIS_BASELINE=1 and its executable path set in scripts/browser.mjs.

| Measurement | Fresh | Restart |
| --- | ---: | ---: |
| Process launch through first fixture click, ms | 2480.789 (2458.636–2645.590) | 2627.974 (2591.504–2746.195) |
| Create blank target, ms | 13.214 (11.143–13.837) | 9.983 (9.852–10.106) |
| Second local page through click, ms | 1041.733 (1032.459–1051.133) | 1041.908 (1037.747–1053.412) |
| Short idle CPU, % of one core | 1.055 (0.276–1.086) | 2.542 (2.341–2.755) |
| Highest sampled process RSS sum, MiB | 1251.750 (1249.688–1253.672) | 2147.141 (2143.938–2148.859) |
| One local panel check, ms | 0.117 (0.102–0.125) | 0.122 (0.115–0.124) |

Timing includes automation and page-readiness polling. RSS was sampled at four points before opening settings and may double-count shared pages or miss peaks. CPU uses the live browser process list over two seconds after a two-second settling period. Background startup work can affect both. The panel value averages 100 calls from the WebUI through Rust and back to a verified DOM result, excluding paint and typing. No energy measurement or browser speedup claim.
