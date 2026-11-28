#!/usr/bin/env bash
# Headless Chromium screenshots of the simulator for several states (URL hashes) and widths.
#   bash web/test/shots.sh [outdir]        (default: web/test/shots/, git-ignored)
# For each state and width: <state>_<width>.png (first screen) and <state>_<width>_full.png (whole page,
# taken in a tall window, so the sticky chart sits in place). JS console errors are printed.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
page="file://$here/../index.html"
out="${1:-$here/shots}"
mkdir -p "$out"
CH="$(command -v chromium || command -v chromium-browser || command -v google-chrome)"
states=(
  "course:"
  "npz:npz"
  "linear:lin"
  "recycle1:r=1"
  "liebig:min"
  "constlight:constlight"
  "grazing09:g=0.9"
  "doubleN:tn=31.6"
  "longstep:lin&dt=1"
  "euler:euler&dt=1&mu=1.5"
)
sizes=(360x740 390x844 768x1024 1366x800)
shoot() { # file width height url
  "$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size="$2,$3" --virtual-time-budget=3000 --enable-logging=stderr --v=0 \
    --screenshot="$1" "$4" 2>&1 | grep -E "CONSOLE|Uncaught|Error" | grep -v -E "dbus|gpu|GPU|Fontconfig|sandbox|viz|chrome-extension" || true
}
for st in "${states[@]}"; do
  name="${st%%:*}"; hash="${st#*:}"
  for sz in "${sizes[@]}"; do
    W="${sz%x*}"; H="${sz#*x}"
    shoot "$out/${name}_${W}.png" "$W" "$H" "$page#$hash"
    shoot "$out/${name}_${W}_full.png" "$W" 3400 "$page#$hash"
  done
done
echo "screenshots in $out"
