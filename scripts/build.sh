#!/bin/sh
# Aile Oyunları: kaynaktan tombala.js üretir
set -e
for f in okey3d tavla3d tombala3d cage3d tcard3d; do
  npx esbuild src/$f.js --bundle --minify --format=iife --target=safari15,chrome90 --outfile=src/$f.bundle.txt --log-level=warning
done
npx esbuild src/call.js --minify --target=safari13,chrome80 --outfile=src/call.js.txt --log-level=warning
npx esbuild src/server.js --bundle --platform=node --loader:.html=text --loader:.txt=text --outfile=tombala.js --log-level=warning
