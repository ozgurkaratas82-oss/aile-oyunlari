// Aile Oyunları — Tavla 3D: sedef işlemeli abanoz tavla (kullanıcının fotoğrafından), yan pul hazneleri,
// ahşap pullar, gerçekçi zar atışı, kapanma animasyonu. Kurallar ve ağ tavla.html'de.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const TV = { ok: false, tema: (() => { try { return localStorage.getItem('tv_tema') || 'turk'; } catch (e) { return 'turk'; } })() };
const AH = TV.tema !== 'sedef'; // 'turk' sedef kakma (varsayılan), 'ahsap' ahşap; 'sedef' eski abanoz-sedef görünüm
window.TV3D = TV;

let renderer, scene, camera, host, canvas, LOW = false;
const loader = new THREE.TextureLoader();
let dirty = 8; // yalnızca bir şey değişince çiz: telefon ısınmaz, görüntülü konuşma takılmaz
THREE.DefaultLoadingManager.onLoad = () => { dirty = 8; }; THREE.DefaultLoadingManager.onProgress = () => { dirty = 8; };
const Y = new THREE.Vector3(0, 1, 0);
// Ölçüler: svg 1000x700 birim = 1.0 x 0.7 m
const BASE = 0.012, RAIL = 0.018, TOP = BASE, RT = BASE + RAIL;
const R = 0.0298, PH = 0.0152; // pul (büyütüldü)
const LEAN = THREE.MathUtils.degToRad(62), TRAYF = 0.004; // haznedeki pulların yatış açısı
// dikeyde tahta boyuna uzar (ZS): pullar kenardan aynı aralıkla dizilir, tahta ortası açılır
let ZS = 1;
function zOf(y) { const d = y - 350, a = Math.abs(d), s = Math.sign(d); return (d + s * 350 * (ZS - 1) * Math.min(1, a / 10)) / 1000; } /* yığındaki pullar eşit aralıklı kalsın (5. pul ayrık durmasın) */
function yOf(z) { let lo = -300, hi = 1000; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (zOf(m) < z) lo = m; else hi = m; } return (lo + hi) / 2; }
function S(x, y) { return new THREE.Vector3((x - 500) / 1000, TOP, zOf(y)); }
function tex(url, srgb = true) { const t = loader.load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

// ---------- tahta ----------
const root = new THREE.Group();   // kapanınca kutu bütün olarak taşınır
const leftH = new THREE.Group();  // sol yarı (sabit)
const rightP = new THREE.Group(); // sağ yarı: menteşe ekseninde döner
const rightH = new THREE.Group();
let ebonyM, sideM, side2M;
function box(x0, x1, y0, y1, z0, z1, mat, parent, r = 0.002) {
  const w = (x1 - x0) / 1000, h = y1 - y0, d = (z1 - z0) / 1000;
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, h / 2 - 1e-4, w / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Mesh(g, mat); m.position.set((x0 + x1) / 2000 - 0.5, (y0 + y1) / 2, (z0 + z1) / 2000 - 0.35);
  m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function plane(x0, x1, z0, z1, y, mat, parent) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) / 1000, (z1 - z0) / 1000), mat);
  m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2000 - 0.5, y, (z0 + z1) / 2000 - 0.35); m.receiveShadow = true; parent.add(m); return m;
}
let _kz = null;
function grain(x, x0, y0, w, h, c, n, amp) { // ahşap damarı
  for (let i = 0; i < n; i++) { x.strokeStyle = c.replace('A', (0.05 + Math.random() * 0.09).toFixed(3)); x.lineWidth = 0.8 + Math.random() * 2.4; x.beginPath(); const xx = x0 + Math.random() * w, ph = Math.random() * 6; x.moveTo(xx, y0); for (let k = 0; k <= h; k += 24) x.lineTo(xx + Math.sin(k / (60 + i % 5 * 20) + ph) * amp, y0 + k); x.stroke(); }
}
function ahsapZemin() { // ahşap tavla zemini: açık ahşap, koyu ceviz / açık akçaağaç haneler (damarlı)
  if (_kz) return _kz;
  const W = 760, H = 1312, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#8f5a2e'); gr.addColorStop(0.5, '#a06838'); gr.addColorStop(1, '#8a552a'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  grain(x, 0, 0, W, H, 'rgba(90,45,15,A)', 120, 10);
  const pw = W / 6, ph = H * 0.43;
  for (let i = 0; i < 6; i++) for (const top of [true, false]) {
    const dark = (i + (top ? 0 : 1)) % 2 === 0, x0 = i * pw + 3, x1 = (i + 1) * pw - 3, y0 = top ? 0 : H, y1 = top ? ph : H - ph;
    x.save(); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y0); x.lineTo((x0 + x1) / 2, y1); x.closePath(); x.clip();
    const g2 = x.createLinearGradient(x0, 0, x1, 0);
    if (dark) { g2.addColorStop(0, '#24130a'); g2.addColorStop(0.5, '#3e2414'); g2.addColorStop(1, '#24130a'); } else { g2.addColorStop(0, '#c08a52'); g2.addColorStop(0.5, '#d6a46b'); g2.addColorStop(1, '#bb844c'); }
    x.fillStyle = g2; x.fillRect(x0, Math.min(y0, y1), pw, ph);
    grain(x, x0, Math.min(y0, y1), pw, ph, dark ? 'rgba(15,6,2,A)' : 'rgba(120,70,25,A)', 26, 4);
    x.restore();
  }
  _kz = new THREE.CanvasTexture(c); _kz.colorSpace = THREE.SRGBColorSpace; _kz.anisotropy = 8; return _kz;
}

