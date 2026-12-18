#!/bin/sh
# Test the version actually in the patch series, with no native checkout.
set -eu
cd "$(dirname "$0")/.."
shasum -a 256 -c patches/SHA256SUMS
node="${AEGIS_NODE:-node}"
for script in scripts/*.mjs lab/baseline/smoke.js; do "$node" --check "$script"; done
work="$(mktemp -d "${TMPDIR:-/tmp}/aegis-check-XXXXXXXX")"
trap 'rm -rf -- "$work"' EXIT
trap 'exit 1' HUP INT TERM
mkdir -p "$work/lab/aegis_site_rules" "$work/src/brave"
# Match the stable settings in Chromium's src/.rustfmt.toml for policy files.
cat > "$work/src/.rustfmt.toml" <<'FMT'
edition = "2024"
style_edition = "2021"
newline_style = "Unix"
use_small_heuristics = "Max"
FMT
cp -R lab/aegis_site_rules/Cargo.toml lab/aegis_site_rules/Cargo.lock \
  lab/aegis_site_rules/src lab/aegis_site_rules/tests "$work/lab/aegis_site_rules/"
patch="$PWD/patches/01-site-rules.patch"
(
  cd "$work/src/brave"
  git apply --check "$patch"
  git apply "$patch"
)
(
  cd "$work/lab/aegis_site_rules"
  cargo fmt --check
  cargo clippy --offline --locked --all-targets -- -D warnings
  cargo test --offline --locked --all-targets
)
