#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -lt 2 ]; then
  echo "Usage: $0 <html_path> <out_png_path> [width=1080] [height=1350]" >&2
  exit 1
fi

HTML_PATH="$1"
OUT_PNG="$2"
WIDTH="${3:-1080}"
HEIGHT="${4:-1350}"

find_browser() {
  if [ -n "${LINKEDIN_RENDER_BROWSER:-}" ] && [ -x "${LINKEDIN_RENDER_BROWSER}" ]; then
    echo "$LINKEDIN_RENDER_BROWSER"
    return
  fi
  for bin in \
    google-chrome \
    chromium \
    chromium-browser \
    microsoft-edge \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
    "/Applications/Chromium.app/Contents/MacOS/Chromium"
  do
    if command -v "$bin" >/dev/null 2>&1; then
      command -v "$bin"
      return
    elif [ -x "$bin" ]; then
      echo "$bin"
      return
    fi
  done
  return 1
}

BROWSER="$(find_browser || true)"
if [ -z "$BROWSER" ]; then
  echo "Error: Chrome, Chromium, or Edge not found. Set LINKEDIN_RENDER_BROWSER." >&2
  exit 1
fi

ABS_HTML="$(cd "$(dirname "$HTML_PATH")" && pwd)/$(basename "$HTML_PATH")"
mkdir -p "$(dirname "$OUT_PNG")"
TMP_PROFILE="$(mktemp -d)"
trap 'rm -rf "$TMP_PROFILE"' EXIT

"$BROWSER" \
  --headless=new \
  --disable-gpu \
  --no-sandbox \
  --hide-scrollbars \
  --force-device-scale-factor=2 \
  --user-data-dir="$TMP_PROFILE" \
  --window-size="${WIDTH},${HEIGHT}" \
  --screenshot="$OUT_PNG" \
  "file://${ABS_HTML}"

if [ ! -f "$OUT_PNG" ]; then
  echo "Error: Screenshot was not created at $OUT_PNG" >&2
  exit 1
fi

echo "Rendered PNG: $OUT_PNG"
