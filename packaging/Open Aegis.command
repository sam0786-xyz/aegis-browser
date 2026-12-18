#!/bin/zsh
# Aegis Browser development test build (Apple Silicon only).
set -eu
umask 077
cd "${0:A:h}"
if [[ "$(uname -m)" != arm64 ]]; then
  print -u2 "This test build needs an Apple Silicon Mac (M1 or later)."
  exit 1
fi
app="$PWD/Runtime/Aegis Browser.app"
if [[ ! -x "$app/Contents/MacOS/Aegis Browser" || ! -f "$PWD/Runtime/libchrome_dll.dylib" ]]; then
  print -u2 "Extract the entire Aegis ZIP and keep the Runtime folder beside this launcher."
  exit 1
fi
profile="$(mktemp -d "${TMPDIR%/}/aegis-demo-XXXXXX")"
print "Aegis Browser test build. Each launch uses a fresh, temporary profile."
print "Use made-up data only. Do not sign in to personal accounts."
print "Try Settings > Shields > Site Rules with https://tracker.example.test"
print "Keep this Terminal window open until you quit Aegis."
if "$app/Contents/MacOS/Aegis Browser" --user-data-dir="$profile" --use-mock-keychain \
  --no-first-run --no-default-browser-check --enable-features=AegisSiteRules,AegisRustContainerNames \
  brave://settings/shields >"$profile/launch.log" 2>&1 </dev/null
then
  exit 0
else
  result=$?
  print -u2 "Aegis exited with code $result. Check the log in your temporary profile."
  print -u2 "If macOS blocked this build, leave security settings in place."
  exit "$result"
fi
