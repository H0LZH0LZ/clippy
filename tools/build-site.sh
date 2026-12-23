#!/bin/bash
# Puts the project page together: web/ plus the animations of the character
# and, if the packages are installed, the live version in live/.
#
#   bash tools/build-site.sh site
set -e
cd "$(dirname "$0")/.."
site="${1:-site}"
version="$(sed -nE 's/^  "version": "([^"]+)".*/\1/p' package.json)"

mkdir -p "$site/anim"
cp -r web/. "$site/"

cp src/renderer/images/animations/*.png "$site/anim/"

if [ -d node_modules/vite ]; then
  npx vite build --config vite.demo.config.ts --outDir "$(cd "$site" && pwd)/live"
fi

sed -i.bak "s/__VERSION__/$version/" "$site/index.html" && rm "$site/index.html.bak"
echo "Built $site for version $version"
