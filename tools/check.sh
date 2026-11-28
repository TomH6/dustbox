#!/usr/bin/env bash
# Checks Dustbox the same way the CI does:
# 1) every script in index.html (js/ and kits/) exists and parses, 2) the page loads in headless Chrome without errors.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "Checking scripts…"
scripts=$(grep -oE 'src="(js|kits)/[^"]*"' index.html | sed 's/src="//;s/"$//;s/?v=[0-9]*//')
for f in $scripts; do
  [ -f "$f" ] || { echo "Missing: $f (listed in index.html)"; exit 1; }
  node --check "$f"
done
for f in js/*.js kits/*.js; do
  echo "$scripts" | grep -qx "$f" || { echo "Not loaded by index.html: $f"; exit 1; }
done
cat $scripts > /tmp/dustbox-all.js && node --check /tmp/dustbox-all.js
echo "Scripts OK"

# Every local script and the stylesheet carry the same ?v= number, and it goes up whenever they change.
# Otherwise a browser can mix its cached old files with the new page.
refs=$(grep -oE '(src|href)="(js|kits|css)/[^"]*"' index.html)
bad=$(echo "$refs" | grep -vE '\?v=[0-9]+"$' || true)
[ -z "$bad" ] || { echo "These files in index.html have no ?v= number:"; echo "$bad"; exit 1; }
nv=$(echo "$refs" | grep -oE '\?v=[0-9]+' | sort -u | wc -l)
[ "$nv" -eq 1 ] || { echo "index.html uses different ?v= numbers. Run ./tools/bump.sh"; exit 1; }
base="${GITHUB_BASE_REF:+origin/$GITHUB_BASE_REF}"
[ -n "$base" ] || { git rev-parse -q --verify origin/main >/dev/null 2>&1 && [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ] && base=origin/main; } || true
if [ -n "${base:-}" ] && git rev-parse -q --verify "$base" >/dev/null 2>&1; then
  mb=$(git merge-base HEAD "$base" 2>/dev/null || echo "$base")
  if ! git diff --quiet "$mb" -- js kits css 2>/dev/null; then
    old=$(git show "$mb:index.html" | grep -oE '\?v=[0-9]+' | head -1 || true)
    new=$(grep -oE '\?v=[0-9]+' index.html | head -1)
    [ "$old" != "$new" ] || { echo "js/, kits/ or css/ changed, but the ?v= number in index.html didn't. Run ./tools/bump.sh"; exit 1; }
  fi
fi
echo "Versions OK"

CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)
if [ -z "$CHROME" ]; then echo "Chrome not found: skipping the page load test"; exit 0; fi

echo "Loading the page in headless Chrome…"
PORT=8765
python3 -m http.server $PORT >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
"$CHROME" --headless=new --no-sandbox --disable-gpu --autoplay-policy=no-user-gesture-required \
  --enable-logging=stderr --v=0 --virtual-time-budget=8000 \
  --dump-dom "http://localhost:$PORT/index.html" > /tmp/dustbox-dom.html 2> /tmp/dustbox-chrome.log || true
if grep -E 'CONSOLE.*"(Uncaught|.*Error)' /tmp/dustbox-chrome.log | grep -v -i deprecat; then
  echo "The page logged errors (above)"; exit 1
fi
grep -q 'Kick' /tmp/dustbox-dom.html || { echo "The starter kit didn't render"; exit 1; }
echo "Page OK"
