#!/usr/bin/env bash
# Raises the ?v= number on every script and stylesheet in index.html, so browsers fetch the new files
# instead of mixing old cached ones with the new page. Run it in any change to js/, kits/ or css/.
set -euo pipefail
cd "$(dirname "$0")/.."
v=$(grep -oE '\?v=[0-9]+' index.html | head -1 | cut -d= -f2)
n=$((v+1))
sed -i.bak -E "s/\?v=[0-9]+\"/?v=$n\"/g" index.html && rm -f index.html.bak
echo "Version $v → $n"
