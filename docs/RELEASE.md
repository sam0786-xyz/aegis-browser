[0.1.0-alpha.2](https://github.com/sam0786-xyz/aegis-browser/releases/tag/v0.1.0-alpha.2) is the current public Apple Silicon test preview. It replaces [0.1.0-alpha.1](https://github.com/sam0786-xyz/aegis-browser/releases/tag/v0.1.0-alpha.1), which macOS stopped from running after a browser download. **Production release remains blocked.** The preview uses an ad hoc signature and has no Developer ID signature, notarization or automatic browser updates. Testers start the launcher from Terminal once, and it clears the macOS download mark from its own folder. Keep the component app with its libraries in `Runtime`. The launcher uses a mock keychain and a new temporary profile each time. Avoid personal logins and sensitive data.

| Check | Result | Evidence or remaining work |
| --- | --- | --- |
| Baseline and local patches | Pass | [Source pins](UPSTREAM.md), [six patches](../patches), SHA-256 manifest, verified same-revision replay and reversal |
| Next upstream release and security fixes | Blocked | On 18 December 2026 the latest stable was still [v1.101.66](https://github.com/brave/brave-browser/releases/tag/v1.101.66). No newer stable target to test. No independent security audit. |
| Identity and profile isolation | Pass | Aegis Browser.app, local.aegis.Browser.development, separate helpers, profile locations and persistent isolated bookmark. Upstream binary digest and HTTP/HTTPS defaults unchanged. |
| Site Rules and native regression subset | Pass | Six Cargo, six native policy and 68 container tests in each feature configuration. Browser smoke and panel checks passed. [Scope](ARCHITECTURE.md) |
| Whole browser suite, accessibility and external services | Untested | No complete Chromium suite, manual VoiceOver review or store installation. Actual Safe Browsing, filter updates and per-site blocking require separate fixtures. |
| License notices and source obligations | Blocked | [Brave notices](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/LICENSE) and [Chromium notices](https://chromium.googlesource.com/chromium/src/+/159.0.8154.107/LICENSE) preserved. Distribution rights, trademarks, source provision and bundled dependency notices need review. |
| Dependency inventory | Partial | [595 records](DEPENDENCIES.csv) include 594 with license paths and hashes. The bs58 package lacks a local license file. See diagnostics below. |
| macOS signing, notarization and clean installation | Blocked | Local identity only. No controlled production ID, Developer ID, notarized installer or clean-machine verification. |
| Updates, signature verification, failure recovery | Blocked | No app feed in the application plist. Sparkle and Chrome updater disabled for this build. No signed staging update, tamper test or recovery rehearsal. Component and extension services are separate. |
| Privacy and support | Blocked | Define retention, service disclosures, support ownership, patch response and vulnerability reporting. Demo folders can remain on disk after quit. |
| Performance comparison | Untested | See measurements below. A matched clean baseline and cold boot measurements are missing. |

## Inventory and local packaging

Run `python3 -B scripts/inventory.py` to reproduce the GN target and direct npm inventory. Patch 05 corrects the futures-retry license path. The inventory has 543 GN entries, 51 additional npm entries with files and one unresolved npm record. Scanner classifications are diagnostics. They do not establish redistribution rights. Check the unresolved bs58 notice, reciprocal and unknown classifications, and the scanner warnings for Catapult, two Perfetto proto directories, Rust, Crubit, SwiftShader LLVM and Marl. The Crashpad zlib wrapper points to missing nested metadata while the build also includes the top-level zlib entry. The npm metadata presence check passed. Verify actual shipped contents and notices before production release.

The preview includes the patches, upstream source links, inventory and 854 combined notice files. A [separate bs58 license](../packaging/notices/bs58-LICENSE.txt) comes from the [upstream project](https://github.com/cryptocoinjs/bs58/blob/ec21ace130d0c08cc317448952b679ec1b93f17d/LICENSE). The exact package notice and other scanner findings still need review. See [packaging and verification](BUILD.md#apple-silicon-test-archive).

## External capabilities

No independent production credentials or service agreements were configured. Widevine host verification is disabled in the upstream development configuration. DRM streaming, paid VPN, rewards, wallet providers, search and translation integrations, sync, crash reporting, push, signed extension installation, component delivery and reputation services are unverified for distribution. Some upstream labels and service URLs remain. The local checker uses two demo rules. It does not block sites. The rest of the browser can make ordinary background requests.

## Replay and next update

1. Verify the recorded SHA-256 manifest with `shasum -a 256 -c patches/SHA256SUMS`. The six patches add the Rust library, trusted settings UI, macOS identity, optional name validator a license notice path fix and macOS build path remapping. From this modified workspace `python3 -B scripts/replay.py` regenerates those patches and checks application and reversal using a separate temporary index. It leaves the real index and working files intact. The pinned tree was `b7fa4b785e012cf9cbadf11350fd5230800b12e9`, the patched tree `0739f6e72c787a8ae9bdaed31d6baeeb9b7647b9`. Reversal reproduced the pinned tree.
2. For the next stable release, review the official notes, tag signature and Chromium revision. Use an independent clean checkout, recheck that revision's build procedure, update the helper pins there and verify space before sync. The current 74 GiB free leaves about 34 GiB usable above the reserve. The first initialization consumed roughly 57 GiB before compilation. Do not force a sync over this workspace.
3. Build and measure the clean baseline first. Apply the patches in order with git apply --check followed by git apply in the new Brave Core tree. Review drift per patch, rebuild and repeat all [checks](BUILD.md). Validate a signed staging update and recovery from an interrupted or invalid update on disposable data before release. Revert only in the isolated checkout. Never downgrade a personal profile.

The read-only [policy workflow](../.github/workflows/local-policy.yml) runs the portable check on relevant pull requests or by manual trigger. The script passed locally. The workflow has no signing or publishing step. Use scripts/check.sh to include native formatting checks. Reserve native jobs for a trusted ARM64 runner after toolchain and disk preflight. Keep release credentials out of changes from untrusted sources.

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
