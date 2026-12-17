# C++ migration review

The baseline is Brave Core c4afd8b28. The dependency counts below refer to the direct non-standard APIs used in the function. The shallow release checkout does not establish historical churn. Update risk reflects the number and sensitivity of behaviors to preserve.

| Original path and symbol under src/brave/components | Callers and trust boundary | Cases and tests | Dependencies, risk and benefit | Rollback |
| --- | --- | --- | --- | --- |
| containers/core/browser/containers_settings_handler.cc · IsContainerNameValid | ContainersSettingsHandler validation on create and update, names supplied by settings | Empty, tabs, line breaks, padding and spaces in containers_settings_handler_unittest.cc. Add embedded zero, high bytes and vertical tab. | One RE2 expression compiled per call. Low local complexity, moderate risk of whitespace drift. A byte scan can avoid compiling a regex. | Keep RE2 available via feature switch. |
| ntp_background_images/browser/wallpapers/ntp_wallpaper_provider_util.cc · IsGradientColor | Gradient and solid color wallpaper providers, theme values | Six prefix tests in ntp_wallpaper_provider_util_unittest.cc, including incomplete gradients. | One base prefix API. Low risk, negligible expected benefit from crossing FFI for two comparisons. | Restore the two existing prefix checks. |
| traffic_control/core/browser/rule_validation.cc · IsValidUrlFilter | ValidateRule, user-provided multiline filters | Comments, empty lines, invalid pattern among valid ones in rule_validation_unittest.cc | Three APIs for splitting, trimming and Chromium pattern parsing. Higher update risk because URL matching must remain identical. Streaming could save the vector allocation. | Restore the existing split and validation loop. |

The container-name predicate is the best candidate for measuring repeatable savings without altering networking or security policy. Match RE2's specific character classes and its rejection of newline anywhere. Keep the upstream path for out-of-scope inputs and compare the original and candidate through the actual CXX call boundary.

## Measured result on the M4

The standalone target `//brave/components/containers/core/browser:aegis_container_tests` initializes Mojo, the color mixers and the generated English resources. The unchanged handler was exercised before editing its implementation. All 65 tests passed, including the new boundary table and all 12 handler tests. The comparison build passed 68 tests with the switch enabled and again with it disabled.

The enabled adapter checks at most 4,096 bytes, verifies UTF-8 and calls a safe Rust scan through CXX. RE2 remains available for malformed and oversized input. Corpus item 6020 exposed a difference for bytes `55 e0 9d 81`. RE2 accepted this input while Rust rejected the overlong encoding. The adapter now delegates such cases to the original path. It matched the original on 10,273 examples, including all single bytes, 10,000 seeded strings, the regression and the boundary cases. A return to RE2 produced the original results. This bounded corpus is not exhaustive fuzzing.

From the root, run `python3 scripts/native.py containers`, then run the following.

```sh
for flag in enable disable; do
  src/out/Component_arm64/aegis_container_tests --single-process-tests "--$flag-features=AegisRustContainerNames"
done
scripts/measure-names.sh
```

Five alternating, separate launches per path used the same binary. Each timing sample contains 500 passes over 14 prebuilt names through the public validation method, including the feature check, any fallback and the bridge. A separate pass used Chromium's allocator observer on the calling thread. RSS is the maximum for the entire test process from /usr/bin/time -l, in bytes.

| Metric | Original | Candidate |
| --- | ---: | ---: |
| Median ns per validation | 5,210.6 | 811.3 |
| Range in ns | 5,145.4–5,363.3 | 789.7–836.6 |
| Allocation events per 14 names | 1,844 | 126 |
| Requested bytes per 14 names | 179,631 | 12,252 |
| Median peak RSS bytes | 47,644,672 | 47,562,752 |

The candidate reduced measured validation time and allocation counts. Peak process memory was similar. These numbers apply only to this validator. The launcher enables the candidate for development. Direct launches preserve the original default. To force rollback, launch with `--disable-features=AegisRustContainerNames` and omit that name from enabled features.