function inci(x, dark, x0, y0, w, h) { // sedef (inci) dokusu: dalgalı damarlar
  for (let i = 0; i < 18; i++) { x.strokeStyle = dark ? `rgba(200,200,205,${0.08 + Math.random() * 0.14})` : `rgba(150,150,165,${0.08 + Math.random() * 0.16})`; x.lineWidth = 1 + Math.random() * 3; x.beginPath(); let px = x0 + Math.random() * w, py = y0 + Math.random() * h; x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (Math.random() - .5) * 60; py += (Math.random() - .5) * 60; x.quadraticCurveTo(px + 20, py - 20, px, py); } x.stroke(); }
}
// gerçekçi mermer / sedef dokusu: gürültü tabanlı damarlar (beyaz sedef: hafif yanardöner; koyu: gri mermer, açık damarlı)
const _mermer = {};
function mermer(dark) {
  if (_mermer[dark]) return _mermer[dark];
  const W = 192, H = 448, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  const G = 24, rnd = []; for (let i = 0; i < (G + 2) * (G * 3 + 2); i++) rnd.push(Math.random());
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, w = G + 2, r = (a, b) => rnd[((b % (G * 3)) + 1) * w + (a % G) + 1] || 0, sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    const a = r(xi, yi) + (r(xi + 1, yi) - r(xi, yi)) * sx, b = r(xi, yi + 1) + (r(xi + 1, yi + 1) - r(xi, yi + 1)) * sx; return a + (b - a) * sy; };
  const turb = (x, y) => { let t = 0, f = 1, a = 0.5; for (let o = 0; o < 5; o++) { t += vn(x * f, y * f) * a; f *= 2; a *= 0.5; } return t; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W * 4, v = y / H * 9, t = turb(u, v), vein = Math.abs(Math.sin((u * 0.9 + v * 0.55 + t * 5.2) * 2.1)), cl = turb(u * 0.5 + 7, v * 0.5 + 3);
    const sharp = Math.pow(1 - vein, 7), soft = Math.pow(1 - vein, 2.2), i = (y * W + x) * 4;
    let r, gg, b;
    if (dark) { const base = 16 + cl * 22; r = base + soft * 8 + sharp * 80; gg = base + 1 + soft * 8 + sharp * 80; b = base + 3 + soft * 10 + sharp * 84; }
    else { const base = 222 + cl * 26; r = base - soft * 22 - sharp * 70; gg = base - soft * 20 - sharp * 66; b = base - soft * 14 - sharp * 58;
      const ir = turb(u * 1.3 + 11, v * 1.3); r += (ir - 0.5) * 26; gg += (0.5 - Math.abs(ir - 0.5)) * 14; b += (0.5 - ir) * 22; } // sedefin yanardöner tonu
    d[i] = Math.max(0, Math.min(255, r)); d[i + 1] = Math.max(0, Math.min(255, gg)); d[i + 2] = Math.max(0, Math.min(255, b)); d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); _mermer[dark] = c; return c;
}
function seritDesen(x) { // kakma şerit: kırmızı-yeşil-beyaz-siyah çapraz
  const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
  const cols = ['#b3262a', '#f4efe2', '#2e6b3a', '#111'];
  for (let i = -2; i < 6; i++) { g.fillStyle = cols[(i + 8) % 4]; g.beginPath(); g.moveTo(i * 4, 0); g.lineTo(i * 4 + 4, 0); g.lineTo(i * 4 + 4 - 16, 16); g.lineTo(i * 4 - 16, 16); g.closePath(); g.fill(); }
  return x.createPattern(c, 'repeat');
}
function yildizMozaik(x, cx, cy, r) { // sedef kakma yıldız: siyah-beyaz üçgenler, kırmızı göbek
  x.save(); x.translate(cx, cy);
  x.fillStyle = '#fffdf6'; x.fillRect(-r, -r, 2 * r, 2 * r);
  for (let k = 0; k < 16; k++) { const a0 = k * Math.PI / 8, a1 = a0 + Math.PI / 8; x.fillStyle = k % 2 ? '#050505' : '#fffdf6'; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a0) * r, Math.sin(a0) * r); x.lineTo(Math.cos(a1) * r * 0.62, Math.sin(a1) * r * 0.62); x.closePath(); x.fill(); }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; x.fillStyle = '#050505'; x.beginPath(); x.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25); x.lineTo(Math.cos(a + 0.2) * r * 0.55, Math.sin(a + 0.2) * r * 0.55); x.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95); x.lineTo(Math.cos(a - 0.2) * r * 0.55, Math.sin(a - 0.2) * r * 0.55); x.closePath(); x.fill(); }
  x.fillStyle = '#e0141d'; x.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, rr = k % 2 ? r * 0.12 : r * 0.24; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill();
  x.strokeStyle = '#050505'; x.lineWidth = 3; x.strokeRect(-r, -r, 2 * r, 2 * r);
  x.restore();
}
function sekizgen(x, cx, cy, r) { // sekizgen madalyon: siyah çerçeve, içinde kırmızı-yeşil sekiz köşeli yıldız
  x.save(); x.translate(cx, cy);
  const oct = (rr) => { x.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); };
  oct(r); x.fillStyle = '#050505'; x.fill(); oct(r * 0.84); x.fillStyle = '#fffdf6'; x.fill();
  const star = (rr, ri, col) => { x.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, q = k % 2 ? ri : rr; x.lineTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fillStyle = col; x.fill(); };
  star(r * 0.74, r * 0.4, '#050505'); star(r * 0.56, r * 0.3, '#e0141d'); star(r * 0.32, r * 0.17, '#16903c');
  x.fillStyle = '#fffdf6'; x.beginPath(); x.arc(0, 0, r * 0.08, 0, Math.PI * 2); x.fill();
  x.restore();
}
function turkZemin() { // otantik Türk sedef kakma tavla: ceviz zemin, sedef haneler, kakma şeritler, ortada mozaik pano
  if (_kz) return _kz;
  const W = 760, H = 1312, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#2c160a'); gr.addColorStop(0.5, '#38200f'); gr.addColorStop(1, '#2a1509'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
  grain(x, 0, 0, W, H, 'rgba(22,10,3,A)', 170, 9); grain(x, 0, 0, W, H, 'rgba(95,55,28,A)', 60, 6); // ceviz: damarlı
  const pw = W / 6, ph = H * 0.42, band = seritDesen(x);
  for (let i = 0; i < 6; i++) for (const top of [true, false]) {
    const white = (i + (top ? 0 : 1)) % 2 === 0, x0 = i * pw + 4, x1 = (i + 1) * pw - 4, y0 = top ? 0 : H, y1 = top ? ph : H - ph, cx = (x0 + x1) / 2, sg = top ? 1 : -1;
    const tri = (ins) => { x.beginPath(); x.moveTo(x0 + ins, y0); x.lineTo(x1 - ins, y0); x.lineTo(cx, y1 - sg * ins * 2.6); x.closePath(); };
    tri(0); x.fillStyle = '#a8833f'; x.fill();            // ince pirinç kenar
    tri(3); x.fillStyle = band; x.fill();                  // kakma şerit
    tri(13); x.fillStyle = '#c9a25a'; x.fill();
    tri(15); x.save(); x.clip(); const mm = mermer(!white); x.save(); if (!top) { x.translate(0, H); x.scale(1, -1); } x.drawImage(mm, (i * 37) % 40, (i * 53) % 60, mm.width - 40, mm.height - 60, x0, 0, x1 - x0, ph); x.restore(); x.restore(); // mermer / sedef
  }
  _kz = new THREE.CanvasTexture(c); _kz.colorSpace = THREE.SRGBColorSpace; _kz.anisotropy = 8; return _kz;
}
// orta motif ayrı bir kare levhada: tahta dikeyde uzasa da motif kare kalır
let _mt = null;
function ortaMotif() {
  if (_mt) return _mt;
  const N = 400, c = document.createElement('canvas'); c.width = c.height = TV.tema === 'turk' ? 1024 : N; const x = c.getContext('2d'); if (TV.tema === 'turk') x.scale(1024 / N, 1024 / N); /* keskin */
  if (TV.tema === 'turk') { // fotoğraftaki gibi: kakma şeritli çerçeve, köşelerde ve kenarlarda madalyonlar, ortada büyük yıldız
    const P = 384, px = 8, py = 8, q = P / 4;
    x.fillStyle = '#b8924e'; x.fillRect(px - 6, py - 6, P + 12, P + 12);
    x.fillStyle = seritDesen(x); x.fillRect(px - 3, py - 3, P + 6, P + 6);
    x.fillStyle = '#141414'; x.fillRect(px + 5, py + 5, P - 10, P - 10);
    const mm = mermer(false); x.drawImage(mm, 0, 0, mm.width, mm.width, px + 8, py + 8, P - 16, P - 16);
    for (let gx = 0; gx < 4; gx++) for (let gy = 0; gy < 4; gy++) {
      if (gx > 0 && gx < 3 && gy > 0 && gy < 3) continue; // ortadaki 2x2 büyük yıldıza
      const cx = px + q * (gx + .5), cy = py + q * (gy + .5);
      if ((gx + gy) % 2 === 0) sekizgen(x, cx, cy, q * 0.44); else yildizMozaik(x, cx, cy, q * 0.4);
    }
    const c0 = px + P / 2, R = q * 0.98;
    x.save(); x.translate(c0, c0); x.rotate(Math.PI / 4); x.fillStyle = '#141414'; x.fillRect(-R * 0.82, -R * 0.82, R * 1.64, R * 1.64); x.fillStyle = seritDesen(x); x.fillRect(-R * 0.78, -R * 0.78, R * 1.56, R * 1.56); x.restore();
    yildizMozaik(x, c0, c0, R * 0.74);
  } else {
    x.save(); x.translate(N / 2, N / 2); x.scale(1.8, 1.8); x.strokeStyle = 'rgba(80,40,12,.32)'; x.fillStyle = 'rgba(90,45,15,.13)'; x.lineWidth = 3 / 1.8;
    for (let k = 0; k < 8; k++) { x.rotate(Math.PI / 4); x.beginPath(); x.moveTo(0, 0); x.lineTo(22, -40); x.lineTo(0, -105); x.lineTo(-22, -40); x.closePath(); x.fill(); x.stroke(); }
    x.restore();
  }
  _mt = new THREE.CanvasTexture(c); _mt.colorSpace = THREE.SRGBColorSpace; _mt.anisotropy = 8; return _mt;
}
const motifler = [];
function buildHalf(g, side) { // side: -1 sol, +1 sağ
  const X = (a) => (side < 0 ? a : 1000 - a); // sol yarı koordinatını aynala
  const xr = (a, b) => (side < 0 ? [a, b] : [1000 - b, 1000 - a]);
  // gövde (alt tabla): alt yüzü kapak deseni, yanları sedef bant
  const lidT = tex('/img/tv_lid.jpg');
  const lidM = AH ? ebonyM : new THREE.MeshPhysicalMaterial({ map: lidT, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  box(...xr(80, 500), 0, BASE, 0, 700, [ebonyM, ebonyM, ebonyM, lidM, ebonyM, ebonyM], g, 0);
  box(...xr(0, 80), 0, TRAYF, 0, 700, [ebonyM, ebonyM, ebonyM, lidM, ebonyM, ebonyM], g, 0);
  // oyun zemini (fotoğraftan)
    const floorM = new THREE.MeshPhysicalMaterial({ map: AH ? (TV.tema === 'turk' ? turkZemin() : ahsapZemin()) : tex(side < 0 ? '/img/tv_L.jpg' : '/img/tv_R.jpg'), color: AH ? 0xffffff : 0xe0dcd6, roughness: TV.tema === 'turk' ? 0.5 : 0.6, envMapIntensity: TV.tema === 'turk' ? 0.2 : 0.15, clearcoat: TV.tema === 'turk' ? 0.55 : 0.3, clearcoatRoughness: TV.tema === 'turk' ? 0.18 : 0.25 }); // sedef: cilalı, parlak
  plane(...xr(90, 470), 22, 678, TOP + 0.0004, floorM, g);
  if (AH) { const ms = TV.tema === 'turk' ? 100 : 60; const mm = plane(...xr(280 - ms, 280 + ms), 350 - ms, 350 + ms, TOP + 0.0007, (TV.tema === 'turk' ? new THREE.MeshBasicMaterial({ map: ortaMotif(), toneMapped: false, color: 0xf2f2f2 }) /* canlı renkler */ : new THREE.MeshPhysicalMaterial({ map: ortaMotif(), transparent: true, roughness: 0.5, envMapIntensity: 0.15, clearcoat: 0.3, clearcoatRoughness: 0.25, depthWrite: false })), g); mm.scale.y = 1 / ZS; motifler.push(mm); }
  // pul haznesi zemini
  const trT = tex('/img/tv_tray.jpg'); trT.wrapS = trT.wrapT = THREE.RepeatWrapping; trT.repeat.set(1, 3);
  plane(...xr(22, 80), 22, 678, TRAYF + 0.0003, new THREE.MeshStandardMaterial({ map: trT, color: AH ? 0x6a4428 : 0xa08878, roughness: 0.6 }), g);
  // çerçeve ve ara çıtalar (abanoz) — dış kenarlarda sedef bant
  box(...xr(0, 22), 0, RT, 0, 700, ebonyM, g, 0.0025);
  box(...xr(22, 500), 0, RT, 0, 22, ebonyM, g, 0.0025);
  box(...xr(22, 500), 0, RT, 678, 700, ebonyM, g, 0.0025);
  box(...xr(80, 90), 0, RT, 22, 678, ebonyM, g, 0.0018);
  box(...xr(470, 500), 0, RT, 22, 678, ebonyM, g, 0.0025);
  // hazne ortasındaki ayraç + sedef madalyon
  box(...xr(22, 80), 0, RT, 322, 378, ebonyM, g, 0.002);
  const md = new THREE.Mesh(new THREE.CircleGeometry(0.023, 48), new THREE.MeshPhysicalMaterial({ map: tex('/img/tv_medal.png'), transparent: true, roughness: 0.2, clearcoat: 1, iridescence: 0.5, iridescenceIOR: 1.6 }));
  md.rotation.x = -Math.PI / 2; md.position.set((X(51)) / 1000 - 0.5, RT + 0.0005, 0); if (!AH) g.add(md);
  // dış yanlara ince sedef bant (kutunun kenarı)
  const band = new THREE.Mesh(new THREE.PlaneGeometry(0.7, RT), AH ? ebonyM : side2M);
  band.rotation.y = side < 0 ? -Math.PI / 2 : Math.PI / 2; band.position.set(side < 0 ? -0.5005 : 0.5005, RT / 2, 0); g.add(band);
  for (const zz of [-0.3505, 0.3505]) {
    const b2 = new THREE.Mesh(new THREE.PlaneGeometry(0.5, RT), AH ? ebonyM : sideM);
    b2.rotation.y = zz > 0 ? 0 : Math.PI; b2.position.set(side * 0.25, RT / 2, zz); g.add(b2);
  }
}
function build() {
  // masa: ceviz + yeşil çuha
  const wood = tex('/img/walnut_photo.jpg'); wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(3, 2);
  const table = new THREE.Mesh(new RoundedBoxGeometry(2.8, 0.06, 2.0, 4, 0.03), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.42, color: 0xd8c4b4 }));
  table.position.y = -0.03; table.receiveShadow = true; scene.add(table);
  const felt = tex('/img/felt.jpg'); felt.wrapS = felt.wrapT = THREE.RepeatWrapping; felt.repeat.set(5, 4);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.15), new THREE.MeshStandardMaterial({ map: felt, color: AH ? 0x1d5557 : 0x4a6b50, roughness: 0.95 }));
  cloth.rotation.x = -Math.PI / 2; cloth.position.y = 0.001; cloth.receiveShadow = true; scene.add(cloth); TV._cloth = cloth;
  const eb = tex('/img/tv_ebony.jpg'); eb.wrapS = eb.wrapT = THREE.RepeatWrapping;
  if (AH) { const wt = tex('/img/walnut.jpg'); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; ebonyM = new THREE.MeshPhysicalMaterial({ map: wt, color: 0xf0b080, envMapIntensity: 0.3, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.2 }); } else
  ebonyM = new THREE.MeshPhysicalMaterial({ map: eb, color: 0xb0b0b0, envMapIntensity: 0.25, roughness: 0.55, clearcoat: 0.45, clearcoatRoughness: 0.25 });
  const sd = tex('/img/tv_side.jpg'); sd.wrapS = THREE.RepeatWrapping; sd.repeat.set(1, 1);
  sideM = new THREE.MeshPhysicalMaterial({ map: sd, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  side2M = new THREE.MeshPhysicalMaterial({ map: tex('/img/tv_side2.jpg'), roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  buildHalf(leftH, -1); buildHalf(rightH, 1);
  // sağ yarı menteşe ekseninde (x=0, y=RT) döner
  rightP.position.set(0, RT, 0); rightH.position.set(0, -RT, 0); rightP.add(rightH);
  // menteşeler
  const iron = new THREE.MeshStandardMaterial({ color: 0x5a5048, metalness: 0.9, roughness: 0.35 });
  for (const z of [-0.2, 0.2]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.0015, 0.034), iron); h.position.set(0, RT + 0.0008, z); h.castShadow = true; leftH.add(h);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.034, 10), iron); pin.rotation.x = Math.PI / 2; pin.position.set(0, RT + 0.002, z); leftH.add(pin);
  }
  root.add(leftH, rightP); scene.add(root);
}
// ---------- pullar: torna profili (oyuklu halkalar) ----------
let pieceGeo, inlayGeo;
function makeGeos() {
  const H = PH, p = [];
  const v = (r, y) => p.push(new THREE.Vector2(r, y));
  const RD = R * 0.70, D = TV.tema === 'turk' ? 0.0055 : 0.003; // ortası çukur
  v(0, 0); v(R - 0.0008, 0); v(R, 0.0007); v(R, H - 0.0007); v(R - 0.0008, H); v(RD + 0.0005, H); v(RD, H - 0.0003);
  for (let i = 1; i <= 12; i++) { const s = i / 12; v(RD * (1 - s), H - 0.0003 - D * Math.sin(s * Math.PI / 2)); } // oyuk (çanak) orta
  pieceGeo = new THREE.LatheGeometry(p, LOW ? 40 : 72);
  const pos = pieceGeo.attributes.position, uv = pieceGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (2 * R) * 0.985 + 0.5, 0.5 - pos.getZ(i) / (2 * R) * 0.985);
  // lazerle kesilmiş kenar: yanlar yanık (koyu)
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const side = y > 0.0002 && y < H - 0.0002 && Math.hypot(pos.getX(i), pos.getZ(i)) > R * 0.97; const rr = Math.hypot(pos.getX(i), pos.getZ(i)); const inDish = y < H - 0.0002 && rr < R * 0.71 && rr > R * 0.5; const c = side ? 0.03 : inDish ? 0.55 + 0.45 * (R * 0.71 - rr) / (R * 0.21) : 1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = c; }
  pieceGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pieceGeo.translate(0, -H / 2, 0);
}
const mats = {};
function pulDoku(c) { // pulun üst yüzü: beyaz = sedef + kakma halka; siyah = abanoz + sedef halka, ortada yıldız
  const N = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), C = N / 2, R0 = N * 0.49;
  const ring = (r0, r1, fill) => { x.beginPath(); x.arc(C, C, r1, 0, Math.PI * 2); x.arc(C, C, r0, 0, Math.PI * 2, true); x.fillStyle = fill; x.fill('evenodd'); };
  if (c === 'w') {
    const g = x.createRadialGradient(C * 0.8, C * 0.7, 10, C, C, R0); g.addColorStop(0, '#fffdf7'); g.addColorStop(1, '#e9e2d4'); x.fillStyle = g; x.fillRect(0, 0, N, N);
    x.save(); x.globalAlpha = 0.55; x.beginPath(); x.arc(C, C, R0, 0, Math.PI * 2); x.clip(); const mm = mermer(false); x.drawImage(mm, 0, 0, mm.width, mm.width, 0, 0, N, N); x.restore();
    ring(R0 * 0.7, R0 * 0.8, '#0a0a0a'); { const sp = seritDesen(x); x.save(); x.translate(C, C); x.scale(3, 3); x.translate(-C, -C); ring(R0 * 0.72, R0 * 0.78, sp); x.restore(); }
    { // dış kenar: yakma (yanık) görünüm, içten dışa kahverengiden kömür siyahına, düzensiz
      const g2 = x.createRadialGradient(C, C, R0 * 0.8, C, C, N * 0.5); g2.addColorStop(0, 'rgba(150,95,45,0)'); g2.addColorStop(0.08, 'rgba(140,85,40,0.8)'); g2.addColorStop(0.24, '#3a1d0b'); g2.addColorStop(0.5, '#150a05'); g2.addColorStop(1, '#070302');
      x.fillStyle = g2; x.beginPath(); x.arc(C, C, N * 0.5, 0, Math.PI * 2); x.arc(C, C, R0 * 0.8, 0, Math.PI * 2, true); x.fill('evenodd');
      for (let k = 0; k < 260; k++) { const a = Math.random() * Math.PI * 2, rr = R0 * (0.8 + Math.random() * 0.22); x.fillStyle = `rgba(${20 + Math.random() * 40 | 0},${10 + Math.random() * 20 | 0},4,${0.15 + Math.random() * 0.35})`; x.beginPath(); x.arc(C + Math.cos(a) * rr, C + Math.sin(a) * rr, 1 + Math.random() * 3.5, 0, Math.PI * 2); x.fill(); } // is lekeleri
    }
  } else {
    const g = x.createRadialGradient(C * 0.8, C * 0.7, 10, C, C, R0); g.addColorStop(0, '#3a2a22'); g.addColorStop(1, '#0d0907'); x.fillStyle = g; x.fillRect(0, 0, N, N);
    ring(R0 * 0.8, R0 * 0.89, '#f4efe2'); for (let k = 0; k < 32; k++) { const a = k * Math.PI / 16; if (k % 2) continue; x.fillStyle = '#e0141d'; x.beginPath(); x.arc(C + Math.cos(a) * R0 * 0.845, C + Math.sin(a) * R0 * 0.845, R0 * 0.03, 0, Math.PI * 2); x.fill(); }
    ring(R0 * 0.9, R0 * 0.95, '#b8924e');
  }
  const star = (rr, ri, col) => { x.beginPath(); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, q = k % 2 ? ri : rr; x.lineTo(C + Math.cos(a) * q, C + Math.sin(a) * q); } x.closePath(); x.fillStyle = col; x.fill(); };
  const dish = () => { const g = x.createRadialGradient(C + R0 * 0.12, C + R0 * 0.14, R0 * 0.1, C, C, R0 * 0.71); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.65, 'rgba(0,0,0,0)'); g.addColorStop(0.9, 'rgba(0,0,0,0.28)'); g.addColorStop(1, 'rgba(0,0,0,0.5)'); x.fillStyle = g; x.beginPath(); x.arc(C, C, R0 * 0.71, 0, Math.PI * 2); x.fill();
    x.strokeStyle = c === 'w' ? 'rgba(255,255,255,0.8)' : 'rgba(255,240,220,0.35)'; x.lineWidth = R0 * 0.025; x.beginPath(); x.arc(C, C, R0 * 0.715, Math.PI * 0.15, Math.PI * 0.85); x.stroke(); }; // çanak: kenarı gölgeli, alt kenarı ışıklı
  if (c === 'w') { star(R0 * 0.58, R0 * 0.3, '#0a0a0a'); star(R0 * 0.44, R0 * 0.23, '#e0141d'); star(R0 * 0.24, R0 * 0.12, '#16903c'); }
  else { star(R0 * 0.4, R0 * 0.21, '#fbf7ee'); star(R0 * 0.27, R0 * 0.14, '#e0141d'); star(R0 * 0.12, R0 * 0.06, '#fbf7ee'); }
  dish();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function pieceMat(c) {
  if (mats[c]) return mats[c];
  if (AH && TV.tema === 'turk') { mats[c] = new THREE.MeshPhysicalMaterial({ map: pulDoku(c), color: 0xffffff, roughness: c === 'w' ? 0.3 : 0.32, clearcoat: 0.9, clearcoatRoughness: 0.14, iridescence: c === 'w' ? 0.3 : 0.1, iridescenceIOR: 1.4, envMapIntensity: 0.4, vertexColors: true }); return mats[c]; } // sedef kakma pullar: canlı, cilalı
  if (AH) { mats[c] = new THREE.MeshPhysicalMaterial({ color: c === 'w' ? 0xf4efe4 : 0x1c1816, roughness: c === 'w' ? 0.34 : 0.4, clearcoat: c === 'w' ? 0.6 : 0.35, clearcoatRoughness: 0.3, envMapIntensity: c === 'w' ? 0.6 : 0.15, vertexColors: true }); return mats[c]; }
  const t = tex(c === 'w' ? '/img/tv_pw.jpg' : '/img/tv_pd.jpg');
  const bm = tex(c === 'w' ? '/img/tv_pbump.png' : '/img/tv_pbump2.png', false);
  mats[c] = new THREE.MeshPhysicalMaterial({ map: t, color: c === 'w' ? 0xd2b292 : 0xf0e0d0, bumpMap: bm, bumpScale: 2.2, roughness: 0.62, envMapIntensity: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.4, vertexColors: true });
  return mats[c];
}
const pearlM = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.15, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 600] });
const pieces = { w: [], b: [] };
let sideGeoW = null, sideMatW = null;
function makePiece(c) {
  const m = new THREE.Mesh(pieceGeo, pieceMat(c)); m.castShadow = true; m.receiveShadow = true; m.userData.c = c;
  if (c === 'w' && TV.tema === 'turk') { /* beyaz pul: yan kenar fildişi */
    if (!sideGeoW) { sideGeoW = new THREE.CylinderGeometry(R + 0.00006, R + 0.00006, PH - 0.0012, LOW ? 40 : 72, 1, true); sideMatW = new THREE.MeshPhysicalMaterial({ color: 0xf3ead6, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18, iridescence: 0.25, iridescenceIOR: 1.4, envMapIntensity: 0.45 }); }
    const sd = new THREE.Mesh(sideGeoW, sideMatW); sd.receiveShadow = true; m.add(sd);
  }
  root.add(m); return m;
}
// ---------- animasyon ----------
const anims = [];
function animate(o, to, q, dur, delay = 0, arc = 0.06, done) {
  for (let i = anims.length - 1; i >= 0; i--) if (anims[i].o === o) anims.splice(i, 1);
  const a = { o, from: null, q0: null, to: to.clone(), q1: q ? q.clone() : null, dur, s: performance.now() + delay, arc, done }; anims.push(a); return a;
}
function stepAnims(now) {
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]; if (now < a.s) continue; if (!a.from) { a.from = a.o.position.clone(); a.q0 = a.o.quaternion.clone(); }
    const t = Math.min(1, (now - a.s) / a.dur), e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    a.o.position.lerpVectors(a.from, a.to, e); a.o.position.y += Math.sin(Math.PI * e) * a.arc;
    if (a.q1) a.o.quaternion.slerpQuaternions(a.q0, a.q1, e);
    if (t >= 1) { anims.splice(i, 1); a.done && a.done(); }
  }
}
// ---------- zar ----------
const DIE = 0.04; // zarlar iri: ne atıldığı tahtada kolay okunsun
const dieGeo = new RoundedBoxGeometry(DIE, DIE, DIE, 4, 0.007);
let dieMats = null, dieUsedMats = null;
const DIE_N = { 1: new THREE.Vector3(0, 1, 0), 6: new THREE.Vector3(0, -1, 0), 3: new THREE.Vector3(1, 0, 0), 4: new THREE.Vector3(-1, 0, 0), 2: new THREE.Vector3(0, 0, 1), 5: new THREE.Vector3(0, 0, -1) };
let dice = [], diceDone = null;
function clearDice() { dice.forEach((d) => root.remove(d.m)); dice = []; }
function throwDie(v, fromZ, aimX, aimZ, idx) {
  if (!dieMats) {
    dieMats = [3, 4, 1, 6, 2, 5].map((n) => new THREE.MeshPhysicalMaterial({ map: tex('/img/tiles/d' + n + '.jpg'), roughness: 0.22, clearcoat: LOW ? 0 : 0.9 }));
    dieUsedMats = dieMats.map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.42; return c; });
  }
  const m = new THREE.Mesh(dieGeo, dieMats); m.castShadow = true; root.add(m);
  m.position.set(aimX + (idx - 0.5) * 0.06, 0.24 + idx * 0.02, fromZ); m.quaternion.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
  const vel = new THREE.Vector3((aimX - m.position.x) * 2.0 + (Math.random() - .5) * 0.2, 0.45, (aimZ - fromZ) * 2.3);
  const w = new THREE.Vector3((Math.random() - .5) * 36, (Math.random() - .5) * 30, (Math.random() - .5) * 36);
  const d = { m, p: m.position, v: vel, w, t: 0, val: v, settle: null, bounces: 0, used: false };
  dice.push(d); return d;
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function stepDice(dt) {
  dt *= (window.__diceSlow || 1);
  const floor = TOP + DIE / 2 + 0.0005;
  for (const d of dice) {
    if (d.finished) continue; d.t += dt;
    if (!d.settle) {
      d.v.y -= 9.8 * 0.6 * dt; d.p.addScaledVector(d.v, dt);
      // oyun alanlarının içinde kal (çerçeve ve orta çıtalar)
      if (Math.abs(d.p.x) > 0.392) { d.p.x = Math.sign(d.p.x) * 0.392; d.v.x *= -0.55; d.w.multiplyScalar(0.8); }
      if (Math.abs(d.p.z) > 0.305) { d.p.z = Math.sign(d.p.z) * 0.305; d.v.z *= -0.55; }
      if (d.p.y < RT + DIE / 2 && Math.abs(d.p.x) < 0.048) { d.p.x = Math.sign(d.p.x || 1) * 0.048; d.v.x = Math.abs(d.v.x) * 0.5 * Math.sign(d.p.x); }
      if (d.p.y < TOP + 0.05 && Math.abs(d.p.z) > 0.07) d.v.z -= Math.sign(d.p.z) * 1.4 * dt; // ortaya (rozete) yuvarlansın
      if (d.p.y < floor) {
        d.p.y = floor;
        if (d.v.y < -0.15) { d.v.y *= -0.4; d.bounces++; if (TV.onBounce && d.bounces < 4) TV.onBounce(d.bounces); } else d.v.y = 0;
        d.v.x *= 0.82; d.v.z *= 0.82; d.w.multiplyScalar(0.72);
      }
      const ang = d.w.length() * dt; if (ang > 1e-5) { _q.setFromAxisAngle(_v.copy(d.w).normalize(), ang); d.m.quaternion.premultiply(_q); }
      if ((d.p.y <= floor + 0.0005 && Math.hypot(d.v.x, d.v.z) < 0.06 && d.t > 0.6) || d.t > 2.4) {
        const n = DIE_N[d.val].clone().applyQuaternion(d.m.quaternion);
        const fix = new THREE.Quaternion().setFromUnitVectors(n, Y);
        d.settle = { q0: d.m.quaternion.clone(), q1: fix.multiply(d.m.quaternion.clone()), t: 0, y0: d.p.y };
      }
    } else {
      d.settle.t += dt / 0.4; const k = Math.min(1, d.settle.t), e = 1 - Math.pow(1 - k, 3);
      d.m.quaternion.slerpQuaternions(d.settle.q0, d.settle.q1, e); d.p.y = floor + Math.sin(Math.PI * k) * 0.004;
      if (k >= 1) { d.finished = true; d.p.y = floor; }
    }
  }
  for (let i = 0; i < dice.length; i++) for (let j = i + 1; j < dice.length; j++) { /* zarlar üst üste binmesin: birbirini iter */
    const a = dice[i], b = dice[j]; if (a.finished && b.finished) continue;
    const dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, dist = Math.hypot(dx, dz), MIN = DIE * 1.25;
    if (dist < MIN && Math.abs(b.p.y - a.p.y) < DIE * 1.2) { const nx = dist > 1e-5 ? dx / dist : 1, nz = dist > 1e-5 ? dz / dist : 0, push = MIN - dist;
      const wa = a.finished ? 0 : (b.finished ? 1 : 0.5), wb = 1 - wa;
      a.p.x -= nx * push * wa; a.p.z -= nz * push * wa; b.p.x += nx * push * wb; b.p.z += nz * push * wb;
      if (!a.finished && !a.settle) { a.v.x -= nx * 0.15; a.v.z -= nz * 0.15; } if (!b.finished && !b.settle) { b.v.x += nx * 0.15; b.v.z += nz * 0.15; }
      a.p.x = Math.max(-0.392, Math.min(0.392, a.p.x)); b.p.x = Math.max(-0.392, Math.min(0.392, b.p.x)); }
  }
  if (dice.length && diceDone && dice.every((d) => d.finished)) { const f = diceDone; diceDone = null; f(dice.map((d) => d.val)); }
}
// ---------- vurgular ----------
const hlGroup = new THREE.Group();
let ringGeo, ringMat, dotMat, dotGeo;
// ---------- durum çizimi ----------
let lastKey = '';
const _e = new THREE.Euler();
function targetOf(p) {
  const to = S(p.x, p.y); const q = new THREE.Quaternion();
  if (p.bar) { to.y = RT + PH / 2 + 0.0006; }
  else if (p.tray) { const ln = p.flat ? THREE.MathUtils.degToRad(22) : LEAN; to.y = TRAYF + Math.sin(ln) * R + Math.cos(ln) * PH / 2 + 0.0004; q.setFromEuler(_e.set(-p.tray * ln, 0, 0)); }
  if (!p.tray) { if (!p.bar) to.y = TOP + PH / 2 + 0.0006; q.setFromEuler(_e.set(0, (p.spin || 0), 0)); }
  return { to, q };
}
function buildHL(hl) { // vurgular (oynanabilir pullar, hedef noktalar)
  root.remove(hlGroup); hlGroup.clear();
  (hl.srcs || []).forEach((s) => { const r = new THREE.Mesh(ringGeo, ringMat); r.rotation.x = -Math.PI / 2; const p = S(s.x, s.y); r.position.set(p.x, TOP + PH + 0.0025, p.z); r.scale.setScalar(s.sel ? 1.15 : 1); hlGroup.add(r); });
  (hl.dots || []).forEach((s) => { const d = new THREE.Mesh(dotGeo, dotMat); d.rotation.x = -Math.PI / 2; const p = S(s.x, s.y); d.position.set(p.x, TOP + 0.0015, p.z); hlGroup.add(d); });
  if (hl.off) { const o = hl.off; const z0 = zOf(o.y), z1 = zOf(o.y + o.h); const pl = new THREE.Mesh(new THREE.PlaneGeometry(o.w / 1000, Math.abs(z1 - z0)), dotMat); pl.rotation.x = -Math.PI / 2; const p = S(o.x + o.w / 2, o.y); pl.position.set(p.x, TOP + 0.0015, (z0 + z1) / 2); hlGroup.add(pl); }
  root.add(hlGroup);
}
TV.setHL = function (hl) { dirty = 4; if (TV._last) TV._last = Object.assign({}, TV._last, { hl }); buildHL(hl); };
TV.setState = function (st) {
  TV._last = st; dirty = 6;
  // st: { pieces: [{c,x,y,tray?:±1}], hl, dice }
  const want = { w: [], b: [] };
  st.pieces.forEach((p) => want[p.c].push(p));
  ['w', 'b'].forEach((c) => {
    while (pieces[c].length < 15) { const m = makePiece(c); m.visible = false; pieces[c].push(m); }
    // yerinde duran pullar kimliğini korusun: tüm (pul, hedef) çiftleri en kısa mesafeden başlayarak eşleşir.
    // (Eskiden sırayla en yakını seçiliyordu; bu, oynanan pul yerine başka bir pulun geriye kayması gibi görünüyordu.)
    const all = pieces[c], pairs = [];
    want[c].forEach((p, wi) => { const tp = S(p.x, p.y); all.forEach((m, mi) => pairs.push([m.visible ? m.position.distanceTo(tp) : 5, wi, mi])); });
    pairs.sort((x, y) => x[0] - y[0]);
    const usedW = new Set(), usedM = new Set(), assign = [];
    for (const [, wi, mi] of pairs) { if (usedW.has(wi) || usedM.has(mi)) continue; usedW.add(wi); usedM.add(mi); assign.push([all[mi], want[c][wi]]); }
    const free = all.filter((m, mi) => !usedM.has(mi));
    // çok sayıda pul aynı anda yer değiştiriyorsa (hazneden çıkış / toplanma) sırayla gitsin
    const moving = assign.filter(([m, p]) => m.visible && m.position.distanceTo(targetOf(p).to) > 0.003);
    const bulk = moving.length > 3;
    let k = 0;
    // hazneden çıkarken en üstteki (haznenin ağzındaki) pul önce çıksın
    if (bulk) moving.sort((a, b) => (a[0].userData.ord || 0) - (b[0].userData.ord || 0));
    assign.forEach(([m, p]) => { m.userData.ord = p.ord || 0; });
    assign.forEach(([m, p]) => {
      const { to, q } = targetOf(p);
      if (drag && m === drag.m) return;
      if (!m.visible) { m.visible = true; m.position.copy(to); m.quaternion.copy(q); return; }
      if (m.position.distanceTo(to) > 0.003 || m.quaternion.angleTo(q) > 0.01) {
        const idx = bulk ? moving.findIndex((x) => x[0] === m) : 0;
        animate(m, to, q, bulk ? 560 : 430, bulk ? Math.max(0, idx) * 85 + (c === 'b' ? 40 : 0) : 0, bulk ? 0.09 : (p.tray ? 0.08 : 0.05), st.onClack);
      }
    });
    free.forEach((m) => { m.visible = false; });
  });
  // vurgular
  buildHL(st.hl);
  // zarlar
  if (st.dice && st.dice.key !== lastKey) {
    lastKey = st.dice.key; clearDice(); diceDone = null;
    if (st.dice.vals && st.dice.vals.length) {
      const mine = st.dice.fromMe; const fromZ = mine ? 0.42 : -0.42;
      st.dice.vals.forEach((v, i) => throwDie(v, st.dice.sides ? (st.dice.sides[i] > 0 ? 0.42 : -0.42) : fromZ, st.dice.sides ? st.dice.sides[i] : st.dice.opening ? (i === 0 ? 0.22 : -0.22) : (mine ? 0.22 : -0.22), (Math.random() - .5) * 0.06, i));
      if (st.dice.still) dice.forEach((d, i) => { if (st.dice.still[i]) d.t = 5; });
      diceDone = st.dice.onDone || null;
      if (st.dice.animate === false) dice.forEach((d) => { d.t = 5; });
    }
  }
  if (st.dice && st.dice.used) dice.forEach((d, i) => { d.m.material = st.dice.used[i] ? dieUsedMats : dieMats; });
};
TV.newGame = function () { clearDice(); lastKey = ''; dirty = 6; };

