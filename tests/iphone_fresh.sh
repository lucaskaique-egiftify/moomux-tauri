#!/usr/bin/env bash
# Reset a disposable iPhone Simulator to a clean state with the debug app installed.
#
#   tests/iphone_fresh.sh <simulator-udid> [path/to/Moomux.app]
#
# This ERASES the simulator: every app, saved computer and setting on it. Use it only on a
# simulator made for these tests. The app defaults to the one the README's iOS build leaves in
# src-tauri/gen/apple/build/moomux-tauri_iOS.xcarchive. Run it before each iphone_*.py script so
# that no saved computer, renderer choice or permission from an earlier script changes the next.
set -euo pipefail
udid=${1:?usage: iphone_fresh.sh <simulator-udid> [Moomux.app]}
app=${2:-src-tauri/gen/apple/build/moomux-tauri_iOS.xcarchive/Products/Applications/Moomux.app}
xcrun simctl shutdown "$udid" 2>/dev/null || true
xcrun simctl erase "$udid"
xcrun simctl boot "$udid"
xcrun simctl bootstatus "$udid" -b >/dev/null
# The first use of the software keyboard shows a "slide to type" tip that covers the app.
for key in DidShowGestureKeyboardIntroduction DidShowContinuousPathIntroduction; do
    xcrun simctl spawn "$udid" defaults write com.apple.keyboard.preferences "$key" -bool true
done
xcrun simctl install "$udid" "$app"
