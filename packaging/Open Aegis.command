#!/bin/zsh
# Aegis Browser development test build (Apple Silicon only).
#
# First run: open Terminal, type "zsh " (with a space), drag this file into the
# window and press Return. After that, double-clicking this file also works.
set -eu
umask 077
cd "${0:A:h}"
if [[ "$(uname -m)" != arm64 ]]; then
  print -u2 "This test build needs an Apple Silicon Mac (M1 or later). Intel Macs are not supported."
  exit 1
fi
app="$PWD/Runtime/Aegis Browser.app"
exe="$app/Contents/MacOS/Aegis Browser"
if [[ ! -x "$exe" || ! -f "$PWD/Runtime/libchrome_dll.dylib" ]]; then
  print -u2 "Extract the entire Aegis ZIP and keep the Runtime folder beside this launcher."
  exit 1
fi
if [[ ! -w "$PWD/Runtime" ]]; then
  print -u2 "Move the extracted Aegis folder somewhere writable, such as Downloads, then try again."
  exit 1
fi

# macOS marks downloaded files as quarantined. This build has no Developer ID
# signature or notarization, so macOS stops quarantined copies from starting.
# Clear the mark from this folder only.
if xattr -r "$PWD" 2>/dev/null | grep -q com.apple.quarantine; then
  print "Clearing the macOS download mark from this Aegis folder only..."
  xattr -dr com.apple.quarantine "$PWD"
fi

profile="$(mktemp -d "${TMPDIR%/}/aegis-demo-XXXXXX")"
print "Aegis Browser test build. Each launch uses a fresh, temporary profile."
print "Use made-up data only. Do not sign in to personal accounts."
print "Try Settings > Shields > Site Rules with https://tracker.example.test"
print "Keep this Terminal window open until you quit Aegis with Command-Q."
print

"$exe" --user-data-dir="$profile" --use-mock-keychain \
  --no-first-run --no-default-browser-check --enable-features=AegisSiteRules,AegisRustContainerNames \
  brave://settings/shields >"$profile/launch.log" 2>&1 </dev/null &
browser=$!
trap 'kill $browser 2>/dev/null; exit 130' INT TERM HUP

# The first launch after download can take several minutes while macOS checks
# each of the app's libraries. Later launches start in seconds.
started=$SECONDS
while kill -0 $browser 2>/dev/null && (( $(pgrep -P $browser | wc -l) < 2 )); do
  printf '\rStarting Aegis... %ds (the first launch can take up to 5 minutes)' $(( SECONDS - started ))
  sleep 2
done
print

result=0
if kill -0 $browser 2>/dev/null; then
  print "Aegis is open. Waiting for you to quit it."
  wait $browser || result=$?
else
  wait $browser || result=$?
fi
trap - INT TERM HUP
if (( result == 0 )); then
  exit 0
fi
print -u2 "Aegis exited with code $result."
if (( result == 137 || result == 9 )); then
  print -u2 "macOS stopped the app. Make sure you started this launcher from Terminal"
  print -u2 "as described in Read Me.txt, so it can clear the download mark."
fi
print -u2 "Log: $profile/launch.log"
exit "$result"
