# Aegis Site Rules lab

This prototype checks a single ASCII DNS hostname against two fixed demo rules. It uses only the Rust standard library. It does no DNS lookup, navigation, file logging or network access. A result says nothing about site safety.

From the project root, run the commands individually.

```sh
cd lab/aegis_site_rules
cargo test --offline --all-targets
cargo run --offline --quiet --bin site_check -- tracker.example.test
```

Once built, run `./target/debug/site_check example.test` from the lab. Use synthetic inputs. Your shell may retain command history.

| Argument | Output | Exit |
| --- | --- | --- |
| `tracker.example.test` | `REVIEW R1` | 0 |
| `CDN.Tracker.Example.Test.` | `REVIEW R1` | 0 |
| `docs.tracker.example.test` | `EXCEPTION E1` | 0 |
| `a.docs.tracker.example.test` | `REVIEW R1` | 0 |
| `nottracker.example.test` | `NO_MATCH` | 0 |
| `bad..example.test` | `invalid hostname: each label must contain 1–63 bytes` on stderr | 2 |

## Contract

`aegis_site_rules::check(&str)` returns `Result<Verdict, InvalidInput>`. E1 takes precedence for its exact hostname only. R1 covers its own hostname and descendants separated by complete dots. All other valid names yield `NoMatch`.

- At most 254 raw bytes. Remove one optional root dot and fold ASCII case. The resulting hostname must be 1–253 bytes with at least two labels of 1–63 bytes each.
- Allow ASCII letters, digits and interior hyphens in labels. The last label must include a non-digit. ASCII IDN labels are opaque.
- Reject whitespace, controls, Unicode, IP literals, URLs, ports and user information. The lab does no URL parsing or IDN conversion. The eventual browser must parse URLs and exclude IPs, including nonstandard numeric address forms, before calling Rust.
- A completed check writes one line to stdout. Invalid input or the wrong argument count writes only to stderr and exits 2 without quoting the input.

See [contract tests](tests/contract.rs) for the reusable native test cases and [build notes](../../docs/BUILD.md) for the verified toolchain.

## Native source

The library now lives in [the Brave component](../../src/brave/components/aegis_site_rules/policy/lib.rs). Cargo reads this single implementation via `[lib].path`. Keep the workspace layout intact when running the lab. See [the native build and test commands](../../docs/ARCHITECTURE.md).
