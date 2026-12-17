#!/bin/zsh
set -eu
umask 077
cd "${0:A:h}"
app="$PWD/src/out/Component_arm64/Aegis Browser.app"
if [[ ! -x "$app/Contents/MacOS/Aegis Browser" ]]; then
  print -u2 "Aegis is still building. See docs/LIVE.md."
  exit 1
fi
profile="$(mktemp -d "${TMPDIR%/}/aegis-demo-XXXXXX")"
print "Aegis development demo. Each launch uses a fresh test profile."
print "Use synthetic data only. Try https://tracker.example.test in Site Rules."
exec "$app/Contents/MacOS/Aegis Browser" --user-data-dir="$profile" --use-mock-keychain \
  --no-first-run --no-default-browser-check --enable-features=AegisSiteRules,AegisRustContainerNames \
  brave://settings/shields >"$profile/launch.log" 2>&1 </dev/null
