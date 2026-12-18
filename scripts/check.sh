#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
node=.local/node-v26.15.0-darwin-arm64/bin/node
for script in scripts/*.mjs lab/baseline/smoke.js; do "$node" --check "$script"; done
zsh -n 'Open Aegis.command'
zsh -n 'packaging/Open Aegis.command'
git -C src/brave diff --check
src/buildtools/mac/gn format --dry-run src/brave/components/common/rust_to_wasm.gni src/brave/components/aegis_site_rules/BUILD.gn src/brave/components/containers/core/browser/BUILD.gn
src/third_party/rust-toolchain/bin/rustfmt --edition 2021 --check \
  src/brave/components/aegis_site_rules/bridge.rs \
  src/brave/components/containers/core/browser/name_validator.rs
(cd lab/aegis_site_rules && cargo fmt --check && cargo clippy --offline --all-targets -- -D warnings && cargo test --offline --all-targets)
shasum -a 256 -c patches/SHA256SUMS
