#!/usr/bin/env bash
# Two phone screenshots (390 px wide, device scale factor 2) for the tour slide of the talk:
#   bash web/test/tour.sh [outdir]     (default: web/test/shots_v5/, git-ignored)
# sim_tour_top.png: flowchart, day bar, chart and run bar after card 1's Run NPZ (reference run as faint lines).
# sim_tour_card.png: card 1 before any guess (question, hint, guess buttons, Run NPZ, "Show the answer").
# Serves web/ on localhost (test/tour.html and index.html must share an origin). Copy the PNGs to talk/figures/.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="${1:-$here/shots_v5}"
port="${PORT:-8793}"
mkdir -p "$out"
CH="$(command -v chromium || command -v chromium-browser || command -v google-chrome)"
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$here/.." >/dev/null 2>&1 &
srv=$!
trap 'kill $srv 2>/dev/null || true' EXIT
sleep 1
for mode in top card; do
  url="http://127.0.0.1:$port/test/tour.html?mode=$mode"
  h="$("$CH" --headless=new --disable-gpu --hide-scrollbars --window-size=390,900 --virtual-time-budget=4000 --dump-dom "$url" 2>/dev/null \
    | sed -n 's/.*<pre id="h"[^>]*>\([0-9]*\)<\/pre>.*/\1/p')"
  [ -n "$h" ] || { echo "no height for $mode"; exit 1; }
  "$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --window-size="390,$h" \
    --virtual-time-budget=4000 --screenshot="$out/sim_tour_$mode.png" "$url" 2>/dev/null
  echo "$out/sim_tour_$mode.png (390 x $h css px)"
done
