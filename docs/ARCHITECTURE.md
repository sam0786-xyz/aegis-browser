# Site Rules in the native browser

## Shared policy and CXX

The [Brave JSON component](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/components/json/BUILD.gn) demonstrates a C++ consumer of a [Rust static library with CXX](https://github.com/brave/brave-core/blob/c4afd8b28f3b3894d124b312bcddfa762919b570/components/json/rs/BUILD.gn). Its json_helper.cc includes the generated Rust header. Its json_parser_unittest.cc belongs to the component's unit_tests source set. Chromium's [Rust FFI notes](https://chromium.googlesource.com/chromium/src/+/2a7b1f031fc4b877e64bbd3fd319b8ebe3d95db2/docs/rust/ffi.md) recommend CXX for this boundary.

The [Aegis target](../patches/01-site-rules.patch) uses that pattern. The graph runs from the Brave browser UI to `//brave/components/aegis_site_rules:aegis_site_rules`, to `:aegis_rules_rs`, to the standard-library [policy](../patches/01-site-rules.patch). The Cargo harness references the same policy via its manifest. GN needs nothing from the lab.

[site_rules.cc](../patches/01-site-rules.patch) checks the host length and passes a borrowed constant byte slice to [bridge.rs](../patches/01-site-rules.patch). The generated `gen/brave/components/aegis_site_rules/bridge.rs.h` exposes a synchronous `noexcept` function returning uint8_t. The bridge checks length before UTF-8 conversion, never retains the slice and handles invalid bytes. CXX's generated bindings require GN's allow_unsafe opt-in. The policy explicitly forbids unsafe Rust. No unwinding or global mutable policy state is required.

| Code | Meaning |
| --- | --- |
| 0 | Invalid |
| 1 | No match |
| 2 | Review R1 |
| 3 | Exact exception E1 |
| All other values | Unavailable |

## Settings path

The verified development route is `brave://settings/shields`. The trusted settings WebUI receives a load-time feature boolean from brave_settings_ui.cc. The DefaultBraveShieldsHandler registers the aegisCheckSiteRules callback only when AegisSiteRules is enabled. The existing settings browser proxy uses sendWithPromise. The input has no form action or URL navigation. The handler uses Chromium URL parsing and host/IP classification. Only the canonical host reaches CheckHost. The reply carries a host and a localization key. DOM text insertion avoids interpreting submitted values as markup.

The UI and native handler limit one URL to 4,096 UTF-8 bytes. The field is cleared on removal, page hide or view exit. Changing the input or clearing invalidates outstanding responses. The checker has no rule-service dependency. R1 and E1 apply solely to demo output. There are no changes to normal navigation or security decisions.

## Verification

Run from the workspace root after initialization. The first two commands build only the indicated targets with the existing component configuration.

```sh
python3 scripts/native.py rules
python3 scripts/native.py tests
src/out/Component_arm64/aegis_site_rules_tests '--gtest_filter=AegisSiteRules.*'
(cd lab/aegis_site_rules && cargo test --offline --all-targets)
python3 scripts/native.py build
.local/node-v26.15.0-darwin-arm64/bin/node scripts/smoke.mjs
.local/node-v26.15.0-darwin-arm64/bin/node scripts/panel.mjs
```

The executable test label is `//brave/components/aegis_site_rules:aegis_site_rules_tests`. Its C++ GoogleTests exercise the actual bridge and the URL adapter. See [checkpoint status](STATUS.md) for executed results.

## Rollback

Omit the feature flag or explicitly set `--disable-features=AegisSiteRules` and restart. This removes the native callback and the visible controls. To revert source changes, preserve the patch and use the original pinned checkout in a clean tree. The unmodified Brave revision has no Aegis component. Do not point an older build at a personal profile.

## Browser verification details

The ordinary panel script runs off and on in fresh profiles. It checks the real WebUI reply on positive and negative fixtures. It temporarily substitutes a delayed or failed JavaScript proxy in the test page to cover race handling and the unavailable state. It changes the emulated viewport to 440 × 790 and loads a new settings document so the host toolbar starts with the matching narrow query. Each control fits within the viewport. The field is also checked after visiting the filter subpage and returning.

The 18 December enabled run recorded 1,835 Chromium NetLog events. No synthetic host was present in those events or in the observed page requests. This covers browser network activity during the test, without an independent packet trace or telemetry audit. The test checks accessible labels and status semantics. Manual VoiceOver testing remains open. Set AEGIS_CAPTURE=1 on a Mac with an active display for optional screenshots. See the [desktop](screenshots/site-rules.png) and [440-pixel](screenshots/site-rules-dark.png) captures.
