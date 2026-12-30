// Aile Oyunları — oyun dosyalarını derler (yerelde ve GitHub'da aynı betik çalışır)
//  1) 3D motoru (three.js) tek ortak dosya olur: /three.js  (önceden 5 oyun dosyasının her birinde ayrı kopyası vardı)
//  2) Oyun dosyaları ortak motoru kullanacak biçimde derlenir (*.bundle.txt)
//  3) Resimler WebP'ye çevrilir (görüntü aynı, dosya çok daha küçük): imgsw.bundle.txt
//  4) Tarayıcıda çalışan Batak (internetsiz, bilgisayara karşı): batakyerel.bundle.txt
const fs = require('fs'), path = require('path');
const esbuild = require('esbuild');
const S = __dirname;
const J = (f) => path.join(S, f);
const GAMES = ['okey3d', 'tavla3d', 'tombala3d', 'cage3d', 'tcard3d'];

async function main() {
  // --- 1) ortak 3D motoru: yalnızca oyunların kullandığı parçalar ---
  const used = new Set();
  for (const g of GAMES) for (const m of fs.readFileSync(J(g + '.js'), 'utf8').matchAll(/THREE\.([A-Za-z_$][\w$]*)/g)) used.add(m[1]);
  const names = [...used].sort();
  fs.writeFileSync(J('three.gen.js'),
    '// otomatik üretilir (derle.cjs)\nimport { ' + names.join(', ') + " } from 'three';\n" +
    "import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';\n" +
    "import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';\n" +
    'window.__T3 = { THREE: { ' + names.join(', ') + ' }, RoomEnvironment, RoundedBoxGeometry };\n');
  await esbuild.build({ entryPoints: [J('three.gen.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], outfile: J('three.bundle.txt'), logLevel: 'warning', nodePaths: [path.join(S, '..', 'node_modules')] });
  fs.unlinkSync(J('three.gen.js'));

  // --- 2) oyun dosyaları: 'three' ortak dosyadan gelir ---
  const ortak = {
    name: 'ortak-three',
    setup(b) {
      b.onResolve({ filter: /^three(\/.*)?$/ }, (a) => ({ path: a.path, namespace: 'ortak' }));
      b.onLoad({ filter: /.*/, namespace: 'ortak' }, (a) => ({
        contents: a.path === 'three' ? 'if(!window.__T3) throw new Error("3D motoru yüklenmedi");\nmodule.exports = window.__T3.THREE;' : 'module.exports = window.__T3;',
        loader: 'js',
      }));
    },
  };
  for (const g of GAMES) await esbuild.build({ entryPoints: [J(g + '.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], outfile: J(g + '.bundle.txt'), logLevel: 'warning', plugins: [ortak] });
  await esbuild.build({ entryPoints: [J('call.js')], minify: true, target: ['safari13', 'chrome80'], outfile: J('call.js.txt'), logLevel: 'warning' });

  // --- 4) tarayıcıda çalışan Batak ---
  const yerelShim = {
    name: 'yerel',
    setup(b) {
      const map = { crypto: 'yerel-crypto.js', './ranks.js': 'yerel-ranks.js', './stats.js': 'yerel-bos.js', './names.js': 'yerel-bos.js', './adminlog.js': 'yerel-bos.js', './admin.js': 'yerel-bos.js' };
      b.onResolve({ filter: /^(crypto|\.\/(ranks|stats|names|adminlog|admin)\.js)$/ }, (a) => ({ path: J(map[a.path]) }));
    },
  };
  await esbuild.build({ entryPoints: [J('batakyerel.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], outfile: J('batakyerel.bundle.txt'), logLevel: 'warning', plugins: [yerelShim], define: { 'process.env': '{}' } });
  await esbuild.build({ entryPoints: [J('pistiyerel.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], outfile: J('pistiyerel.bundle.txt'), logLevel: 'warning', plugins: [yerelShim], define: { 'process.env': '{}' } });
  await esbuild.build({ entryPoints: [J('yediliyerel.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], outfile: J('yediliyerel.bundle.txt'), logLevel: 'warning', plugins: [yerelShim], define: { 'process.env': '{}' } });
  await esbuild.build({ entryPoints: [J('tavlayerel.js')], bundle: true, minify: true, format: 'iife', target: ['safari15', 'chrome90'], outfile: J('tavlayerel.bundle.txt'), logLevel: 'warning', plugins: [yerelShim], define: { 'process.env': '{}' } });

  // --- 3) resimler WebP: GÖRÜNTÜ BOZULMAZ ---
  // Her resim için: önce kayıpsız (pikseller birebir aynı) denenir; olmazsa en yüksek kaliteden başlayıp
  // orijinaliyle piksel piksel karşılaştırılır, yalnız göze fark edilmeyen (PSNR ≥ 45 dB) sonuç kabul edilir.
  // Hiçbiri tutmazsa ya da küçülmezse resim ORİJİNAL kalır. Kullanıcının kendi fotoğrafları (u_*) hiç değiştirilmez.
  let sharp = null; try { sharp = require('sharp'); } catch (e) { console.log('sharp yok: resimler olduğu gibi kalır'); }
  const crypto = require('crypto');
  const AYAR = 'v2-45db';
  async function raw(b) { const { data } = await sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return data; }
  function psnr(a, b) { if (a.length !== b.length) return 0; let s = 0; for (let i = 0; i < a.length; i += 4) { const x = a[i + 3] / 255, y = b[i + 3] / 255; for (let c = 0; c < 3; c++) { const d = a[i + c] * x - b[i + c] * y; s += d * d; } const d = a[i + 3] - b[i + 3]; s += d * d; } const m = s / a.length; return m === 0 ? 99 : 10 * Math.log10(65025 / m); }
  async function kucult(k, src, kayipsizZorunlu) {
    const md = await sharp(src).metadata(); if (md.format === 'webp') return '';
    if (/^rally_/.test(k)) src = await sharp(src).resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true }).png().toBuffer(); /* Kızak Rallisi görselleri: Gemini'nin 1024'lük resmi oyunda 640'la aynı görünür, telefona 4 kat az iner */
    const A = await raw(src), sinir = src.length * 0.9;
    const ll = await sharp(src).webp({ lossless: true, effort: 6 }).toBuffer();
    if (ll.length < sinir) return ll.toString('base64'); // kayıpsız ve küçük: en iyisi
    if (kayipsizZorunlu) return '';
    for (const q of [80, 85, 90, 94, 97]) {
      const w = await sharp(src).webp({ quality: q, effort: 6, alphaQuality: 100, smartSubsample: true }).toBuffer();
      if (w.length >= sinir) break; // daha yüksek kalite daha da büyük olur
      if (psnr(A, await raw(w)) >= 45) return w.toString('base64');
    }
    return '';
  }
  async function grup(harita, dosya, filtre, kayipsiz) {
    const F = J(dosya); let old = {}; try { old = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (e) {}
    if (!sharp) { fs.writeFileSync(F, JSON.stringify(old)); return; }
    const out = {}, hepsi = {};
    for (const [k, b64] of Object.entries(harita)) {
      if (!b64 || !filtre(k)) continue;
      const src = Buffer.from(b64, 'base64'); const h = AYAR + crypto.createHash('sha1').update(src).digest('hex').slice(0, 12);
      if (old.__h && old.__h[k] === h) { hepsi[k] = h; if (old[k]) out[k] = old[k]; continue; } // değişmeyen resmi yeniden çevirme
      let w = ''; try { w = await kucult(k, src, kayipsiz(k)); } catch (e) { w = ''; }
      hepsi[k] = h; if (w) out[k] = { w };
    }
    out.__h = hepsi; fs.writeFileSync(F, JSON.stringify(out));
  }
  await grup(Object.assign({}, require('./imgs.js'), require('./imgs2.js')), 'imgsw.bundle.txt', (k) => !/^u_/.test(k), () => false);
  await grup(require('./tiles.js'), 'tilesw.bundle.txt', () => true, (k) => /^n/.test(k)); // taşların kabartma haritası: yalnız kayıpsız
}
main().then(() => console.log('DERLENDI')).catch((e) => { console.error(e); process.exit(1); });
