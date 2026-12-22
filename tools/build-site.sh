#!/bin/bash
# Puts the project page together: web/ plus some animations of the character.
#
#   bash tools/build-site.sh site
set -e
cd "$(dirname "$0")/.."
site="${1:-site}"
version="$(sed -nE 's/^  "version": "([^"]+)".*/\1/p' package.json)"

mkdir -p "$site/anim"
cp -r web/. "$site/"

for name in Default Wave GetArtsy Congratulate Searching Thinking IdleHeadScratch GetAttention GestureUp Writing; do
  cp "src/renderer/images/animations/$name.png" "$site/anim/"
done

sed -i.bak "s/__VERSION__/$version/" "$site/index.html" && rm "$site/index.html.bak"
echo "Built $site for version $version"
