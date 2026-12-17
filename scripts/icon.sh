#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p .local/art/output
xcrun swift scripts/icon.swift
iconutil -c icns .local/art/Aegis.iconset -o .local/art/output/app.icns
xcrun actool .local/art/Aegis.xcassets --compile .local/art/output \
  --app-icon AppIcon --output-partial-info-plist .local/art/icon.plist \
  --platform macosx --target-device mac --minimum-deployment-target 13.0
