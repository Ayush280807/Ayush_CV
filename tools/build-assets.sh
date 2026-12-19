#!/usr/bin/env bash
# Rebuilds generated assets with headless Chrome: CV PDF, Open Graph image, PNG icons.
# Run from the project root:  bash tools/build-assets.sh
set -euo pipefail
CHROME="${CHROME:-C:/Program Files/Google/Chrome/Application/chrome.exe}"
ROOT="$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)"
PROFILE="$(mktemp -d)"
trap 'rm -rf "$PROFILE"' EXIT
run() { timeout 90 "$CHROME" --headless=new --disable-gpu --hide-scrollbars --no-first-run --no-default-browser-check --user-data-dir="$PROFILE" "$@" 2>/dev/null; }

run --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf="$ROOT/cv/Ayush_Shaw_CV.pdf" "file:///$ROOT/cv/index.html"
run --virtual-time-budget=8000 --window-size=1200,630 --screenshot="$ROOT/assets/img/og.png" "file:///$ROOT/tools/og.html"
run --window-size=180,180 --default-background-color=00000000 --screenshot="$ROOT/assets/img/apple-touch-icon.png" "file:///$ROOT/tools/icon.html#180"
run --window-size=32,32 --default-background-color=00000000 --screenshot="$ROOT/assets/img/favicon-32.png" "file:///$ROOT/tools/icon.html#32"
echo "Assets rebuilt."
