#!/bin/sh
# Aile Oyunları: kaynaktan tombala.js üretir
set -e
# src/ekresim içindeki resimler (jpg/png/webp) src/imgs2.js'e gömülür; adı dosya adıdır (/img/<ad>.jpg)
node -e "const fs=require('fs'),p=require('path'),d='src/ekresim',o={};if(fs.existsSync(d))for(const f of fs.readdirSync(d).sort()){const m=/^(.+)\.(jpg|jpeg|png|webp)$/i.exec(f);if(m)o[m[1]]=fs.readFileSync(p.join(d,f)).toString('base64');}fs.writeFileSync('src/imgs2.js','// otomatik üretilir: src/ekresim klasöründeki resimler\nmodule.exports = '+JSON.stringify(o)+';\n');"
# src/modeller içindeki 3D figürler (.glb) src/modeller.js'e gömülür; adı dosya adıdır (/model/<ad>.glb)
node -e "const fs=require('fs'),p=require('path'),d='src/modeller',o={};if(fs.existsSync(d))for(const f of fs.readdirSync(d).sort()){const m=/^(\w+)\.glb$/i.exec(f);if(m)o[m[1].toLowerCase()]=fs.readFileSync(p.join(d,f)).toString('base64');}fs.writeFileSync('src/modeller.js','// otomatik üretilir: src/modeller klasöründeki 3D figürler\nmodule.exports = '+JSON.stringify(o)+';\n');"
# src/muzik içindeki müzikler (.mp3) src/muzik.js'e gömülür; adı dosya adıdır (/muzik/<ad>.mp3)
node -e "const fs=require('fs'),p=require('path'),d='src/muzik',o={};if(fs.existsSync(d))for(const f of fs.readdirSync(d).sort()){const m=/^([\w-]+)\.mp3$/i.exec(f);if(m)o[m[1].toLowerCase()]=fs.readFileSync(p.join(d,f)).toString('base64');}fs.writeFileSync('src/muzik.js','// otomatik üretilir: src/muzik klasöründeki müzikler\nmodule.exports = '+JSON.stringify(o)+';\n');"
# resim küçültme aracı (görüntü bozulmaz; kurulamazsa resimler olduğu gibi kalır). Hepsi birlikte kurulur ki biri diğerini silmesin.
npm i --no-save --no-package-lock esbuild@0.28.2 three@0.170.0 qrcode-generator@2.0.4 sharp@0.33.5 || npm i --no-save --no-package-lock esbuild@0.28.2 three@0.170.0 qrcode-generator@2.0.4
# ortak 3D motoru, oyun dosyaları, telefonda çalışan Tavla/Batak, küçük resimler
node src/derle.cjs
npx esbuild src/server.js --bundle --platform=node --loader:.html=text --loader:.txt=text --outfile=tombala.js --log-level=warning
