#!/usr/bin/env bash
# Interaction test of the simulator in headless Chromium: bash web/test/ui.sh
# Serves web/ on localhost (the test page and index.html must share an origin), opens test/ui.html, which clicks
# through the page at 360, 390 and 1366 px, and prints its PASS/FAIL lines plus any console error.
# Exits 1 if a check fails or the test did not finish.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
port="${PORT:-8765}"
CH="$(command -v chromium || command -v chromium-browser || command -v google-chrome)"
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$here/.." >/dev/null 2>&1 &
srv=$!
trap 'kill $srv 2>/dev/null || true' EXIT
sleep 1
dom="$("$CH" --headless=new --disable-gpu --window-size=1400,900 --virtual-time-budget=120000 \
  --enable-logging=stderr --v=0 --dump-dom "http://127.0.0.1:$port/test/ui.html" 2>"$here/.ui_stderr" || true)"
grep -E "Uncaught|CONSOLE.*(Error|error)" "$here/.ui_stderr" | grep -v -E "dbus|gpu|GPU|Fontconfig|sandbox|viz|chrome-extension|favicon" || true
rm -f "$here/.ui_stderr"
res="$(printf '%s' "$dom" | sed -n '/<pre id="out">/,/<\/pre>/p' | sed -e 's/<[^>]*>//g' -e 's/&amp;/\&/g' -e 's/&lt;/</g' -e 's/&gt;/>/g' -e 's/&quot;/"/g')"
printf '%s\n' "$res" | grep -v '^PASS' || true
printf '%s\n' "$res" | grep -c '^PASS' | sed 's/^/passed checks: /'
printf '%s' "$res" | grep -q 'DONE .* 0 failed' || exit 1