// ---------- kapanış: sağ yarı sola kapanır, kutu kalkar ----------
let closeAnim = null;
TV.closeBoard = function (done) {
  clearDice(); root.remove(hlGroup);
  // sağ haznedeki pullar sağ yarıyla birlikte döner
  ['w', 'b'].forEach((c) => pieces[c].forEach((m) => {
    if (!m.visible) return;
    const e = new THREE.Euler().setFromQuaternion(m.quaternion); const dir = e.x < 0 ? 1 : -1, ln = THREE.MathUtils.degToRad(22);
    const to = m.position.clone(); to.y = TRAYF + Math.sin(ln) * R + Math.cos(ln) * PH / 2 + 0.0004; to.z += dir * 0.012;
    animate(m, to, new THREE.Quaternion().setFromEuler(new THREE.Euler(-dir * ln, 0, 0)), 450, 0, 0.002);
  }));
  closeAnim = { t: -0.6, done };
  setTimeout(() => ['w', 'b'].forEach((c) => pieces[c].forEach((m) => { if (m.visible && m.position.x > 0) rightH.attach(m); })), 560);
};
TV.openBoard = function () {
  closeAnim = null; rightP.rotation.z = 0; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.scale.setScalar(1); root.visible = true;
  ['w', 'b'].forEach((c) => pieces[c].forEach((m) => { if (m.parent !== root) root.attach(m); }));
};
function stepClose(dt) {
  if (!closeAnim) return;
  const a = closeAnim; a.t += dt;
  const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const k1 = Math.min(1, Math.max(0, a.t) / 1.7); rightP.rotation.z = Math.PI * ease(k1);
  if (a.t > 1.7 && !a.clack) { a.clack = true; TV.onBounce && TV.onBounce(1); }
  const k2 = Math.min(1, Math.max(0, (a.t - 2.0) / 1.2)), e2 = ease(k2);
  root.position.set(-0.25 * e2 + 0.25 * e2, 0.08 * e2, -0.05 * e2);
  root.rotation.set(-0.45 * e2, 0.35 * e2, 0);
  if (a.t > 3.4 && a.done) { const f = a.done; a.done = null; f(); }
}
TV.boxScreenRect = function () { // kapalı kutunun ekrandaki yeri (koltuk altı sahnesi için)
  const r = canvas.getBoundingClientRect(); const pts = [[-0.5, 0, -0.35], [0, 0, -0.35], [-0.5, 0, 0.35], [0, 0, 0.35]].map(([x, y, z]) => { const v = new THREE.Vector3(x, RT * 2, z); root.localToWorld(v); v.project(camera); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; });
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
TV.hideBox = function () { root.visible = false; };

// ---------- dokunma ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane0 = new THREE.Plane(Y, -TOP), hit = new THREE.Vector3();
TV.toBoard = function (clientX, clientY) {
  const r = canvas.getBoundingClientRect(); ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera); if (!ray.ray.intersectPlane(plane0, hit)) return null;
  return { x: hit.x * 1000 + 500, y: yOf(hit.z) };
};
// ---------- sürükle-bırak: pulu tutup çek, yerine koy ----------
let drag = null;
TV.grab = function (bx, by) {
  const tp = S(bx, by); let best = null, bd = 0.08; // geniş tutma payı
  ['w', 'b'].forEach((c) => pieces[c].forEach((m) => { if (!m.visible || m.parent !== root) return; const d = Math.hypot(m.position.x - tp.x, m.position.z - tp.z) - m.position.y * 0.2; if (d < bd) { bd = d; best = m; } }));
  if (!best) return false;
  for (let i = anims.length - 1; i >= 0; i--) if (anims[i].o === best) { const a = anims[i]; anims.splice(i, 1); best.position.copy(a.to); if (a.q1) best.quaternion.copy(a.q1); }
  drag = { m: best, p0: best.position.clone(), q0: best.quaternion.clone() }; return true;
};
TV.dragTo = function (bx, by) {
  if (!drag) return; const p = S(bx, by); const m = drag.m;
  m.position.set(Math.max(-0.49, Math.min(0.49, p.x)), RT + PH + 0.012, Math.max(-0.34 - 0.35 * (ZS - 1), Math.min(0.34 + 0.35 * (ZS - 1), p.z)));
  m.quaternion.setFromEuler(_e.set(0, 0, 0)); m.scale.setScalar(1.22);
};
TV.release = function (ok) { dirty = 6;
  if (!drag) return; const d = drag; drag = null; d.m.scale.setScalar(1);
  if (!ok) animate(d.m, d.p0, d.q0, 260, 0, 0.02);
  else { d.m.position.y = TOP + PH / 2 + 0.004; }
};
TV.dragging = function () { return !!drag; };
TV.toScreen = function (x, y) { const v = S(x, y).project(camera); const r = canvas.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; };
// ---------- kurulum ----------
TV.supported = function () { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; } };
function resize() {
  dirty = 6;
  if (window.__freeze) return;
  const w = host.clientWidth || 300, h = host.clientHeight || 300; renderer.setSize(w, h, false); camera.aspect = w / h;
  const portrait = window.innerHeight > window.innerWidth && h > w * 0.8; TV.portrait = portrait;
  // tepeden, düz ve net görünüm: dar açılı kamera neredeyse dik bakar, tahta ekranı doldurur
  camera.fov = 24;
  const tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  /* dikeyde yer yeterliyse tahta yan çevrilir: uzun kenarı ekranın boyuna gelir, pullar yaklaşık 1,5 kat büyür */
  const rot = portrait && h > w * 1.2; TV.yan = rot;
  const hw = rot ? 0.5 * 1.012 : 0.5 * (portrait ? 1.03 : 1.012), hh = 0.35 * (portrait && !rot ? 1.0 : 1.03); // dikeyde çerçeve kenarı hafif kırpılır, tahta büyür
  // dikeyde (çevrilmemişse) tahta boyuna uzar: kare gibi olur, ekranın genişliğini doldurur (pullar aynı boyda kalır)
  const zs = portrait && !rot ? Math.max(1, Math.min(1.9, (h / w) * (hw / 0.35) * 0.985)) : 1;
  if (Math.abs(zs - ZS) > 0.001) { ZS = zs; leftH.scale.z = rightH.scale.z = ZS; motifler.forEach((m) => { m.scale.y = 1 / ZS; }); if (TV._cloth) TV._cloth.scale.y = ZS; if (TV._last) { const L = TV._last; TV._last = null; ['w', 'b'].forEach((c) => pieces[c].forEach((m) => { m.visible = false; })); lastKey = '__'; TV.setState(Object.assign({}, L, { dice: L.dice ? Object.assign({}, L.dice, { animate: false }) : L.dice })); } }
  const hz = 0.35 * ZS * (portrait && !rot ? 1.0 : 1.03);
  if (rot) { const dist = Math.max(hz / (tf * camera.aspect), hw / tf); camera.up.set(-1, 0, 0); camera.position.set(dist * 0.02, dist * 0.995, 0); camera.lookAt(0.004, 0, 0); }
  else { const dist = Math.max(hw / (tf * camera.aspect), hz / tf); camera.up.set(0, 1, 0); camera.position.set(0, dist * 0.995, dist * (portrait ? 0.02 : 0.1)); camera.lookAt(0, 0, 0.004); }
  camera.updateProjectionMatrix();
}
const BW2 = 1.0;
let last = 0, lastR = 0, SERIN = false;
function loop(now) {
  const rawDt = Math.min(0.06, (now - (last || now)) / 1000), dt = Math.min(0.033, rawDt); last = now;
  const busy = anims.length > 0 || dice.some((d) => !d.finished) || !!closeAnim || !!drag;
  stepAnims(now); stepDice(dt); stepClose(rawDt);
  if ((busy || dirty > 0) && !(SERIN && now - lastR < 32)) { lastR = now; renderer.render(scene, camera); if (!busy && dirty > 0) dirty--; else if (busy) dirty = 3; }
  requestAnimationFrame(loop);
}
TV.init = function (el) {
  if (!TV.supported()) return false;
  host = el; LOW = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) < 380;
  canvas = document.createElement('canvas'); canvas.className = 'tv3d'; canvas.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;display:block;touch-action:manipulation';
  host.appendChild(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  SERIN = (function(){ try { return localStorage.getItem('ao_serin') === '1'; } catch (e) { return false; } })();
  renderer.setPixelRatio(SERIN ? 1 : Math.min(window.devicePixelRatio || 1, (LOW || /iPhone|iPod|Android/i.test(navigator.userAgent)) ? 1.5 : 2));
  renderer.shadowMap.enabled = !SERIN; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.4; pm.dispose(); } catch (e) {}
  camera = new THREE.PerspectiveCamera(40, 1, 0.05, 20);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x2a1a0e, 0.7));
  const key = new THREE.SpotLight(0xffe7c2, 26, 6, Math.PI / 4, 0.55, 1.4); key.position.set(0.4, 1.8, 0.9); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.002; key.shadow.radius = 4; scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xbcd0ff, 0.4); fill.position.set(-1.2, 1, -1); scene.add(fill);
  ringGeo = new THREE.TorusGeometry(R + 0.004, 0.0035, 8, 40); ringMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  dotMat = new THREE.MeshBasicMaterial({ color: 0xffc23a, transparent: true, opacity: 0.88, depthWrite: false }); dotGeo = new THREE.CircleGeometry(R * 0.8, 32);
  makeGeos(); build(); resize();
  window.addEventListener('resize', resize); new ResizeObserver(resize).observe(host);
  requestAnimationFrame(loop);
  TV.ok = true; return true;
};
window.__tv3d = { scene: () => scene, camera: () => camera, root, rightP, pieces, dice: () => dice.map((d) => [d.val, !!d.finished, +d.t.toFixed(2)]), dd: () => !!diceDone };
