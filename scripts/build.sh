#!/bin/sh
# Aile Oyunları: kaynaktan tombala.js üretir
set -e
# src/ekresim içindeki resimler (jpg/png/webp) src/imgs2.js'e gömülür; adı dosya adıdır (/img/<ad>.jpg)
node -e "const fs=require('fs'),p=require('path'),d='src/ekresim',o={};if(fs.existsSync(d))for(const f of fs.readdirSync(d).sort()){const m=/^(.+)\.(jpg|jpeg|png|webp)$/i.exec(f);if(m)o[m[1]]=fs.readFileSync(p.join(d,f)).toString('base64');}fs.writeFileSync('src/imgs2.js','// otomatik üretilir: src/ekresim klasöründeki resimler\nmodule.exports = '+JSON.stringify(o)+';\n');"
for f in okey3d tavla3d tombala3d cage3d tcard3d; do
  npx esbuild src/$f.js --bundle --minify --format=iife --target=safari15,chrome90 --outfile=src/$f.bundle.txt --log-level=warning
done
npx esbuild src/call.js --minify --target=safari13,chrome80 --outfile=src/call.js.txt --log-level=warning
npx esbuild src/server.js --bundle --platform=node --loader:.html=text --loader:.txt=text --outfile=tombala.js --log-level=warning
