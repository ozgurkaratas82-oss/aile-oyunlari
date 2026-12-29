// Aile Oyunları — Okey 3D masa (three.js)
import * as THREE from 'three';
import { CARDS, BOT_ICON } from './menuart.js';
const botImg = () => { const i = document.createElement('img'); i.src = BOT_ICON; i.className = 'boti'; i.alt = ''; return i; };
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import R101 from './okey101.js';

const $ = (id) => document.getElementById(id);
const LSg = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const LSs = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

// ---------- Ses ----------
let MUTED = LSg('ao_mute') === '1';
let AC = null;
/* Ses: ekran koruyucu / kilit sonrası oyuna dönünce ses kendiliğinden geri gelir (sessiz tuşuna dokunulmaz).
   iOS kilitten sonra ses motorunu 'interrupted' bırakır ya da 'running' görünüp sessiz kalır: bu yüzden dönüşte
   ses motoru yenilenir; tarayıcı dokunuş isterse ilk dokunuşta (taş çekme, sürükleme…) yeniden açılır. */
let AC_STALE = false;
function freshAC() { try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; if (AC) { try { const q = AC.close(); if (q && q.catch) q.catch(() => {}); } catch (e) {} } AC = new C(); AC_STALE = false;
  const b = AC.createBuffer(1, 1, 22050), s = AC.createBufferSource(); s.buffer = b; s.connect(AC.destination); s.start(0); if (AC.state !== 'running') AC.resume(); } catch (e) {} }
function unlock() { try { if (!AC || AC_STALE) { freshAC(); return; } if (AC.state !== 'running') AC.resume().catch(() => {}); } catch (e) {} }
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('touchend', unlock, true);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') { if (AC) AC_STALE = true; return; }
  try { if (AC) { const a0 = AC, p = a0.resume(); AC_STALE = true; if (p && p.then) p.then(() => { if (AC === a0 && a0.state === 'running') freshAC(); }).catch(() => {}); } } catch (e) {} /* dokunuşsuz açılabiliyorsa hemen yenile */
});
window.addEventListener('pageshow', () => { if (AC) AC_STALE = true; });
/* telefon arkadayken dağıtım bittiyse: dönünce ıstakadaki taşları yerlerine oturt (dağıtım sürüyorsa bitmesini bekle) */
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; let n = 0;
  const t = setInterval(() => { n++; if (n > 40) { clearInterval(t); return; } if (typeof G === 'undefined' || G.busy || anims.length) return; clearInterval(t);
    if (G.phase === 'idle') return; try { myTiles.forEach((m, i) => { if (m) placeMine(i, m); }); } catch (e) {} }, 400); });
function noise(t0, dur, vol, freq) {
  if (!AC || MUTED) return;
  try {
    const n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5);
    const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.4;
    const g = AC.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(AC.destination); s.start(AC.currentTime + t0);
  } catch (e) {}
}
function whir() {
  if (!AC || MUTED) return;
  try {
    const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(140, t + .8); o.frequency.linearRampToValueAtTime(90, t + 1.8);
    f.type = 'lowpass'; f.frequency.value = 420; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .2); g.gain.exponentialRampToValueAtTime(.0001, t + 2);
    o.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 2.1);
  } catch (e) {}
}
const tick = () => { noise(0, .03, .22, 2300 + Math.random() * 600); }; /* ıstakaya dizilirken hafif taş sesi */
const tap = () => { noise(0, .04, .5, 1400 + Math.random() * 500); }; /* masaya inen taş */
const clack = () => { noise(0, .05, .9, 1700 + Math.random() * 500); noise(.012, .035, .4, 3600); };
const shuffleSnd = () => { for (let i = 0; i < 14; i++) noise(i * .045 + Math.random() * .02, .05, .35, 1200 + Math.random() * 1600); };
function setMuteIcon() { $('muteBtn').textContent = MUTED ? '🔇' : '🔊'; }
setMuteIcon();
$('muteBtn').onclick = () => { MUTED = !MUTED; LSs('ao_mute', MUTED ? '1' : '0'); setMuteIcon(); };

// ---------- Sahne ----------
const canvas = $('c3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
/* 3D ekran kaybolursa (iPhone belleği yetmeyince): beyaz/siyah ekranda kalmasın. Önce kendiliğinden geri gelmesi beklenir;
   2,5 sn'de gelmezse oyun kaydedilip sayfa yeniden açılır (bilgisayara karşı oyun kaldığı yerden, online masa yeniden bağlanır). */
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); let k = document.getElementById('glKayip'); if (!k) { k = document.createElement('div'); k.id = 'glKayip'; k.style.cssText = 'position:fixed;inset:0;z-index:99990;display:flex;align-items:center;justify-content:center;background:rgba(20,14,10,.7);color:#fff;font:800 17px -apple-system,Segoe UI,Roboto,Arial,sans-serif'; k.textContent = '⏳ Ekran yenileniyor…'; document.body.appendChild(k); }
  clearTimeout(window.__glT); window.__glT = setTimeout(() => { try { if (typeof saveGame === 'function' && !NET.on && ['draw', 'discard', 'dice', 'deal'].includes(G.phase)) saveGame(); } catch (x) {} location.reload(); }, 2500); }, false);
canvas.addEventListener('webglcontextrestored', () => { clearTimeout(window.__glT); const k = document.getElementById('glKayip'); if (k) k.remove(); }, false);
const PHONE = /iPhone|iPod|Android/i.test(navigator.userAgent) || Math.min(screen.width, screen.height) < 500; /* telefonda ısınmayı azalt */
const LOW = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3 || Math.min(screen.width, screen.height) < 380;
const SERIN = (function(){ try { return localStorage.getItem('ao_serin') === '1'; } catch (e) { return false; } })(); /* Serin mod: düşük çözünürlük, gölge yok, en çok 30 kare — telefon az ısınır */
renderer.setPixelRatio(SERIN ? 1 : Math.min(window.devicePixelRatio || 1, PHONE ? 1.5 : 2));
renderer.shadowMap.enabled = !SERIN;
renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x120c08, 5, 12);
const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 50);
{ const upm = camera.updateProjectionMatrix.bind(camera); camera.updateProjectionMatrix = () => { upm(); const sy = camera.userData.sy || 1; const ty = camera.userData.ty || 0; const sxx = camera.userData.sx || 1; if (sy !== 1 || ty || sxx !== 1) { camera.projectionMatrix.elements[0] *= sxx; camera.projectionMatrix.elements[5] *= sy; camera.projectionMatrix.elements[9] = camera.projectionMatrix.elements[9] * sy - ty; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); } }; } /* dikeyde boyuna orantılı uzatma */

const loader = new THREE.TextureLoader();
function tex(url, rep) {
  const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// Işıklar: sıcak sarkıt lamba hissi
scene.add(new THREE.HemisphereLight(0xffe9cc, 0x2a1a10, 0.55));
const key = new THREE.SpotLight(0xffe2b8, 38, 9, Math.PI / 4.2, 0.55, 1.6);
key.position.set(0.2, 3.2, 0.9); key.target.position.set(0, 0, 0);
key.castShadow = true; key.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); key.shadow.bias = -0.0004; key.shadow.radius = 4;
scene.add(key, key.target);
const fill = new THREE.DirectionalLight(0xbcd2ff, 0.35); fill.position.set(-3, 2, -2); scene.add(fill);
const front = new THREE.DirectionalLight(0xffe7c8, 0.9); front.position.set(0, 1.4, 3); front.target.position.set(0, 0, 0.6); scene.add(front, front.target);

// ---------- Masa ----------
function tableShape(kind) {
  // Kıvrımlı kenarlı kare (render ile aynı geometri): yuvarlak köşeli kare eksi 4 büyük daire
  // 'kahve': kahvehane masası — düz kenarlı kare, köşeleri içe oyuk (çeyrek daire girinti)
  const inside = (kind === 'kahve' || kind === 'mese') ? (x, y) => { const ax = Math.abs(x), ay = Math.abs(y); if (ax > 0.98 || ay > 0.98) return false;
      const dx = ax - 0.98, dy = ay - 0.98; return dx * dx + dy * dy > 0.3 * 0.3; } : (x, y) => {
    const r = 0.4, ax = Math.abs(x), ay = Math.abs(y);
    if (ax > 1 || ay > 1) return false;
    if (ax > 1 - r && ay > 1 - r) { const dx = ax - (1 - r), dy = ay - (1 - r); if (dx * dx + dy * dy > r * r) return false; }
    const R = 1.24, off = 2.1;
    for (const [cx, cy] of [[0, off], [0, -off], [off, 0], [-off, 0]]) { const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy < R * R) return false; }
    return true;
  };
  const sh = new THREE.Shape();
  const N = 240;
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    let lo = 0, hi = 1.5;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (inside(c * m, s * m)) lo = m; else hi = m; }
    if (i === 0) sh.moveTo(c * lo, s * lo); else sh.lineTo(c * lo, s * lo);
  }
  return sh;
}
const TABLE_H = 0.07;
/* masa seçimi (⚙️ Ayarlar > Masa): 'klasik' kıvrımlı ahşap + yeşil çuha, 'kahve' koyu ceviz + pirinç kenar + koyu yeşil çuha.
   Yalnız bu cihazda görünüş değişir; oyun, taşlar, ıstakalar aynı kalır. */
/* Kahvehane teması: Okey menüsündeki "☕ Kahvehane teması" düğmesiyle seçilir (yalnız bu cihazda; online masadaki diğerleri kendi temasını görür).
   /kahvehane adresi de temayı açar. Tema açıkken masa seçimi ayrı saklanır ve meşe masayla açılır. */
const OKW_TEMA = false; /* Kahvehane görünümü kaldırıldı (beğenilmedi); eski /kahvehane linki klasik Okey'e gider */
try { localStorage.removeItem('okey_tema'); if (/^\/kahvehane(\/|$)/.test(location.pathname)) location.replace('/okey'); } catch (e) {}
window.AO_OKTEMA = { kahve: OKW_TEMA, sec(t) { try { localStorage.setItem('okey_tema', t); } catch (e) {} } };
const MASA_KEY = OKW_TEMA ? 'okw_masa' : 'okey_masa';
const MASALAR = MASA_KEY === 'okw_masa' ? ['mese', 'kahve', 'klasik'] : ['klasik', 'kahve'], MASA_AD = { klasik: 'Klasik', kahve: 'Kahvehane', mese: 'Meşe' };
let MASA = MASALAR[0]; try { const v = localStorage.getItem(MASA_KEY); if (MASALAR.includes(v)) MASA = v; } catch (e) {}
let masaMesh = null;
function kahveDoku(sh, mese) { /* mese: Kahvehane Okey'in açık meşe masası (koyu kahve-gri çuha) */ /* açık meşe yüzey: mevcut ahşap resminden açık tonlu, ortada koyu kahve çuha, pirinç çizgiler — dosya gerekmez */
  const N = 1024, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const P = (px, pz) => [(px + 1) / 2 * N, (1 - (pz + 1) / 2) * N]; /* geometri UV'siyle aynı */
  const ciz = (img) => {
    x.fillStyle = mese ? '#c9a274' : '#4a2e1e'; x.fillRect(0, 0, N, N);
    if (img) { x.save(); try { x.filter = mese ? 'sepia(.35) saturate(.75) brightness(1.3)' : 'sepia(.5) saturate(.9) brightness(.52) contrast(1.15)'; /* meşe / koyu ceviz */ } catch (e) {} x.drawImage(img, 0, 0, N, N); x.restore(); }
    const a = 0.19 * N, b = 0.807 * N, r = 26; const rr = (p, q, w, h, k) => { x.beginPath(); x.moveTo(p + k, q); x.arcTo(p + w, q, p + w, q + h, k); x.arcTo(p + w, q + h, p, q + h, k); x.arcTo(p, q + h, p, q, k); x.arcTo(p, q, p + w, q, k); x.closePath(); };
    rr(a, a, b - a, b - a, r); x.fillStyle = mese ? '#4e463c' : '#1f5a3c'; x.fill(); /* koyu kahve-gri / koyu yeşil çuha */
    x.save(); x.clip(); for (let i = 0; i < 2600; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(255,240,220,.035)' : 'rgba(0,0,0,.05)'; const q = 4 + Math.random() * 18; x.fillRect(a + Math.random() * (b - a), a + Math.random() * (b - a), q, q); } x.restore();
    x.lineWidth = 9; x.strokeStyle = '#c9a04e'; rr(a - 6, a - 6, b - a + 12, b - a + 12, r + 6); x.stroke();
    x.lineWidth = 2; x.strokeStyle = 'rgba(70,50,20,.8)'; rr(a - 1, a - 1, b - a + 2, b - a + 2, r + 1); x.stroke();
    const pts = sh.getPoints(); x.beginPath(); pts.forEach((p, i) => { const q = P(p.x, -p.y); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.closePath();
    x.lineWidth = 22; x.strokeStyle = '#c29a4c'; x.stroke(); x.lineWidth = 3; x.strokeStyle = 'rgba(90,64,26,.7)'; x.stroke();
    t.needsUpdate = true; };
  ciz(null); const im = new Image(); im.onload = () => ciz(im); im.src = '/img/woodtable.webp';
  return t;
}
function masaKur(kind) {
  if (masaMesh) { scene.remove(masaMesh); masaMesh.geometry.dispose(); masaMesh.material.forEach((m) => { if (m.map && m.map.isCanvasTexture) m.map.dispose(); m.dispose(); }); masaMesh = null; }
  const sh = tableShape(kind);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: TABLE_H, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 64 });
  geo.rotateX(-Math.PI / 2); // şekil XZ düzlemine
  // üst yüz UV'leri: x,z -> 0..1
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 1) / 2, (1 - (pos.getZ(i) + 1) / 2));
  uv.needsUpdate = true;
  const kahve = kind === 'kahve' || kind === 'mese';
  const topMat = new THREE.MeshStandardMaterial({ map: kahve ? kahveDoku(sh, kind === 'mese') : tex('/img/woodtable.webp'), roughness: kahve ? 0.62 : 0.55, metalness: 0.0 });
  const sideMat = kahve ? new THREE.MeshStandardMaterial({ color: 0xc49b52, roughness: 0.35, metalness: 0.55 }) /* pirinç kenar */
    : new THREE.MeshStandardMaterial({ map: tex('/img/tablewood.jpg', [6, 1]), roughness: 0.5, color: 0xb98a5e });
  const mesh = new THREE.Mesh(geo, [topMat, sideMat]);
  mesh.position.y = -TABLE_H - 0.02; mesh.receiveShadow = true; mesh.castShadow = true;
  scene.add(mesh); masaMesh = mesh; try { renderer.shadowMap.needsUpdate = true; } catch (e) {}
}
window.AO_OKMASA = { ad: () => MASA, adi: () => MASA_AD[MASA], sonraki: () => window.AO_OKMASA.sec(MASALAR[(MASALAR.indexOf(MASA) + 1) % MASALAR.length]), sec: (k) => { MASA = MASALAR.includes(k) ? k : MASALAR[0]; try { localStorage.setItem(MASA_KEY, MASA); } catch (e) {} masaKur(MASA); try { walnutMat.color.setHex(MASA !== 'klasik' ? 0x7a5a48 : 0xd8c4b4); } catch (e) {} } };
{
  masaKur(MASA);
  // bacaklar ve alt kasa
  const legMat = new THREE.MeshStandardMaterial({ map: tex('/img/tablewood.jpg', [1, 3]), color: 0xa77850, roughness: .6 });
  for (const [x, z] of [[.62, .62], [-.62, .62], [.62, -.62], [-.62, -.62]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.16, 1.5, .16), legMat); leg.position.set(x, -0.85, z); leg.castShadow = true; scene.add(leg);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: .9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; floor.receiveShadow = true; scene.add(floor);
}

// ---------- Taşlar ----------
const TW = 0.07, TH = 0.099, TD = 0.017; // gerçek okey taşı oranı ≈ 26 x 37 x 6.5 mm
const tileGeo = new RoundedBoxGeometry(TW, TH, TD, LOW ? 3 : 6, 0.0065);
// taşlara yansıma için yumuşak oda ortamı (yalnızca taş malzemelerinde)
const tileEnv = (() => { try { const pm = new THREE.PMREMGenerator(renderer); const e = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); return e; } catch (e) { return null; } })();
function plasticMat(opts) {
  const base = { roughness: 0.1, metalness: 0, envMap: tileEnv, envMapIntensity: 0.85, ...opts };
  if (LOW) return new THREE.MeshStandardMaterial(base);
  return new THREE.MeshPhysicalMaterial({ ...base, clearcoat: 1.0, clearcoatRoughness: 0.025, ior: 1.6, specularIntensity: 1.0 });
}
const ivory = plasticMat({ color: 0xf6f3ec, roughness: 0.14 });
const faceCache = {};
const imgCache = {};
function loadImg(src) { if (!imgCache[src]) { imgCache[src] = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; }); } return imgCache[src]; }
function texL(url, srgb) { const t = loader.load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; }
// sarı taşlar: resimdeki turuncuya kaçan sarı, kırmızıyla karışmasın diye net altın sarısına çevrilir (masada da ıstakada da)
const YEL = {}; // code -> { url, canvas }
function yellowFix(code) {
  if (YEL[code] || !/^([yb]\d+|joker)$/.test(code)) return; const BL = code[0] === 'b', JK = code === 'joker'; YEL[code] = { url: null, canvas: null };
  const img = new Image(); img.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
      if (JK) { jesterFace(x, c.width, c.height); YEL[code].canvas = c; YEL[code].url = c.toDataURL('image/jpeg', 0.92);
        const fm = faceCache[code]; if (fm && fm.map) { fm.map.image = c; fm.map.needsUpdate = true; }
        if (typeof R2 !== 'undefined' && R2.divs) R2.divs.forEach((dv) => { if (dv._m && dv._m.userData.code === code && !dv._m.userData.flip) { dv.style.backgroundImage = 'url(' + YEL[code].url + ')'; dv._bg = dv.style.backgroundImage; } });
        return; }
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data, T = BL ? [0, 140, 255] : [232, 180, 0]; /* mavi: siyahla karışmasın diye açık, canlı mavi */
      for (let i = 0; i < p.length; i += 4) { const r = p[i], g = p[i + 1], b = p[i + 2]; if (BL ? b < r + 40 : g >= r - 15) continue; const a = Math.min(1, Math.max(0, BL ? (b - r) / 214 : (r - b) / 235)); if (a < 0.02) continue; p[i] = 255 * (1 - a) + T[0] * a; p[i + 1] = 255 * (1 - a) + T[1] * a; p[i + 2] = 255 * (1 - a) + T[2] * a; }
      x.putImageData(d, 0, 0); YEL[code].canvas = c; YEL[code].url = c.toDataURL('image/jpeg', 0.92);
      const fm = faceCache[code]; if (fm && fm.map) { fm.map.image = c; fm.map.needsUpdate = true; }
      if (typeof R2 !== 'undefined' && R2.divs) R2.divs.forEach((dv) => { if (dv._m && dv._m.userData.code === code && !dv._m.userData.flip) { dv.style.backgroundImage = 'url(' + YEL[code].url + ')'; dv._bg = dv.style.backgroundImage; } });
    } catch (e) {}
  };
  img.src = '/img/tiles/f' + code + '.jpg';
}
function jesterFace(x, W, H) { /* sahte okey: yeşil soytarı şapkası + nokta (gerçek takımdaki gibi) */
  for (let y = Math.floor(H * 0.16); y < H * 0.76; y++) { const q = x.getImageData(Math.floor(W * 0.12), y, 1, 1).data; x.fillStyle = 'rgb(' + q[0] + ',' + q[1] + ',' + q[2] + ')'; x.fillRect(Math.floor(W * 0.18), y, Math.ceil(W * 0.64), 1); }
  const cx = W / 2, P = (a, b) => [cx + a * W, b * H], G = '#1f9a3f';
  x.fillStyle = G; x.beginPath(); x.moveTo(...P(-0.22, 0.47));
  [[P(-0.24, 0.36), P(-0.36, 0.41)], [P(-0.30, 0.27), P(-0.11, 0.30)], [P(-0.12, 0.17), P(0.07, 0.165)], [P(-0.02, 0.24), P(0.07, 0.32)], [P(0.29, 0.27), P(0.36, 0.41)], [P(0.22, 0.38), P(0.22, 0.47)], [P(0, 0.50), P(-0.22, 0.47)]].forEach(([c, e]) => x.quadraticCurveTo(c[0], c[1], e[0], e[1]));
  x.closePath(); x.fill();
  x.beginPath(); x.moveTo(...P(-0.23, 0.49)); x.quadraticCurveTo(...P(0, 0.53), ...P(0.23, 0.49)); x.lineTo(...P(0.23, 0.53)); x.quadraticCurveTo(...P(0, 0.57), ...P(-0.23, 0.53)); x.closePath(); x.fill();
  [[-0.37, 0.415], [0.08, 0.155], [0.37, 0.415]].forEach(([a, b]) => { x.beginPath(); x.arc(cx + a * W, b * H, W * 0.048, 0, Math.PI * 2); x.fill(); });
  x.beginPath(); x.arc(cx, H * 0.71, W * 0.085, 0, Math.PI * 2); x.fill();
}
for (let n = 1; n <= 13; n++) { yellowFix('y' + n); yellowFix('b' + n); } yellowFix('joker');
function faceMat(code) {
  if (faceCache[code]) return faceCache[code];
  // taş yüzü ışıktan ve ton eşlemeden etkilenmesin: kırmızı, sarı, mavi, siyah masada da eldeki gibi net ayırt edilsin
  const m = code === 'back' ? plasticMat({ map: texL('/img/tiles/f' + code + '.jpg', true), normalMap: texL('/img/tiles/n' + code + '.png', false), normalScale: new THREE.Vector2(1.25, 1.25), roughness: 0.16, color: 0xffffff, envMapIntensity: 0.42 })
    : new THREE.MeshBasicMaterial({ map: (YEL[code] && YEL[code].canvas) ? Object.assign(new THREE.CanvasTexture(YEL[code].canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: renderer.capabilities.getMaxAnisotropy() }) : texL('/img/tiles/f' + code + '.jpg', true), color: 0xf6f3ec, toneMapped: false });
  faceCache[code] = m; return m;
}
function makeTile(code) {
  const face = faceMat(code), back = faceMat('back');
  const m = new THREE.Mesh(tileGeo, [ivory, ivory, ivory, ivory, face, back]);
  m.castShadow = true; m.receiveShadow = true; m.userData.code = code;
  return m;
}

// ---------- Istakalar ----------
const RL = 1.2; // ıstaka uzunluğu (köşeler atılan taşlara boş kalsın)
// gerçek ceviz ıstakalar gibi hafif kavisli: uçlar oyuncuya doğru kıvrılır
const BEND = 0.04;
const bendZ = (x) => BEND * Math.pow(x / (RL / 2), 2);
function bendGeo(g, x0) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + bendZ(p.getX(i) + x0)); p.needsUpdate = true; }
function myTilt() { return window.__myTilt != null ? window.__myTilt : 0.1; }
const _XA = new THREE.Vector3(1, 0, 0);
function tiltMine(v) { v.z -= 0.74; v.applyAxisAngle(_XA, -myTilt()); v.z += 0.74; return v; } /* benim ıstakam: kavisi bozmadan karşıya yatık (bükmeden önce döndürülür) */
function rackGeo(tall) {
  // kesit (z oyuncuya doğru +, y yukarı): iki katlı, arkası eğimli
  const p = new THREE.Shape();
  p.moveTo(0.095, 0); p.lineTo(0.095, 0.022); p.lineTo(0.058, 0.022); p.lineTo(0.004, 0.075);
  if (tall) { const T = window.__rkTop || 0.135, zi = -0.028 - (T - 0.075); p.lineTo(-0.028, 0.075); p.lineTo(zi, T); p.lineTo(zi - 0.02, T); p.lineTo(zi - 0.02 - 0.06 * T / 0.122, 0); p.lineTo(0.095, 0); } /* benim ıstakam: arka yüz yukarı doğru uzatıldı, üst sıradaki taşların boyunu azıcık geçer */
  else {
  p.lineTo(-0.028, 0.075); p.lineTo(-0.075, 0.122); p.lineTo(-0.095, 0.122); p.lineTo(-0.155, 0); p.lineTo(0.095, 0); }
  const g = new THREE.ExtrudeGeometry(p, { depth: RL, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, steps: 48 });
  // şekil XY'de çizildi: x=z, y=y; uzunluk z yönünde -> x eksenine çevir
  g.rotateY(-Math.PI / 2); g.translate(RL / 2, 0, 0); // kesit x -> +z (oyuncu tarafı), uzunluk x ekseninde
  if (tall) { g.rotateX(-myTilt()); /* benim ıstakam: taş rafları düz, kavis yalnızca ön dudakta */
    const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const z = pa.getZ(i), w = Math.min(1, Math.max(0, (z - 0.064) / 0.036)); pa.setZ(i, z + w * bendZ(pa.getX(i))); } pa.needsUpdate = true; }
  else bendGeo(g, 0);
  g.computeVertexNormals();
  return g;
}
const RACK_GEO = rackGeo(), RACK_GEO_TALL = rackGeo(true);
const walnutMat = new THREE.MeshStandardMaterial({ map: tex('/img/walnut_photo.jpg', [3, 1]), roughness: 0.36, metalness: 0, color: 0xd8c4b4 });
if (MASA !== 'klasik') walnutMat.color.setHex(0x7a5a48); /* kahvehane masasında ıstakalar koyu ceviz */
const panelImg = loadImg('/img/rback_photo.jpg');
const lidMat = (() => { const t = tex('/img/walnut_photo.jpg'); t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.34, metalness: 0, color: 0xd8c4b4 }); })();
let turnGlowTex = null, zoomGlowTex = null;
function namePanel(name, w = 2400, h = 220) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  panelImg.then((im) => {
    if (im) g.drawImage(im, 0, 0, w, h);
    g.font = 'italic 600 70px Georgia,"Times New Roman","Palatino Linotype",serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    // ahşaba oyulmuş yazı: koyu oyuk + alt kenarda ışık
    for (const cx of [w * 0.322, w * 0.678]) {
      g.fillStyle = 'rgba(255,214,170,.35)'; g.fillText(name, cx + 1, h * 0.36 + 2);
      g.fillStyle = 'rgba(48,22,10,.92)'; g.fillText(name, cx, h * 0.36);
    }
    t.needsUpdate = true;
  });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, color: 0xd8c4b4 });
}
const seats = []; // 0 ben (+z), 1 sağ (+x)... saat yönünün tersi: oyun sırası sağa doğru
const SEAT_ANGLES = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
// bilgisayar oyuncuları: her oyunda farklı, gerçek Türk isimleri
const TR_NAMES = ['Ahmet', 'Mehmet', 'Mustafa', 'Hasan', 'Hüseyin', 'İbrahim', 'Murat', 'Emre', 'Burak', 'Serkan', 'Kemal', 'Osman', 'Cem', 'Volkan', 'Tolga', 'Kerem', 'Selim', 'Barış', 'Onur', 'Yusuf', 'Ayşe', 'Fatma', 'Zeynep', 'Elif', 'Emine', 'Hatice', 'Merve', 'Esra', 'Derya', 'Gül', 'Selin', 'Büşra', 'Sevgi', 'Canan', 'Ebru', 'Filiz', 'Hülya', 'Pınar', 'Tuğba', 'Nur'];
const NAMES = (() => { const me = LSg('tb_name') || 'Sen', pool = TR_NAMES.filter((n) => n.toLocaleLowerCase('tr') !== me.toLocaleLowerCase('tr')); const out = [me]; while (out.length < 4) { const n = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; out.push(n); } return out; })();
for (let s = 0; s < 4; s++) {
  const g = new THREE.Group();
  g.rotation.y = SEAT_ANGLES[s];
  const rack = new THREE.Mesh(s === 0 ? RACK_GEO_TALL : RACK_GEO, walnutMat); rack.castShadow = true; rack.receiveShadow = true;
  rack.position.set(0, 0, 0.74); g.add(rack);
  // arka eğik yüze isimli oymalı panel
  /* arka eğik yüz: benim ıstakam uzatıldığı için oymalı pano yeni (yüksek) arka yüze */
  const sT = s === 0 ? (window.__rkTop || 0.135) : 0.122, sZb = s === 0 ? -0.028 - (sT - 0.075) - 0.02 : -0.095, sZf = s === 0 ? sZb - 0.06 * sT / 0.122 : -0.155;
  const sDz = sZb - sZf, slopeLen = Math.hypot(sDz, sT), nY = sDz / slopeLen, nZ = -sT / slopeLen;
  // isimli oymalı arka panel: düzlemi yerine koyup ıstakayla aynı kavise bük
  const pg = new THREE.PlaneGeometry(RL * 1.0, slopeLen * 0.96, 48, 1);
  const ang = Math.atan2(sT, sDz);
  const pm = new THREE.Matrix4().compose(new THREE.Vector3(0, sT / 2 + nY * 0.011, 0.74 + (sZb + sZf) / 2 + nZ * 0.011),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(-(Math.PI / 2 - ang), Math.PI, 0, 'YXZ')), new THREE.Vector3(1, 1, 1));
  pg.applyMatrix4(pm); if (s === 0) { pg.translate(0, 0, -0.74); pg.rotateX(-myTilt()); pg.translate(0, 0, 0.74); } else bendGeo(pg, 0); pg.computeVertexNormals();
  const panel = new THREE.Mesh(pg, namePanel(NAMES[s])); panel.receiveShadow = true;
  g.add(panel);
  // rakip ıstakalarında taşların üstünü örten oymalı siper: taşlar tepeden görünmez
  let hood = null;
  // rakip ıstakası: içi görünmesin, tepeden sade ceviz kapak (dış görünüm)
  let lid = null, thin = null;
  if (s > 0) {
    // kapak sadece taş basamaklarını örter; arka eğimli oymalı yüz hafifçe görünür kalır
    const lg = new THREE.BoxGeometry(RL + 0.006, 0.008, 0.19, 48, 1, 1);
    lg.translate(0, 0.127, 0.748); bendGeo(lg, 0); lg.computeVertexNormals();
    lid = new THREE.Mesh(lg, lidMat); lid.castShadow = true; lid.receiveShadow = true; g.add(lid); lid.visible = false; /* kapak hiçbir aşamada görünmesin (zar atışı dahil) */
    // rakip ıstakaları ince görünsün: derinliği ıstakanın ortasına göre daralt
    thin = new THREE.Group(); thin.position.z = 0.74; thin.scale.set(1, 0.9, 0.42); g.add(thin);
    [rack, panel, lid].forEach((o) => { o.position.z -= 0.74; thin.add(o); });
  }
  if (false) {
    const hg = new THREE.PlaneGeometry(RL * 1.01, 0.25, 48, 1);
    hg.rotateZ(Math.PI);
    hg.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, 0.19, 0.715), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 - 0.44, 0, 0)), new THREE.Vector3(1, 1, 1)));
    bendGeo(hg, 0); hg.computeVertexNormals();
    hood = new THREE.Mesh(hg, namePanel(NAMES[s])); hood.material.side = THREE.DoubleSide; hood.castShadow = true; hood.receiveShadow = true;
    g.add(hood);
    // siperin iki yanı: ceviz yan kapaklar
    [-1, 1].forEach((sd) => { const cap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.23), walnutMat); cap.position.set(sd * (RL / 2 + 0.002), 0.17, 0.715 + bendZ(RL / 2)); cap.scale.y = 1.5; cap.rotation.x = 0.44; cap.castShadow = true; g.add(cap); });
  }
  // sıra bu oyuncudaysa ıstakası yeşil parlasın (benim ıstakam gibi)
  let glow = null, lidOn = null;
  if (s > 0) {
    // benim büyük ıstakam gibi: ıstakanın kenarını saran net yeşil çerçeve + dışa doğru yumuşak yeşil ışık
    glow = new THREE.Group(); glow.visible = false; g.add(glow);
    const lgeo = lid.geometry.clone(); lgeo.computeBoundingBox(); const bb = lgeo.boundingBox, c = new THREE.Vector3(); bb.getCenter(c);
    const sx = (bb.max.x - bb.min.x - 0.004) / (bb.max.x - bb.min.x);
    lgeo.translate(-c.x, -c.y, -c.z); lgeo.scale(sx, 3, 1.3); lgeo.translate(c.x, c.y - 0.006, c.z - 0.042); // dış kenar ıstakanın arkasında kalır: ters U (masaya bakan kenar + iki yan)
    const rim = new THREE.Mesh(lgeo, new THREE.MeshBasicMaterial({ color: 0x3ddc7a, side: THREE.BackSide, toneMapped: false }));
    rim.position.copy(lid.position); rim.renderOrder = 1; rim.visible = false; lid.parent.add(rim); glow.userData.rim = rim;
    if (!turnGlowTex) { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = 'rgba(61,220,122,.6)'; x.shadowColor = 'rgba(61,220,122,1)'; x.shadowBlur = 80; x.beginPath(); x.roundRect(150, 100, 724, 110, 40); x.fill(); turnGlowTex = new THREE.CanvasTexture(cv); turnGlowTex.colorSpace = THREE.SRGBColorSpace; }
    const hg = new THREE.PlaneGeometry(RL * 1.28, 0.42, 48, 1); hg.rotateX(-Math.PI / 2); hg.rotateY(Math.PI); hg.translate(0, 0.003, 0.72); bendGeo(hg, 0);
    const halo = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: turnGlowTex, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }));
    halo.renderOrder = 1; // sade: sadece masaya bakan kenarda yeşil çizgi, ışık yok
  }
  scene.add(g);
  let zl = null;
  { /* sırası gelen oyuncunun ıstakası: üst kenarında kavisine paralel tek parça yeşil neon (iki yanda arka kenardan aşağı iner) + yanlarda yumuşak yeşil ışık */
    zl = new THREE.Group(); zl.visible = false; (thin || g).add(zl);
    const T = s === 0 ? (window.__rkTop || 0.135) : 0.122, zb = s === 0 ? -0.028 - (T - 0.075) - 0.02 : -0.095, zf = s === 0 ? zb - 0.06 * T / 0.122 : -0.155, Z0 = thin ? 0 : 0.74;
    const lm = new THREE.MeshBasicMaterial({ color: 0x45f28a, toneMapped: false });
    const hm = new THREE.MeshBasicMaterial({ color: 0x4dff8f, transparent: true, opacity: 0.26, depthWrite: false, toneMapped: false });
    { /* tek parça neon: sol alttan arka kenar boyunca yukarı, üst kenar boyunca (kavisli) sağa, sağ arka kenardan aşağı; köşeler yuvarlak */
      const xe = RL / 2 + 0.008, yT = s === 0 ? T + 0.007 : T + 0.009, zT = s === 0 ? zb + 0.004 : zb - 0.002 - (s === 2 ? (window.__nf != null ? window.__nf : 0.053) : 0), pts = []; /* rakipler: neon ıstaka boyunda, üst kenarda */ /* rakip: çizgi taş sırasının üstünden, ıstaka boyunca düz ve görünür */
      const P = (x, y, z) => { const v = new THREE.Vector3(x, y, Z0 + z); if (s === 0) tiltMine(v); else v.z += bendZ(Math.max(-RL / 2, Math.min(RL / 2, x))); return v; };
      for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(P(-xe, t * (yT - 0.012), zf + (zT - zf) * t * (yT - 0.012) / yT)); }
      pts.push(P(-xe + 0.004, yT - 0.003, zT)); pts.push(P(-xe + 0.012, yT, zT));
      for (let k = 1; k < 40; k++) { const x = -xe + 0.012 + (2 * xe - 0.024) * k / 40; pts.push(P(x, yT, zT)); }
      pts.push(P(xe - 0.012, yT, zT)); pts.push(P(xe - 0.004, yT - 0.003, zT));
      for (let k = 6; k >= 0; k--) { const t = k / 6; pts.push(P(xe, t * (yT - 0.012), zf + (zT - zf) * t * (yT - 0.012) / yT)); }
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 400, s === 0 ? 0.0068 : 0.013, 8, false);
      zl.add(new THREE.Mesh(tube, s === 0 ? lm : new THREE.MeshBasicMaterial({ color: 0x5cff9b, toneMapped: false })));
      if (s === 2) { /* karşı: isim etiketi neonun parçası; üst kenarı neon çizgisinin kendisi, aynı yeşil ve kalınlıkta */
        const cv = document.createElement('canvas'); cv.width = 512; cv.height = 140; const bt = new THREE.CanvasTexture(cv); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 4;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bt, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); sp.renderOrder = 6;
        const bw = window.__bw || 0.34, bh = bw * 140 / 512; sp.scale.set(bw, bh, 1); sp.position.set(0, yT * 0.9 - bh / 2 + bh * 0.075, 0.74 + zT * 0.42); /* üst çerçeve = neon çizgisi */
        g.add(sp); zl.userData.badge = sp; sp.visible = false;
        zl.userData.drawBadge = (name) => { if (zl.userData.bn === name) return; zl.userData.bn = name; const x = cv.getContext('2d'); x.clearRect(0, 0, 512, 140);
          const r = 62, lw = 22; x.beginPath(); x.roundRect(lw / 2, lw / 2, 512 - lw, 140 - lw, r);
          const gr = x.createLinearGradient(0, 0, 0, 140); gr.addColorStop(0, '#2fbf62'); gr.addColorStop(1, '#1b8a43'); x.fillStyle = gr; x.fill();
          x.lineWidth = lw; x.strokeStyle = '#5cff9b'; x.stroke();
          x.fillStyle = '#fff'; x.font = '800 76px -apple-system,Segoe UI,Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, 256, 76); bt.needsUpdate = true; }; } }
    { /* ıstakanın iki yanından dışa doğru yumuşak yeşil ışık (eski alttaki ıstakadaki gibi) */
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const x = cv.getContext('2d');
      const gh = x.createLinearGradient(0, 0, 128, 0); gh.addColorStop(0, 'rgba(61,220,122,0.85)'); gh.addColorStop(0.18, 'rgba(61,220,122,0.55)'); gh.addColorStop(0.55, 'rgba(61,220,122,0.15)'); gh.addColorStop(1, 'rgba(61,220,122,0)');
      x.fillStyle = gh; x.fillRect(0, 0, 128, 128); x.globalCompositeOperation = 'destination-in';
      const gv = x.createLinearGradient(0, 0, 0, 128); gv.addColorStop(0, 'rgba(0,0,0,0)'); gv.addColorStop(0.25, 'rgba(0,0,0,1)'); gv.addColorStop(0.8, 'rgba(0,0,0,1)'); gv.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gv; x.fillRect(0, 0, 128, 128);
      const st = new THREE.CanvasTexture(cv); st.colorSpace = THREE.SRGBColorSpace;
      if (s === 0) [-1, 1].forEach((sd) => { /* rakiplerde yan ışık yok, sadece neon */ /* sadece önden görünür (arkadan bakınca ışık yok) */
        const sm = new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false, toneMapped: false, side: THREE.FrontSide, opacity: 1 });
        const sg = new THREE.PlaneGeometry(0.13, 0.22); if (sd < 0) { const uv = sg.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setX(q, 1 - uv.getX(q)); }
        const sp = new THREE.Mesh(sg, sm); const xx = sd * (RL / 2 + 0.058); sp.position.set(xx, 0.04, Z0 - 0.02 + bendZ(sd * RL / 2)); /* ıstakanın içine taşmasın: ıstaka önünü örter */ sp.rotation.x = -0.85; sp.renderOrder = 4; zl.add(sp); }); }
  }
  seats.push({ group: g, rack, tiles: [], name: NAMES[s], panel, hood, lid, glow, lidOn, thin, zl });
}

// Raf pozisyonu: kat 0 = alt (ön), kat 1 = üst (arka). i = 0..14
const LEAN = -0.78;
function slotLocal(tier, i) {
  const x = -RL / 2 + 0.03 + i * (TW + 0.004) + TW / 2, bz = bendZ(x);
  return tier === 0 ? new THREE.Vector3(x, 0.0604 + 0.004, 0.74 + 0.034 + bz) : new THREE.Vector3(x, 0.1134 + 0.004, 0.74 - 0.043 + bz);
}
function slotWorld(seat, tier, i) {
  const v = slotLocal(tier, i);
  if (seat === 0) { v.z -= bendZ(v.x); tiltMine(v); } /* benim ıstakam: taş sıraları dümdüz */
  v.applyAxisAngle(new THREE.Vector3(0, 1, 0), SEAT_ANGLES[seat]);
  return v;
}
function slotQuat(seat) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(seat === 0 && R2.on ? -1.0 : LEAN - (seat === 0 && !R2.on ? myTilt() : 0), SEAT_ANGLES[seat], 0, 'YXZ'));
  return q;
}

// ---------- Orta: kutu, gösterge, deste ----------
// ortadaki otomatik düzenek: siyah akrilik disk + LED halka + gösterge yuvası
const hub = new THREE.Group(); scene.add(hub);
{
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 64), new THREE.MeshStandardMaterial({ color: 0x0b0f1c, roughness: 0.15, metalness: 0.3 }));
  disk.position.y = 0.006; disk.receiveShadow = true; hub.add(disk);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 12, 80), new THREE.MeshStandardMaterial({ color: 0xc8ccd6, roughness: 0.25, metalness: 0.9 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.012; hub.add(rim);
  const led = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.005, 8, 80), new THREE.MeshStandardMaterial({ color: 0x5aa0ff, emissive: 0x3d8bff, emissiveIntensity: 2.2 }));
  led.rotation.x = Math.PI / 2; led.position.y = 0.014; hub.add(led); hub.userData.led = led;
  const glow = new THREE.PointLight(0x4a90ff, 0.12, 0.5, 2); glow.position.set(0, 0.08, 0); hub.add(glow); hub.userData.glow = glow;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(TW * 1.3, 0.004, TH * 1.25), new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .9 }));
  slot.position.y = 0.013; hub.add(slot);
}
const box = hub;
// otomatik masa: kapak yukarı kalkar, altındaki boşluktan taşlar çıkar
const LIFT = 0.22;
const hole = new THREE.Mesh(new THREE.CircleGeometry(0.19, 64), new THREE.MeshBasicMaterial({ color: 0x030303 }));
hole.rotation.x = -Math.PI / 2; hole.position.y = 0.0015; scene.add(hole);
const holeRing = new THREE.Mesh(new THREE.RingGeometry(0.19, 0.205, 64), new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.9, roughness: 0.3 }));
holeRing.rotation.x = -Math.PI / 2; holeRing.position.y = 0.002; scene.add(holeRing);
const column = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 32), new THREE.MeshStandardMaterial({ color: 0xb8bec8, metalness: 0.9, roughness: 0.25 }));
column.position.y = 0; column.scale.y = 0.001; scene.add(column);
hub.userData.lift = 0;
function liftLid(up) { hub.userData.lift = up ? LIFT : 0; if (up) whir(); }
function stepLid() {
  const tgt = hub.userData.lift; hub.position.y += (tgt - hub.position.y) * 0.1;
  if (Math.abs(tgt - hub.position.y) < 0.0005) hub.position.y = tgt;
  if (hub.position.y > 0.004) hub.rotation.y += 0.025;
  const h = Math.max(0.001, hub.position.y); column.scale.y = h; column.position.y = h / 2;
}
let indicator = null;
const deck = [];
// Gerçek okeydeki gibi: taşların çoğu her oyuncunun önünde yüzü kapalı dizi (yedek),
// göstergenin hemen yanında 10'lu tek kule çekilecek taş. Bunlar bitince sistem
// oyuncuların önündeki dizilerden alıp göstergenin yanına ekler.
const DECK_X0 = 0.025, HUB_Y = 0.012, ACT_N = 10; // gösterge + kule dairenin tam ortasında
const IND_S = 1.55, ACT_S = 1.38, MID_GAP = 0.014; // gösterge ve çekim kulesi büyük
const IND_T = 0.75; /* gösterge yatık değil: oyuncuya doğru kalkık durur, net okunur */
const IND_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-IND_T, 0, 0));
const IND_POS = new THREE.Vector3(-MID_GAP - TW * IND_S / 2, HUB_Y + IND_S * (TH / 2 * Math.cos(IND_T) + TD / 2 * Math.sin(IND_T)) + 0.002, 0.03);
const finTiles = []; /* bitiren taşlar: yeni elde masadan kaldırılır */
const FIN_POS = new THREE.Vector3(IND_POS.x + 0.008, HUB_Y + TD * IND_S * 1.5 + 0.004, IND_POS.z + 0.045); // bitiren taş göstergenin önüne
const act = [], res = []; // çekilecek (gösterge yanı), yedek (oyuncuların önü)
const backQ = (ang) => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, ang, 0, 'YXZ'));
function actPos(i) {
  return new THREE.Vector3(MID_GAP + TW * ACT_S / 2, HUB_Y + TD * ACT_S / 2 + i * TD * ACT_S, 0.035); } // ortada tek 10'lu kule
// oyuncunun önünde 5'li kuleler: yan yana, bitişik, düz sıra
const resQ = (s) => backQ(SEAT_ANGLES[s]);
function recvPos(s, r) { /* dağıtılan taşlar: oyuncunun ıstakasının önünde kapalı 5'li desteler */
  const st = Math.floor(r / 5), l = r % 5, n = is101() ? 5 : 3; return new THREE.Vector3((st - (n - 1) / 2) * (TW + 0.008), TD / 2 + l * TD, s === 0 ? (window.__rz0 || 0.83) : (window.__rz || 0.815)).applyAxisAngle(Y, SEAT_ANGLES[s]); } /* ıstakanın oyuncu tarafında (arkasında) */
function resPer(nRes) { const per = [0, 0, 0, 0]; if (is101()) { per[1] = Math.ceil(nRes / 2); per[3] = nRes - per[1]; } else for (let i = 0; i < nRes; i++) per[i % 4]++; return per; } /* 101: yedekler yalnız sağ/sol yanlara — öndeki ve karşıdaki per alanlarıyla çakışmasın */
function resPos(s, k, nst, tower, cnt) {
  if (is101() && !tower) { const x = (k - ((cnt || 3) - 1) / 2) * (TW + 0.004); return new THREE.Vector3(x, TD / 2, 0.285).applyAxisAngle(Y, SEAT_ANGLES[s]); } /* 101: göstergenin dört yanında, her oyuncunun önünde sıra */
  const st = Math.floor(k / 5), l = k % 5; const x = (st - (nst - 1) / 2) * (TW + 0.003); return new THREE.Vector3(x, TD / 2 + l * TD, 0.43).applyAxisAngle(Y, SEAT_ANGLES[s]); }
function buildDeck(total = 48) {
  act.forEach((t) => scene.remove(t)); res.forEach((t) => scene.remove(t)); act.length = 0; res.length = 0; deck.length = 0;
  const nAct = Math.min(ACT_N, total), nRes = total - nAct;
  // yedekler: oyuncuların önüne eşit dağıt (her oyuncu en çok 12)
  const per = resPer(nRes);
  let n = 0;
  for (let s = 0; s < 4; s++) for (let k = 0; k < per[s]; k++) {
    const t = makeTile('back'); const target = resPos(s, k, Math.ceil(per[s] / 5), false, per[s]); const q = resQ(s);
    t.quaternion.copy(q); t.position.set(target.x, -0.14, target.z); t.visible = false; scene.add(t);
    animate(t, target, q, 600, 300 + n * 14, 0.0, n % 2 === 0 ? tap : null); res.push(t); n++; /* makineden çıkarken ses */
  }
  for (let i = 0; i < nAct; i++) {
    const t = makeTile('back'); const target = actPos(i); const q = backQ(0); t.userData.ts = ACT_S;
    t.quaternion.copy(q); t.position.set(target.x, -0.14, target.z); t.visible = false; scene.add(t);
    animate(t, target, q, 600, 300 + n * 14, 0.0, n % 2 === 0 ? tap : null); act.push(t); n++;
  }
  syncDeck();
}
function syncDeck() { deck.length = 0; res.forEach((t) => deck.push(t)); act.forEach((t) => deck.push(t)); }
function refillAct() {
  // son taş çekildi: oyuncuların önündeki dizilerden alıp göstergenin yanına diz
  const n = Math.min(ACT_N, res.length); if (!n) return;
  for (let i = 0; i < n; i++) {
    const t = res.pop(); act.push(t); t.userData.ts = ACT_S;
    animate(t, actPos(i), backQ(0), 520, 250 + i * 110, 0.12, i % 3 === 0 ? clack : null);
  }
  syncDeck(); setTimeout(() => toast('Çekilecek taşlar yenilendi'), 300);
}
function takeFromDeck() {
  const m = act.length ? act.pop() : res.pop(); if (m) m.userData.ts = 1;
  if (!act.length && res.length) setTimeout(refillAct, 650);
  syncDeck(); return m;
}

// ---------- Animasyon altyapısı ----------
const anims = [];
function animate(obj, toPos, toQuat, dur, delay, arc, onDone) {
  const st = performance.now() + delay;
  /* Telefon arkadayken ekran çizilmediği için hareketler birikiyor; dönünce hepsi aynı anda biter.
     stepAnims sırayla işler: sonra verilen hareket en son uygulanır, taş doğru yerde kalır. */
  anims.push({ obj, fromP: null, fromQ: null, toPos, toQuat, dur, start: st, arc, onDone });
}
function stepAnims(now) {
  for (let i = 0; i < anims.length; i++) { /* sırayla: sonra verilen hareket en son uygulanır */
    const a = anims[i]; if (now < a.start) continue;
    if (!a.fromP) { a.fromP = a.obj.position.clone(); a.fromQ = a.obj.quaternion.clone(); a.obj.visible = true; }
    let t = Math.min(1, (now - a.start) / a.dur); const e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    a.obj.position.lerpVectors(a.fromP, a.toPos, e); a.obj.position.y += Math.sin(Math.PI * e) * a.arc;
    a.obj.quaternion.slerpQuaternions(a.fromQ, a.toQuat, e);
    if (t >= 1) { anims.splice(i, 1); i--; a.onDone && a.onDone(); }
  }
}

// ---------- Oyun durumu ----------
const COLORS = ['r', 'b', 'k', 'y'];
const CNAME = { r: 'Kırmızı', b: 'Mavi', k: 'Siyah', y: 'Sarı' };
const G = { deck: [], ind: null, okey: null, rack: new Array(30).fill(null), bot: [[], [], [], []], disc: [[], [], [], []], turn: 0, phase: 'idle', busy: false, scores: [20, 20, 20, 20], hand: 0, mode: 'klasik' };
const NET = { on: false, id: null, my: -1, seq: 0, q: [], busy: false, dealing: false, pending: null, es: null, pid: null, snap: null, deadline: 0, warned: false };
const MODE_NAME = { klasik: 'KLASİK OKEY', renkli: 'RENKLİ OKEY', '101': 'KLASİK 101', '101k': 'KATLAMALI 101', '101h': '101 (HALK)' };
const is101 = () => G.mode === '101' || G.mode === '101k' || G.mode === '101h';
const isHalk = () => G.mode === '101h'; /* halk kuralları: açacaksan soldan al, taş bitince yerdekiler karılıp yeniden dizilir, gösterge -101 */
const RENK_KAT = { y: 2, b: 3, r: 4, k: 5 };
const Y = new THREE.Vector3(0, 1, 0);
function cnum(c) { return parseInt(c.slice(1), 10); }
function nextOf(c) { const n = cnum(c) % 13 + 1; return c[0] + n; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function fullSet() { const all = []; for (const c of COLORS) for (let n = 1; n <= 13; n++) { all.push(c + n); all.push(c + n); } all.push('joker', 'joker'); return all; }

// ---------- El kontrolü (okey = joker, sahte okey = okeyin değeri) ----------
function normalize(codes) {
  let w = 0; const t = [];
  for (const c of codes) { if (c === G.okey) w++; else if (c === 'joker') t.push(G.okey); else t.push(c); }
  t.sort((a, b) => a[0] === b[0] ? cnum(a) - cnum(b) : COLORS.indexOf(a[0]) - COLORS.indexOf(b[0]));
  return { t, w };
}
function removeOne(arr, code) { const i = arr.indexOf(code); if (i < 0) return null; const c = arr.slice(); c.splice(i, 1); return c; }
function canGroup(t, w, memo) {
  if (!t.length) return w === 0;
  const key = t.join(',') + '|' + w; if (memo[key] !== undefined) return memo[key];
  const f = t[0], rest = t.slice(1), col = f[0], n = cnum(f);
  let ok = false;
  // per: aynı sayı farklı renk (3-4)
  const others = COLORS.filter((c) => c !== col);
  const subsets = [[]];
  for (const c of others) { const len = subsets.length; for (let i = 0; i < len; i++) subsets.push(subsets[i].concat(c)); }
  for (const sub of subsets) {
    if (ok) break;
    let r = rest, good = true;
    for (const c of sub) { const nr = removeOne(r, c + n); if (!nr) { good = false; break; } r = nr; }
    if (!good) continue;
    for (let j = 0; j <= w && !ok; j++) { const size = 1 + sub.length + j; if (size >= 3 && size <= 4) ok = canGroup(r, w - j, memo); }
  }
  // seri: aynı renk ardışık (12-13-1 olur), f seride p. sırada (öncesi jokerle)
  for (let p = 0; p <= w && !ok; p++) {
    if (n - p < 1) break;
    let r = rest, used = p;
    for (let len = 1; ; len++) {
      const num = n + len; // f'den sonraki sayı
      if (len + p >= 3 && canGroup(r, w - used, memo)) { ok = true; break; }
      if (num > 14) break;
      const need = col + (num === 14 ? 1 : num);
      if (num === 14 && n - p === 1) break;
      const nr = removeOne(r, need);
      if (nr) r = nr; else if (used < w) used++; else break;
      if (num === 14) { if (len + 1 + p >= 3 && canGroup(r, w - used, memo)) { ok = true; } break; }
    }
  }
  // 1, seri sonunda 13'ten sonra gelebilir (…12-13-1)
  if (!ok && n === 1) {
    let r = rest, used = 0;
    for (let st = 13; st >= 2 && !ok; st--) {
      const nr = removeOne(r, col + st);
      if (nr) r = nr; else if (used < w) used++; else break;
      if (14 - st + 1 >= 3 && canGroup(r, w - used, memo)) ok = true;
    }
  }
  memo[key] = ok; return ok;
}
function isWinning(codes) {
  if (codes.length !== 14) return null;
  const { t, w } = normalize(codes);
  // çift
  const cnt = {}; t.forEach((c) => cnt[c] = (cnt[c] || 0) + 1);
  let pairs = 0, singles = 0; Object.keys(cnt).forEach((k) => { pairs += Math.floor(cnt[k] / 2); singles += cnt[k] % 2; });
  if (singles <= w && pairs + singles + Math.floor((w - singles) / 2) >= 7 && (w - singles) % 2 === 0) return 'cift';
  if (canGroup(t, w, {})) return 'normal';
  return null;
}
function findFinish(codes15) {
  // en iyi bitiş: önce okey atarak, sonra normal
  let best = null;
  for (let i = 0; i < codes15.length; i++) {
    const rest = codes15.slice(); const d = rest.splice(i, 1)[0];
    const r = isWinning(rest);
    if (r) { const score = (d === G.okey ? 2 : 0) + (r === 'cift' ? 1 : 0); if (!best || score > best.score) best = { idx: i, type: r, okeyDiscard: d === G.okey, score }; }
  }
  return best;
}
// ---------- Bilgisayar zekâsı ----------
function usefulness(code, hand) {
  if (code === G.okey) return 99;
  const c = code === 'joker' ? G.okey : code; let u = 0;
  const col = c[0], n = cnum(c);
  for (const h of hand) {
    if (h === code) { u += 1.5; continue; }
    const x = h === 'joker' ? G.okey : h; if (x === G.okey && h !== 'joker') continue;
    if (x[0] === col) { const d = Math.abs(cnum(x) - n); if (d === 1 || d === 12) u += 2; else if (d === 2 || d === 11) u += 1; }
    else if (cnum(x) === n) u += 1.8;
  }
  return u;
}
/* bilgisayar zorluğu: kolay · orta · zor (bilgisayara karşı oynarken seçilir) */
function botLevel() { return G.level || 'orta'; }
function botChooseDiscard(hand, s, avoid) { /* avoid: yerden yeni aldığı taş — aldığı taşı (ya da eşini) hemen geri atmaz */
  const lv = botLevel(), noise = lv === 'kolay' ? 2.6 : lv === 'zor' ? 0 : .3;
  if (lv === 'kolay' && Math.random() < 0.25) { const ok = hand.map((c, i) => i).filter((i) => hand[i] !== G.okey && hand[i] !== avoid); return ok[Math.floor(Math.random() * ok.length)] || 0; } /* kolay: arada rastgele atar */
  const nx = s != null ? (s + 1) % 4 : -1, want = (G.took && nx >= 0 && G.took[nx]) || [];
  const skip = (c) => avoid && c === avoid && hand.some((x) => x !== avoid);
  let bi = 0, bu = 1e9; hand.forEach((c, i) => { if (skip(c)) return; let u = usefulness(c, hand.filter((_, j) => j !== i)) + Math.random() * noise;
    if (lv === 'zor' && want.length) u += usefulness(c, want) * 0.6; /* zor: sağındakinin işine yarayacak taşı vermez */
    if (u < bu) { bu = u; bi = i; } }); return bi; }

// ---------- Görsel konumlar ----------
const DISC_SCALE = 1.5; // atılan taşlar gösterge boyunda, düz
function discPos(s, k) {
  // her oyuncunun sağında, ıstakaların iç tarafında çuhanın köşesi: herkes görebilsin
  const c = typeof is101 === 'function' && is101(); // 101'de yanlara: açılan perlerle çakışmasın, ıstakanın altında kalmasın
  const v = new THREE.Vector3(c ? (window.__d1x || 0.46) : (window.__dx || 0.44), TD * DISC_SCALE / 2 + k * 0.003, c ? (window.__d1z || 0.46) : (window.__dz || 0.44)).applyAxisAngle(Y, SEAT_ANGLES[s]); /* atılan taşlar köşede: yedek kulelerden uzak, tam görünür */
  v.x += (Math.random() - .5) * .012; v.z += (Math.random() - .5) * .012; return v;
}
/* karşı taraftaki iki rakibin (üst köşeler) attığı taşlar büyük durur; önceki taşlar düz üst üste yatar,
   en son atılan taş onların üstüne yaslanır (masadan ayrılmaz). Sağımdaki/solumdaki köşeler eski düzende kalır. 101'de eski düzen. */
const DISC_UZAK = 2.1, _uq = new THREE.Quaternion(), _ue = new THREE.Euler(), _up = new THREE.Vector3();
const uzakKose = (s) => (s === 1 || s === 2) && !(typeof is101 === 'function' && is101());
function uzakDuzen() {
  if (!G.disc) return; let busy = null;
  for (const s of [1, 2]) {
    const d = G.disc[s]; if (!d || !d.length || !uzakKose(s)) continue;
    if (!busy) busy = new Set(anims.map((a) => a.obj));
    const base = new THREE.Vector3(0.42, 0, 0.42).applyAxisAngle(Y, SEAT_ANGLES[s]), sc = DISC_UZAK, n = d.length, L = TH * sc, tk = TD * sc * 0.6;
    for (let i = 0; i < n; i++) {
      const m = d[i]; if (!m || busy.has(m) || !m.userData.ts || m.userData.ts < DISC_SCALE - 0.01) continue;
      m.userData.ts = sc; if (m.userData.dj == null) m.userData.dj = (Math.random() - .5) * .25;
      let a = 0, y = TD * sc / 2 + Math.min(i, 4) * tk, z = base.z;
      if (i === n - 1 && n > 1) { /* en son atılan: yığının üstünde, ön kenarı yığına basarak hafif öne eğik durur (içine gömülmez, yığın büyüse de sayı tam görünür) */
        a = 0.32; const ust = TD * sc / 2 + Math.min(n - 2, 4) * tk + TD * sc / 2; y = ust + sc * (TD / 2 * Math.cos(a) + TH / 2 * Math.sin(a)) + 0.002; z = base.z + 0.01; }
      _up.set(base.x, y, z); m.position.lerp(_up, 0.25);
      _uq.setFromEuler(_ue.set(-Math.PI / 2 + a, 0, m.userData.dj, 'YXZ')); m.quaternion.slerp(_uq, 0.25);
    }
  }
}
const faceUpQ = (s) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, SEAT_ANGLES[s] * 0, (Math.random() - .5) * .25, 'YXZ'));
const myTiles = new Array(30).fill(null);
function slotOf(i) {
  // dikeyde el ıstakası 3x10: masadaki ıstaka da aynı diziliş görünsün (1. sıra üst, 2. sıra alt, 3. sıra sağ uçlara)
  if (typeof R2 !== 'undefined' && R2.on && R2.cols < 15) { const n = R2.cols, r = Math.floor(i / n), c = i % n; if (r === 0) return [1, c]; if (r === 1) return [0, c]; const rem = i - 2 * n, half = 15 - n; return rem < half ? [1, n + rem] : [0, n + rem - half]; }
  return i < 15 ? [1, i] : [0, i - 15];
}
function flipOkey(m) { /* okey taşını ters çevir / geri çevir (rakipler görmesin diye) */
  if (!m || m.userData.code !== G.okey || G.indOpen === false || NET.watch) return false;
  m.userData.flip = !m.userData.flip; m.userData.sel = false; clack(); try { navigator.vibrate && navigator.vibrate(18); } catch (x) {}
  if (m.userData.slot != null) { const [tier, idx] = slotOf(m.userData.slot); animate(m, slotWorld(0, tier, idx), slotQuat(0), 160, 0, 0.02); }
  R2.sig = ''; return true;
}
function makeRoom(t) { /* t yuvası doluysa aynı sıradaki taşları en yakın boşluğa doğru kaydır (önce sağa, olmazsa sola) */
  if (!myTiles[t]) return true; const cols = R2.on ? R2.cols : 15, b = Math.floor(t / cols) * cols, e = Math.min(30, b + cols) - 1;
  let j = -1; for (let k = t + 1; k <= e; k++) if (!myTiles[k]) { j = k; break; }
  if (j >= 0) { for (let k = j; k > t; k--) { myTiles[k] = myTiles[k - 1]; placeMine(k, myTiles[k], 200, 0, 0.01); } myTiles[t] = null; return true; }
  for (let k = t - 1; k >= b; k--) if (!myTiles[k]) { j = k; break; }
  if (j >= 0) { for (let k = j; k < t; k++) { myTiles[k] = myTiles[k + 1]; placeMine(k, myTiles[k], 200, 0, 0.01); } myTiles[t] = null; return true; }
  return false;
}
function placeMine(i, mesh, dur = 300, delay = 0, arc = 0.05) {
  const [tier, idx] = slotOf(i); const p = slotWorld(0, tier, idx);
  mesh.userData.slot = i; mesh.userData.sel = false;
  animate(mesh, p, slotQuat(0), dur, delay, arc);
}
function myCodes() { return myTiles.filter(Boolean).map((m) => m.userData.code); }
function firstFree() { for (let i = 0; i < 30; i++) if (!myTiles[i]) return i; return -1; }
function arrange(order) {
  const meshes = myTiles.filter(Boolean); myTiles.fill(null);
  const pool = meshes.slice();
  order.forEach((code, i) => { const k = pool.findIndex((m) => m.userData.code === code); const m = pool.splice(k, 1)[0]; const slot = i < 15 ? i : i; myTiles[slot] = m; placeMine(slot, m, 380, i * 22, 0.06); });
  setTimeout(clack, 220);
}
// grupları ıstakaya diz: grup sıra sonuna sığmazsa alt sıraya geçer, gruplar arasında bir boşluk
function packGroups(groups) {
  const cols = R2.on ? R2.cols : 15, total = 30, out = []; let pos = 0;
  const left = () => cols - (pos % cols);
  groups.filter((g) => g.length).forEach((g) => {
    if (pos % cols !== 0) { if (left() >= g.length + 1) { out.push(null); pos++; } else { while (pos % cols !== 0) { out.push(null); pos++; } } }
    if (pos + g.length > total) pos = Math.max(0, total - g.length);
    g.forEach((c) => { out.push(c); pos++; });
  });
  return out;
}
function orderRunCodes(tiles) {
  const info = R101.meldInfo(tiles, G.okey); if (!info || info.type !== 'run') return tiles;
  const wild = tiles.filter((c) => R101.isWild(c, G.okey)), byN = {};
  tiles.filter((c) => !R101.isWild(c, G.okey)).forEach((c) => { byN[parseInt(R101.norm(c, G.okey).slice(1), 10)] = c; });
  const o = []; for (let v = info.start; v < info.start + info.len; v++) o.push(byN[v] || wild.pop()); return o;
}
const rmOnce = (arr, take) => { const o = arr.slice(); take.forEach((c) => { const i = o.indexOf(c); if (i >= 0) o.splice(i, 1); }); return o; }; /* aynı taştan iki tane varsa yalnızca birini çıkar */
function sortSeri(h) { /* hiçbir taş kaybolmasın: eksik kalan olursa boş yuvalara koy */
  const out = sortSeri0(h), have = out.filter(Boolean), miss = rmOnce(h, have);
  miss.forEach((c) => { const i = out.indexOf(null); if (i >= 0) out[i] = c; else out.push(c); });
  /* ıskarta (hiçbir seriye/pere girmeyen tek taşlar) ıstakanın sağ tarafında dursun */
  const cols = R2.on ? R2.cols : 15, n = out.length, rowOf = (i) => Math.floor(i / cols);
  const lone = (i) => out[i] && out[i] !== G.okey && (i % cols === 0 || !out[i - 1]) && ((i + 1) % cols === 0 || i + 1 >= n || !out[i + 1]);
  const junk = []; for (let i = 0; i < n; i++) if (lone(i)) junk.push(i);
  if (!junk.length) return out;
  const key = (c) => COLORS.indexOf(R101.norm(c, G.okey)[0]) * 20 + parseInt(R101.norm(c, G.okey).slice(1), 10);
  const codes = junk.map((i) => out[i]).sort((a, b) => key(a) - key(b)); junk.forEach((i) => { out[i] = null; });
  return junkRight(out, codes);
}
/* ıskarta taşlar: ıstakanın en sağında, aralıksız tek blok (soldaki gruptan bir boşlukla ayrı) */
function junkRight(out, codes) {
  const cols = R2.on ? R2.cols : 15, n = out.length; codes = codes.slice();
  const free = (i) => i >= 0 && i < n && !out[i];
  for (let r = Math.floor((n - 1) / cols); r >= 0 && codes.length; r--) {
    const e = Math.min(n - 1, r * cols + cols - 1); let k = e; while (k >= r * cols && free(k)) k--;
    const start = k >= r * cols ? k + 2 : r * cols; const room = e - start + 1; if (room <= 0) continue;
    const take = codes.splice(Math.max(0, codes.length - room), room); /* en büyükler alt sıranın en sağına */
    take.forEach((c, j) => { out[e - take.length + 1 + j] = c; });
  }
  codes.forEach((c) => { const i = out.indexOf(null); if (i >= 0) out[i] = c; else out.push(c); });
  return out;
}
function seenCounts() { /* masada herkesin gördüğü taşlar: gösterge, atılan taşlar, açılan perler */ if (window.__seen) return window.__seen;
  const m = {}, add = (c) => { if (!c || c === 'back' || c === 'J') return; const k = R101.norm(c, G.okey); if (k && k !== 'J') m[k] = (m[k] || 0) + 1; };
  try { if (G.indOpen && G.ind) add(G.ind); G.disc.forEach((d) => d.forEach((t) => add(t.userData.code))); if (typeof O !== 'undefined') O.melds.forEach((g) => (g.tiles || []).forEach(add)); } catch (e) {}
  return m; }
function sortSeri0(h) {
  let res; try { res = R101.bestMelds(h, G.okey, { klasik: true, preferRun: true, seen: seenCounts() }); } catch (e) { res = { melds: [], rest: h.slice() }; }
  const groups = res.melds.map(orderRunCodes);
  const key = (c) => c === G.okey ? 999 : COLORS.indexOf(R101.norm(c, G.okey)[0]) * 20 + parseInt(R101.norm(c, G.okey).slice(1), 10);
  const rest = (res.rest || []).slice().sort((a, b) => key(a) - key(b));
  if (!is101()) { /* klasik okeyde 12-13-1 seridir: 1'i 13'ün arkasına bağla */
    const nn = (c) => parseInt(R101.norm(c, G.okey).slice(1), 10), cl = (c) => R101.norm(c, G.okey)[0];
    for (const col of COLORS) {
      const i1 = rest.findIndex((c) => c !== G.okey && cl(c) === col && nn(c) === 1); if (i1 < 0) continue;
      const g = groups.find((g) => { const last = g[g.length - 1]; return g.length >= 3 && last !== G.okey && cl(last) === col && nn(last) === 13 && g.every((c) => c === G.okey || cl(c) === col); });
      if (g) { g.push(rest.splice(i1, 1)[0]); continue; }
      const i12 = rest.findIndex((c) => c !== G.okey && cl(c) === col && nn(c) === 12), i13 = rest.findIndex((c) => c !== G.okey && cl(c) === col && nn(c) === 13);
      if (i12 >= 0 && i13 >= 0) { const t = [rest[i12], rest[i13], rest[i1]]; t.forEach((c) => rest.splice(rest.indexOf(c), 1)); groups.push(t); }
    }
  }
  // kalanlar (pere girmeyenler): renk renk; aynı rengin ardışık olmayanları (4-5 | 8-9) yer yettikçe ayrı gruplara bölünür — seri sanılmasın
  const byC = {}; rest.forEach((c) => { const g = c === G.okey ? 'J' : R101.norm(c, G.okey)[0]; (byC[g] = byC[g] || []).push(c); });
  const num = (c) => parseInt(R101.norm(c, G.okey).slice(1), 10);
  /* aday gruplar: aynı renk ardışık (4-5), aynı sayı farklı renk (3 siyah + 3 sarı), aynı renk bir boşluklu (4-6); geri kalanlar renk renk */
  let pool = rest.filter((c) => c !== G.okey); const cands = [];
  const chains = (maxD) => { COLORS.forEach((col) => { const t = pool.filter((c) => R101.norm(c, G.okey)[0] === col).sort((a, b) => num(a) - num(b)); let cur = [];
    const flush = () => { if (cur.length >= 2) { cands.push(cur); pool = rmOnce(pool, cur); } cur = []; };
    t.forEach((c) => { if (cur.length) { const d = num(c) - num(cur[cur.length - 1]); if (d === 0) return; if (d > maxD) flush(); } cur.push(c); }); flush(); }); };
  chains(1);
  { const byN = {}; pool.forEach((c) => { (byN[num(c)] = byN[num(c)] || []).push(c); });
    Object.keys(byN).sort((a, b) => a - b).forEach((n) => { const seen = {}, g = []; byN[n].forEach((c) => { const col = R101.norm(c, G.okey)[0]; if (!seen[col]) { seen[col] = 1; g.push(c); } }); if (g.length >= 2) { g.sort((a, b) => COLORS.indexOf(R101.norm(a, G.okey)[0]) - COLORS.indexOf(R101.norm(b, G.okey)[0])); cands.push(g); pool = rmOnce(pool, g); } }); }
  chains(2);
  const byC2 = {}; pool.sort((a, b) => key(a) - key(b)).forEach((c) => { const g = R101.norm(c, G.okey)[0]; (byC2[g] = byC2[g] || []).push(c); });
  let lefts = cands.concat(COLORS.filter((g) => byC2[g]).map((g) => byC2[g])); if (byC.J) lefts.push(byC.J);
  { /* seri adayı olmayan tek taşlar ayrı dursun (seri sanılmasın); sığmazsa renk renk */
    const singles = cands.concat([].concat(...COLORS.filter((g) => byC2[g]).map((g) => byC2[g].map((c) => [c])))); if (byC.J) singles.push(byC.J);
    const cols0 = R2.on ? R2.cols : 15, need = groups.concat(singles).reduce((a, g) => a + g.length + 1, 0);
    if (need <= 30 + Math.ceil(30 / cols0)) lefts = singles; }
  const cols = R2.on ? R2.cols : 15, rows = Math.ceil(30 / cols), cap = (r) => Math.min(cols, 30 - r * cols);
  const fit = (gs) => { // ilk boş yere yerleştir (sırayı koruyarak, satırdaki boşlukları doldurarak)
    const used = new Array(rows).fill(0), slot = []; for (let r = 0; r < rows; r++) slot.push([]);
    for (const g of gs) { let ok = false;
      for (let r = 0; r < rows; r++) { const need = g.length + (used[r] ? 1 : 0); if (used[r] + need <= cap(r)) { if (used[r]) slot[r].push(null); g.forEach((c) => slot[r].push(c)); used[r] += need; ok = true; break; } }
      if (!ok) return null; }
    const out = []; for (let r = 0; r < rows; r++) { for (let k = 0; k < cap(r); k++) out.push(slot[r][k] === undefined ? null : slot[r][k]); }
    return out; };
  let best = fit(groups.concat(lefts));
  if (best) { // seriye benzeyen yerlerden (fark 2-3) başlayarak böl
    const cand = []; lefts.forEach((g, gi) => { for (let i = 1; i < g.length; i++) { if (g[i] === G.okey || g[i - 1] === G.okey) continue; const d = num(g[i]) - num(g[i - 1]); if (d >= 2 && d <= 3) cand.push({ c: g[i], d }); /* yalnızca seriye benzeyen boşluklar (5-8 gibi) */ } });
    cand.sort((x, y) => x.d - y.d);
    for (const k of cand) { const trial = []; lefts.forEach((g) => { const i = g.indexOf(k.c); if (i > 0) { trial.push(g.slice(0, i), g.slice(i)); } else trial.push(g); });
      const o = fit(groups.concat(trial)); if (o) { lefts = trial; best = o; } }
    return best;
  }
  /* sığmadı (101'de 22 taş): gruplar soldan, aralarına boşluk koyabildiğimiz kadar; ıskarta en sağda aralıksız */
  const junk0 = [].concat(...COLORS.filter((g) => byC2[g]).map((g) => byC2[g]));
  return packRack(groups.concat(cands, byC.J ? [byC.J] : []), junk0);
}
function packRack(groups, junk) {
  const cols = R2.on ? R2.cols : 15, total = 30, rows = Math.ceil(total / cols), out = new Array(total).fill(null);
  const tiles = groups.reduce((a, g) => a + g.length, 0) + junk.length; let slack = Math.max(0, total - tiles);
  const reserve = junk.length && slack > 0 ? 1 : 0; let r = 0, c = 0;
  for (const g of groups.filter((x) => x && x.length)) {
    if (c > 0) {
      if (c + g.length > cols) { const waste = cols - c; if (r + 1 < rows && slack - reserve >= waste) { slack -= waste; r++; c = 0; } } /* grup bölünmesin: alt sıraya geç */
      else if (slack - reserve > 0 && c + 1 + g.length <= cols) { c++; slack--; } /* gruplar arasında bir boşluk */
    }
    for (const x of g) { if (c >= cols) { r++; c = 0; } if (r >= rows) break; out[r * cols + c] = x; c++; }
  }
  let i = total - 1; for (let k = junk.length - 1; k >= 0; k--) { while (i >= 0 && out[i]) i--; if (i < 0) { const f = out.indexOf(null); if (f >= 0) out[f] = junk[k]; continue; } out[i] = junk[k]; i--; }
  return out;
}
function sortCift(h) {
  const cnt = {}; h.forEach((x) => cnt[x] = (cnt[x] || 0) + 1);
  const pairs = [], singles = [];
  Object.keys(cnt).sort().forEach((k) => { let n = cnt[k]; while (n >= 2) { pairs.push([k, k]); n -= 2; } if (n) singles.push(k); });
  // tek kalanları okeyle çift yap
  const wild = singles.filter((c) => c === G.okey); let others = singles.filter((c) => c !== G.okey);
  wild.forEach((w) => { if (others.length) pairs.push([others.shift(), w]); else others.push(w); });
  const key = (c) => c === G.okey ? 999 : COLORS.indexOf(R101.norm(c, G.okey)[0]) * 20 + parseInt(R101.norm(c, G.okey).slice(1), 10);
  return packRack(pairs, others.sort((a, b) => key(a) - key(b))); /* çiftler soldan; çift olmayanlar sağda, aralıksız */
}
function applyOrder(order) {
  const meshes = myTiles.filter(Boolean); myTiles.fill(null);
  const pool = meshes.slice(); let slot = 0;
  order.forEach((code) => { if (code === null) { slot++; return; } const k = pool.findIndex((m) => m.userData.code === code); if (k < 0) return; const m = pool.splice(k, 1)[0]; let s = slot; if (s >= 30 || myTiles[s]) s = firstFree(); if (s < 0) { pool.push(m); return; } myTiles[s] = m; placeMine(s, m, 380, s * 18, 0.06); slot++; }); /* ıstaka taşarsa boş yere koy; dolu yuvanın üstüne yazıp taşı 'hayalet' (oynatılamaz) bırakma */
  pool.forEach((m) => { const f = firstFree(); myTiles[f] = m; placeMine(f, m); });
  setTimeout(clack, 220);
}
function firstFreeIn() { return firstFree(); }

// =================== 101 OKEY (bilgisayara karşı) ===================
// El açma: per/seri toplamı en az 101 (katlamalıda bir önce açandan fazla) ya da 5 çift (katlamalıda öncekinden fazla çift)
// Açtıktan sonra masadaki perlere taş işlenir. Eli bitiren -101; açamayan 202; açanların elinde kalan toplanır (çift açan ×2)
const O = { opened: [false, false, false, false], pair: [false, false, false, false], openVal: [0, 0, 0, 0], openTurn: [-1, -1, -1, -1], melds: [], maxOpen: 0, maxPair: 0, turnNo: 0 };
function reset101() {
  O.melds.forEach((m) => m.meshes.forEach((t) => scene.remove(t))); (O.chips || []).forEach((c) => scene.remove(c)); O.chips = [];
  Object.assign(O, { reshuf: 0, mustOpen: false, opened: [false, false, false, false], pair: [false, false, false, false], openVal: [0, 0, 0, 0], openTurn: [-1, -1, -1, -1], melds: [], maxOpen: 0, maxPair: 0, turnNo: 0, last: -1 });
}
const thr101 = () => G.mode === '101k' ? Math.max(101, O.maxOpen + 1) : 101;
const pthr101 = () => G.mode === '101k' ? Math.max(5, O.maxPair + 1) : 5;
// grubun taşlarını okunur sıraya koy (seri: küçükten büyüğe, okeyler boşluklara)
function orderMeld(m) {
  const info = R101.meldInfo(m.tiles, G.okey); if (!info || info.type !== 'run') return;
  const wild = m.tiles.filter((c) => R101.isWild(c, G.okey)), real = m.tiles.filter((c) => !R101.isWild(c, G.okey));
  const byN = {}; real.forEach((c) => { byN[parseInt(R101.norm(c, G.okey).slice(1), 10)] = c; });
  const out = []; for (let v = info.start; v < info.start + info.len; v++) out.push(byN[v] || wild.pop());
  const meshes = out.map((c) => { const i = m.meshes.findIndex((t) => t.userData.code === c && !t.userData._u); const t = m.meshes[i]; t.userData._u = 1; return t; });
  meshes.forEach((t) => delete t.userData._u); m.tiles = out; m.meshes = meshes;
}
const MS = 0.82;
// 101 Plus gibi: herkesin açtığı perler masanın ortasında aynı yerde, hepsi düz (okunur) durur
// seriler: göstergenin üstündeki ve altındaki geniş alan; çiftler: göstergenin sağı ve solu
const chipTex = {};
function chipMesh(txt, me) {
  const key = txt + (me ? '1' : '0');
  if (!chipTex[key]) { const c = document.createElement('canvas'); c.width = 400; c.height = 96; const g = c.getContext('2d');
    g.fillStyle = me ? 'rgba(20,110,60,.92)' : 'rgba(30,20,10,.85)'; if (g.roundRect) { g.beginPath(); g.roundRect(2, 2, 396, 92, 22); g.fill(); } else g.fillRect(0, 0, 400, 96);
    g.fillStyle = me ? '#c9ffd9' : '#ffe7a8'; g.font = '900 46px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let t = txt; while (g.measureText(t).width > 380 && t.length > 3) t = t.slice(0, -2) + '…'; g.fillText(t, 200, 50);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; chipTex[key] = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false }); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.24), chipTex[key]); m.rotation.x = -Math.PI / 2; m.renderOrder = 2; return m;
}
function layout101() {
  (O.chips || []).forEach((c) => scene.remove(c)); O.chips = [];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const order = [0, 1, 2, 3].filter((v) => O.opened[v] || O.melds.some((m) => m.owner === v)).sort((a, b) => (O.openTurn[a] - O.openTurn[b]) || (a - b));
  const nm = (v) => (v === 0 ? 'Sen' : NAMES[v]) + (O.opened[v] ? ' · ' + (O.pair[v] ? O.openVal[v] + ' çift' : O.openVal[v]) : '');
  const place = (type, areas, kimler) => { // areas: [{x0,x1,z0,z1}] sırayla doldurulur; kimler: bu alana yerleşecek oyuncular
    const bands = order.filter((v) => !kimler || kimler.includes(v)).map((v) => ({ v, gs: O.melds.filter((m) => m.owner === v && (type === 'hepsi' || (m.type === 'pair') === (type === 'pair'))) })).filter((b) => b.gs.length);
    if (!bands.length) return;
    for (let S = 0.8; S > 0.3; S *= 0.9) {
      const F = () => (areas[ai] && areas[ai].k) || 1; /* uzak alanda (karşı taraf) perler büyük: perspektifte küçülmesin, okunsun ve üstüne taş bırakmak kolay olsun */
      let step = TW * S + 0.002, rowH = TH * S + 0.012, chipW = 0.3 * S; const out = []; let ai = 0, z = null, x = 0, ok = true;
      const olc = () => { const f = F(); step = (TW * S + 0.002) * f; rowH = (TH * S + 0.012) * f; chipW = 0.3 * S * f; };
      const nextRow = () => { for (;;) { const a = areas[ai]; if (!a) return false; olc(); if (z === null) z = a.z0 + rowH / 2; else z += rowH; if (z + rowH / 2 <= a.z1 + 1e-6) { x = a.x0; return true; } ai++; z = null; } };
      for (const b of bands) {
        if (!nextRow()) { ok = false; break; }
        out.push({ chip: b.v, x: x + chipW / 2, z, w: chipW - 0.012, h: rowH * 0.8 }); x += chipW;
        for (const m of b.gs) { let gw = m.tiles.length * step; if (x + gw > areas[ai].x1) { if (!nextRow()) { ok = false; break; } x = areas[ai].x0 + chipW; gw = m.tiles.length * step; } out.push({ m, x, z, st: step, sc: S * F() }); x += gw + 0.018; }
        if (!ok) break;
      }
      if (!ok && S * 0.9 > 0.3) continue;
      for (const it of out) {
        if (it.m) { it.m.meshes.forEach((t, k) => { const p = new THREE.Vector3(it.x + k * it.st + it.st / 2, 0.004 + TD * it.sc / 2, it.z); t.userData.ts = it.sc; animate(t, p, q, 380, 0, 0.08); }); it.m.center = new THREE.Vector3(it.x + it.m.tiles.length * it.st / 2, 0.01, it.z); }
        else { const c = chipMesh(nm(it.chip), it.chip === 0); c.scale.set(it.w, Math.min(it.w, it.h / 0.24), 1); c.position.set(it.x, 0.006, it.z); scene.add(c); O.chips.push(c); }
      }
      return;
    }
  };
  /* seriler ve çiftler aynı geniş alanlarda, açanın adıyla aynı satırda: önce bize yakın alan, sonra karşı taraf (büyütülmüş).
     Eskiden çiftler ortadaki göstergenin yanındaki dar şeride sıkışıp küçülüyor, desteyle üst üste biniyordu. */
  /* herkesin açtığı kendi tarafına yakın dursun, kimin açtığı belli olsun: sen ve sağındaki önde, karşındaki ve solundaki karşı tarafta (büyütülmüş) */
  place('hepsi', [{ x0: -0.37, x1: 0.37, z0: 0.22, z1: 0.5 }], [0, 1]); /* köşeler atılan taşlara kalsın */
  place('hepsi', [{ x0: -0.37, x1: 0.37, z0: -0.56, z1: -0.22, k: 1.35 }], [2, 3]);
}
function canIsle(mesh, cx, cy) { /* perin üstüne bırakılan taş ancak açmışsan ve o pere gidiyorsa işlenir; yoksa normal atılır */
  if (!O.opened[0]) return -1; const mi = meldAt(cx, cy, 70); if (mi < 0) return -1; const c = mesh.userData.code;
  return R101.swapIndex(O.melds[mi], c, G.okey) >= 0 || R101.canAdd(O.melds[mi], c, G.okey) ? mi : -1; }
function meldAt(cx, cy, lim) { // ekranda bırakılan noktaya en yakın masa grubu
  const r = canvas.getBoundingClientRect(); let best = -1, bd = 1e9;
  O.melds.forEach((m, i) => { m.meshes.forEach((t) => { const p = screenOf(t.position); const d = Math.hypot(cx - r.left - p.x, cy - r.top - p.y); if (d < bd) { bd = d; best = i; } }); });
  return bd < (lim || 48) ? best : -1;
}
function layMelds(s, groups, type, fromMeshes) { // fromMeshes(code) -> mesh (elden çıkarılan)
  if (!O._extra) O.last = s; // en son açan (sonradan açılan perler sayılmaz)
  groups.forEach((g) => { const m = { owner: s, type, tiles: g.slice(), meshes: g.map((c) => fromMeshes(c)) }; orderMeld(m); O.melds.push(m); });
  layout101(); setTimeout(clack, 300);
}
function myMeshFor(code) { const i = myTiles.findIndex((t) => t && t.userData.code === code); const t = myTiles[i]; myTiles[i] = null; t.userData.r2d = false; t.visible = true; return t; }
function extraMelds(s, hand) { // elini açmış oyuncunun sonradan açabileceği yeni perler (alt sınır yok, elde en az 1 taş kalır)
  if (O.pair[s]) { const pr = pairsLeave1(hand); return pr.pairs.length && pr.rest.length >= 1 ? { type: 'pair', groups: pr.pairs } : null; }
  const b = R101.bestMeldsLeave1(hand, G.okey); return b.melds.length && b.rest.length >= 1 ? { type: 'meld', groups: b.melds } : null;
}
function open101Me() {
  if (G.turn !== 0 || G.phase !== 'discard' || G.busy) return;
  if (O.opened[0]) { // sonradan yeni per aç
    if (NET.on) { netPost('open', {}); return; }
    const x = extraMelds(0, myCodes()); if (!x) { toast(O.pair[0] ? 'Çiftten açtın: sonradan yalnız çift açabilirsin\n(aynı renk, aynı sayı). Seri ya da üçlü açamazsın,\nmasadaki perlere taş işleyebilirsin.' : 'Açılacak yeni per yok'); return; }
    O._extra = true; layMelds(0, x.groups, x.type, myMeshFor); O._extra = false; toast('🃏 ' + x.groups.length + ' yeni ' + (x.type === 'pair' ? 'çift' : 'per') + ' açtın'); turnUI(); return;
  }
  if (NET.on) { netPost('open', {}); return; }
  const hand = myCodes(), thr = thr101(), pthr = pthr101();
  const b = R101.bestMeldsLeave1(hand, G.okey), pr = pairsLeave1(hand);
  if (b.value >= thr && b.rest.length >= 1) {
    O.opened[0] = true; O.openVal[0] = b.value; O.openTurn[0] = O.turnNo; O.maxOpen = Math.max(O.maxOpen, b.value);
    layMelds(0, b.melds, 'meld', myMeshFor); toast('🃏 Elini ' + b.value + ' ile açtın!'); turnUI(); return;
  }
  if (pr.count >= pthr && pr.rest.length >= 1) {
    O.opened[0] = true; O.pair[0] = true; O.openVal[0] = pr.count; O.openTurn[0] = O.turnNo; O.maxPair = Math.max(O.maxPair, pr.count);
    layMelds(0, pr.pairs, 'pair', myMeshFor); toast('🃏 ' + pr.count + ' çiftle açtın!'); turnUI(); return;
  }
  const hi = [0, 1, 2, 3].filter((v) => O.opened[v] && !O.pair[v]).sort((x, y) => O.openVal[y] - O.openVal[x])[0], hp = [0, 1, 2, 3].filter((v) => O.opened[v] && O.pair[v]).sort((x, y) => O.openVal[y] - O.openVal[x])[0];
  const enY = (hi != null ? '\nEn yüksek açılış: ' + (hi === 0 ? 'Sen' : NAMES[hi]) + ' · ' + O.openVal[hi] : '') + (hp != null ? '\nEn çok çift: ' + (hp === 0 ? 'Sen' : NAMES[hp]) + ' · ' + O.openVal[hp] + ' çift' : '');
  toast('Henüz açamıyorsun — elin ' + b.value + ' (gereken ' + thr + ') · çift ' + pr.count + ' (gereken ' + pthr + ')' + enY);
}
function isleMe(mesh, mi) {
  const m = O.melds[mi];
  if (G.turn !== 0 || G.phase !== 'discard' || G.busy) { toast('Sıra sende değil ya da önce taş çekmelisin'); return; }
  if (!O.opened[0]) { toast('Taş işlemek için önce elini açmalısın'); return; }
  const si = R101.swapIndex(m, mesh.userData.code, G.okey);
  if (si >= 0) { // perdeki okeyi değiştir: gerçek taşı koy, okeyi al
    if (NET.on) { netPost('isle', { code: mesh.userData.code, meld: mi }); return; }
    const t = myMeshFor(mesh.userData.code), ok = m.meshes[si]; m.tiles[si] = t.userData.code; m.meshes[si] = t; orderMeld(m);
    const f = firstFree(); myTiles[f] = ok; ok.userData.ts = 0; ok.scale.setScalar(1); ok.userData.r2d = false; placeMine(f, ok, 520, 0, 0.2);
    layout101(); clack(); toast('🔄 Okeyi aldın!'); turnUI(); return;
  }
  if (!R101.canAdd(m, mesh.userData.code, G.okey)) { toast('Bu taş o pere işlenmez'); return; }
  if (NET.on) { if (myTiles.filter(Boolean).length <= 1) { toast('Son taşını atarak bitirmelisin'); return; } netPost('isle', { code: mesh.userData.code, meld: mi }); return; }
  if (myTiles.filter(Boolean).length <= 1) { toast('Son taşını atarak bitirmelisin'); return; }
  const t = myMeshFor(mesh.userData.code); m.tiles.push(t.userData.code); m.meshes.push(t); orderMeld(m); layout101(); clack(); turnUI();
}
function islekPenalty(s, code) { // masada işlenebilecek taşı atmak cezalı (+101)
  if (!O.melds.length) return;
  if (O.melds.some((m) => R101.canAdd(m, code, G.okey))) { G.scores[s] += 101; toast('⚠️ ' + (s === 0 ? 'İşlenebilecek taşı attın' : NAMES[s] + ' işlenebilecek taş attı') + ' — +101 ceza'); }
}
function pairsLeave1(hand) { const pr = R101.bestPairs(hand, G.okey); if (pr.rest.length || !pr.pairs.length) return pr; const last = pr.pairs[pr.pairs.length - 1]; return { count: pr.count - 1, pairs: pr.pairs.slice(0, -1), rest: last.slice() }; }
function canOpenWith(hand) { const thr = thr101(), pthr = pthr101(); const b = R101.bestMeldsLeave1(hand, G.okey), pr = pairsLeave1(hand); return (b.value >= thr && b.rest.length >= 1) || (pr.count >= pthr && pr.rest.length >= 1); }
function reshuffleDiscards(cb) { /* halk: ortada taş bitince yerdeki taşlar ortadaki yuvaya toplanır, kapanır, açılır ve yeniden dizilir */
  if (O.reshuf >= 1) return false; /* halk: el başına en fazla 1 kez karılır; ikinci kez taş biterse el biter, cezalar yazılır */
  const all = []; G.disc.forEach((d) => { d.forEach((m) => all.push(m)); }); if (!all.length) return false; O.reshuf = 1;
  G.busy = true; setMsg('Ortada taş bitti — yerdeki taşlar karılıyor…'); liftLid(true);
  const C = new THREE.Vector3(0, HUB_Y + 0.02, 0);
  all.forEach((m, i) => { const q = backQ(0); animate(m, C.clone().add(new THREE.Vector3((Math.random() - .5) * .04, 0.03, (Math.random() - .5) * .04)), q, 520, 200 + i * 35, 0.12, i % 4 === 0 ? clack : null); });
  const T = 200 + all.length * 35 + 650;
  setTimeout(() => { all.forEach((m) => scene.remove(m)); G.disc = [[], [], [], []]; liftLid(false); shuffleSnd(); }, T); /* yuva kapanır (sesli) */
  setTimeout(() => { const codes = shuffle(all.map((m) => m.userData.code)); G.deck = codes; liftLid(true); buildDeck(codes.length); }, T + 2000); /* 2 sn sonra açılır, taşlar dizilir */
  setTimeout(() => { liftLid(false); G.busy = false; toast('🔄 Yerdeki ' + all.length + ' taş karıldı, oyun devam ediyor\nBir daha taş biterse el biter, cezalar yazılır'); turnUI(); try { saveGame(); } catch (e) {} if (cb) cb(); }, T + 2000 + 900 + all.length * 14);
  return true;
}
function bot101() {
  if (G.phase === 'over') return;
  const s = G.turn; if (s === 0) return; const hand = G.bot[s];
  // çek: açtıysa ve soldakinin taşı işleniyorsa onu al
  const ld = G.disc[leftOf(s)]; let took = null;
  if (O.opened[s] && ld.length) { const c = ld[ld.length - 1].userData.code; if (O.melds.some((m) => R101.canAdd(m, c, G.okey))) took = takeDiscard(leftOf(s)); }
  if (!took && !G.deck.length) { if (isHalk() && reshuffleDiscards(() => bot101())) return; end101(-1); return; }
  let mesh = took || drawFromDeck(s); if (!mesh) return;
  hand.push(mesh.userData.code);
  { const bk = makeTile('back'); bk.position.copy(mesh.position); bk.quaternion.copy(mesh.quaternion); scene.remove(mesh); scene.add(bk); mesh = bk; }
  animate(mesh, slotWorld(s, 1, 7), slotQuat(s), 550, 0, 0.25, clack); seats[s].tiles.push(mesh);
  G.phase = 'discard'; turnUI();
  setTimeout(() => {
    const fromBot = (code) => { const i = hand.indexOf(code); hand.splice(i, 1); const old = seats[s].tiles.pop(); const t = makeTile(code); if (old) { t.position.copy(old.position); scene.remove(old); } scene.add(t); return t; };
    if (!O.opened[s]) {
      const b = R101.bestMeldsLeave1(hand, G.okey), pr = pairsLeave1(hand);
      if (b.value >= thr101() && b.rest.length >= 1) { O.opened[s] = true; O.openVal[s] = b.value; O.openTurn[s] = O.turnNo; O.maxOpen = Math.max(O.maxOpen, b.value); layMelds(s, b.melds, 'meld', fromBot); toast('🃏 ' + NAMES[s] + ' elini ' + b.value + ' ile açtı'); }
      else if (pr.count >= Math.max(pthr101(), 6) && pr.rest.length >= 1) { O.opened[s] = true; O.pair[s] = true; O.openVal[s] = pr.count; O.openTurn[s] = O.turnNo; O.maxPair = Math.max(O.maxPair, pr.count); layMelds(s, pr.pairs, 'pair', fromBot); toast('🃏 ' + NAMES[s] + ' ' + pr.count + ' çiftle açtı'); }
    }
    if (O.opened[s]) { for (const c of hand.slice()) { const mi = O.melds.findIndex((m) => R101.swapIndex(m, c, G.okey) >= 0); if (mi >= 0) { const m = O.melds[mi], si = R101.swapIndex(m, c, G.okey); const t = fromBot(c); const ok = m.meshes[si]; m.tiles[si] = c; m.meshes[si] = t; orderMeld(m); scene.remove(ok); hand.push(G.okey); const bk = makeTile('back'); bk.position.copy(ok.position); scene.add(bk); seats[s].tiles.push(bk); toast('🔄 ' + NAMES[s] + ' perdeki okeyi aldı'); } } }
    if (O.opened[s]) { let added = true; while (added && hand.length > 1) { added = false; for (const c of hand.slice()) { if (hand.length <= 1) break; const mi = O.melds.findIndex((m) => R101.canAdd(m, c, G.okey)); if (mi >= 0) { const t = fromBot(c); O.melds[mi].tiles.push(c); O.melds[mi].meshes.push(t); orderMeld(O.melds[mi]); added = true; } } } layout101(); }
    if (O.opened[s]) { const x = extraMelds(s, hand); if (x) { O._extra = true; layMelds(s, x.groups, x.type, fromBot); O._extra = false; toast('🃏 ' + NAMES[s] + ' yeni ' + (x.type === 'pair' ? 'çift' : 'per') + ' açtı'); } } // açtıktan sonra yeni perler
    // at: işlek olmayan, en az işe yarayan taş
    let di = -1, bu = 1e9; hand.forEach((c, i) => { if (c === G.okey && hand.length > 1) return; const isl = O.melds.some((m) => R101.canAdd(m, c, G.okey)) ? 50 : 0; const u = usefulness(c, hand.filter((_, j) => j !== i)) + isl + Math.random() * .3; if (u < bu) { bu = u; di = i; } });
    if (di < 0) di = 0;
    const code = hand.splice(di, 1)[0]; const old = seats[s].tiles.pop(); const t = makeTile(code); if (old) { t.position.copy(old.position); t.quaternion.copy(old.quaternion); scene.remove(old); } scene.add(t);
    G.disc[s].push(t); t.userData.ts = DISC_SCALE; animate(t, discPos(s, G.disc[s].length), faceUpQ(s), 450, 0, 0.12, clack); okeyDropped(s, code);
    O.turnNo++; if (hand.length) islekPenalty(s, code);
    if (!hand.length) { end101(s, code === G.okey, code); return; }
    G.turn = (s + 1) % 4; G.phase = 'draw'; turnUI();
    if (G.turn !== 0) setTimeout(botTurn, 1000 + Math.random() * 500);
    else if (!G.deck.length && !isHalk()) { setMsg('Ortada taş kalmadı — el bitiyor'); setTimeout(() => { if (G.turn === 0 && G.phase === 'draw' && !G.deck.length) end101(-1); }, 1500); } /* sıra bana geldi ama yerde taş yok: beklemeden el biter */
  }, 900 + Math.random() * 400);
}
function handOf(s) { return s === 0 ? myCodes() : G.bot[s]; }
function end101(w, okeyFin, finCode) {
  if (G.phase === 'over') return;
  G.phase = 'over'; G.busy = true; turnUI();
  const elden = w >= 0 && O.openTurn[w] === O.turnNo - 1 && O.openTurn[w] >= 0 && O.melds.filter((m) => m.owner === w).length > 0 && O.openTurn[w] === O.turnNo - 1;
  const mult = (okeyFin ? 2 : 1) * (elden ? 2 : 1);
  const delta = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) {
    if (s === w) { delta[s] = -101 * (okeyFin ? 2 : 1); continue; }
    if (!O.opened[s]) { delta[s] = 202 * (w >= 0 ? mult : 1); continue; }
    const sum = handOf(s).reduce((a, c) => a + R101.tileValue(c, G.okey), 0);
    delta[s] = sum * (O.pair[s] ? 2 : 1) * (w >= 0 ? mult : 1);
  }
  for (let s = 0; s < 4; s++) G.scores[s] += delta[s];
  G.lastDelta = delta; saveNext();
  if (w >= 0) { celebrate(w === 0 ? 'BİTİRDİN!' : NAMES[w] + ' BİTİRDİ!', (okeyFin ? 'Okey atarak · ' : '') + (elden ? 'Elden · ' : '') + '−' + (101 * (okeyFin ? 2 : 1)), w === 0); rankPost(w === 0); }
  if (w > 0) { const gs = O.melds.filter((m) => m.owner === w).map((m) => m.tiles.slice()); if (gs.length) showWinHand(w, gs.flat(), finCode, { groups: gs }); } /* bitirenin ıstakası: açtığı perler + son attığı taş */
  else setMsg('Ortada taş kalmadı — el bitti');
  setTimeout(() => showScores101(w), w > 0 ? 5000 : 2600);
}
// Oyun sonu: klasik/renkli 20 puandan başlar, biri 0'a inince oyun biter (en çok puanı kalan kazanır);
// 101'de oyun 9 el sürer (toplam cezası en düşük olan kazanır)
const HANDS101 = 9;
function matchWinner() {
  if (is101()) { if (G.hand + 1 < HANDS101) return -1; return [0, 1, 2, 3].sort((a, b) => G.scores[a] - G.scores[b])[0]; }
  if (!G.scores.some((x) => x <= 0)) return -1; return [0, 1, 2, 3].sort((a, b) => G.scores[b] - G.scores[a])[0];
}
function scoreEnd(view) { /* el sonu puan tablosu: dokununca ya da 2 sn sonra kapanır; oyun bittiyse kazanan + alkış, sonra yeni oyun */
  clearInterval(G.scT); G.scMatch = -1; if (view) return;
  const mw = matchWinner();
  if (mw >= 0) {
    G.scMatch = mw; $('scTitle').textContent = '🏆 OYUN BİTTİ — ' + (mw === 0 ? 'SEN KAZANDIN!' : NAMES[mw] + ' kazandı!');
    $('scSub').textContent = MODE_NAME[G.mode] + ' · ' + (G.hand + 1) + ' el oynandı · ' + (is101() ? 'en az cezayı alan kazanır' : 'en çok puanı kalan kazanır');
    setTimeout(() => celebrate(mw === 0 ? 'OYUNU KAZANDIN!' : NAMES[mw] + ' OYUNU KAZANDI!', '🆕 Yeni Oyun deyince yeni oyun başlar', true), 300);
    /* oyun sonu: büyük kazanan + sıralama; geri sayım yok, kendiliğinden kapanmaz */
    if (window.AO_SONUC) { const ord = [0, 1, 2, 3].sort((a, b) => (is101() ? G.scores[a] - G.scores[b] : G.scores[b] - G.scores[a]));
      $('scGost').innerHTML = AO_SONUC({ kazanan: NAMES[mw], ben: mw === 0, sira: ord.map((v) => ({ ad: v === 0 ? (NAMES[0] || 'Sen') : NAMES[v], puan: G.scores[v] + (is101() ? ' ceza' : ' puan'), ben: v === 0 })), alt: MODE_NAME[G.mode] + ' · ' + (G.hand + 1) + ' el oynandı' }); }
    $('okBtn').textContent = '🆕 Yeni Oyun';
    $('scoreModal').querySelector('.sheet').classList.add('bitti'); $('okCik').style.display = ''; /* oyun sonu: sadece kazanan + sıralama + iki düğme, kaydırmadan sığar */
    return;
  }
  let k = 2; $('okBtn').textContent = '✓ Sonraki el (' + k + ')';
  G.scT = setInterval(() => { k--; if (k <= 0) { clearInterval(G.scT); if (!$('scoreModal').classList.contains('hidden')) $('okBtn').onclick(); } else $('okBtn').textContent = '✓ Sonraki el (' + k + ')'; }, 1000);
}
function showScores101(w) {
  if (G.celeHold) celeDone();
  const view = w === -2 && G.phase !== 'over';
  $('scTitle').textContent = view ? '📋 Puan tablosu' : (w < 0 ? '🤝 Ortada taş kalmadı' : (w === 0 ? '🏆 Eli bitirdin!' : '🏆 ' + NAMES[w] + ' eli bitirdi'));
  $('scSub').textContent = MODE_NAME[G.mode] + ' · ' + (G.hand + 1) + '. el' + (view ? ' sürüyor' : '') + ' · ceza puanı en düşük olan önde';
  $('okBtn').textContent = view ? '✓ Kapat' : '✓ Tamam — sonraki el';
  $('scGost').innerHTML = ''; $('scoreModal').querySelector('.sheet').classList.remove('bitti'); $('okCik').style.display = 'none';
  const tb = $('scRows'); tb.innerHTML = '';
  [0, 1, 2, 3].sort((a, b) => G.scores[a] - G.scores[b]).forEach((s, i) => { const tr = document.createElement('tr'); if (s === w) tr.className = 'win';
    [(i === 0 ? '👑 ' : '') + NAMES[s] + (view ? (O.opened[s] ? ' (açtı)' : '') : (O.opened[s] || s === w ? '' : ' (açamadı)')), view || !G.lastDelta ? '—' : (G.lastDelta[s] > 0 ? '+' : '') + G.lastDelta[s], String(G.scores[s])].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
    tb.appendChild(tr); });
  $('scCol').textContent = 'Toplam ceza'; $('scNote').textContent = '101 kuralı: ceza puanı toplanır, en az olan kazanır. Bitiren −101 alır (eksi iyidir; okey atarak −202). Açamayan +202, açanlar elinde kalan taşların toplamı (çift açan ×2). Okeyle ya da elden bitirince cezalar ikiye katlanır. İşlenebilecek taşı atan +101. Oyun ' + HANDS101 + ' el sürer.';
  $('scoreModal').classList.remove('hidden'); scoreEnd(view);
}

// ---------- Dağıtım ----------
/* dağıtım kuşağı: masa temizlenince ya da sunucudan yeniden kurulunca, önceki dağıtımın bekleyen adımları ıstakaya taş eklemesin */
let DEAL_GEN = 0; const DEAL_MESH = [];
function clearTable() {
  DEAL_GEN++; DEAL_MESH.forEach((m) => scene.remove(m)); DEAL_MESH.length = 0;
  hideWinHand(); if (typeof O !== 'undefined') { O.melds.forEach((m) => m.meshes.forEach((t) => scene.remove(t))); (O.chips || []).forEach((c) => scene.remove(c)); O.chips = []; } /* perlerin isim levhaları da kalksın */
  myTiles.forEach((m) => m && scene.remove(m)); myTiles.fill(null);
  seats.forEach((s) => { s.tiles.forEach((t) => scene.remove(t)); s.tiles = []; });
  G.disc.forEach((d) => d.forEach((m) => scene.remove(m))); G.disc = [[], [], [], []];
  if (indicator) scene.remove(indicator);
  finTiles.forEach((t) => scene.remove(t)); finTiles.length = 0;
}
const SHUF_WAIT = 2000; /* taşlar makinede karılırken bekleme */
function machineShuffle(cb) { /* el bitince: masadaki bütün taşlar ortadaki makineye toplanır, kapanır, karılır (2 sn), sonra yeni el dağıtılır */
  const all = []; const add = (m) => { if (m && m.parent) all.push(m); };
  myTiles.forEach(add); seats.forEach((s) => s.tiles.forEach(add)); G.disc.forEach((d) => d.forEach(add));
  if (typeof O !== 'undefined') O.melds.forEach((m) => m.meshes.forEach(add)); add(indicator); finTiles.forEach(add); act.forEach(add); res.forEach(add);
  if (typeof O !== 'undefined') { (O.chips || []).forEach((c) => scene.remove(c)); O.chips = []; } /* makine toplarken masada isim yazıları kalmasın */
  if (all.length < 4) { cb(); return 0; }
  hideWinHand(); G.busy = true; setMsg('Taşlar karılıyor…'); liftLid(true);
  const C = new THREE.Vector3(0, HUB_Y + 0.02, 0), gap = 700 / all.length;
  all.forEach((m, i) => animate(m, C.clone().add(new THREE.Vector3((Math.random() - .5) * .05, 0.03, (Math.random() - .5) * .05)), backQ(Math.random() * 6), 520, 150 + i * gap, 0.12, i % 9 === 0 ? clack : null));
  const T = 150 + 700 + 650;
  setTimeout(() => { all.forEach((m) => scene.remove(m)); myTiles.fill(null); seats.forEach((s) => { s.tiles = []; }); G.disc = [[], [], [], []]; act.length = 0; res.length = 0; deck.length = 0; finTiles.length = 0; liftLid(false); shuffleSnd(); setTimeout(shuffleSnd, 700); setTimeout(shuffleSnd, 1400); }, T);
  setTimeout(cb, T + SHUF_WAIT);
  return T + SHUF_WAIT;
}
function deal(given) {
  clearTable(); act.forEach((t) => scene.remove(t)); res.forEach((t) => scene.remove(t)); act.length = 0; res.length = 0; deck.length = 0;
  G.busy = true; G.phase = 'deal'; setMsg('Taşlar diziliyor…');
  let ind, starter; const hands = [[], [], [], []];
  if (given) { // ağ: kendi elimiz bilinir, diğerleri kapalı
    ind = given.ind; starter = given.starter;
    const NHG = is101() ? 21 : 14; reset101();
    for (let s = 0; s < 4; s++) { const n = NHG + (s === starter ? 1 : 0); for (let r = 0; r < n; r++) hands[s].push(s === 0 ? given.myHand[r] : 'back'); }
    G.deck = new Array(is101() ? 20 : 48).fill(null); G.bot = [[], [], [], []];
  } else {
    const pool = shuffle(fullSet());
    do { ind = pool.pop(); if (ind === 'joker') pool.unshift(ind); } while (ind === 'joker');
    starter = G.starter || 0;
    const NH = is101() ? 21 : 14; reset101();
    for (let r = 0; r < NH; r++) for (let s = 0; s < 4; s++) hands[s].push(pool.pop());
    hands[starter].push(pool.pop());
    G.deck = pool; G.bot = hands.map((h, i) => i === 0 ? [] : h);
  }
  G.ind = ind; G.okey = nextOf(ind); G.indOpen = false; // gösterge açılana kadar okey belli olmasın
  shuffleSnd(); whir(); const GEN = DEAL_GEN;
  // 1) Gerçek okey: 106 taşın hepsi yüzü kapalı 5'li kuleler halinde oyuncuların önünde
  /* makineden çıkan 106 taş: 21 deste — hepsi 5'li, yalnız 1 tanesi 6'lı (bizim önümüzde 6 deste: 5+5+5+5+5+6, diğerlerinde 5'er deste) */
  const PER = [31, 25, 25, 25]; const order = []; let n = 0;
  for (let s = 0; s < 4; s++) {
    const nst = Math.floor(PER[s] / 5); const st = [];
    for (let k = 0; k < PER[s]; k++) {
      const six = k >= nst * 5; /* 6'lı destenin en üstteki taşı */
      const t = makeTile('back'); const target = six ? resPos(s, nst * 5 - 1, nst, true).add(new THREE.Vector3(0, TD, 0)) : resPos(s, k, nst, true); const q = resQ(s);
      t.quaternion.copy(q); t.position.set((Math.random() - .5) * 0.06, -0.06, (Math.random() - .5) * 0.06); t.visible = false; scene.add(t); DEAL_MESH.push(t);
      animate(t, target, q, 650, 900 + n * 16, 0.16, n % 2 === 0 ? tap : null); n++; /* makineden çıkan her taş masaya inerken ses */
      const ti = six ? nst - 1 : Math.floor(k / 5); (st[ti] = st[ti] || []).push(t);
    }
    // dağıtırken kulelerin üstünden al
    st.forEach((col) => { for (let i = col.length - 1; i >= 0; i--) order.push(col[i]); });
  }
  liftLid(true); setTimeout(() => liftLid(false), 900 + n * 16 + 500);
  let oi = 0; const T0 = 900 + n * 16 + 1500;
  const swap = (b, code) => { const t = makeTile(code); t.position.copy(b.position); t.quaternion.copy(b.quaternion); scene.remove(b); scene.add(t); return t; };
  // 2) dağıtım: kulelerden her oyuncuya
  let k = 0; const NHD = is101() ? 21 : 14;
  for (let r = 0; r <= NHD; r++) for (let si = 0; si < 4; si++) {
    if (r === NHD && si !== starter) continue;
    const code = hands[si][r]; const b = order[oi++]; const when = T0 + k * 55;
    setTimeout(() => { /* önce ıstakanın önüne kapalı 5'li desteler halinde */
      if (GEN !== DEAL_GEN) return;
      const t = si === 0 ? swap(b, code) : b; recv[si][r] = t; if (t !== b) DEAL_MESH.push(t);
      animate(t, recvPos(si, r), resQ(si), 420, 0, 0.14, tap); /* ıstakanın önüne inen her taşta hafif ses */
    }, when);
    k++;
  }
  const recv = [[], [], [], []], TR = T0 + k * 55 + 450, RSTEP = 32;
  setTimeout(() => { /* sonra desteler sırayla, hızlıca ıstakalara dizilir (her taşta hafif ses) */
    if (GEN !== DEAL_GEN) return;
    let z = 0; const NR = Math.max(...recv.map((h) => h.length));
    for (let r = 0; r < NR; r++) for (let si = 0; si < 4; si++) { const t = recv[si][r]; if (!t) continue; const d = (z++) * RSTEP;
      if (si === 0) { myTiles[r] = t; placeMine(r, t, 260, d, 0.06); }
      else { seats[si].tiles.push(t); const p = slotWorld(si, r < 11 ? 1 : 0, r < 11 ? r : r - 11); animate(t, p, slotQuat(si), 260, d, 0.06); }
      setTimeout(tick, d + 240); }
  }, TR);
  // 3) gösterge: kulelerden bir taş açılır
  const bInd = order[oi++]; const T1 = TR + (k + 1) * RSTEP + 600;
  const qUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  setTimeout(() => { if (GEN !== DEAL_GEN) return;
    indicator = swap(bInd, ind); indicator.userData.ts = IND_S;
    animate(indicator, IND_POS.clone(), IND_Q, 800, 0, 0.15, () => { clack(); G.indOpen = true; R2.sig = ''; showIndicator(); gostergeCheck(given, hands, ind); });
  }, T1);
  // 4) kalan 48 taş: 10'u ortaya 10'lu kule, gerisi oyuncuların önüne düzgün 5'li kuleler
  const rest = order.slice(oi);
  setTimeout(() => { if (GEN !== DEAL_GEN) return;
    const nRes = rest.length - ACT_N; const per = resPer(nRes);
    let j = 0;
    for (let s = 0; s < 4; s++) for (let q = 0; q < per[s]; q++) { const t = rest[j++]; res.push(t); animate(t, resPos(s, q, Math.ceil(per[s] / 5), false, per[s]), resQ(s), 520, j * 12, 0.06, j % 3 === 0 ? tick : null); }
    for (let i = 0; i < ACT_N; i++) { const t = rest[j++]; act.push(t); t.userData.ts = ACT_S; animate(t, actPos(i), backQ(0), 560, 300 + i * 70, 0.14, i % 3 === 0 ? clack : null); }
    syncDeck();
    setTimeout(() => { if (GEN !== DEAL_GEN) return; DEAL_MESH.length = 0; /* dağıtım bitti: taşlar artık ıstaka, deste ve ortada */
      applyOrder(sortSeri(myCodes())); G.busy = false; G.turn = starter; G.phase = 'discard'; turnUI();
      if (NET.on) { NET.dealing = false; netFlush(); return; }
      saveGame(); if (starter !== 0) setTimeout(botTurn, 900);
    }, 1500);
  }, T1 + 1000);
}
/* gösterge taşı kimdeyse otomatik gösterilir: diğer oyuncuların puanı düşer, 3 sn panoda yazar (oyunu durdurmaz) */
function gostergeCheck(given, hands, ind) {
  if (is101() && !(isHalk() && !given)) return;
  let gs = -1, m = 1;
  if (isHalk()) { /* halk 101: gösterge kimdeyse onun cezasından 101 düşer */
    gs = hands.findIndex((h) => h.includes(ind)); if (gs < 0) return; G.scores[gs] -= 101; try { saveGame(); turnUI(); } catch (e) {}
    showGostPop('🎯 Gösterge ' + (gs === 0 ? 'sende' : gen(NAMES[gs]) + ' elinde') + ': <b>' + CNAME[ind[0]] + ' ' + cnum(ind) + '</b><br><span style="font-size:14px;font-weight:700;color:#ffe9a8">' + (gs === 0 ? 'Cezandan' : 'Cezasından') + ' 101 düştü</span>'); return; }
  if (given) { if (!given.gost || given.gost.s < 0) return; gs = given.gost.s; m = given.gost.m || 1; if (given.gost.scores) G.scores = given.gost.scores.slice(); }
  else { gs = hands.findIndex((h) => h.includes(ind)); if (gs < 0) return; m = G.mode === 'renkli' ? (RENK_KAT[ind[0]] || 1) : 1;
    for (let s = 0; s < 4; s++) if (s !== gs) G.scores[s] = Math.max(0, G.scores[s] - m); try { saveGame(); } catch (e) {} }
  try { turnUI(); } catch (e) {}
  showGostPop('🎯 Gösterge ' + (gs === 0 ? 'sende' : gen(NAMES[gs]) + ' elinde') + ': <b>' + CNAME[ind[0]] + ' ' + cnum(ind) + '</b><br><span style="font-size:14px;font-weight:700;color:#ffe9a8">' + (gs === 0 ? 'Diğer oyunculardan ' : 'Senden ve diğer oyunculardan ') + m + "'er puan düştü</span>");
}
function showGostPop(html) {
  let b = $('gostPop'); if (!b) { b = document.createElement('div'); b.id = 'gostPop'; b.style.cssText = 'position:fixed;left:50%;top:18%;transform:translate(-50%,-50%) scale(.85);z-index:88;pointer-events:none;background:linear-gradient(#2c7a4b,#17512f);color:#fff;font:800 16px system-ui,-apple-system,sans-serif;padding:12px 20px;border-radius:16px;border:2px solid #ffd36b;box-shadow:0 12px 30px rgba(0,0,0,.55);text-align:center;opacity:0;transition:opacity .25s,transform .25s;max-width:90vw'; document.body.appendChild(b); }
  b.innerHTML = html;
  b.style.opacity = '1'; b.style.transform = 'translate(-50%,-50%) scale(1)'; clearTimeout(b._t);
  b._t = setTimeout(() => { b.style.opacity = '0'; b.style.transform = 'translate(-50%,-50%) scale(.85)'; }, 3000);
}
function showIndicator() {
  $('modeTxt').textContent = MODE_NAME[G.mode] + (G.mode === 'renkli' ? ' (×' + RENK_KAT[G.ind[0]] + ')' : '');
  $('gostTxt').textContent = CNAME[G.ind[0]] + ' ' + cnum(G.ind);
  $('okeyTxt').textContent = CNAME[G.okey[0]] + ' ' + cnum(G.okey);
}

// ---------- Tur akışı ----------
// Türkçe ilgi eki: Gül'ün, Mehmet'in, Ayşe'nin, Hasan'ın
function gen(n) {
  const v = (n || '').toLocaleLowerCase('tr').match(/[aeıioöuü]/g); const last = v ? v[v.length - 1] : 'e';
  const h = { a: 'ın', ı: 'ın', e: 'in', i: 'in', o: 'un', u: 'un', ö: 'ün', ü: 'ün' }[last];
  return n + "'" + (/[aeıioöuü]$/i.test(n.toLocaleLowerCase('tr')) ? 'n' : '') + h;
}
let msgT; function setMsg(t) { const e = $('msg'); if (e.textContent === t) return; e.textContent = t; const box = e.parentNode; box.style.opacity = '1'; clearTimeout(msgT); msgT = setTimeout(() => { box.style.opacity = '0'; }, 3500); } // uyarı kısa kalsın, taş çekmeyi engellemesin
function leftOf(s) { return (s + 3) % 4; }
function turnUI() {
  [1, 2, 3].forEach((i) => $('lb' + i).classList.toggle('turn', G.turn === i));
  [1, 2, 3].forEach((i) => { const st = seats[i]; if (!st || !st.glow) return; const on = G.turn === i && G.phase !== 'over'; st.glow.visible = on; if (st.glow.userData.rim) st.glow.userData.rim.visible = on; });
  $('meTurn').classList.toggle('on', G.turn === 0);
  if (R2.el) R2.el.classList.toggle('myturn', G.turn === 0 && G.phase !== 'over' && !NET.watch);
  const ld = G.disc[3].length ? G.disc[3][G.disc[3].length - 1].userData.code : null;
  if (G.phase === 'over') setMsg('El bitti');
  else if (is101() && G.turn === 0 && !NET.watch) {
    const thr = thr101(), pthr = pthr101();
    if (G.phase === 'draw') setMsg('Sıra sende: desteden' + (O.opened[0] && G.disc[3].length ? ' ya da ' + gen(NAMES[3]) + ' attığından' : '') + ' tut, ıstakana sürükle');
    else if (!O.opened[0]) { const b = R101.bestMelds(myCodes(), G.okey), pc = R101.bestPairs(myCodes(), G.okey).count; setMsg('Elin: ' + b.value + ' / ' + thr + ' · çift: ' + pc + ' / ' + pthr + ' — açabiliyorsan "El Aç", yoksa taş at'); }
    else setMsg(O.swOn ? '🔄 Okeyi alabilirsin: yeşil parlayan taşını okeyin olduğu perin üstüne bırak' : 'Per aç, taş işle (perlere sürükle) ya da bir taş at');
  }
  else if (NET.watch) setMsg('👁 ' + NAMES[0] + (G.turn === 0 ? ' oynuyor…' : ' bekliyor · sıra: ' + NAMES[G.turn]));
  else if (G.turn === 0) {
    if (G.phase === 'draw') setMsg('Sıra sende: ortadaki desteden' + (ld ? ' ya da ' + gen(NAMES[3]) + ' attığı taştan' : '') + ' tut, ıstakana sürükle');
    else setMsg('Bir taş at: taşı masaya sürükle (bitirmek için gösterge taşının üstüne bırak)');
  } else setMsg(NAMES[G.turn] + ' oynuyor…');
  $('finishBtn').disabled = !(G.turn === 0 && G.phase === 'discard') || (is101() && O.opened[0]);
  if (is101() && !O.opened[0]) { // elimdeki açılabilecek sayı ve çift: düğmenin üstünde
    const hc = myCodes(), k = hc.slice().sort().join(','); if (O._vk !== k) { O._vk = k; O._sv = R101.bestMelds(hc, G.okey).value; O._pc = R101.bestPairs(hc, G.okey).count; }
    const ok = O._sv >= thr101() || O._pc >= pthr101();
    $('finishBtn').innerHTML = '<span class="ic">🃏</span>El Aç <b class="cnt' + (O._sv >= thr101() ? ' ok' : '') + '">' + O._sv + '</b>' + (O._pc >= 3 ? '<b class="cnt' + (O._pc >= pthr101() ? ' ok' : '') + '">' + O._pc + ' çift</b>' : '');
    $('finishBtn').classList.toggle('go', ok && G.turn === 0 && G.phase === 'discard');
  } else if (is101()) { // açtıktan sonra: yeni per aç
    const hc = myCodes(), k = 'x' + hc.slice().sort().join(','); if (O._vk !== k) { O._vk = k; O._x = !!extraMelds(0, hc); O._sw = new Set(hc.filter((c) => O.melds.some((m) => R101.swapIndex(m, c, G.okey) >= 0))); }
    $('finishBtn').innerHTML = '<span class="ic">🃏</span>Per Aç'; $('finishBtn').disabled = !(G.turn === 0 && G.phase === 'discard');
    $('finishBtn').classList.toggle('go', O._x && G.turn === 0 && G.phase === 'discard');
  } else { $('finishBtn').innerHTML = '<span class="ic">✋</span>Bitir'; $('finishBtn').classList.remove('go'); }
  O.swOn = is101() && O.opened[0] && G.turn === 0 && G.phase === 'discard' && O._sw && O._sw.size > 0;
  { // en son kaç sayıyla açıldı, benim kaçla açmam gerekiyor
    let oi = $('openInfo'); if (!oi) { oi = document.createElement('div'); oi.id = 'openInfo'; oi.className = 'hud'; document.body.appendChild(oi); }
    if (!is101() || G.phase === 'idle') oi.style.display = 'none';
    else {
      const L = O.last >= 0 && O.opened[O.last] ? O.last : -1;
      const son = L >= 0 ? '<b>Son açılış:</b> ' + (L === 0 ? 'Sen' : NAMES[L]) + ' · ' + (O.pair[L] ? O.openVal[L] + ' çift' : O.openVal[L]) : '<b>Son açılış:</b> henüz açan yok';
      const ger = O.opened[0] ? '<b>Sen açtın:</b> ' + (O.pair[0] ? O.openVal[0] + ' çift' : O.openVal[0]) : '<b>Gereken:</b> ' + thr101() + ' ya da ' + pthr101() + ' çift';
      oi.innerHTML = son + '<br>' + ger; oi.style.display = '';
    }
  }
  $('deckTxt').textContent = 'Ortada ' + G.deck.length + ' taş';
}
function drawFromDeck(s) {
  if (!G.deck.length) { drawGame(); return null; }
  const code = G.deck.pop();
  const dm = takeFromDeck(); let from = new THREE.Vector3(0, 0.05, 0), fq = null;
  if (dm) { from = dm.position.clone(); fq = dm.quaternion.clone(); scene.remove(dm); }
  const t = makeTile(code); t.position.copy(from); if (fq) t.quaternion.copy(fq); scene.add(t);
  return t;
}
function takeDiscard(from) { const m = G.disc[from].pop(); if (m) m.userData.ts = 1; return m; }
function meDraw(fromDiscard) {
  if (G.turn !== 0 || G.phase !== 'draw' || G.busy) return;
  if (NET.on) { if (fromDiscard && !G.disc[3].length) return; netPost('draw', { from: fromDiscard ? 'left' : 'deck' }); return; }
  if (is101() && fromDiscard && !O.opened[0]) {
    const ld = G.disc[3], top = ld.length ? ld[ld.length - 1].userData.code : null;
    if (!(top && canOpenWith(myCodes().concat([top])))) { toast('Bu taşla elini açamıyorsun — soldan almak için o taşla hemen açman gerekir'); return; } /* bütün 101 türlerinde: açacaksan soldan alabilirsin */
    O.mustOpen = true; setTimeout(() => toast('Soldan aldın: bu el elini açmalısın (El Aç)'), 400); }
  if (is101() && !fromDiscard && !G.deck.length) { if (isHalk() && reshuffleDiscards(() => meDraw(false))) return; end101(-1); return; }
  const f = landSlot(); if (f < 0) return;
  let t;
  if (fromDiscard) { if (!G.disc[3].length) return; t = takeDiscard(3); }
  else { t = drawFromDeck(0); if (!t) return; }
  myTiles[f] = t; placeMine(f, t, 600, 0, 0.3); setTimeout(clack, 560);
  G.phase = 'discard'; turnUI();
}
function meDiscard(mesh) {
  if (G.turn !== 0 || G.phase !== 'discard' || G.busy) { snapBack(mesh); return; }
  if (O.mustOpen && !O.opened[0]) { snapBack(mesh); toast('Soldan aldığın taşla önce elini açmalısın (El Aç)'); return; }
  O.mustOpen = false;
  const i = mesh.userData.slot; myTiles[i] = null;
  G.disc[0].push(mesh); mesh.userData.ts = DISC_SCALE;
  animate(mesh, discPos(0, G.disc[0].length), faceUpQ(0), 420, 0, 0.12, clack); okeyDropped(0, mesh.userData.code);
  if (is101() && !NET.on) { O.turnNo++; if (!myTiles.some(Boolean)) { end101(0, mesh.userData.code === G.okey, mesh.userData.code); return; } islekPenalty(0, mesh.userData.code); } /* bitiren son taş cezalı sayılmaz */
  G.turn = 1; G.phase = 'draw'; turnUI();
  if (NET.on) { NET.pending = mesh.userData.code; netPost('discard', { code: mesh.userData.code }); return; }
  saveGame();
  setTimeout(botTurn, 900);
}
function meFinish(mesh) {
  if (G.turn !== 0 || G.phase !== 'discard' || G.busy) { snapBack(mesh); return; }
  if (NET.on) {
    let m = mesh; if (!m) { const f = findFinish(myCodes()); if (!f) { toast('Henüz bitmiyor — eldeki taşlar per ya da seri oluşturmuyor'); return; } m = myTiles.filter(Boolean)[f.idx]; }
    if (mesh) snapBack(mesh); netPost('finish', { code: m.userData.code }); return;
  }
  const codes = myTiles.filter(Boolean);
  let res;
  if (mesh) { const rest = codes.filter((m) => m !== mesh).map((m) => m.userData.code); const r = isWinning(rest); res = r ? { type: r, okeyDiscard: mesh.userData.code === G.okey, mesh } : null; }
  else { const f = findFinish(codes.map((m) => m.userData.code)); res = f ? { type: f.type, okeyDiscard: f.okeyDiscard, mesh: codes[f.idx] } : null; }
  if (!res) { if (mesh) snapBack(mesh); toast('Henüz bitmiyor — eldeki taşlar per ya da seri oluşturmuyor'); return; }
  const m = res.mesh; myTiles[m.userData.slot] = null;
  finTiles.push(m); animate(m, FIN_POS.clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), 500, 0, 0.2, clack);
  endHand(0, res.type, res.okeyDiscard);
}
function botTurn() {
  if (is101()) { bot101(); return; }
  if (G.phase === 'over') return;
  const s = G.turn; if (s === 0) return;
  const hand = G.bot[s];
  if (G.phase === 'discard') { botDiscard(s, hand); return; }
  // çekiş: soldakinin taşı işe yarıyorsa al
  const ld = G.disc[leftOf(s)]; let took = null;
  G.botTook = null;
  if (ld.length) { const c = ld[ld.length - 1].userData.code, th = botLevel() === 'kolay' ? 5 : botLevel() === 'zor' ? 2.8 : 3.5;
    if (c === G.okey || usefulness(c, hand) >= th) { took = takeDiscard(leftOf(s)); if (took) { G.botTook = c; G.took = G.took || [[], [], [], []]; G.took[s].push(c); if (G.took[s].length > 6) G.took[s].shift(); } } }
  let mesh = took || drawFromDeck(s); if (!mesh) return;
  hand.push(mesh.userData.code);
  { const bk = makeTile('back'); bk.position.copy(mesh.position); bk.quaternion.copy(mesh.quaternion); scene.remove(mesh); scene.add(bk); mesh = bk; } // rakibin taşı tepeden görünmesin
  const slotIdx = Math.min(14, hand.length - 1);
  const p = slotWorld(s, slotIdx < 11 ? 1 : 0, slotIdx < 11 ? slotIdx : slotIdx - 11);
  animate(mesh, p, slotQuat(s), 550, 0, 0.25, clack); seats[s].tiles.push(mesh);
  G.phase = 'discard'; turnUI();
  botDiscard(s, hand);
}
function botDiscard(s, hand) {
  setTimeout(() => {
    const fin = findFinish(hand);
    if (fin) {
      const code = hand[fin.idx]; hand.splice(fin.idx, 1);
      const m = seats[s].tiles.pop(); scene.remove(m); const show = makeTile(code); show.position.copy(m.position); scene.add(show);
      finTiles.push(show); animate(show, FIN_POS.clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), 500, 0, 0.2, clack);
      endHand(s, fin.type, fin.okeyDiscard, code); return;
    }
    const di = botChooseDiscard(hand, s, G.botTook); G.botTook = null; const code = hand.splice(di, 1)[0];
    const old = seats[s].tiles.pop(); const from = old.position.clone(); scene.remove(old);
    const t = makeTile(code); t.position.copy(from); t.quaternion.copy(slotQuat(s)); scene.add(t);
    G.disc[s].push(t); t.userData.ts = DISC_SCALE;
    animate(t, discPos(s, G.disc[s].length), faceUpQ(s), 450, 0, 0.12, clack); okeyDropped(s, code);
    G.turn = (s + 1) % 4; G.phase = 'draw'; turnUI();
    if (G.turn !== 0) setTimeout(botTurn, 1000 + Math.random() * 500); else { saveGame(); if (!G.deck.length) setTimeout(() => { if (G.turn === 0 && G.phase === 'draw' && !G.deck.length) drawGame(); }, 1500); } /* yerde taş kalmadı: el berabere biter, beklemez */
  }, 900 + Math.random() * 400);
}
function snapBack(m) { if (m && m.userData.slot !== undefined) placeMine(m.userData.slot, m, 220, 0, 0.02); }

// ---------- El sonu: kutlama + puan tablosu ----------
function drawGame() { saveNext(); G.phase = 'over'; setMsg('Ortada taş kalmadı — el berabere'); setTimeout(() => showScores(-1, 'berabere', false), 1200); }
function endHand(w, type, okeyDiscard, finCode) {
  G.phase = 'over'; G.busy = true; turnUI();
  let lose = 2; if (okeyDiscard) lose *= 2; if (type === 'cift') lose *= 2;
  if (G.mode === 'renkli') lose *= RENK_KAT[G.ind[0]] || 1;
  const delta = [0, 0, 0, 0]; for (let s = 0; s < 4; s++) if (s !== w) { delta[s] = -lose; G.scores[s] = Math.max(0, G.scores[s] - lose); }
  G.lastDelta = delta;
  const how = (type === 'cift' ? 'Çiftten ' : '') + (okeyDiscard ? 'Okey atarak ' : '') + 'bitirdi' + (G.mode === 'renkli' ? ' · ' + CNAME[G.ind[0]] + ' gösterge ×' + RENK_KAT[G.ind[0]] : '');
  saveNext();
  celebrate(w === 0 ? 'KAZANDIN!' : NAMES[w] + ' KAZANDI!', how, w === 0);
  if (!NET.on) rankPost(w === 0);
  if (w > 0) showWinHand(w, G.bot[w].slice(), finCode, type);
  setTimeout(() => showScores(w, how, okeyDiscard), w > 0 ? 6800 : 3200);
}
function applause() {
  if (!AC || MUTED) return;
  for (let i = 0; i < 140; i++) { const t = Math.random() * 2.6; noise(t, .02 + Math.random() * .02, .35 * (1 - t / 3), 1300 + Math.random() * 2200); }
  [523, 659, 784, 1047].forEach((f, i) => { try { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f; const t = AC.currentTime + i * .14; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.15, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .55); } catch (e) {} });
}
function laugh() { /* kahkaha: kısa "ha-ha-ha" */
  if (!AC || MUTED) return;
  try { for (let i = 0; i < 6; i++) { const t = AC.currentTime + i * 0.16, o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(300 - i * 18, t); o.frequency.linearRampToValueAtTime(240 - i * 18, t + 0.11);
    f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2.5; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(f); f.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.14); } } catch (e) {}
}
function okeyDropped(s, code) { /* yere okey atıldı: kahkaha + kısa uyarı */
  if (!code || code !== G.okey) return;
  laugh(); const msg = '😂 ' + (s === 0 ? 'Yere okey attın!' : NAMES[s] + ' yere okey attı!');
  let b = document.getElementById('okBanner'); if (!b) { b = document.createElement('div'); b.id = 'okBanner'; b.style.cssText = 'position:fixed;left:50%;top:38%;transform:translate(-50%,-50%) scale(.6);z-index:90;background:linear-gradient(#ff5ad8,#a311b8);color:#fff;font:900 22px -apple-system,Segoe UI,Arial;padding:14px 26px;border-radius:18px;border:3px solid #fff;box-shadow:0 12px 30px rgba(0,0,0,.6);opacity:0;transition:opacity .25s,transform .25s;pointer-events:none;white-space:nowrap'; document.body.appendChild(b); }
  b.textContent = msg; b.style.opacity = '1'; b.style.transform = 'translate(-50%,-50%) scale(1)'; clearTimeout(b._t); b._t = setTimeout(() => { b.style.opacity = '0'; b.style.transform = 'translate(-50%,-50%) scale(.6)'; }, 2600); /* görüntülü aramanın da üstünde, belirgin */
}
/* ===================== KAHVEHANE OKEY (/kahvehane) — "vay be" paketi =====================
   Yalnız /kahvehane sayfasında çalışır; klasik /okey sayfasında hiçbir şey değişmez (WOWON=false iken her şey erken döner).
   Oyun kuralları, taş dağıtımı, otomatik dizim ve masa sistemi aynıdır; sadece his, ses, ışık, kutlama ve bağlılık eklenir.
   Pil: sürekli efekt yok; parlamalar yalnız önemli anlarda, ortam sesi tek ses kaynağıyla çalışır. */
const WOWON = OKW_TEMA;
const WOW = (() => {
  const yok = { tick() {}, kutla() {}, el() {}, menu() {}, ac() {} };
  /* Bu paket artık klasik Okey'de de çalışır (çay bardağı, sarkan lambalar, tema ve masa hariç).
     Kahvehane Okey (/kahvehane) şimdilik yalnız yöneticiye açık: başkası girerse klasik Okey'e yönlenir. */
  /* Kahvehane ve Başarımlar menüde tek satırda küçük düğme: ekrana sığsın (yatayda oyun türleri aşağı kaymasın) */
  window.__okwSira = function () { let r = document.getElementById('okwSira'); if (r) return r; const sm = $('smMain'); if (!sm) return null;
    if (!document.getElementById('okwSiraCss')) { const st = document.createElement('style'); st.id = 'okwSiraCss'; st.textContent = '#okwSira{display:flex;gap:8px;margin-top:8px}#okwSira .mbtn{flex:1;min-width:0;margin-top:0;padding:7px 10px;gap:8px;border-radius:12px}#okwSira .mbtn .ic{font-size:20px;width:26px}#okwSira .mbtn b{font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#okwSira .mbtn small{display:none}'; document.head.appendChild(st); }
    r = document.createElement('div'); r.id = 'okwSira'; sm.appendChild(r); return r; };

  const LG = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } };
  const LP = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const bugun = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  

  /* ---------- sesler (dosya yok, hepsi sentez) ---------- */
  function ton(f, t0, dur, vol, tip) {
    if (!AC || MUTED) return;
    try { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + t0; o.type = tip || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + dur + .05); } catch (e) {}
  }
  const zil = (notalar, ara, vol) => notalar.forEach((f, i) => { ton(f, i * (ara || .09), 1.1, vol || .12); ton(f * 2, i * (ara || .09), .6, (vol || .12) * .3); });
  const parilti = () => zil([1318.5, 1760, 2093, 2637], .06, .07);          /* okey geldi */
  const gostergeSes = () => zil([784, 1175], .12, .08);
  const zaferSes = () => { zil([523.25, 659.25, 783.99, 1046.5, 1318.5], .1, .13); };
  function gumbur() { if (!AC || MUTED) return; try { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = 'sine';
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + .7); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .9);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 1); } catch (e) {} }
  const tok = () => { noise(0, .07, .55, 260); noise(.005, .04, .35, 1900); };  /* çuhaya inen taş: tok ses */
  const titre = (ms) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  /* ---------- kahvehane ortam sesi: uğultu + çay kaşığı şıngırtısı + uzaktan zar ---------- */
  let ORTAM = false, amb = null, ambT = null; /* ortam sesi kaldırıldı (kullanıcı istemedi); kod kapalı duruyor */
  function ortamBasla() {
    if (!ORTAM || amb || !AC || MUTED || document.hidden) return;
    try {
      const n = AC.sampleRate * 4, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); let l = 0;
      for (let i = 0; i < n; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2; } /* kahverengi gürültü: kalabalık uğultusu */
      const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .6;
      const g = AC.createGain(); g.gain.value = .0001; g.gain.exponentialRampToValueAtTime(.05, AC.currentTime + 2);
      const lfo = AC.createOscillator(), lg = AC.createGain(); lfo.frequency.value = .13; lg.gain.value = .018; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      s.connect(f); f.connect(g); g.connect(AC.destination); s.start(); amb = { s, g, lfo };
      const olay = () => { ambT = setTimeout(() => { if (!amb) return; const r = Math.random();
        if (r < .65) { const k = 2900 + Math.random() * 900; ton(k, 0, .35, .012); ton(k * 1.5, .002, .25, .006); if (Math.random() < .5) ton(k * 1.02, .13, .3, .009); } /* kaşık bardağa */
        else { for (let i = 0; i < 5; i++) noise(i * .07 + Math.random() * .03, .04, .05, 900 + Math.random() * 700); } /* uzak masada zar/taş */
        olay(); }, 5000 + Math.random() * 9000); };
      olay();
    } catch (e) { amb = null; }
  }
  function ortamDur() { clearTimeout(ambT); if (!amb) return; try { const a = amb; a.g.gain.exponentialRampToValueAtTime(.0001, AC.currentTime + .4); setTimeout(() => { try { a.s.stop(); a.lfo.stop(); } catch (e) {} }, 500); } catch (e) {} amb = null; }
  document.addEventListener('visibilitychange', () => { if (document.hidden) ortamDur(); });

  /* ---------- ortam ışığı: sıcak lamba havası (yalnız CSS katmanı, 3D yükü yok) ---------- */
  if (WOWON) try { key.color.setHex(0xffd39a); front.color.setHex(0xffdcae); fill.intensity = 0.22; } catch (e) {}
  const css = document.createElement('style');
  css.textContent = '#okwIsik{position:fixed;inset:0;z-index:2;pointer-events:none;background:radial-gradient(ellipse 70% 55% at 50% 30%,rgba(255,196,120,.14),transparent 70%),radial-gradient(ellipse at center,transparent 55%,rgba(10,5,0,.5) 100%)}'
    + '#okwFlas{position:fixed;inset:0;z-index:34;pointer-events:none;opacity:0;background:radial-gradient(circle at 50% 45%,rgba(255,240,190,.95),rgba(255,190,80,.55) 35%,transparent 70%)}#okwFlas.on{animation:okwFl 1.1s ease-out}'
    + '@keyframes okwFl{0%{opacity:0}12%{opacity:1}100%{opacity:0}}'
    + '.cele.okwP .ct{animation:okwPop .9s cubic-bezier(.2,1.6,.4,1) both,okwPar 2.2s linear .5s infinite;background-size:220% 100%;background-image:linear-gradient(100deg,#c98d22 20%,#fff6d0 38%,#ffd36b 50%,#c98d22 70%)}'
    + '@keyframes okwPop{0%{transform:scale(.2) rotate(-8deg);opacity:0}60%{transform:scale(1.12) rotate(2deg);opacity:1}100%{transform:scale(1)}}@keyframes okwPar{0%{background-position:120% 0}100%{background-position:-120% 0}}'
    + '.cele .okwIs{position:absolute;left:50%;top:45%;width:150vmax;height:150vmax;margin:-75vmax 0 0 -75vmax;z-index:-1;background:repeating-conic-gradient(rgba(255,210,110,.20) 0 7deg,transparent 7deg 18deg);animation:okwDon 9s linear infinite;-webkit-mask:radial-gradient(circle,#000 8%,transparent 55%);mask:radial-gradient(circle,#000 8%,transparent 55%)}'
    + '@keyframes okwDon{to{transform:rotate(360deg)}}.cele .okwSeri{margin-top:10px;font-weight:900;font-size:clamp(15px,2.6vw,22px);color:#ffb347;text-shadow:0 2px 8px rgba(0,0,0,.6)}'
    + '#okwTost{position:fixed;left:calc(10px + env(safe-area-inset-left,0px));top:calc(88px + env(safe-area-inset-top,0px));transform:translateX(-130%);z-index:40;display:flex;gap:10px;align-items:center;padding:9px 16px 9px 10px;border-radius:16px;background:linear-gradient(135deg,#3a2310,#1d1108);border:1.5px solid #c99a3e;color:#ffe9b8;font:800 14px -apple-system,Segoe UI,Arial,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.5);transition:transform .45s cubic-bezier(.2,1.4,.4,1);pointer-events:none;max-width:88vw}'
    + '#okwTost.on{transform:translateX(0)}#okwTost .i{font-size:26px}#okwTost small{display:block;font-weight:700;color:#d9c6a0;font-size:12px}'
    + '#okwPanel .sheet{max-width:460px}#okwPanel h3{margin:14px 0 6px;font-size:15px;color:#ffd36b}.okwG{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.06);margin:6px 0;font-weight:700}'
    + '.okwG .b{flex:1}.okwG .bar{height:7px;border-radius:5px;background:rgba(255,255,255,.12);margin-top:5px;overflow:hidden}.okwG .bar i{display:block;height:100%;background:linear-gradient(90deg,#ffb347,#ffd36b)}'
    + '.okwG.ok{background:rgba(70,170,90,.18)}.okwR{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.okwR div{text-align:center;padding:8px 4px;border-radius:12px;background:rgba(255,255,255,.06);font-size:11px;font-weight:700;line-height:1.2}'
    + '.okwR div b{display:block;font-size:26px;margin-bottom:3px}.okwR div.kapali{opacity:.35;filter:grayscale(1)}.okwS{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;text-align:center}.okwS div{background:rgba(255,255,255,.06);border-radius:10px;padding:6px 2px;font-size:11px}.okwS b{display:block;font-size:18px;color:#ffd36b}'
    + '#okwBuhar{position:fixed;pointer-events:none}'
    /* Kahvehane teması: klasik Okey'den farklı görünüm (yeşil bitki duvarı + sıva, krem/pirinç düğmeler, yeşil isimlikler, sarkan ampuller) */
    + 'html.okw .bg{background:radial-gradient(ellipse 60% 45% at 50% 38%,rgba(255,200,120,.28),transparent 70%),radial-gradient(circle at 12% 20%,#2f5a2c 0 6%,transparent 7%),radial-gradient(circle at 22% 62%,#3d6b34 0 7%,transparent 8%),radial-gradient(circle at 6% 78%,#24461f 0 8%,transparent 9%),radial-gradient(circle at 30% 30%,#456f37 0 5%,transparent 6%),linear-gradient(90deg,#1c3a1a 0%,#2a4d25 34%,#6b5a44 36%,#8a7656 70%,#6e5c43 100%);filter:blur(7px) brightness(.62)}'
    + 'html.okw .chipbtn{background:linear-gradient(180deg,rgba(250,240,218,.95),rgba(226,206,168,.95));color:#3b2611;border:1px solid #a9844a;box-shadow:0 2px 6px rgba(0,0,0,.35)}'
    + 'html.okw .info,html.okw .hud.msg{background:rgba(33,52,36,.78);border-color:rgba(201,160,78,.7)}'
    + 'html.okw .plabel{background:linear-gradient(180deg,rgba(38,72,44,.95),rgba(20,44,26,.95));border-color:#c9a04e}'
    + 'html.okw .plabel .av{background:radial-gradient(circle at 35% 30%,#fffbe8,#e9d6a8 55%,#b08a4a)}'
    + 'html.okw .abtn.alt{background:linear-gradient(180deg,#3d6b44,#244a2b);box-shadow:0 4px 0 #142c19,0 8px 14px rgba(0,0,0,.45)}'
    + 'html.okw .sheet{background:linear-gradient(180deg,#fbf4e4,#ecdcbc);border-color:#a9844a}'
    + '#okwLamba{position:fixed;left:0;right:0;top:0;height:120px;z-index:2;pointer-events:none}';
  document.head.appendChild(css);
  if (WOWON) document.documentElement.classList.add('okw');
  const isik = document.createElement('div'); isik.id = 'okwIsik'; document.body.appendChild(isik);
  /* sarkan Edison ampuller (SVG, yalnız ekranın üst köşelerinde; masayı ve isimleri kapatmaz) */
  if (WOWON) try { const L = document.createElement('div'); L.id = 'okwLamba'; const amp = (x, h) => '<g transform="translate(' + x + ',0)"><line x1="0" y1="0" x2="0" y2="' + h + '" stroke="#2a1d12" stroke-width="1.6"/><path d="M-9 ' + h + ' h18 l-3 9 h-12z" fill="#b8893c"/><ellipse cx="0" cy="' + (h + 20) + '" rx="9" ry="12" fill="#ffe9b0"/><circle cx="0" cy="' + (h + 20) + '" r="34" fill="url(#okwG)"/><path d="M-3 ' + (h + 14) + ' q3 8 6 0" stroke="#ff9a2e" stroke-width="1.4" fill="none"/></g>';
    L.innerHTML = '<svg width="100%" height="120" preserveAspectRatio="none"><defs><radialGradient id="okwG"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb14a" stop-opacity="0"/></radialGradient></defs>'
      + '<svg x="0" width="26%" height="120" viewBox="0 0 220 120" preserveAspectRatio="xMinYMin meet">' + amp(150, 40) + amp(195, 22) + '</svg>'
      + '<svg x="74%" width="26%" height="120" viewBox="0 0 220 120" preserveAspectRatio="xMaxYMin meet">' + amp(25, 22) + amp(70, 44) + '</svg></svg>';
    document.body.appendChild(L); } catch (e) {}
  const flas = document.createElement('div'); flas.id = 'okwFlas'; document.body.appendChild(flas);
  const flasla = () => { flas.classList.remove('on'); void flas.offsetWidth; flas.classList.add('on'); };

  /* ---------- masada çay bardağı (ince belli) + buhar ---------- */
  const cay = new THREE.Group();
  if (WOWON) try {
    const prof = []; [[.0, 0], [.021, 0], [.023, .004], [.016, .03], [.013, .045], [.017, .062], [.024, .088], [.025, .09]].forEach((p) => prof.push(new THREE.Vector2(p[0], p[1])));
    const cam = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), new THREE.MeshStandardMaterial({ color: 0xf2f6ff, roughness: .08, metalness: .1, transparent: true, opacity: .32, depthWrite: false }));
    const sivi = prof.slice(0, 7).map((p) => new THREE.Vector2(Math.max(0, p.x - .0015), Math.min(p.y, .078)));
    const cayM = new THREE.Mesh(new THREE.LatheGeometry(sivi, 24), new THREE.MeshStandardMaterial({ color: 0xb8401c, emissive: 0x3a0c02, roughness: .2 }));
    const tabak = new THREE.Mesh(new THREE.CylinderGeometry(.05, .042, .006, 28), new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: .3 }));
    const bant = new THREE.Mesh(new THREE.TorusGeometry(.047, .0018, 6, 32), new THREE.MeshStandardMaterial({ color: 0xc9a04e, metalness: .7, roughness: .3 })); bant.rotation.x = Math.PI / 2; bant.position.y = .0035;
    tabak.position.y = .003; cam.position.y = .006; cayM.position.y = .006; cay.add(tabak, bant, cayM, cam);
    cay.scale.setScalar(1.8); cay.position.set(-0.8, 0, 0.7); scene.add(cay);
  } catch (e) {}
  /* buhar: 3 yumuşak hayalet, yalnız oyun açıkken ve ekran görünürken hafifçe yükselir */
  const buhar = [];
  if (WOWON) try { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'); const gr = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const tx = new THREE.CanvasTexture(cv);
    for (let i = 0; i < 3; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0 })); sp.scale.setScalar(.05); scene.add(sp); buhar.push({ sp, f: i / 3 }); } } catch (e) {}

  /* ---------- okey geldi parıltısı ---------- */
  let yildizTx = null;
  function yildiz() { if (yildizTx) return yildizTx; const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.translate(64, 64);
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, 60); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.25, 'rgba(255,215,110,.85)'); gr.addColorStop(1, 'rgba(255,190,60,0)');
    x.fillStyle = gr; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 18 : 62; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a + Math.PI / 8) * 9, Math.sin(a + Math.PI / 8) * 9); } x.closePath(); x.fill();
    yildizTx = new THREE.CanvasTexture(cv); return yildizTx; }
  const parlar = [];
  function okeyParilti(m) {
    try { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: yildiz(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); sp.renderOrder = 9; scene.add(sp); parlar.push({ sp, m, t0: performance.now() }); } catch (e) {}
    parilti(); titre([12, 40, 12]); tost('✨', 'Okey eline geldi!', 'Sakla, bitirirken atarsan iki kat düşer');
  }

  /* ---------- üst bildirim ---------- */
  const tb = document.createElement('div'); tb.id = 'okwTost'; document.body.appendChild(tb); let tbT = null, tbK = [];
  function tost(i, b, s) { tbK.push([i, b, s]); if (tbK.length === 1) tostGoster(); }
  function tostGoster() { const k = tbK[0]; if (!k) return; tb.innerHTML = '<span class="i">' + k[0] + '</span><span>' + k[1] + (k[2] ? '<small>' + k[2] + '</small>' : '') + '</span>'; tb.classList.add('on');
    clearTimeout(tbT); tbT = setTimeout(() => { tb.classList.remove('on'); setTimeout(() => { tbK.shift(); tostGoster(); }, 500); }, 2800); }

  /* ---------- bağlılık: istatistik, günlük görevler, gün serisi, rozetler ---------- */
  const S = LG('okw_ist', { el: 0, kaz: 0, okey: 0, cift: 0, oyun: 0, seri: 0, enSeri: 0, okeyGeldi: 0, gun: '', gunSeri: 0 });
  const R = LG('okw_rozet', {});
  const ROZET = [
    ['ilk', '🥇', 'İlk zafer', (s) => s.kaz >= 1], ['okey', '🃏', 'Okey atarak bitir', (s) => s.okey >= 1], ['cift', '👯', 'Çiftten bitir', (s) => s.cift >= 1],
    ['seri3', '🔥', '3 el üst üste', (s) => s.enSeri >= 3], ['seri5', '☄️', '5 el üst üste', (s) => s.enSeri >= 5], ['k10', '⭐', '10 galibiyet', (s) => s.kaz >= 10],
    ['k50', '🌟', '50 galibiyet', (s) => s.kaz >= 50], ['k100', '👑', '100 galibiyet', (s) => s.kaz >= 100], ['el100', '🪑', '100 el oyna', (s) => s.el >= 100],
    ['oyun', '🏆', 'Bir oyunu kazan', (s) => s.oyun >= 1], ['og10', '✨', 'Okey 10 kez gelsin', (s) => s.okeyGeldi >= 10], ['gun7', '📅', '7 gün üst üste', (s) => s.gunSeri >= 7],
  ];
  const HAVUZ = [['el', 5, '5 el oyna', '🪑'], ['kaz', 2, '2 el kazan', '🏅'], ['kaz', 3, '3 el kazan', '🏅'], ['okeyGeldi', 2, 'Okey 2 kez eline gelsin', '✨'], ['el', 8, '8 el oyna', '🪑'], ['seriG', 2, '2 el üst üste kazan', '🔥'], ['okey', 1, 'Okey atarak bitir', '🃏'], ['cift', 1, 'Çiftten bitir', '👯']];
  function gorevler() { let g = LG('okw_gorev', null); const b = bugun(); if (g && g.gun === b) return g;
    let h = 0; for (const c of b) h = (h * 31 + c.charCodeAt(0)) >>> 0; const sec = [], kul = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
    const kolay = [0, 4], orta = [1, 2, 3, 5], zor = [6, 7]; [kolay, orta, zor].forEach((l) => { const i = l[h % l.length]; h = (h * 1103515245 + 12345) >>> 0; if (kul.has(i)) { sec.push(i); kul.delete(i); } });
    g = { gun: b, l: sec.map((i) => ({ k: HAVUZ[i][0], h: HAVUZ[i][1], ad: HAVUZ[i][2], ic: HAVUZ[i][3], n: 0 })), bitti: false }; LP('okw_gorev', g); return g; }
  function gorevIlerle(k, n) { const g = gorevler(); let tam = false; g.l.forEach((x) => { if (x.k !== k || x.n >= x.h) return; x.n = Math.min(x.h, x.n + n); if (x.n >= x.h) { tost(x.ic, 'Günlük görev tamam!', x.ad); zil([880, 1108.7, 1318.5], .08, .08); tam = true; } });
    if (tam && !g.bitti && g.l.every((x) => x.n >= x.h)) { g.bitti = true; setTimeout(() => { tost('🏆', 'Günün ustası!', 'Bugünün 3 görevini de bitirdin'); zaferSes(); konfeti(60); }, 3200); } LP('okw_gorev', g); }
  function rozetBak() { ROZET.forEach((r) => { if (!R[r[0]] && r[3](S)) { R[r[0]] = Date.now(); LP('okw_rozet', R); tost(r[1], 'Yeni rozet: ' + r[2], 'Başarımlar\'da görebilirsin'); zil([659.25, 987.77, 1318.5], .1, .1); } }); }
  function kaydet() { LP('okw_ist', S); }
  (function gunKontrol() { const b = bugun(); if (S.gun === b) return; const dun = new Date(Date.now() - 864e5), db = dun.getFullYear() + '-' + (dun.getMonth() + 1) + '-' + dun.getDate();
    S.gunSeri = S.gun === db ? S.gunSeri + 1 : 1; S.gun = b; kaydet(); gorevler();
    setTimeout(() => { tost('☕', S.gunSeri > 1 ? S.gunSeri + '. gün üst üste, hoş geldin!' : (WOWON ? 'Kahvehaneye hoş geldin!' : 'Okey masasına hoş geldin!'), 'Bugünün 3 görevi seni bekliyor'); rozetBak(); }, 1500); })();
  function konfeti(n) { const colors = ['#ffd36b', '#ffb347', '#fff6d0', '#e8a33d', '#ffffff']; for (let i = 0; i < n; i++) { const f = document.createElement('div'); f.className = 'confetti'; f.style.left = (Math.random() * 100) + 'vw'; f.style.background = colors[i % colors.length];
    f.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px'); f.style.setProperty('--r', (Math.random() * 1080) + 'deg'); f.style.animationDuration = (2.2 + Math.random() * 2.5) + 's'; f.style.animationDelay = (Math.random() * .6) + 's'; document.body.appendChild(f); setTimeout(() => f.remove(), 5600); } }

  /* el bitti: celebrate'ten çağrılır (online ve bilgisayara karşı aynı yol) */
  function el(title, sub, mine) {
    if (/OYUNU KAZAN/.test(title)) { if (mine) { S.oyun++; kaydet(); rozetBak(); } return; }
    const kazandim = /^(KAZANDIN|BİTİRDİN|OKEY İLE BİTİRDİN)!?$/.test(title), okeyle = /Okey atarak/.test(sub || ''), cift = /Çiftten/.test(sub || '');
    S.el++; gorevIlerle('el', 1);
    if (kazandim) { S.kaz++; S.seri++; S.enSeri = Math.max(S.enSeri, S.seri); gorevIlerle('kaz', 1); if (okeyle) { S.okey++; gorevIlerle('okey', 1); } if (cift) { S.cift++; gorevIlerle('cift', 1); } if (S.seri >= 2) gorevIlerle('seriG', S.seri >= 2 ? 1 : 0); }
    else S.seri = 0;
    kaydet(); setTimeout(rozetBak, 3400);
    return kazandim ? S.seri : 0;
  }
  /* kutlama: mevcut kutlamanın üstüne ışık patlaması, parlayan başlık, dönen ışınlar, zafer zili */
  function kutla(title, sub, mine) {
    const seri = el(title, sub, mine); const c = $('cele'); if (!c) return;
    const okeyle = /Okey atarak|OKEY İLE/.test((title || '') + (sub || ''));
    c.classList.remove('okwP'); void c.offsetWidth; c.classList.add('okwP');
    let is = c.querySelector('.okwIs'); if (!is) { is = document.createElement('div'); is.className = 'okwIs'; c.prepend(is); } is.style.display = (mine || okeyle) ? '' : 'none';
    let sr = c.querySelector('.okwSeri'); if (!sr) { sr = document.createElement('div'); sr.className = 'okwSeri'; c.appendChild(sr); }
    sr.textContent = seri >= 2 ? '🔥 ' + seri + ' el üst üste!' : '';
    if (mine || okeyle) { flasla(); zaferSes(); titre([30, 60, 30, 60, 80]); if (okeyle) { gumbur(); konfeti(70); } }
  }

  /* her karede (çok ucuz): okey geldi, gösterge açıldı, taş atıldı izleri + parıltı/buhar canlandırması */
  let gorulen = new WeakSet(), sonInd = false, sonD0 = 0, sonFaz = '';
  function tick(now) {
    if (G.phase !== sonFaz) { if (G.phase === 'deal' || G.phase === 'dice') gorulen = new WeakSet(); sonFaz = G.phase; }
    if (G.indOpen && !sonInd && G.phase !== 'idle') gostergeSes(); sonInd = !!G.indOpen;
    if (G.indOpen && G.okey && G.phase !== 'deal') for (const m of myTiles) { if (!m || gorulen.has(m)) continue; gorulen.add(m);
      if (m.userData.code === G.okey) { S.okeyGeldi++; kaydet(); gorevIlerle('okeyGeldi', 1); okeyParilti(m); } }
    const d0 = G.disc && G.disc[0] ? G.disc[0].length : 0; if (d0 > sonD0) { setTimeout(tok, 380); titre(10); } sonD0 = d0;
    for (let i = parlar.length - 1; i >= 0; i--) { const p = parlar[i], t = (now - p.t0) / 1400; if (t >= 1 || !p.m.parent) { scene.remove(p.sp); p.sp.material.dispose(); parlar.splice(i, 1); continue; }
      p.sp.position.copy(p.m.position); p.sp.position.y += .03; const k = Math.sin(t * Math.PI); p.sp.scale.setScalar(.06 + .1 * k); p.sp.material.rotation = t * 2.4; p.sp.material.opacity = k; }
    if (buhar.length && !document.hidden) for (const b of buhar) { b.f = (b.f + .0035) % 1; const f = b.f; b.sp.position.set(cay.position.x + Math.sin(f * 6 + b.f * 9) * .01, .16 + f * .16, cay.position.z);
      b.sp.scale.setScalar(.04 + f * .07); b.sp.material.opacity = Math.sin(f * Math.PI) * .32; }
  }

  /* başarımlar paneli */
  function menu() {
    let m = $('okwPanel'); if (!m) { m = document.createElement('div'); m.id = 'okwPanel'; m.className = 'modal hidden'; m.innerHTML = '<div class="sheet"><h2>🏅 Başarımlar</h2><div id="okwIc"></div><button class="mback" id="okwKap">‹ Kapat</button></div>'; document.body.appendChild(m);
      m.querySelector('#okwKap').onclick = () => m.classList.add('hidden'); m.addEventListener('click', (e) => { if (e.target === m) m.classList.add('hidden'); }); }
    const g = gorevler();
    m.querySelector('#okwIc').innerHTML = '<div class="sub">☕ ' + (S.gunSeri || 1) + '. gün · 🔥 en uzun seri ' + S.enSeri + ' el</div>'
      + '<h3>Bugünün görevleri</h3>' + g.l.map((x) => '<div class="okwG' + (x.n >= x.h ? ' ok' : '') + '"><span style="font-size:22px">' + (x.n >= x.h ? '✅' : x.ic) + '</span><span class="b">' + x.ad + '<div class="bar"><i style="width:' + Math.round(x.n / x.h * 100) + '%"></i></div></span><span>' + x.n + '/' + x.h + '</span></div>').join('')
      + '<h3>Rozetler</h3><div class="okwR">' + ROZET.map((r) => '<div class="' + (R[r[0]] ? '' : 'kapali') + '"><b>' + r[1] + '</b>' + r[2] + '</div>').join('') + '</div>'
      + '<h3>İstatistik</h3><div class="okwS"><div><b>' + S.el + '</b>el</div><div><b>' + S.kaz + '</b>galibiyet</div><div><b>' + S.okey + '</b>okeyle</div><div><b>' + S.cift + '</b>çiftten</div></div>';
    m.classList.remove('hidden');
  }
  /* başlangıç menüsüne düğme + başlık */
  try { const sm = window.__okwSira ? window.__okwSira() : $('smMain'); if (sm) { const b = document.createElement('button'); b.className = 'mbtn'; b.innerHTML = '<span class="ic">🏅</span><span><b>Başarımlar</b></span>'; b.onclick = menu; sm.appendChild(b); }
    const h = document.querySelector('#startMenu h2'); if (h && WOWON) h.textContent = '☕ Okey'; } catch (e) {}
  return { tick, kutla, el, menu, ac: ortamBasla };
})();

function celebrate(title, sub, mine) {
  const okeyFin = /Okey atarak/.test(sub || ''); /* okeyle bitti: herkes için alkış */
  if (okeyFin) { title = title.replace(/^KAZANDIN!$|^BİTİRDİN!$/, 'OKEY İLE BİTİRDİN!').replace(/ (KAZANDI|BİTİRDİ)!$/, ' OKEY İLE BİTİRDİ!'); mine = true; }
  const c = $('cele'); $('celeT').textContent = title; $('celeS').textContent = sub; c.classList.remove('hidden');
  if (mine) applause(); else noise(0, .3, .3, 600);
  const colors = ['#ffd36b', '#ff5a6f', '#ffffff', '#2fae66', '#6c8cff', '#ff9f1c'];
  for (let i = 0; i < 90; i++) { const f = document.createElement('div'); f.className = 'confetti'; f.style.left = (Math.random() * 100) + 'vw'; f.style.background = colors[i % colors.length];
    f.style.setProperty('--dx', (Math.random() * 240 - 120) + 'px'); f.style.setProperty('--r', (Math.random() * 1080) + 'deg'); f.style.animationDuration = (2.2 + Math.random() * 2.5) + 's'; f.style.animationDelay = (Math.random() * .8) + 's';
    document.body.appendChild(f); setTimeout(() => f.remove(), 5600); }
  G.celeHold = false; { const o = $('celeR'); if (o) o.innerHTML = ''; }
  setTimeout(() => { if (!G.celeHold) c.classList.add('hidden'); }, 3100);
  try { WOW.kutla(title, sub, mine); } catch (e) {}
}
function showScores(w, how, okeyDiscard) {
  const view = w === -2 && G.phase !== 'over'; // oyun sürerken "Puan tablosu"na basıldı: el bitmiş gibi gösterme
  $('scTitle').textContent = view ? '📋 Puan tablosu' : (w < 0 ? '🤝 El berabere' : (w === 0 ? '🏆 Kazandın!' : '🏆 ' + NAMES[w] + ' kazandı'));
  $('scSub').textContent = (G.hand + 1) + '. el · ' + (view ? 'oyun sürüyor' : (w < 0 ? 'ortada taş kalmadı' : how));
  $('okBtn').textContent = view ? '✓ Kapat' : '✓ Tamam — sonraki el';
  $('scGost').innerHTML = ''; $('scoreModal').querySelector('.sheet').classList.remove('bitti'); $('okCik').style.display = 'none'; const gi = document.createElement('img'); gi.src = '/img/tiles/' + G.ind + '.png'; gi.className = 'gimg';
  const oi = document.createElement('img'); oi.src = '/img/tiles/' + G.okey + '.png'; oi.className = 'gimg';
  const sp = document.createElement('span'); sp.textContent = ' Gösterge  →  Okey ';
  if (G.ind && G.okey && G.indOpen) { $('scGost').appendChild(gi); $('scGost').appendChild(sp); $('scGost').appendChild(oi); }
  const tb = $('scRows'); tb.innerHTML = '';
  const order = [0, 1, 2, 3].sort((a, b) => G.scores[b] - G.scores[a]);
  order.forEach((s) => { const tr = document.createElement('tr'); if (s === w) tr.className = 'win';
    [(s === w ? '👑 ' : '') + NAMES[s], s === w ? '—' : (G.lastDelta && G.lastDelta[s] ? String(G.lastDelta[s]) : '0'), String(G.scores[s])].forEach((v) => { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
    tb.appendChild(tr); });
  if (G.celeHold) celeDone(); /* kutlama (bitirenin ıstakası) kapanır, puan tablosu açılır */
  $('scCol').textContent = 'Kalan puan'; $('scNote').textContent = 'Herkes 20 puanla başlar. Bitiren dışındakiler 2 düşer; okey atarak ya da çiftten bitirince düşüş ikiye katlanır. Biri 0 puana inince oyun biter, en çok puanı kalan kazanır.';
  $('scoreModal').classList.remove('hidden'); fitScore(); scoreEnd(view);
}
function fitModal(m) { /* pencere (menü, puan tablosu, zorluk) ekrana tam sığsın: gerekirse küçülür */
  if (!m || m.classList.contains('hidden')) return; const sh = m.querySelector('.sheet'); if (!sh) return;
  sh.style.maxHeight = 'none'; sh.style.overflow = 'visible'; sh.style.transformOrigin = '50% 50%';
  const ah = m.clientHeight - 12, aw = m.clientWidth - 12, k = Math.min(1, ah / sh.offsetHeight, aw / sh.offsetWidth);
  const tf = k < 0.999 ? 'scale(' + k.toFixed(3) + ')' : ''; if (sh.style.transform !== tf) sh.style.transform = tf;
}
function fitScore() { requestAnimationFrame(() => fitModal($('scoreModal'))); }
(function () { const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver((es) => es.forEach((e) => fitModal(e.target.closest('.modal')))) : null;
  const hook = () => document.querySelectorAll('.modal').forEach((m) => { if (m._fit) return; m._fit = 1; const sh = m.querySelector('.sheet'); if (ro && sh) ro.observe(sh);
    new MutationObserver(() => requestAnimationFrame(() => fitModal(m))).observe(m, { attributes: true, attributeFilter: ['class'] }); });
  hook(); setInterval(hook, 1500); window.addEventListener('resize', () => document.querySelectorAll('.modal').forEach((m) => fitModal(m))); })();
window.addEventListener('resize', () => { const m = $('scoreModal'); if (m && !m.classList.contains('hidden')) fitScore(); });
let toastT; function toast(t) { const e = $('toast'); e.textContent = t; e.style.whiteSpace = 'pre-line'; e.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(() => e.style.opacity = '0', /\n/.test(t) ? 3200 : 1800); }

// ---------- Dokunma & sürükleme ----------
const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2();
let drag = null;
function setPtr(e) { const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); }
function screenOf(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight }; }
canvas.addEventListener('pointerdown', (e) => {
  unlock(); setPtr(e);
  if (drag) { const old = drag; drag = null; clearTimeout(old.lp); if (old.m && old.m.userData.slot != null) placeMine(old.m.userData.slot, old.m, 160, 0, 0.01); } /* yarım kalmış (iptal edilen) sürükleme takılı kalmasın */
  const mine = R2.on ? [] : myTiles.filter(Boolean);
  const hit = ray.intersectObjects(mine, false)[0];
  if (hit) {
    const m = hit.object; const camDir = new THREE.Vector3(); camera.getWorldDirection(camDir);
    drag = { id: e.pointerId, t0: performance.now(), m, sx: e.clientX, sy: e.clientY, moved: false, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.negate(), m.position.clone()) };
    const d0 = drag; d0.lp = setTimeout(() => { if (drag === d0 && !d0.moved && flipOkey(m)) d0.flipped = true; }, 480); /* okeye basılı tut: ters çevir */
    canvas.setPointerCapture(e.pointerId); return;
  }
  // desteye ya da soldakinin taşına dokunma
  if (G.turn === 0 && G.phase === 'draw') {
    const ld = G.disc[3]; const top = ld.length ? ld[ld.length - 1] : null;
    if (top && ray.intersectObject(top, false).length) { r2DrawStart(e, true); return; }
    const hitDeck = ray.intersectObjects(act.concat([hub]), true).length; /* yalnızca ortadaki kule (yedek dizilerden çekilmez) */
    if (hitDeck) { r2DrawStart(e, false); return; }
    // telefonda küçük hedef: ekranda yakın dokunuş da sayılsın (deste ya da soldakinin taşı, hangisi yakınsa)
    { const r = canvas.getBoundingClientRect(), tx = e.clientX - r.left, ty = e.clientY - r.top, tol = Math.max(56, Math.min(r.width, r.height) * 0.14);
      const dd = (v) => { const s = screenOf(v); return Math.hypot(s.x - tx, s.y - ty); };
      const dDeck = dd(actPos(5)), dLeft = top ? dd(top.position) : 1e9;
      if (Math.min(dDeck, dLeft) < tol) { r2DrawStart(e, dLeft < dDeck); return; } }
    toast('Ortadaki desteden ya da ' + gen(NAMES[3]) + ' attığı taştan tutup ıstakana sürükle');
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (R2.ghost) { r2DrawMove(e); return; }
  if (!drag) return;
  if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
  if (!drag.moved) return;
  setPtr(e); const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(drag.plane, p)) { drag.m.position.copy(p); drag.m.position.y += 0.01; }
});
canvas.addEventListener('pointerup', (e) => {
  if (R2.ghost) { r2DrawEnd(e); return; }
  if (!drag || (drag.id != null && e.pointerId !== drag.id)) return; const d = drag; drag = null; clearTimeout(d.lp);
  const m = d.m;
  if (d.flipped) return;
  if (!d.moved && performance.now() - d.t0 >= 480 && flipOkey(m)) return; /* basılı tutma (zamanlayıcı gecikse bile) */
  if (!d.moved && m.userData.code === G.okey) { const now = performance.now(); if (NET._lastTap && NET._lastTap.m === m && now - NET._lastTap.t < 380) { NET._lastTap = null; flipOkey(m); return; } NET._lastTap = { m, t: now }; } /* okeye çift dokun: ters çevir */
  if (!d.moved) { // dokunma: seç/kaldır
    m.userData.sel = !m.userData.sel; clack();
    const [tier, idx] = slotOf(m.userData.slot); const p = slotWorld(0, tier, idx); if (m.userData.sel) p.y += 0.035;
    animate(m, p, slotQuat(0), 160, 0, 0); return;
  }
  // bırakma yeri
  const topRow = screenOf(slotWorld(0, 1, 7));
  if (nearHub(e.clientX, e.clientY)) { meFinish(m); return; } /* bitirmek: yalnızca gösterge taşının tam üstüne bırakınca (ortaya atınca bitmesin) */
  if (e.clientY < topRow.y - 70 || nearMyDisc(e.clientX, e.clientY, topRow.y)) { meDiscard(m); return; }
  // en yakın yuva
  let best = -1, bd = 1e9;
  for (let i = 0; i < 30; i++) { const [tier, idx] = slotOf(i); const s = screenOf(slotWorld(0, tier, idx)); const dd = Math.hypot(s.x - e.clientX, s.y - e.clientY); if (dd < bd) { bd = dd; best = i; } }
  const from = m.userData.slot;
  if (best >= 0 && best !== from) {
    myTiles[from] = null; /* araya koy: diğer taşlar kayarak yer açar */
    if (makeRoom(best)) { myTiles[best] = m; placeMine(best, m, 200, 0, 0.01); clack(); return; }
    const other = myTiles[best]; myTiles[from] = other || null; myTiles[best] = m; if (other) placeMine(from, other, 220, 0, 0.02);
  }
  placeMine(myTiles[best] === m ? best : from, m, 200, 0, 0.01);
  clack();
});
// ---------- İsim etiketleri (2D) ----------
const labels = [1, 2, 3].map((s) => $('lb' + s));
labels.forEach((lb, k) => { const n = NAMES[k + 1]; lb.querySelector('b').textContent = n; lb.querySelector('.av').textContent = n.charAt(0).toLocaleUpperCase('tr'); });
function updateLabels() {
  const ws = (NET.on && NET.snap && NET.snap.watchers) || [];
  const tk = window.CALL && CALL.talking ? CALL.talking() : [];
  [1, 2, 3].forEach((v) => { const x = NET.on && NET.snap ? NET.snap.seats[(v + NET.my) % 4] : null; $('lb' + v).classList.toggle('talk', !!x && tk.length > 0 && (tk.includes(x.ph) || tk.includes('n:' + x.name))); });
  [1, 2, 3].forEach((s) => { const real = (s + NET.my) % 4, wn = ws.filter((w) => w.peek === real).map((w) => w.name); $('c' + s).textContent = seats[s].tiles.length + ' taş · ' + G.scores[s] + (is101() ? ' ceza' + (O.opened[s] ? ' · açtı ' + (O.pair[s] ? O.openVal[s] + ' çift' : O.openVal[s]) : '') : ' puan') + (wn.length ? ' · 👁 ' + wn.join(', ') : ''); });
}
const tmpV = new THREE.Vector3();
const SIDE_SQ = 0.45; /* yan ıstakalar ince (yatay) */
const X1 = new THREE.Vector3(1, 0, 0);
function sideTilt(s) { return (s === 1 || s === 3) && CAMT.mode ? (window.__tilt != null ? window.__tilt : (s === 3 ? -0.2 : -0.12)) /* soldaki ıstaka daha dik (yaklaşık %15) */ /* yan ıstakaların oymalı yüzü masaya 90 derece dik */ : 0; }
function tidyOpp(land) { // yatay: rakip taşları ıstakada boşluksuz, ortalı ve alçak dursun (sadece üst kenarı görünsün)
  for (let s = 1; s < 4; s++) {
    const ts = seats[s].tiles.filter((t) => !anims.some((a) => a.obj === t)); const n = ts.length; if (!n) continue;
    if (!land) { ts.forEach((t, r) => { if (!t.userData.sq) return; t.userData.sq = 0; t.visible = true; t.scale.setScalar(1); t.position.copy(slotWorld(s, r < 11 ? 1 : 0, r < 11 ? r : r - 11)); t.quaternion.copy(slotQuat(s)); }); continue; }
    const up = Math.ceil(n / 2), q = slotQuat(s); /* oyundaki gibi ıstakada yatık */
    const one = s !== 2 && CAMT.mode && n <= 15; /* yakın görünüm: yan ıstakalarda taşlar tek sıra, ıstakanın boyunca kanala oturur */
    ts.forEach((t, r) => { const tier = one ? 1 : (r < up ? 1 : 0), cnt = one ? n : (tier ? up : n - up), j = one ? r : (tier ? r : r - up), i = Math.floor((15 - cnt) / 2) + j;
      let p = slotWorld(s, tier, Math.max(0, Math.min(14, i))), qq = q;
      if (one) { /* yakın görünüm: taşlar boşluksuz, sıkı bir sıra (gerçek ıstakadaki gibi) */
        const xc = -RL / 2 + 0.03 + 7 * (TW + 0.004) + TW / 2, x = xc + (j - (n - 1) / 2) * TW * 1.01;
        p = new THREE.Vector3(x, 0.1134 + 0.004, 0.74 - 0.043 + bendZ(x)).applyAxisAngle(Y, SEAT_ANGLES[s]); }
      if (s !== 2 && SIDE_SQ !== 1) { /* yan ıstaka inceltildi: taşın tabanı kanalda kalsın, yatıklığı ıstakayla birlikte daralsın */
        const a = SEAT_ANGLES[s], lp = p.clone().applyAxisAngle(Y, -a), u = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(LEAN, 0, 0));
        const b = lp.clone().addScaledVector(u, -TH / 2); b.z = 0.74 + (b.z - 0.74) * SIDE_SQ;
        const u2 = new THREE.Vector3(0, u.y, u.z * SIDE_SQ).normalize();
        lp.copy(b).addScaledVector(u2, TH / 2); p = lp.applyAxisAngle(Y, a);
        qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan2(u2.z, u2.y), a, 0, 'YXZ'));
      }
      if (one) p = p.clone().add(new THREE.Vector3(0, -(window.__oppSink != null ? window.__oppSink : 0.022), 0)); /* kanala gömülsün: sadece ince üst kenar görünsün */
      const tl = sideTilt(s); if (tl) { /* yakın görünüm: yan ıstaka dışa doğru yatık (eğimli), taşlar da onunla birlikte */
        const a = SEAT_ANGLES[s], lp = p.clone().applyAxisAngle(Y, -a); lp.z -= 0.74; lp.applyAxisAngle(X1, tl); lp.z += 0.74; p = lp.applyAxisAngle(Y, a);
        qq = new THREE.Quaternion().setFromAxisAngle(Y, a).multiply(new THREE.Quaternion().setFromAxisAngle(X1, tl)).multiply(new THREE.Quaternion().setFromAxisAngle(Y, -a)).multiply(qq); }
      if (!t.userData.sq || t.position.distanceToSquared(p) > 1e-7) { t.userData.sq = 1; t.position.copy(p); t.quaternion.copy(qq); t.scale.setScalar(1); } });
  }
}
function placeLabels() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  [1, 2, 3].forEach((s, i) => {
    const near = R2.on || !!CAMT.mode; /* ekranda ıstaka ya da yakın görünüm: isimler ıstakanın önünde, küçük */
    const el = labels[i]; const side = near && s !== 2; let lw = (el.offsetWidth || 150) / 2, lh = (el.offsetHeight || 40) / 2; if (side) { const t = lw; lw = lh; lh = t; }
    // isim, oyuncunun ıstakasının hemen önünde (masa tarafında), küçük ve yatay
    tmpV.set(0, near ? (s === 2 ? (CAMT.mode ? (window.__lbY || 0.0805) : 0.05) : 0.14) : 0.3, near ? (s === 2 ? (CAMT.mode ? (window.__lbZ || 0.693) : 0.71) : 0.745) : 0.74) /* karşının ismi ıstakasının önünde: attığı taşların üstüne binmesin */.applyAxisAngle(Y, SEAT_ANGLES[s]).project(camera);
    const x = (tmpV.x + 1) / 2 * w, y = (1 - tmpV.y) / 2 * h;
    const minT = (!near && s !== 2 && w > h) ? 58 + lh : lh + 4; /* yan isimler üst tuşların altına girmesin */
    el.style.left = Math.max(lw + 4, Math.min(w - lw - 4, x)) + 'px'; el.style.top = Math.max(minT, Math.min(h - lh - 4, y)) + 'px';
    if (side && w > h) { // yatay: isim ıstakanın önünde, ıstakaya paralel
      const a = tmpV.set(-0.4, 0.02, 0.6).applyAxisAngle(Y, SEAT_ANGLES[s]).project(camera), ax = (a.x + 1) / 2 * w, ay = (1 - a.y) / 2 * h;
      const b = tmpV.set(0.4, 0.02, 0.6).applyAxisAngle(Y, SEAT_ANGLES[s]).project(camera), bx = (b.x + 1) / 2 * w, by = (1 - b.y) / 2 * h;
      let ang = Math.atan2(by - ay, bx - ax) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
      el.style.left = ((ax + bx) / 2) + 'px'; el.style.top = ((ay + by) / 2) + 'px'; el.style.transform = 'translate(-50%,-50%) rotate(' + ang.toFixed(1) + 'deg)';
    } else if (el.style.transform) el.style.transform = '';
  });
}

/* görüntülü konuşma: rakibin kamerası kendi ıstakasının arka (oyuncu) tarafında, ıstakayı örtmeden; herkes eşit boyda */
function camSize() { return Math.max(72, Math.min(96, innerHeight * 0.22)); }
function camSpot(v) {
  const r = canvas.getBoundingClientRect(), w = camSize(), h = w * 3 / 4, pts = [];
  for (const a of [-0.5, 0.5]) for (const b of [0, 0.13]) for (const c of [0.68, 0.84]) { tmpV.set(a, b, c).applyAxisAngle(Y, SEAT_ANGLES[v]).project(camera); pts.push([r.left + (tmpV.x + 1) / 2 * r.width, r.top + (1 - tmpV.y) / 2 * r.height]); }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), gap = 4, top = 4;
  if (v === 2) { /* karşı: ıstakanın arkası (üstü). Görüntü boyu herkeste aynı; deste, gösterge, atılan taşlar ve açılan perler açık kalır, düğmelere binmez */
    const S = (x, y, z) => { tmpV.set(x, y, z).project(camera); return [r.left + (tmpV.x + 1) / 2 * r.width, r.top + (1 - tmpV.y) / 2 * r.height]; };
    const box = (ps, m) => { const X = ps.map((p) => p[0]), Yy = ps.map((p) => p[1]); return { l: Math.min(...X) - m, r: Math.max(...X) + m, t: Math.min(...Yy) - m, b: Math.max(...Yy) + m }; };
    const obs = [], bb = new THREE.Box3(); [...act, indicator].forEach((m) => { if (!m || !m.parent || !m.visible) return; bb.setFromObject(m); const cs = []; for (const X of [bb.min.x, bb.max.x]) for (const Yv of [bb.min.y, bb.max.y]) for (const Z of [bb.min.z, bb.max.z]) cs.push(S(X, Yv, Z)); obs.push(box(cs, 6)); }); /* ortadaki deste ve gösterge (gerçek boyu) */
    for (let s = 0; s < 4; s++) { const dp = []; for (let k = 1; k <= 6; k++) { const p = discPos(s, k); for (const dx of [-0.05, 0.05]) for (const dz of [-0.05, 0.05]) dp.push(S(p.x + dx, p.y + 0.02, p.z + dz)); } obs.push(box(dp, 4)); } /* atılan taşlar (dört köşe) */
    if (is101() && O.melds && O.melds.length) O.melds.forEach((m) => m.meshes.forEach((t) => { if (t && t.position.z < -0.15) obs.push(box([S(t.position.x - 0.03, t.position.y, t.position.z - 0.04), S(t.position.x + 0.03, t.position.y + 0.02, t.position.z + 0.04)], 3)); })); /* karşı taraftaki açılmış perler */
    document.querySelectorAll('button, .topbar a, .plabel').forEach((b) => { if (!b.offsetParent || b.closest('.cv-tile,#cvBar,#cvJoin')) return; const q = b.getBoundingClientRect(); if (!q.width || q.width > innerWidth * 0.5 || q.top > innerHeight * 0.6) return; const lab = b.classList.contains('plabel'); obs.push({ l: q.left - 4, r: q.right + 4, t: q.top - 2, b: q.bottom + 2, btn: lab ? 0 : 1, w8: b.id === 'lb2' ? 0.05 : lab ? 0.4 : 3 }); }); /* karşının isim etiketi kapanabilir (görüntüde adı yazıyor) */
    for (const sv of [1, 3]) { const q = camSpot(sv); obs.push({ l: q.x - w / 2 - 6, r: q.x + w / 2 + 6, t: q.y - h / 2 - 6, b: q.y + h / 2 + 6, btn: 1 }); } /* yan oyuncuların görüntüleri */
    { const sv = $('cvSelf'); if (sv && sv.offsetParent) { const q = sv.getBoundingClientRect(); obs.push({ l: q.left - 6, r: q.right + 6, t: q.top - 6, b: q.bottom + 6, btn: 1 }); } } /* kendi görüntüm */
    const cost = (cx, cy) => { const a = { l: cx - w / 2, r: cx + w / 2, t: cy - h / 2, b: cy + h / 2 }; let c = 0; if (a.l < 4 || a.r > innerWidth - 4 || a.t < 2) c += 1e7; obs.forEach((q) => { const ox = Math.min(a.r, q.r) - Math.max(a.l, q.l), oy = Math.min(a.b, q.b) - Math.max(a.t, q.t); if (ox > 0 && oy > 0) c += ox * oy * (q.w8 != null ? q.w8 : q.btn ? 3 : 1); }); return c; };
    const cy0 = Math.max(top + h / 2, y0 - gap - h / 2), cands = [];
    for (const cy of [cy0, top + h / 2, cy0 + h * 0.25]) for (let cx = w / 2 + 6; cx <= innerWidth - w / 2 - 6; cx += 6) cands.push([cx, cy, Math.abs(cx - (x0 + x1) / 2) * 0.02 + Math.abs(cy - cy0) * 0.05]);
    let best = null, bc = 1e18; cands.forEach(([cx, cy, pen]) => { const c = cost(cx, cy) + pen; if (c < bc) { bc = c; best = [cx, cy]; } });
    return { x: best[0], y: best[1], w, c: 1 };
  }
  /* yanlar: ıstakanın arka (dış) tarafı, ıstakanın uzak ucu hizasında; sağdaki düğmelere ve isimlere binmez */
  const cy = Math.max(top + 40 + h / 2, y0 + h / 2), near = pts.filter((p) => p[1] <= cy + h / 2 + 10);
  const left = (x0 + x1) / 2 < r.left + r.width / 2, nx = near.length ? near.map((p) => p[0]) : xs;
  return { x: left ? Math.min(...nx) - gap - w / 2 : Math.max(...nx) + gap + w / 2, y: cy, w, c: 1 };
}
// ---------- Kamera ----------
// alttaki büyük 2D ıstaka açıkken: masa ıstakanın üstünde kalan alana, tepeden ve net sığdırılır
const R2 = { on: false, h: 0, cols: 15, rows: 2, tw: 40, th: 56, gap: 3, rg: 8, x0: 0, top: 0, divs: new Map(), drag: null, ghost: null, want: null, sig: '' };
const CAMT = { p: null, l: null, cl: null, mode: null, moving: false };
function playZoom() { return !R2.on && G.phase !== 'deal' && G.phase !== 'dice' && myTiles.some(Boolean) && window.innerWidth > window.innerHeight; }
function resize() {
  // yatayda masa büyük ıstakanın arkasına kadar uzansın (kendi masa ıstakam zaten alttaki ıstakada); masa büyük görünür
  const land = R2.on && window.innerWidth > window.innerHeight, ov = land ? Math.round(R2.h * 0.5) : 0;
  const w = window.innerWidth, h = Math.max(140, window.innerHeight - R2.h + ov);
  canvas.style.height = h + 'px'; canvas.style.bottom = 'auto';
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const portrait = h > w;
  const narrow = Math.min(w, h) < 360;
  const asp = w / h;
  if (R2.on) {
    camera.fov = 38; const tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // karşıdaki üç ıstaka da tamamen görünsün (yan ıstakalar ve üstteki dahil)
    // yatayda masa ekranı doldursun: kendi masa ıstakam zaten alttaki büyük ıstakada görünüyor, onun ön kısmı kırpılır
    const fv = (h - ov) / h; const zMin = portrait ? -0.93 : -0.64, zVis = portrait ? 0.93 : 0.76, zMax = zMin + (zVis - zMin) / fv;
    const hx = portrait ? 0.85 : 0.92, cz = (zMin + zMax) / 2, hz = (zMax - zMin) / 2; // dikeyde dış ahşap kenar biraz kırpılır, masa büyür
    let d = Math.max(hz / tf, hx / (tf * asp)) * 1.02;
    camera.position.set(0, d, cz + d * 0.17); camera.lookAt(0, 0, cz);
    camera.userData.sy = 1; camera.userData.ty = 0; camera.userData.sx = 1; camera.updateProjectionMatrix();
    camera.clearViewOffset();
    seats.forEach((st) => { if (st.lid) st.lid.visible = false; }); /* dikeyde de yataydaki görünüm */
    if (R2.el && R2.el.offsetWidth) { // yatay: masanın ön kenarı alttaki ıstaka genişliğinde, karşı ıstaka üst çubuğun altında
      camera.updateProjectionMatrix();
      const RW = portrait ? w * 0.99 : R2.el.offsetWidth * (window.__tiltRW || 0.80) /* masa biraz daha dik */, visH = h - ov, top = portrait ? 70 : 46;
      const near = new THREE.Vector3(1.0, 0, 0.66), nearC = new THREE.Vector3(0, 0, 0.66), far = new THREE.Vector3(0, 0.14, -0.86), v = new THREE.Vector3();
      const put = (k, dd) => { camera.position.set(0, dd, dd * k); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); };
      const sx = (p) => (v.copy(p).project(camera).x + 1) / 2 * w, sy = (p) => (1 - v.copy(p).project(camera).y) / 2 * h;
      let best = null;
      for (let k = 0.15; k <= 1.6; k += 0.05) {
        let lo = 0.3, hi = 12; for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; put(k, m); if (sx(near) - w / 2 > RW / 2) lo = m; else hi = m; }
        put(k, hi); const span = sy(nearC) - sy(far);
        if (span <= visH - top) { best = { k, d: hi, dy: sy(nearC) - visH }; break; }
      }
      if (best) { put(best.k, best.d); d = best.d; camera.setViewOffset(w, h, 0, Math.round(best.dy), w, h); }
      if (!portrait) { /* masa enine uzasın; sağ-sol ıstakalar ekranda tam kalsın */
        camera.updateProjectionMatrix(); camera.updateMatrixWorld(); let mx = 0;
        for (const z of [-0.9, -0.5, 0, 0.4, 0.62]) for (const y of [0.02, 0.22]) { v.set(1.0, y, z).project(camera); mx = Math.max(mx, Math.abs(v.x)); }
        camera.userData.sx = Math.max(1, Math.min(1.3, 0.97 / Math.max(0.1, mx)));
      } else camera.userData.sx = 1;
    }
  } else if (portrait) { camera.clearViewOffset(); camera.fov = 58; const d = 0.66 / Math.tan(Math.atan(Math.tan(THREE.MathUtils.degToRad(29)) * asp)); camera.position.set(0, d * 0.78 + 0.25, d * 0.62 + 0.62); camera.lookAt(0, 0, 0.2); }
  else { camera.clearViewOffset(); camera.userData.sx = 1; camera.userData.sy = 1; camera.userData.ty = 0;
    const zoom = playZoom(); camera.fov = zoom ? 52 : (narrow ? 50 : 46); const hh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * asp; const d = 0.92 / hh;
    let P, L;
    if (zoom) { const f = Math.max(1, (874 / 402) / asp); L = new THREE.Vector3(0, 0, window.__lz || 0.33); const el = window.__camEl != null ? window.__camEl : 0.787, dd = (window.__camD || 1.27) * f; P = new THREE.Vector3(0, dd * Math.sin(el), L.z + dd * Math.cos(el)); } /* masa %35 daha dik (33° → 45°) */ /* oyun: kendi kavisli ıstakama yakın */
    else { P = new THREE.Vector3(0, 0.45 + d * 1.0, 0.78 + d * 0.5); L = new THREE.Vector3(0, -0.02, 0.3); }
    CAMT.p = P; CAMT.l = L; CAMT.mode = zoom; if (zoom) seats.forEach((st) => { if (st.lid) st.lid.visible = false; }); /* yakın görünüm: rakip ıstakalarının üstünde kapak olmasın */
    if (!CAMT.cl) { CAMT.cl = L.clone(); camera.position.copy(P); camera.lookAt(L); } }
  camera.updateProjectionMatrix();
  document.documentElement.style.setProperty('--rk', R2.h + 'px');
}
window.addEventListener('resize', resize); resize();
// hafif nefes alan kamera (canlılık)
let t0 = performance.now();
let frames = 0, fpsStart = 0, degraded = false;
// soldakinin attığı taş: sıra bendeyken altın çerçeveyle yanıp söner (oradan çekilebilir)
const pickGlow = (() => {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 168; const g = cv.getContext('2d');
  g.strokeStyle = '#ffd25a'; g.lineWidth = 10; g.shadowColor = '#ffb300'; g.shadowBlur = 14;
  g.beginPath(); g.roundRect ? g.roundRect(12, 12, 104, 144, 16) : g.rect(12, 12, 104, 144); g.stroke();
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(TW * 1.5, TH * 1.4), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m;
})();
/* okey taşı işareti (masadaki ıstakada da): altta kalın mor çizgi */
const okeyTag = (() => { const cv = document.createElement('canvas'); cv.width = 140; cv.height = 198; const g = cv.getContext('2d'); /* okey: yalnızca altta kalın mor çizgi */
  const gr = g.createLinearGradient(0, 172, 0, 188); gr.addColorStop(0, '#d63be8'); gr.addColorStop(1, '#9e12b3'); g.fillStyle = gr;
  g.beginPath(); g.roundRect ? g.roundRect(26, 172, 88, 16, 8) : g.rect(26, 172, 88, 16); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return { geo: new THREE.PlaneGeometry(TW * 0.99, TH * 0.99), mat: new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }) }; })();
function okeyMark(t) { const on = !!t && t.userData.code === G.okey && G.indOpen !== false && !t.userData.flip;
  if (!t) return; let m = t.userData.okm; if (!m && !on) return;
  if (!m) { m = new THREE.Mesh(okeyTag.geo, okeyTag.mat); m.position.z = TD / 2 + 0.0007; m.renderOrder = 3; t.add(m); t.userData.okm = m; }
  m.visible = on; }
const indGlow = (() => { const m = pickGlow.clone(); m.material = pickGlow.material.clone(); m.scale.setScalar(1); m.visible = false; scene.add(m); return m; })();
let lastDraw = 0, lastAct = 0; ['pointerdown', 'pointermove', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => { lastAct = performance.now(); }, { passive: true }));
function loop(now) {
  if (window.__quit) return; /* oyundan çıkıldı: çizim tamamen durur */
  /* ısınma önlemi: en çok 30 kare/sn; hareket yokken 12 kare/sn */
  const busy = anims.length || drag || now - lastAct < 1500 || G.busy || CAMT.moving || dice.some((d) => !d.finished); /* zar dönerken tam hız (yoksa zarlar ağır çekim gibi yavaşlar) */
  const deep = !busy && now - lastAct > 4000 && now - (NET._bz || 0) > 4000; if (busy) NET._bz = now; /* uzun süre dokunulmazsa 5 kare/sn: şarj ve ısınma */
  const gap = busy ? 33 : (deep ? 1500 : 120); /* pil: dokunulmadan 4 sn sonra ekran neredeyse hiç yeniden çizilmez (saniyede ~1 kare) */
  if (now - lastDraw < gap) { requestAnimationFrame(loop); return; }
  lastDraw = now;
  if (busy || (!deep && now - (NET._sh || 0) > 3000)) { renderer.shadowMap.needsUpdate = true; NET._sh = now; }
  if (!fpsStart) fpsStart = now;
  if (!degraded && !SERIN && frames >= 60) {
    const avg = window.__aoAgir ? 99 : (NET._rc || 0) / frames; frames = -1e9; /* yalnızca çizim süresi ölçülür (__aoAgir: yalnız denemede zorlamak için) */
    if (avg > 20) { degraded = true; renderer.setPixelRatio(Math.min(renderer.getPixelRatio(), PHONE ? 1.25 : 1.6)); /* telefon zorlanıyor: görüntü hafifler (eskiden telefonda 1,5'ten 1,6'ya çıkıyordu) */
      /* gölgeler kapatılmaz (kapatmak 3D çizim programlarını baştan hazırlatıp iPhone'da ekranı bir an siyah yapıyordu); gölge kalitesi düşer */
      const hs = LOW ? 512 : 1024; key.shadow.mapSize.set(hs, hs); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } resize(); renderer.shadowMap.needsUpdate = true; }
  }
  stepAnims(now); uzakDuzen(); try { WOW.tick(now); } catch (e) {} r2dFrame(); stepLid(); stepDice(Math.min(0.033, (now - (NET._lt || now)) / 1000)); NET._lt = now;
  scene.children.forEach((m) => { const ts = m.userData && m.userData.ts; if (ts && Math.abs(m.scale.x - ts) > 0.002) m.scale.setScalar(m.scale.x + (ts - m.scale.x) * 0.18); });
  const tt = (now - t0) / 1000;
  if (!R2.on) { if (CAMT.mode !== playZoom()) { resize(); document.documentElement.classList.toggle('zoom', !!CAMT.mode); } /* dağıtım bitti: kamera ıstakaya yaklaşsın */
    if (CAMT.p) { const k = 0.075; CAMT.moving = camera.position.distanceTo(CAMT.p) > 0.002; camera.position.lerp(CAMT.p, k); CAMT.cl.lerp(CAMT.l, k); camera.lookAt(CAMT.cl); } }
  if (hub.userData.led) hub.userData.led.material.emissiveIntensity = 1.6 + Math.sin(tt * 3) * 0.7;
  {
    const ld = G.disc[3], top = ld.length ? ld[ld.length - 1] : null;
    const on = !!top && G.turn === 0 && G.phase === 'draw' && !G.busy && !top.userData.anim;
    pickGlow.visible = on;
    if (on) { pickGlow.position.set(top.position.x, top.position.y + TD / 2 + 0.002, top.position.z); pickGlow.rotation.z = 0; pickGlow.material.opacity = 0.55 + Math.sin(tt * 5) * 0.4; }
  }
  if (indicator && indicator.userData.code && indicator.userData.code !== 'back' && !indicator.userData.matte) mattify(indicator); // gösterge net ve canlı renkli
  if (indicator) { const hot = R2.indHot || 0; indGlow.visible = hot > 0 && !!R2.on && !!R2.drag && G.turn === 0 && G.phase === 'discard'; /* yalnızca ekrandaki ıstakadan sürüklerken: takılı kalmasın */ if (indGlow.visible) { indGlow.position.set(indicator.position.x, indicator.position.y + TD * 0.7 + 0.003, indicator.position.z); indGlow.scale.setScalar((hot === 2 ? 1.65 : 1.35) * IND_S / 1.3); indGlow.material.opacity = hot === 2 ? 1 : 0.45 + Math.sin(tt * 6) * 0.3; } }
  const landR2 = window.__oppLand != null ? window.__oppLand : true; /* yan ıstakalarda taşlar her görünümde (dağıtımda da) kanala oturur */
  [1, 3].forEach((k) => { const th = seats[k].thin; if (th) { th.rotation.x = sideTilt(k); const full = landR2; if (Math.abs(th.scale.z - (full ? SIDE_SQ : 0.42)) > 1e-4) th.scale.set(1, full ? 1 : 0.9, full ? SIDE_SQ : 0.42); } }); /* yatay: yan ıstakalar tam derinlikte, kanalları görünür (benim ıstakam gibi) */
  tidyOpp(landR2); // çizimden hemen önce: rakip taşları yerinde
  [1, 2, 3].forEach((i) => { const st = seats[i]; if (!st) return; const r = st.glow && st.glow.userData.rim; if (CAMT.mode && r) r.visible = false; if (st.zl) st.zl.visible = !!CAMT.mode && G.turn === i && G.phase !== 'over' && G.phase !== 'deal';
    const bd = st.zl && st.zl.userData.badge; if (bd) { bd.visible = st.zl.visible; const lb = labels[i - 1]; if (bd.visible) st.zl.userData.drawBadge((lb.querySelector('b') || lb).textContent); lb.style.visibility = bd.visible ? 'hidden' : ''; } }); if (seats[0].zl) seats[0].zl.visible = !!CAMT.mode && G.turn === 0 && G.phase !== 'over' && G.phase !== 'deal'; /* sırası gelenin ıstakasında yeşil neon */ /* yakın görünüm: yeşil kapak gibi görünen çerçeve yok; sıra isim etiketinin yeşil yanmasıyla belli */
  { const hideOwn = R2.on && innerWidth > innerHeight; myTiles.forEach((t) => { if (t) t.visible = !hideOwn || anims.some((a) => a.obj === t); }); } /* yatay: masadaki kendi ıstakamın taşları gizli, alttaki büyük ıstaka yeterli */
  myTiles.forEach(okeyMark); myTiles.forEach((t) => { if (!t) return; const want = t.userData.flip ? faceMat('back') : faceMat(t.userData.code); if (t.material[4] !== want) { const mm = t.material.slice(); mm[4] = want; t.material = mm; } }); /* ters çevrilen okey masadaki ıstakada da ters */
  { const r0 = performance.now(); renderer.render(scene, camera); if (frames >= 0) { NET._rc = (NET._rc || 0) + performance.now() - r0; frames++; } }
  placeLabels();
  updateLabels();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);


// =================== 2D ISTAKA: büyük, net taşlar; tut-çek-bırak ===================
// Bizim ceviz ıstakamız ve porselen taşlarımız; masa üstte tepeden görünür.
(function () {
  const css = document.createElement('style');
  css.textContent = `
#rack2d{position:fixed;left:0;right:0;bottom:0;z-index:6;touch-action:none;display:none;border-radius:18px 18px 0 0;
  background:linear-gradient(180deg,rgba(255,226,185,.28),rgba(0,0,0,0) 9px),linear-gradient(0deg,rgba(0,0,0,.35),rgba(0,0,0,0) 30%),var(--wood,#6b3a1f) center/auto 100%,#6b3a1f;
  border-top:2px solid #2e170a;box-shadow:0 -8px 22px rgba(0,0,0,.55),inset 0 2px 0 rgba(255,220,170,.35),inset 0 -2px 0 rgba(0,0,0,.4)}
#rack2d canvas.hand{position:absolute;left:0;top:0;width:100%;height:100%;z-index:1;pointer-events:none;border-radius:18px 18px 0 0}
#rack2d .ledge,#rack2d .carve{display:none}
#rack2d .carve{position:absolute;left:0;right:0;bottom:0;background:url(/img/rback_photo.jpg) center/100% 100%;box-shadow:inset 0 3px 4px rgba(0,0,0,.45)}
#rack2d.on{display:block}
#celeR{margin-top:16px;background:linear-gradient(#6b3f22,#3e2312);border:3px solid #d9a441;border-radius:18px;padding:10px 14px 12px;box-shadow:0 18px 40px rgba(0,0,0,.6)}#celeR:empty{display:none}.cele:has(#celeR:not(:empty)) .ct{font-size:clamp(28px,6vw,58px)}.cele:has(#celeR:not(:empty)) .cs{font-size:clamp(14px,2.4vw,20px)}#celeR .wt{color:#ffe7a8;font:900 17px system-ui,sans-serif;text-align:center;margin-bottom:8px}
#winRackO{position:fixed;left:50%;top:54%;transform:translate(-50%,-50%) scale(.9);z-index:85;opacity:0;pointer-events:none;transition:opacity .35s,transform .35s;background:linear-gradient(#6b3f22,#3e2312);border:3px solid #d9a441;border-radius:18px;padding:10px 14px 12px;box-shadow:0 18px 40px rgba(0,0,0,.6)}
#winRackO.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
#winRackO .wt{color:#ffe7a8;font:900 16px system-ui,sans-serif;text-align:center;margin-bottom:8px}
.wrack{display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.wrow{display:flex;align-items:flex-start;gap:2px;background:rgba(0,0,0,.25);border-radius:6px;padding:3px}
.wrack i{flex:none;border-radius:4px;background:#f7f3ea center/100% 100% no-repeat;box-shadow:0 2px 0 #cfc3ad}
.wrack i.gap{background:none;box-shadow:none}
.wrack i.wok{box-shadow:0 2px 0 #cfc3ad,inset 0 -4px 0 #b30fc4}
.wrack2{flex-direction:row;align-items:center;gap:14px;justify-content:center;max-width:94vw}
.wgs{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;max-width:72vw}
.wfin{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 10px;border-radius:10px;background:rgba(255,215,110,.16);border:2px dashed #ffd36b}
.wfin b{font:900 12px system-ui,sans-serif;color:#ffe9a8;white-space:nowrap}
.wfin i{flex:none;border-radius:4px;background:#f7f3ea center/100% 100% no-repeat;box-shadow:0 2px 0 #cfc3ad,0 0 14px #ffd36b}
#scHand{display:flex;flex-direction:column;align-items:center;margin:2px 0 4px}#scHand .wrow{background:#6b3f22}
#scoreModal .sheet{transform-origin:50% 50%}
html.zoom .msg{top:calc(var(--sa_top,env(safe-area-inset-top,0px)) + 50px)!important;bottom:auto!important;left:calc(8px + var(--sa_left,env(safe-area-inset-left,0px)))!important;transform:none!important;max-width:min(30vw,230px)!important;font-size:11px;padding:4px 10px;line-height:1.25}
#rack2d.rise{animation:rackRise 1s cubic-bezier(.2,.8,.25,1) both;transform-origin:50% 0}
@keyframes rackRise{0%{transform:perspective(700px) translateY(-34%) rotateX(68deg) scale(.62);opacity:.0;filter:brightness(.7)}35%{opacity:1}100%{transform:none;opacity:1;filter:none}}
#rack2d.myturn{border-top-color:#3ddc7a;box-shadow:0 -3px 0 #3ddc7a,0 -12px 26px rgba(61,220,122,.65),inset 0 2px 0 rgba(255,220,170,.35)}
html.winshow .actions{display:none!important}
#winBanner{position:absolute;left:50%;top:-38px;transform:translateX(-50%);z-index:5;display:none;padding:6px 16px;border-radius:14px;font:900 15px system-ui,sans-serif;color:#5a3a05;background:linear-gradient(#fff2c4,#f2bf4a);box-shadow:0 6px 16px rgba(0,0,0,.45);white-space:nowrap}
#rack2d .ledge{position:absolute;left:6px;right:6px;height:9px;border-radius:3px;
  background:linear-gradient(180deg,#2a1408,#5b3119 45%,#8a5430 70%,#3a1d0c);box-shadow:0 3px 5px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,210,160,.4)}
#rack2d .t2{position:absolute;z-index:2;opacity:0;border-radius:6px;background:#f7f3ea center/100% 100% no-repeat;
  box-shadow:inset 0 0 0 1px rgba(150,130,100,.35),0 3px 0 #d6ccb8,0 4px 0 #b9ad96,0 7px 9px rgba(0,0,0,.5);
  transition:left .16s ease,top .16s ease,transform .12s ease;will-change:left,top}
#rack2d .t2.pop{animation:t2pop .35s ease}
@keyframes t2pop{from{transform:translateY(-26px) scale(1.12);opacity:.3}to{transform:none;opacity:1}}
#rack2d .t2.sel{transform:translateY(-12px);box-shadow:inset 0 0 0 2px #ffcc4d,0 3px 0 #d6ccb8,0 0 14px rgba(255,200,60,.9)}
#rack2d .t2.ok::after{content:"OKEY";position:absolute;left:50%;bottom:-1px;transform:translateX(-50%);font:900 9px/1 system-ui,sans-serif;letter-spacing:.5px;color:#fff;background:linear-gradient(#f15cff,#b30fc4);padding:2px 4px;border-radius:4px 4px 0 0}
#rack2d .t2.drag{opacity:1}
#rack2d .t2.drag,.t2ghost{transition:none!important;z-index:20;transform:scale(1.14);box-shadow:inset 0 0 0 1px rgba(150,130,100,.35),0 3px 0 #d6ccb8,0 16px 22px rgba(0,0,0,.55)!important}
.t2ghost{position:fixed;pointer-events:none;border-radius:6px;background:#f7f3ea center/100% 100% no-repeat;z-index:60}
#rack2d .ph{z-index:3;position:absolute;border-radius:6px;border:2px dashed rgba(255,215,130,.85);background:rgba(255,215,130,.12);pointer-events:none;display:none}
#dropHint{position:fixed;z-index:59;pointer-events:none;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:12px;font-weight:900;font-size:14px;color:#fff;background:rgba(0,0,0,.65);border:1px solid rgba(255,220,150,.6);display:none}
html.r2 .actions{bottom:calc(var(--rk) + 8px)!important;gap:6px!important}
@media (orientation:landscape){ /* yuvarlak sağ tuşlar her zaman (dağıtımda da): eski görünüme dönmesin */ html .actions{bottom:calc(8px + var(--sa_bottom,env(safe-area-inset-bottom,0px)))!important;right:max(calc(6px + var(--sa_right,env(safe-area-inset-right,0px))),calc((var(--rsp,80px) + var(--sa_right,env(safe-area-inset-right,0px)) - 62px) / 2))!important;gap:8px!important;align-items:center}
  html .actions .abtn{width:62px;height:62px;border-radius:31px;padding:0 6px!important;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:10.5px!important;line-height:1.1;border:3px solid rgba(255,255,255,.85);white-space:nowrap!important}
  html .actions .abtn .ic{font-size:22px;line-height:24px}
  html .actions .abtn:has(.cnt){width:62px;flex-direction:column;gap:0;font-size:9.5px!important;line-height:1.05} /* 101 El Aç: yuvarlak kalır, sayılar alt alta (ıstakadaki taşların üstüne taşmaz) */
  html .actions .abtn:has(.cnt) .ic{font-size:15px;line-height:16px}
  html .actions .abtn:has(.cnt) .cnt{margin:1px 0 0;padding:0 4px;min-width:0;font-size:9px;line-height:11px} }
html.r2 .msg{top:calc((100vh - var(--rk)) / 2)!important;bottom:auto!important;left:calc(10px + var(--sa_left,env(safe-area-inset-left,0px)))!important;transform:translateY(-50%)!important;max-width:max(150px,calc(50vw - 215px))!important;font-size:11px;padding:4px 10px;line-height:1.25}
html.r2 #turnTimer,html.zoom #turnTimer{bottom:auto!important;top:calc(64px + var(--sa_top,env(safe-area-inset-top,0px)));font-size:14px;padding:6px 14px;pointer-events:none} /* uyarı taşların üstünü kapatmasın, dokunuşu engellemesin */
html.r2 .rot{display:none!important}
html.r2 .plabel,html.zoom .plabel{transform:translate(-50%,-50%);padding:2px 9px;gap:0;border-width:1.5px;border-radius:14px}
html.r2 .plabel .av,html.zoom .plabel .av{display:none}
html.r2 .plabel>span:last-child,html.zoom .plabel>span:last-child{display:flex;align-items:baseline;gap:6px;white-space:nowrap}
html.r2 .plabel b,html.zoom .plabel b{font-size:12px}html.r2 .plabel small,html.zoom .plabel small{display:none}html.r2 .plabel .lvb,html.zoom .plabel .lvb{display:none}
html.r2 .plabel .lvb,html.zoom .plabel .lvb{font-size:9px;padding:0 4px}
html.r2 #lb3,html.zoom #lb3{transform:translate(-50%,-50%) rotate(-90deg)}
html.r2 #lb1,html.zoom #lb1{transform:translate(-50%,-50%) rotate(90deg)}
html.r2 .plabel.talk,html.zoom .plabel.talk,.plabel.talk{outline:3px solid #3fe08a;outline-offset:2px;box-shadow:0 0 18px rgba(63,224,138,.9)!important}
html.r2 .plabel.turn,html.zoom .plabel.turn{background:linear-gradient(180deg,#2fbf62,#1b8a43)!important;border-color:#b6ffcf!important;box-shadow:0 0 0 2px #7dffa8,0 0 18px rgba(80,255,140,.85)!important}
html.r2 .plabel.turn small,html.zoom .plabel.turn small{color:#eafff0}
html.zoom #lb2.turn{border:3px solid #5cff9b!important;box-shadow:none!important;outline:0!important} /* karşı: isim neonla tek parça (aynı yeşil çerçeve) */
html.r2 #cvJoin,html.zoom #cvJoin{top:auto!important;bottom:calc(10px + var(--sa_bottom,env(safe-area-inset-bottom,0px)))!important;left:calc(8px + var(--sa_left,env(safe-area-inset-left,0px)))!important;transform:none!important;flex-direction:column} /* arama düğmeleri sol altta: üstteki Pes et / Davet et kapanmasın */
html.r2 #cvBar,html.zoom #cvBar{top:auto!important;bottom:calc(10px + var(--sa_bottom,env(safe-area-inset-bottom,0px)))!important;left:calc(8px + var(--sa_left,env(safe-area-inset-left,0px)))!important;transform:none!important;flex-direction:column}
html.r2 #cvSelf,html.zoom #cvSelf{aspect-ratio:4/3;top:calc(56px + var(--sa_top,env(safe-area-inset-top,0px)));bottom:auto!important;left:auto;right:calc(10px + var(--sa_right,env(safe-area-inset-right,0px)))}
@media (orientation:portrait){ html.r2 #cvSelf{top:calc(112px + var(--sa_top,env(safe-area-inset-top,0px)))} }
html.frot.r2 #cvSelf video,html.frot.zoom #cvSelf video{width:75%!important;height:133.34%!important}
html.r2 .abtn{padding:7px 10px;font-size:12px;white-space:nowrap}
@media (orientation:portrait){
  html.r2 .actions{left:0!important;right:0!important;flex-direction:row!important;justify-content:center}
  html.r2 .msg{top:calc(var(--sa_top,env(safe-area-inset-top,0px)) + 58px)!important;bottom:auto!important;max-width:94vw!important;left:50%!important;transform:translateX(-50%)!important}
  html.r2 #turnTimer{bottom:auto!important}
}
}`;
  document.head.appendChild(css);
  const el = document.createElement('div'); el.id = 'rack2d'; document.body.appendChild(el); R2.el = el;
  const cv = document.createElement('div'); cv.className = 'carve'; el.appendChild(cv); R2.carve = cv;
  // ceviz damarı yatay dursun (3D ıstakadaki gibi): fotoğrafı 90° döndürüp arka plan yap
  const wi = new Image(); wi.onload = () => { try { const c = document.createElement('canvas'); c.width = wi.height; c.height = wi.width; const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(wi, 0, 0); el.style.setProperty('--wood', 'url(' + c.toDataURL('image/jpeg', 0.85) + ')'); } catch (e) {} }; wi.src = '/img/walnut_photo.jpg';
  const ph = document.createElement('div'); ph.className = 'ph'; el.appendChild(ph); R2.ph = ph;
  const hint = document.createElement('div'); hint.id = 'dropHint'; document.body.appendChild(hint); R2.hint = hint;
})();
const faceUrl = (code) => (YEL[code] && YEL[code].url) || '/img/tiles/f' + code + '.jpg';
function rackLayout() {
  const W = Math.max(320, window.innerWidth), H = Math.max(240, window.innerHeight), port = H > W; /* arka plandan dönerken 0 boy gelirse ıstaka sıfırlanmasın */
  R2.cols = 15; R2.rows = 2; /* dikeyde de standart okey ıstakası: 2 sıra x 15 */
  const gap = R2.gap = Math.max(2, Math.round(W * 0.004)); R2.rg = port ? 12 : 11;
  let tw = Math.floor((W - 16 - (R2.cols - 1) * gap) / R2.cols);
  let th = Math.round(tw * 1.385);
  const maxH = (port ? 0.25 : (window.__rkF || 0.31)) * H - 20 - (R2.rows - 1) * R2.rg; /* yatayda ıstaka büyük (masadaki kendi ıstakam gizli) */
  if (th * R2.rows > maxH) { th = Math.floor(maxH / R2.rows); tw = Math.floor(th / 1.385); }
  if (!port) { const room = W - 2 * 76; /* yatayda iki yanda düğmelere yer kalsın */ while (tw > 20 && R2.cols * tw + (R2.cols - 1) * gap + Math.max(24, Math.round(tw * 1.2)) * 2 > room) tw--; th = Math.min(th, Math.round(tw * 1.385)); tw = Math.min(tw, Math.floor(th / 1.385) + 1); }
  R2.tw = tw; R2.th = th; R2.top = 10;
  // ıstaka genişliği taşlara göre: yan çevirince ekran boyu uzamasın, standart boyda ortada dursun
  const cw = R2.cols * tw + (R2.cols - 1) * gap; R2.W = port ? W : Math.min(W, cw + Math.max(24, Math.round(tw * 1.2)) * 2);
  R2.el.style.width = R2.W + 'px'; R2.el.style.left = Math.round((W - R2.W) / 2) + 'px'; R2.el.style.right = 'auto';
  R2.x0 = Math.round((R2.W - cw) / 2);
  R2.cb = port ? Math.round(Math.max(14, Math.min(26, th * 0.32))) : Math.round(Math.max(30, Math.min(64, R2.W / 13))); /* yatay: önde senin ıstaka fotoğrafındaki oymalı pano, oyması net görünsün */
  document.documentElement.style.setProperty('--rsp', Math.round((W - R2.W) / 2) + 'px'); /* ıstakanın yanındaki boşluk: düğmeler oraya */
  return R2.top + R2.rows * th + (R2.rows - 1) * R2.rg + 12 + R2.cb;
}
function slotXY(i) { const r = Math.floor(i / R2.cols), c = i % R2.cols; return { x: R2.x0 + c * (R2.tw + R2.gap), y: R2.top + r * (R2.th + R2.rg) }; }
function slotAt(clientX, clientY) {
  const rt = R2.el.getBoundingClientRect(); const x = clientX - rt.left - R2.x0, y = clientY - rt.top - R2.top;
  const c = Math.max(0, Math.min(R2.cols - 1, Math.floor((x + R2.gap / 2) / (R2.tw + R2.gap))));
  const r = Math.max(0, Math.min(R2.rows - 1, Math.floor((y + R2.rg / 2) / (R2.th + R2.rg))));
  return Math.min(29, r * R2.cols + c);
}
// çekilen taş: elle bir yere bırakılmadıysa dizilmiş grupların arasındaki boşluğa değil, son taştan sonraki boş yere (yoksa alt sıraya) gelsin
function freeAfterLast() { let last = -1; for (let i = 0; i < 30; i++) if (myTiles[i]) last = i; for (let i = last + 2; i < 30; i++) if (!myTiles[i]) return i; for (let i = last + 1; i < 30; i++) if (!myTiles[i]) return i; return firstFree(); }
function landSlot() { const w = R2.want; R2.want = null; return (w != null && w >= 0 && w < 30 && !myTiles[w]) ? w : freeAfterLast(); }
function setRackOn(on) {
  if (on === R2.on) return;
  R2.on = on; R2.el.classList.toggle('on', on); document.documentElement.classList.toggle('r2', on);
  if (on) { R2.el.classList.remove('rise'); void R2.el.offsetWidth; R2.el.classList.add('rise'); setTimeout(() => R2.el.classList.remove('rise'), 1100); }
  R2.h = on ? rackLayout() : 0; R2.el.style.height = R2.h + 'px'; R2.sig = ''; resize();
}
let r2LayoutKey = '';
const _oq = new THREE.Quaternion(), _oe = new THREE.Euler();
const OPP_GROUPS = [[3, 4, 2, 3, 3], [4, 3, 3, 2, 3], [2, 3, 4, 3, 3]]; // gerçek oyundaki gibi gruplar halinde
function oppPlace(v, i, n, t) {
  let gs = OPP_GROUPS[(v - 1) % 3]; if (n > 15) gs = gs.concat(gs); const gap = n > 15 ? 0.018 : 0.034, step = Math.min(TW + 0.003, (1.16 - 6 * gap) / Math.max(1, n));
  let gi = 0, acc = 0, idx = i; while (gi < gs.length - 1 && idx >= gs[gi]) { idx -= gs[gi]; gi++; }
  let ngaps = 0, left = n; for (let k = 0; k < gs.length - 1 && left > gs[k]; k++) { left -= gs[k]; ngaps++; }
  const total = n * step + ngaps * gap; acc = -total / 2 + step / 2 + i * step + Math.min(gi, ngaps) * gap;
  if (t.userData.jit == null) t.userData.jit = [(Math.random() - .5) * 0.004, (Math.random() - .5) * 0.07, (Math.random() - .5) * 0.006];
  const j = t.userData.jit, x = acc + j[0];
  const p = new THREE.Vector3(x, 0.118 + TH / 2 + 0.001, 0.743 + 0.42 * bendZ(x) + j[2]).applyAxisAngle(Y, SEAT_ANGLES[v]);
  t.position.copy(p); t.quaternion.copy(_oq.setFromEuler(_oe.set(-0.12, SEAT_ANGLES[v] + j[1], 0, 'YXZ'))); t.scale.setScalar(1); t.userData.ts = 0;
}
function r2dFrame() {
  const any = myTiles.some(Boolean);
  setRackOn(any && G.phase !== 'deal' && !!window.__useR2); /* ekranda ayrı düz ıstaka yok: masadaki kavisli ıstakaya yaklaşılır */ /* dağıtım bitene kadar sadece masadaki ıstaka; sonra ıstaka masadan kalkıp ekrana gelir */
  if (!R2.on) return;
  const lk = window.innerWidth + 'x' + window.innerHeight;
  if (lk !== r2LayoutKey) { r2LayoutKey = lk; R2.h = rackLayout(); R2.el.style.height = R2.h + 'px'; resize(); R2.sig = ''; handBuild();
    R2.carve.style.height = R2.cb + 'px';
    R2.el.querySelectorAll('.ledge').forEach((x) => x.remove());
    for (let r = 0; r < R2.rows; r++) { const l = document.createElement('div'); l.className = 'ledge'; l.style.top = (R2.top + r * (R2.th + R2.rg) + R2.th - 2) + 'px'; R2.el.insertBefore(l, R2.el.firstChild); } }
  // 3D'deki kendi taşlarım: uçuşu bitince gizlenir, ıstakada 2D olarak görünür
  const animSet = new Set(anims.map((a) => a.obj));
  // rakiplerin ıstakasında taş görünmez: tepeden sadece ceviz ıstakanın kendisi görünür
  // rakip taşları ince ıstakanın üstünde dik durur; yüzü sahibine dönük, bize sadece arkası/üstü görünür
  for (let v = 1; v < 4; v++) { const ts = seats[v].tiles, n = ts.length; ts.forEach((t, i) => { if (animSet.has(t)) return; t.visible = true; oppPlace(v, i, n, t); }); }
  let sig = (G.okey || '') + '|' + lk + '|' + (R2.show ? 'W' + R2.show.w : '') + '|';
  const hideMine = NET.watch && !NET.peeking;
  for (let i = 0; i < 30; i++) {
    const m = myTiles[i];
    if (!m) { sig += '-,'; continue; }
    if (hideMine) m.visible = false;
    sig += hideMine ? 'H' : '';
    if (!m.userData.r2d && !animSet.has(m)) { m.userData.r2d = true; m.userData.pop = true; }
    mattify(m);
    sig += m.id + (m.userData.r2d ? 'v' : 'h') + (m.userData.sel ? 's' : '') + (m.userData.flip ? 'f' : '') + ',';
  }
  handRender();
  if (sig === R2.sig) return; R2.sig = sig;
  const seen = new Set();
  for (let i = 0; i < 30; i++) {
    const m = myTiles[i]; if (!m || !m.userData.r2d) continue;
    seen.add(m.id);
    let d = R2.divs.get(m.id);
    if (!d) { d = document.createElement('div'); d.className = 't2'; d._m = m; R2.el.appendChild(d); R2.divs.set(m.id, d); }
    { const bg = 'url(' + faceUrl(m.userData.flip ? 'back' : m.userData.code) + ')'; if (d._bg !== bg) { d.style.backgroundImage = bg; d._bg = bg; } } // basılı tutunca ters çevrilen taş
    if (m.userData.pop) { m.userData.pop = false; d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); }
    d.style.width = R2.tw + 'px'; d.style.height = R2.th + 'px';
    if (!(R2.drag && R2.drag.d === d && R2.drag.moved)) { const p = slotXY(i); d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; }
    d.classList.toggle('sel', !!m.userData.sel);
    d.classList.toggle('ok', m.userData.code === G.okey && G.indOpen !== false);
  }
  R2.divs.forEach((d, id) => { if (!seen.has(id)) { d.remove(); R2.divs.delete(id); } });
  handSync();
}
// ekrandaki noktayı masa düzlemine indir (atılan taş bıraktığın yerden masaya gitsin)
function tableAt(clientX, clientY) { const r = canvas.getBoundingClientRect(); ptr.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ptr, camera); const p = new THREE.Vector3(); return ray.ray.intersectPlane(new THREE.Plane(Y, -0.04), p) ? p : null; }
function nearHub(clientX, clientY) { // bitirmek için: taşı ortadaki siyah daireye (gösterge ya da çekme taşlarının üstü dahil) bırak
  const r = canvas.getBoundingClientRect(); const c = screenOf(IND_POS), e = screenOf(IND_POS.clone().add(new THREE.Vector3(TW * IND_S, 0, 0)));
  const rad = Math.max(38, Math.abs(e.x - c.x) * 1.25); if (Math.hypot(clientX - r.left - c.x, clientY - r.top - c.y) < rad) return true;
  const ac = screenOf(actPos(5)); if (Math.hypot(clientX - r.left - ac.x, clientY - r.top - ac.y) < rad) return true; /* çekme taşlarının üstü */
  const nd = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), rc = new THREE.Raycaster(); rc.setFromCamera(nd, camera);
  const pt = new THREE.Vector3(); if (!rc.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(HUB_Y + 0.006)), pt)) return false;
  return Math.hypot(pt.x - hub.position.x, pt.z - hub.position.z) < 0.205; /* siyah daire */ }
/* 101'de taş bırakma: son taş her zaman atılır (el biter); bir perin üstüne bırakılan taş işlenir ya da
   işlenemiyorsa nedeni söylenip ıstakaya geri döner (yanlışlıkla atılıp ceza yazılmasın);
   masadaki pere işlenebilecek bir taşı atmaya kalkarsan önce uyarılır, ikinci kez atarsan atılır (+101 ceza) */
function drop101(m, x, y) {
  const last = myTiles.filter(Boolean).length <= 1;
  if (last) { r2Discard(m, x, y); return; }
  const mi = meldAt(x, y, 95);
  if (mi >= 0) {
    const c = m.userData.code;
    if (!O.opened[0]) { toast('Taş işlemek için önce elini açmalısın (El Aç)'); return; }
    if (R101.swapIndex(O.melds[mi], c, G.okey) >= 0 || R101.canAdd(O.melds[mi], c, G.okey)) { isleMe(m, mi); return; }
    toast('Bu taş o pere işlenmez — taş ıstakana döndü'); return;
  }
  const c = m.userData.code, isl = O.melds.length && O.melds.some((g) => R101.canAdd(g, c, G.okey));
  if (isl && G.turn === 0 && G.phase === 'discard' && !G.busy && !(G.islWarn && G.islWarn.c === c && Date.now() - G.islWarn.t < 8000)) {
    G.islWarn = { c, t: Date.now() };
    toast('⚠️ Bu taş masadaki bir pere işlenebilir — atarsan +101 ceza yazılır.\n' + (O.opened[0] ? 'İşlemek için perin üstüne bırak. ' : '') + 'Yine de atmak istiyorsan tekrar at.'); return;
  }
  G.islWarn = null; r2Discard(m, x, y);
}
function r2Discard(m, x, y) {
  if (G.turn !== 0 || G.busy) { toast('Sıra sende değil'); return false; }
  if (G.phase !== 'discard') { toast('Önce ortadan ya da soldakinden taş çek'); return false; }
  const p = tableAt(x, y); m.userData.sel = false; m.userData.r2d = false;
  if (p) { m.position.copy(p); m.quaternion.copy(faceUpQ(0)); }
  meDiscard(m); return true;
}
function r2Finish(m) {
  if (G.turn !== 0 || G.busy || G.phase !== 'discard') { toast(G.turn === 0 && G.phase === 'draw' ? 'Önce taş çek, sonra bitirmek için taşı ortaya bırak' : 'Sıra sende değil'); return; }
  m.userData.sel = false; meFinish(m);
}
function showHint(t, y) { if (!t) { R2.hint.style.display = 'none'; return; } R2.hint.textContent = t; R2.hint.style.display = 'block'; R2.hint.style.top = Math.max(60, y - 70) + 'px'; }
function moveInRack(m, to) {
  const from = m.userData.slot; if (to === from) return;
  if (!myTiles[to]) { myTiles[from] = null; myTiles[to] = m; placeMine(to, m, 120, 0, 0); return; }
  // dolu yuvaya bırakınca: aynı sıradaki taşlar kayarak yer açar (yoksa yer değiştirir)
  const row = Math.floor(to / R2.cols), r0 = row * R2.cols, r1 = Math.min(29, r0 + R2.cols - 1);
  myTiles[from] = null;
  let e = -1; for (let k = to + 1; k <= r1; k++) if (!myTiles[k]) { e = k; break; }
  if (e >= 0) { for (let k = e; k > to; k--) { myTiles[k] = myTiles[k - 1]; placeMine(k, myTiles[k], 120, 0, 0); } }
  else { for (let k = to - 1; k >= r0; k--) if (!myTiles[k]) { e = k; break; }
    if (e >= 0) { for (let k = e; k < to; k++) { myTiles[k] = myTiles[k + 1]; placeMine(k, myTiles[k], 120, 0, 0); } }
    else { const o = myTiles[to]; myTiles[from] = o; placeMine(from, o, 120, 0, 0); } }
  myTiles[to] = m; placeMine(to, m, 120, 0, 0);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { /* WhatsApp vb.den dönünce ıstaka yeniden kurulsun (kaybolmasın) */
  try { if (window.__rotApply) window.__rotApply(); } catch (e) {} r2LayoutKey = ''; R2.sig = ''; resize(); if (NET.on && NET.id) netConnect(NET.id); /* bağlantıyı tazele, kaçan hamleler gelsin */ }, 150); });
window.addEventListener('pageshow', () => { r2LayoutKey = ''; R2.sig = ''; try { if (window.__rotApply) window.__rotApply(); } catch (e) {} resize(); });
function r2CancelAll() { /* bildirim, arama, uygulama değişimi: yarım kalan sürükleme takılı kalmasın */
  if (R2.drag) r2End({ pointerId: R2.drag.id, clientX: 0, clientY: 0 }, true);
  if (R2.ghost) { try { R2.ghost.g.remove(); } catch (x) {} R2.ghost = null; R2.ph.style.display = 'none'; }
}
['blur', 'pagehide'].forEach((ev) => window.addEventListener(ev, r2CancelAll));
canvas.addEventListener('pointercancel', () => { if (R2.ghost) r2CancelAll(); if (drag) { const old = drag; drag = null; clearTimeout(old.lp); if (old.m && old.m.userData.slot != null) placeMine(old.m.userData.slot, old.m, 160, 0, 0.01); } }); /* telefon dokunuşu iptal ederse taş yerine dönsün, sonra yanlışlıkla atılmasın/bitirmesin */
document.addEventListener('visibilitychange', () => { if (document.hidden) r2CancelAll(); });
R2.el.addEventListener('lostpointercapture', (e) => { if (R2.drag && e.pointerId === R2.drag.id) r2End(e, true); });
R2.el.addEventListener('pointerdown', (e) => {
  if (R2.drag && R2.drag.id !== e.pointerId) r2CancelAll(); /* önceki dokunuş yarım kaldıysa temizle */
  unlock(); const d = e.target.closest && e.target.closest('.t2'); if (!d || R2.drag || R2.show || NET.watch) return;
  const rt = d.getBoundingClientRect();
  R2.drag = { d, m: d._m, id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: e.clientX - rt.left, oy: e.clientY - rt.top, moved: false };
  R2.drag.lp = setTimeout(() => { const g2 = R2.drag; if (g2 && g2.d === d && !g2.moved && d._m.userData.code === G.okey && G.indOpen !== false) { g2.flipped = true; d._m.userData.flip = !d._m.userData.flip; try { navigator.vibrate && navigator.vibrate(18); } catch (x) {} clack(); R2.sig = ''; handSync(); } }, 480); // basılı tut: taşı ters çevir / geri çevir
  try { R2.el.setPointerCapture(e.pointerId); } catch (x) {}
});
R2.el.addEventListener('pointermove', (e) => {
  const g = R2.drag; if (!g || e.pointerId !== g.id) return;
  if (!g.moved) { if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 7) return; if (g.flipped) return; clearTimeout(g.lp); g.moved = true; g.d.classList.add('drag'); g.d.classList.remove('sel'); handSync(); }
  const rt = R2.el.getBoundingClientRect();
  g.d.style.left = (e.clientX - rt.left - g.ox) + 'px'; g.d.style.top = (e.clientY - rt.top - g.oy) + 'px';
  if (e.clientY < rt.top - R2UP() || nearMyDisc(e.clientX, e.clientY, rt.top)) {
    R2.ph.style.display = 'none';
    const canAct = G.turn === 0 && G.phase === 'discard' && !G.busy;
    R2.indHot = is101() ? 0 : (nearHub(e.clientX, e.clientY) ? 2 : 1);
    if (is101()) { if (myTiles.filter(Boolean).length <= 1) { showHint('🏁 Bırak: son taşı at, ELİ BİTİR', e.clientY); return; }
      const mi = meldAt(e.clientX, e.clientY, 95); if (mi >= 0) { const c = g.m.userData.code; showHint(!O.opened[0] ? '✋ Önce elini aç — bırakırsan taş geri döner' : R101.swapIndex(O.melds[mi], c, G.okey) >= 0 ? '🔄 Bırak: OKEYİ AL' : R101.canAdd(O.melds[mi], c, G.okey) ? '➕ Bırak: bu pere İŞLE' : '✖ Bu pere işlenmez — geri döner', e.clientY); return; } } /* işlenemiyorsa perlerin üstüne bırakmak da taşı atar */
    showHint(R2.indHot === 2 ? '✋ Bırak: göstergenin üstüne — BİTİR' : canAct ? null : (G.turn === 0 ? 'Önce taş çek' : 'Sıra sende değil'), e.clientY);
  } else {
    showHint(null); R2.indHot = 1; const s = slotAt(e.clientX, e.clientY), p = slotXY(s);
    Object.assign(R2.ph.style, { display: 'block', left: p.x - 2 + 'px', top: p.y - 2 + 'px', width: R2.tw + 'px', height: R2.th + 'px' });
  }
});
function nearMyDisc(x, y, rackTop) { /* sağdaki atma yeri: taşı sağ köşeye doğru biraz çekmek yeter, çok yukarı itmek gerekmez */
  const r = canvas.getBoundingClientRect(), b = new THREE.Vector3(is101() ? 0.46 : 0.44, 0.01, is101() ? 0.46 : 0.44), p = screenOf(b), px = r.left + p.x, py = r.top + p.y;
  const a0 = screenOf(slotWorld(0, 0, 6)), a1 = screenOf(slotWorld(0, 0, 7)), tw = Math.max(24, Math.abs(a1.x - a0.x));
  if (y > rackTop - tw * 0.6) return false; /* ıstakanın içinde (sıralarken) sağ uca götürülen taş asla atılmasın */
  if (Math.hypot(x - px, y - py) < tw * 2.2) return true;
  return x > px - tw * 1.5 && y < rackTop - tw * 0.35; }
const R2UP = () => Math.max(22, Math.round((R2.th || 60) * 0.4)); /* atmak için taş ıstakanın bu kadar üstüne çıkarılmalı: sıralarken yanlışlıkla atılmasın */
function r2End(e, cancel) {
  const g = R2.drag; if (!g || e.pointerId !== g.id) return; R2.drag = null; clearTimeout(g.lp);
  R2.ph.style.display = 'none'; showHint(null); R2.indHot = 0; g.d.classList.remove('drag');
  const m = g.m; R2.sig = ''; handSync();
  if (!g.moved) { if (g.flipped) return; if (!cancel) { const was = m.userData.sel; myTiles.forEach((x) => { if (x) x.userData.sel = false; }); m.userData.sel = !was; clack(); } return; }
  if (cancel) return;
  const rt = R2.el.getBoundingClientRect();
  if (e.clientY < rt.top - R2UP() || nearMyDisc(e.clientX, e.clientY, rt.top)) { if (is101()) { drop101(m, e.clientX, e.clientY); return; } if (nearHub(e.clientX, e.clientY)) r2Finish(m); else r2Discard(m, e.clientX, e.clientY); return; }
  moveInRack(m, slotAt(e.clientX, e.clientY)); clack();
}
R2.el.addEventListener('pointerup', (e) => r2End(e, false));
R2.el.addEventListener('pointercancel', (e) => r2End(e, true));
// ortadan / soldakinden çekme: taşı tutup ıstakaya sürükle (dokunmak da yeter)
function r2DrawStart(e, fromLeft) {
  if (NET.watch) return;
  const ld = G.disc[3], top = ld.length ? ld[ld.length - 1] : null;
  if (fromLeft && !top) return;
  if (R2.ghost) r2CancelAll();
  const z3 = !R2.on; /* masadaki 3D ıstaka: dokununca değil, sürükleyip ıstakaya bırakınca çekilsin */
  if (z3) { const a0 = screenOf(slotWorld(0, 0, 6)), a1 = screenOf(slotWorld(0, 0, 7)); const w = Math.max(26, Math.abs(a1.x - a0.x) * 0.92); R2.zw = w; R2.zh = w * 1.42; }
  const gw = z3 ? R2.zw : R2.tw, gh = z3 ? R2.zh : R2.th;
  const g = document.createElement('div'); g.className = 't2ghost'; g.style.width = gw + 'px'; g.style.height = gh + 'px';
  g.style.backgroundImage = 'url(' + faceUrl(fromLeft ? top.userData.code : 'back') + ')'; g.style.display = 'none';
  document.body.appendChild(g);
  R2.ghost = { g, fromLeft, id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: false, z3, gw, gh };
  try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
}
function r2DrawMove(e) {
  const g = R2.ghost; if (e.pointerId !== g.id) return;
  if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 8) return;
  g.moved = true; g.g.style.display = 'block'; g.g.style.left = (e.clientX - g.gw / 2) + 'px'; g.g.style.top = (e.clientY - g.gh * 0.6) + 'px';
  if (g.z3) return;
  const rt = R2.el.getBoundingClientRect();
  if (e.clientY > rt.top) { const s = slotAt(e.clientX, e.clientY), p = slotXY(s); Object.assign(R2.ph.style, { display: myTiles[s] ? 'none' : 'block', left: p.x - 2 + 'px', top: p.y - 2 + 'px', width: R2.tw + 'px', height: R2.th + 'px' }); }
  else R2.ph.style.display = 'none';
}
function r2DrawEnd(e) {
  const g = R2.ghost; if (e.pointerId !== g.id) return; R2.ghost = null; g.g.remove(); R2.ph.style.display = 'none';
  if (!g.moved) return; /* dokunma: sessizce hiçbir şey yapma */
  if (g.z3) { /* 3D ıstaka: yalnızca ıstakanın üstüne bırakılırsa çek, en yakın boş yuvaya */
    const topRow = screenOf(slotWorld(0, 1, 7)); if (e.clientY < topRow.y - g.gh * 0.9) return; // ıstakaya gelmedi: vazgeçti
    let best = -1, bd = 1e9; for (let i = 0; i < 30; i++) { const [tr, ix] = slotOf(i); const q = screenOf(slotWorld(0, tr, ix)); const dd = Math.hypot(q.x - e.clientX, q.y - e.clientY); if (dd < bd) { bd = dd; best = i; } }
    if (best >= 0 && myTiles[best] && !NET.on && !makeRoom(best)) { /* sıra doluysa en yakın boş yuva */ let b2 = -1, d2 = 1e9; for (let i = 0; i < 30; i++) { if (myTiles[i]) continue; const [tr, ix] = slotOf(i); const q = screenOf(slotWorld(0, tr, ix)); const dd = Math.hypot(q.x - e.clientX, q.y - e.clientY); if (dd < d2) { d2 = dd; b2 = i; } } best = b2; }
    if (best >= 0 && myTiles[best] && NET.on) makeRoom(best);
    R2.want = best; meDraw(g.fromLeft); if (!(G.turn === 0 && G.phase === 'discard') && !NET.on) R2.want = null; return; }
  const rt = R2.el.getBoundingClientRect();
  if (e.clientY < rt.top - 4) return; // ıstakaya bırakılmadı: vazgeçti
  R2.want = slotAt(e.clientX, e.clientY); meDraw(g.fromLeft);
  if (!(G.turn === 0 && G.phase === 'discard') && !NET.on) R2.want = null;
}

// ---- Kendi ıstakam: bizim ceviz ıstaka + gerçek 3D porselen taşlar (ayrı, net çizim) ----
const H3 = { r: null, scene: null, cam: null, group: null, rack: null, meshes: new Map(), mats: {}, env: null, ok: false };
(function () {
  try {
    const cv = document.createElement('canvas'); cv.className = 'hand'; R2.el.insertBefore(cv, R2.el.firstChild);
    const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, PHONE ? 1.5 : 2));
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    try { const pm = new THREE.PMREMGenerator(r); H3.env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); } catch (e) {}
    sc.add(new THREE.HemisphereLight(0xfff4e6, 0x3a2414, 0.55));
    const kl = new THREE.DirectionalLight(0xfff0dd, 1.5); kl.position.set(-300, 500, 900); sc.add(kl);
    const fl = new THREE.DirectionalLight(0xc8d8ff, 0.5); fl.position.set(500, 200, 600); sc.add(fl);
    H3.r = r; H3.scene = sc; H3.cam = new THREE.OrthographicCamera(0, 100, 0, -100, 1, 5000); H3.cam.position.set(0, 0, 2000);
    H3.group = new THREE.Group(); sc.add(H3.group);
    H3.ok = true;
  } catch (e) { H3.ok = false; }
})();
function h3Mat(code) {
  if (H3.mats[code]) return H3.mats[code];
  // el ıstakasındaki taş yüzü ışıktan etkilenmesin: rakam renkleri resimdeki gibi canlı ve keskin
  const src = faceMat(code), map = src.map;
  try { map.anisotropy = H3.r.capabilities.getMaxAnisotropy(); map.needsUpdate = true; } catch (e) {}
  return (H3.mats[code] = new THREE.MeshBasicMaterial({ map, color: 0xffffff }));
}
let h3Ivory = null;
function h3Tile(code) {
  if (!h3Ivory) h3Ivory = LOW ? new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.16, envMap: H3.env, envMapIntensity: 0.6 }) : new THREE.MeshPhysicalMaterial({ color: 0xf6f3ec, roughness: 0.16, envMap: H3.env, envMapIntensity: 0.6, clearcoat: 1, clearcoatRoughness: 0.04 });
  const m = new THREE.Mesh(tileGeo, [h3Ivory, h3Ivory, h3Ivory, h3Ivory, h3Mat(code), h3Mat('back')]);
  return m;
}
// ıstaka gövdesi: masadaki ıstakamızın kesiti gibi, kat kat basamak + eğimli sırt; önde oymalı panel
function handBuild() {
  if (!H3.ok) return;
  const W = R2.W || window.innerWidth, H = R2.h;
  H3.r.setSize(W, H, false);
  Object.assign(H3.cam, { left: 0, right: W, top: 0, bottom: -H }); H3.cam.updateProjectionMatrix();
  if (H3.rack) { H3.group.remove(H3.rack); }
  const g = new THREE.Group(); H3.rack = g; H3.group.add(g);
  const wt = walnutMat.map.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.center.set(0.5, 0.5); wt.rotation = Math.PI / 2; wt.repeat.set(1, Math.max(1, W / 380));
  const wood = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.38, color: 0xd8c4b4, envMap: H3.env, envMapIntensity: 0.25 });
  const woodDark = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.45, color: 0x8a7464 });
  // sırt (arka eğimli yüzey)
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, H + 40), woodDark); back.position.set(W / 2, -H / 2, -60); g.add(back);
  // her sıra için basamak: taşın oturduğu raf + raf önü pervaz
  for (let r = 0; r < R2.rows; r++) {
    const y = -(R2.top + r * (R2.th + R2.rg) + R2.th);
    const shelf = new THREE.Mesh(new RoundedBoxGeometry(W - 8, 12, 46, 3, 4), wood); shelf.position.set(W / 2, y - 4, 4); g.add(shelf);
    const step = new THREE.Mesh(new THREE.PlaneGeometry(W - 8, R2.th + R2.rg), woodDark); step.position.set(W / 2, y + R2.th / 2, -24); step.rotation.x = -0.25; g.add(step);
  }
  // önde oymalı isim paneli (masadaki ıstakadaki oyma)
  const pt = loader.load('/img/rback_photo.jpg'); pt.colorSpace = THREE.SRGBColorSpace;
  const panel = new THREE.Mesh(new RoundedBoxGeometry(W - 4, R2.cb + 8, 30, 3, 5), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: pt, roughness: 0.4, envMap: H3.env, envMapIntensity: 0.25 }), wood]);
  panel.position.set(W / 2, -(H - (R2.cb + 8) / 2) + 2, 18); g.add(panel);
  R2.sig = ''; handSync();
}
function handSync() {
  if (!H3.ok || !R2.on) return;
  // aynı taş (kod + kaçıncı kopya) aynı 3D taşla gösterilir: sunucudan yenilense de zıplamaz
  const seen = new Set(), sx = R2.tw / TW, sy = R2.th / TH, occ = {};
  const src = R2.show ? R2.show.slots : (NET.watch && !NET.peeking ? [] : myTiles);
  for (let i = 0; i < 30; i++) {
    const m = src[i]; if (!m || !m.userData.r2d) continue;
    const c = m.userData.code; occ[c] = (occ[c] || 0) + 1; const key = c + '#' + occ[c];
    const kk = (R2.show ? 'W:' : '') + key; seen.add(kk);
    let h = H3.meshes.get(kk);
    if (!h) { h = h3Tile(c); H3.group.add(h); H3.meshes.set(kk, h); }
    { const want = m.userData.flip ? h3Mat('back') : h3Mat(c); if (h.material[4] !== want) { const mats = h.material.slice(); mats[4] = want; h.material = mats; } } // basılı tutunca ters çevrilmiş taş
    const p = slotXY(i);
    h.scale.set(sx, sy, sx * 1.15);
    h.userData.tx = p.x + R2.tw / 2; h.userData.ty = -(p.y + R2.th / 2) + (m.userData.sel ? 12 : 0);
    if (h.userData.x == null) { h.userData.x = h.userData.tx; h.userData.y = h.userData.ty + 26; }
    h.rotation.set(-0.16, 0, 0);
    h.visible = !(R2.drag && R2.drag.moved && R2.drag.m === m);
    h.userData.okey = c === G.okey && G.indOpen !== false; h.userData.c = c;
  }
  H3.meshes.forEach((h, k) => { if (!seen.has(k)) { H3.group.remove(h); H3.meshes.delete(k); } });
}
// el bitince: bitirenin taşları herkesin ekranında, bizim ıstakamızda görünür
function winGroups(codes, type) { /* bitirenin elini gerçek gruplarıyla çöz: seri/per ya da çift; okey yerine geçtiği yerde */
  if (type && type.groups) return type.groups; /* 101: bitirenin masadaki perleri olduğu gibi */
  const ok = G.okey, ck = (c) => { const n = c === ok ? null : R101.norm(c, ok); return n ? COLORS.indexOf(n[0]) * 20 + parseInt(n.slice(1), 10) : 999; };
  if (type === 'cift' || (!type && isWinning(codes) === 'cift')) {
    const wild = codes.filter((c) => c === ok), by = {}, groups = [], singles = [];
    codes.filter((c) => c !== ok).forEach((c) => { const k = R101.norm(c, ok); (by[k] = by[k] || []).push(c); });
    Object.keys(by).sort((a, b) => ck(by[a][0]) - ck(by[b][0])).forEach((k) => { const a = by[k]; while (a.length >= 2) groups.push(a.splice(0, 2)); if (a.length) singles.push(a[0]); });
    singles.forEach((s) => groups.push(wild.length ? [s, wild.pop()] : [s]));
    while (wild.length >= 2) groups.push(wild.splice(0, 2)); if (wild.length) groups.push(wild);
    return groups;
  }
  let res = null; try { res = R101.bestMelds(codes, ok, { klasik: true }); } catch (e) {}
  if (res && res.melds && res.melds.length && !res.rest.length) { const isSet = (g) => { try { const i = R101.meldInfo(g, ok); return i && i.type !== 'run' ? 1000 : 0; } catch (e) { return 0; } }; return res.melds.map(orderRunCodes).sort((a, b) => (isSet(a) + Math.min(...a.map(ck))) - (isSet(b) + Math.min(...b.map(ck)))); } /* önce seriler (renk sırasıyla), sonra perler */
  const out = []; let g = []; sortSeri(codes).forEach((c) => { if (c === null) { if (g.length) out.push(g); g = []; } else g.push(c); }); if (g.length) out.push(g); return out;
}
function winTile(c, sz) { const t = document.createElement('i'); t.style.width = sz + 'px'; t.style.height = Math.round(sz * 37 / 26) + 'px'; t.style.backgroundImage = 'url(' + faceUrl(c) + ')'; if (c === G.okey) t.className = 'wok'; return t; }
function winRackEl(codes, sz, fin, type) { /* bitirenin eli: oynadığı gruplar ayrı ayrı, attığı (bitirdiği) taş yanda tek başına */
  const d = document.createElement('div'); d.className = 'wrack wrack2';
  const gs = document.createElement('div'); gs.className = 'wgs';
  winGroups(codes, type).forEach((g) => { const r = document.createElement('div'); r.className = 'wrow'; g.forEach((c) => r.appendChild(winTile(c, sz))); gs.appendChild(r); });
  d.appendChild(gs);
  if (fin) { const f = document.createElement('div'); f.className = 'wfin'; f.innerHTML = '<b>' + (fin === G.okey ? 'OKEY atarak bitirdi' : 'Bitirdiği taş') + '</b>'; f.appendChild(winTile(fin, Math.round(sz * 1.25))); d.appendChild(f); }
  return d;
}
function showWinHand(w, codes, fin, type) {
  G.winHand = { w, codes: codes.slice(), fin, type };
  if (!R2.on) { /* yakın görünüm: bitirenin eli konfetili kutlama ekranında, tebrikle */
    const c = $('cele'); let o = $('celeR'); if (!o) { o = document.createElement('div'); o.id = 'celeR'; c.appendChild(o); }
    o.innerHTML = '<div class="wt">🎉 Tebrikler ' + NAMES[w] + '! Bitirdiği el:</div>'; o.appendChild(winRackEl(codes, Math.round(Math.min(40, Math.max(window.innerWidth, window.innerHeight) / 24)), fin, type));
    G.celeHold = true; c.classList.remove('hidden'); return; }
  const order = []; winGroups(codes, type).forEach((g) => { const left = R2.cols - (order.length % R2.cols); if (order.length % R2.cols && g.length > left) for (let i = 0; i < left; i++) order.push(null); g.forEach((x) => order.push(x)); order.push(null); });
  const slots = new Array(30).fill(null); order.slice(0, 30).forEach((c, k) => { if (c) slots[k] = { userData: { code: c, r2d: true } }; });
  R2.show = { w, slots }; document.documentElement.classList.add('winshow');
  let b = document.getElementById('winBanner');
  if (!b) { b = document.createElement('div'); b.id = 'winBanner'; R2.el.appendChild(b); }
  b.innerHTML = ''; b.appendChild(document.createTextNode('🏆 ' + NAMES[w] + ' bitirdi — eli bu' + (fin ? (fin === G.okey ? ' · OKEY atarak: ' : ' · bitirdiği taş: ') : '')));
  if (fin) { const t = winTile(fin, 22); t.style.display = 'inline-block'; t.style.verticalAlign = 'middle'; t.style.marginLeft = '4px'; t.style.borderRadius = '4px'; t.style.background = '#f7f3ea url(' + faceUrl(fin) + ') center/100% 100% no-repeat'; b.appendChild(t); }
  b.style.display = 'block';
  R2.sig = ''; handSync();
}
function celeDone() { G.celeHold = false; const o = $('celeR'); if (o) o.innerHTML = ''; $('cele').classList.add('hidden'); }
function hideWinHand() { if (G.celeHold) celeDone(); if (!R2.show) return; R2.show = null; document.documentElement.classList.remove('winshow'); const b = document.getElementById('winBanner'); if (b) b.style.display = 'none'; R2.sig = ''; handSync(); }
// ---- misafir çubuğu: kimin taşlarına bakıldığı, oyuncu seçme, boş yere oturma ----
function watchUI(sn) {
  let b = $('watchBar');
  if (!sn.watch) { if (b) b.style.display = 'none'; return; }
  if (!b) {
    b = document.createElement('div'); b.id = 'watchBar'; document.body.appendChild(b);
    const st = document.createElement('style'); st.textContent = `#watchBar{position:fixed;z-index:30;left:50%;transform:translateX(-50%);width:max-content;font-size:12px!important;bottom:calc(var(--rk,0px) + 8px);display:flex;align-items:center;gap:8px;padding:6px 8px 6px 14px;border-radius:16px;background:rgba(20,12,6,.88);border:1px solid #c99a3e;color:#fff;font:800 13px system-ui,sans-serif;max-width:94vw;box-shadow:0 8px 20px rgba(0,0,0,.45)}
#watchBar span{line-height:1.25}#watchBar small{display:block;font-weight:700;color:#f3d9a6;font-size:11px}
#watchBar{flex-wrap:wrap;justify-content:center}#watchBar .wchips{display:flex;gap:5px;flex-wrap:wrap;justify-content:center}#watchBar .wc{background:#4a3524!important;padding:5px 9px!important;font-size:12px!important}#watchBar .wc.on{background:linear-gradient(#ffe08a,#f0b93b)!important;color:#5a3a05!important}
#watchBar button{border:0;border-radius:12px;padding:7px 12px;font:900 13px system-ui,sans-serif;cursor:pointer;color:#fff;background:linear-gradient(#3a8f5d,#1f6a3f)}
html.watch .actions,html.watch #resignBtn{display:none!important}
@media (orientation:portrait){html.watch .msg{bottom:calc(var(--rk) + 96px)!important}}
html.watch .plabel{pointer-events:auto;cursor:pointer}
html.watch .plabel::after{content:"👁";margin-left:2px}`; document.head.appendChild(st);
    [1, 2, 3].forEach((v) => { const lb = $('lb' + v); lb.addEventListener('click', () => { if (!NET.watch) return; unlock(); netPost('peek', { seat: (NET.my + v) % 4 }); }); });
  }
  const free = sn.phase !== 'lobby' && sn.seats.some((x) => x && x.bot);
  const cur = sn.peeking ? sn.mySeat : -1;
  const key = sn.seats.map((x) => x ? x.name : '').join(',') + '|' + cur + '|' + free; if (b._k === key) { b.style.display = 'flex'; return; } b._k = key;
  b.innerHTML = '';
  const t = document.createElement('span'); t.textContent = '👁 Misafir · kimin taşına bakacaksın?'; b.appendChild(t);
  const row = document.createElement('div'); row.className = 'wchips';
  sn.seats.forEach((x, k) => { if (!x) return; const c = document.createElement('button'); c.className = 'wc' + (k === cur ? ' on' : ''); c.textContent = x.name; if (x.bot) c.prepend(botImg(), ' '); c.onclick = () => { unlock(); netPost('peek', { seat: k === cur ? -1 : k }); }; row.appendChild(c); });
  b.appendChild(row);
  if (free) { const o = document.createElement('button'); o.textContent = '🪑 Otur'; o.onclick = () => { unlock(); netPost('sit', {}); }; b.appendChild(o); }
  b.style.display = 'flex';
}
const faceMatte = {};
function mattify(m) { // masadaki kendi ıstakam: renkler canlı ve net (parlama yansıması renkleri soldurmasın)
  if (m.userData.matte) return; m.userData.matte = 1; const c = m.userData.code;
  if (!faceMatte[c]) faceMatte[c] = faceMat(c);
  const mats = m.material.slice(); mats[4] = faceMatte[c]; m.material = mats;
}
// ---- beceri puanı / unvan ve pes etme ----
// telefonda yedek: sunucu sıfırlanırsa (ücretsiz sunucu uyuyunca) puan buradan geri yüklenir
function rankRestore(nm) { let c = null; try { c = JSON.parse(LSg('ao_rank') || 'null'); } catch (e) {} if (!c || !c.rec || String(c.name).toLocaleLowerCase('tr') !== String(nm).toLocaleLowerCase('tr')) return Promise.resolve(); return fetch('/api/rank/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nm, rec: c.rec }) }).catch(() => {}); }
function rankPost(won) { if (window.AO_PUAN) { AO_PUAN.ekle({ name: LSg('tb_name') || '', g: 'okey', k: won ? 'win' : 'lose', p: won ? 5 : 0 }); setTimeout(myRank, 900); return; } /* internetsizse puan telefonda bekler, internet gelince gider */ fetch('/api/rank/okeybot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: LSg('tb_name') || '', win: won }) }).then(() => setTimeout(myRank, 400)).catch(() => {}); }
function myRank() { const nm = LSg('tb_name'); if (!nm) return; rankRestore(nm).then(() => fetch('/api/rank?game=okey&name=' + encodeURIComponent(nm))).then((r) => r.json()).then((r) => { const m = r.me; if (r.rec && window.AO_RANK) AO_RANK.save(nm, r.rec); /* yedek: oyun oyun büyük değer korunur */ let b = $('myRank'); if (!b) { b = document.createElement('span'); b.id = 'myRank'; b.className = 'chipbtn'; b.style.cursor = 'default'; document.querySelector('.topbar').appendChild(b); } b.innerHTML = ''; b.append(m.icon + ' '); const nmS = document.createElement('span'); nmS.className = 'nm'; nmS.textContent = m.name + ' · '; b.append(nmS, String(m.pts)); b.title = m.next ? 'Sonraki unvan: ' + m.nextName + ' (' + m.next + ' puan)' : 'En yüksek unvan'; }).catch(() => {}); }
setTimeout(myRank, 1200);
(function () {
  const st = document.createElement('style'); st.textContent = '.plabel .lvb{display:inline-block;margin-left:5px;padding:0 6px;border-radius:8px;font-size:10px;font-weight:800;color:#7a4a00;background:linear-gradient(#fff2c4,#f2bf4a);vertical-align:middle}'; document.head.appendChild(st);
  const btn = document.createElement('button'); btn.className = 'chipbtn'; btn.id = 'resignBtn'; btn.textContent = '🏳️ Pes et';
  const mode = document.querySelector('.hud.mode'); mode.insertBefore(btn, mode.firstChild);
  btn.onclick = () => {
    unlock(); if (NET.watch) return;
    if (!myTiles.some(Boolean) || G.phase === 'over') { toast('Şu an süren bir el yok'); return; }
    (window.AO_SOR || function (a, b, c) { if (confirm(a + (b ? ' ' + b : ''))) c(); })('Pes etmek istiyor musun?', NET.on ? 'Masadan kalkarsın, yerine bilgisayar oynar.' : 'Bu el kaybedilmiş sayılır, puanın düşer.', () => {
    if (NET.on) { netPost('resign', {}).then(() => { LSs('okey_table', ''); location.reload(); }); return; }
    if (window.AO_PUAN) { AO_PUAN.ekle({ name: LSg('tb_name') || '', g: 'okey', k: 'penalty', p: 5 }); setTimeout(myRank, 900); } else fetch('/api/rank/okeybot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: LSg('tb_name') || '', resign: true }) }).then(() => setTimeout(myRank, 300)).catch(() => {});
    G.scores[0] = Math.max(0, G.scores[0] - 2); G.phase = 'over'; saveNext(); toast('🏳️ Pes ettin — el kaybedilmiş sayıldı, puanın düştü'); setTimeout(() => openMenu(true), 1200);
    }, 'Pes Et', '🏳️'); };
})();
// okey taşını işaretlemek için çerçeve
let OKEY_COL = 0xe11df0;
let h3Glow = null;
function handRender() {
  if (!H3.ok || !R2.on) return;
  const now = performance.now();
  if (!h3Glow) { h3Glow = []; }
  let gi = 0; const dt = Math.min(0.1, (now - (H3.lt || now)) / 1000); H3.lt = now; const k = 1 - Math.pow(0.0005, dt / 0.2);
  H3.meshes.forEach((h) => {
    if (h.userData.x == null) return;
    h.userData.x += (h.userData.tx - h.userData.x) * k; h.userData.y += (h.userData.ty - h.userData.y) * k;
    h.position.set(h.userData.x, h.userData.y, 20);
    if (h.userData.okey && h.visible) {
      let gm = h3Glow[gi]; if (!gm) { gm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xe11df0, transparent: true, opacity: 0.85 })); H3.group.add(gm); h3Glow[gi] = gm; }
      gm.visible = false; gi++; /* okey: çerçeve yok, sadece altında mor çizgi */
      let gb = h3Glow[gi]; if (!gb) { gb = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xe11df0, transparent: true, opacity: 0.85 })); H3.group.add(gb); h3Glow[gi] = gb; }
      gb.visible = true; gb.material.color.setHex(OKEY_COL); gb.material.opacity = 1; gb.scale.set(R2.tw * 0.8, 7, 1); gb.position.set(h.userData.x, h.userData.y - R2.th * 0.47, 32); gi++;
    }
    if (O.swOn && h.visible && O._sw.has(h.userData.c)) { // okeyle değiştirilebilecek taş: yeşil parlar
      let gm = h3Glow[gi]; if (!gm) { gm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x3dff7a, transparent: true, opacity: 0.85 })); H3.group.add(gm); h3Glow[gi] = gm; }
      gm.visible = true; gm.material.color.setHex(0x3dff7a); gm.material.opacity = 0.45 + 0.35 * Math.sin(now / 160); gm.scale.set(R2.tw * 1.12, R2.th * 1.1, 1); gm.position.set(h.userData.x, h.userData.y, 10); gi++;
    }
  });
  for (let k = gi; k < h3Glow.length; k++) h3Glow[k].visible = false;
  H3.r.render(H3.scene, H3.cam);
}

// =================== GERÇEKÇİ 3D ZAR ===================
const DIE = 0.045;
const dieMats = [3, 4, 1, 6, 2, 5].map((n) => plasticMat({ map: texL('/img/tiles/d' + n + '.jpg', true), roughness: 0.25 })); // +x,-x,+y,-y,+z,-z
const DIE_N = { 1: new THREE.Vector3(0, 1, 0), 6: new THREE.Vector3(0, -1, 0), 3: new THREE.Vector3(1, 0, 0), 4: new THREE.Vector3(-1, 0, 0), 2: new THREE.Vector3(0, 0, 1), 5: new THREE.Vector3(0, 0, -1) };
const dieGeo = new RoundedBoxGeometry(DIE, DIE, DIE, 4, 0.008);
const dice = [];
function clearDice() { dice.forEach((d) => scene.remove(d.m)); dice.length = 0; }
// v değeri üste gelecek şekilde, masada seker, döner ve durur
function throwDie(seat, v, onDone, idx = 0) {
  const m = new THREE.Mesh(dieGeo, dieMats); m.castShadow = true; scene.add(m);
  const a = SEAT_ANGLES[seat];
  const start = new THREE.Vector3((idx - 0.5) * 0.08, 0.32, 0.62).applyAxisAngle(Y, a);
  const aim = new THREE.Vector3((Math.random() - .5) * 0.2 + (idx - 0.5) * 0.12, 0, 0.3 + Math.random() * 0.08).applyAxisAngle(Y, a);
  m.position.copy(start); m.quaternion.setFromEuler(new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6));
  const vel = aim.clone().sub(start).setY(0).multiplyScalar(2.1); vel.y = 0.55;
  const w = new THREE.Vector3((Math.random() - .5) * 30, (Math.random() - .5) * 30, (Math.random() - .5) * 30);
  const d = { m, p: m.position, v: vel, w, t: 0, val: v, settle: null, done: onDone, bounces: 0 };
  dice.push(d); return d;
}
const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
function stepDice(dt) {
  dt *= (window.__diceSlow || 1);
  const floor = DIE / 2 + 0.001;
  for (const d of dice) {
    if (d.finished) continue;
    d.t += dt;
    if (!d.settle) {
      d.v.y -= 9.8 * 0.55 * dt; d.p.addScaledVector(d.v, dt);
      if (d.p.y < floor) {
        d.p.y = floor;
        if (d.v.y < -0.15) { d.v.y *= -0.42; d.bounces++; if (d.bounces < 4) noise(0, .04, .55 / d.bounces, 900 + Math.random() * 500); }
        else d.v.y = 0;
        d.v.x *= 0.82; d.v.z *= 0.82; d.w.multiplyScalar(0.7);
      }
      const ang = d.w.length() * dt; if (ang > 1e-5) { _q.setFromAxisAngle(_v.copy(d.w).normalize(), ang); d.m.quaternion.premultiply(_q); }
      const slow = d.p.y <= floor + 0.0005 && Math.hypot(d.v.x, d.v.z) < 0.06;
      if ((slow && d.t > 0.6) || d.t > 2.2) {
        // bulunduğu duruşa en yakın, istenen yüz üstte olan yöne yumuşakça otur
        const n = DIE_N[d.val].clone().applyQuaternion(d.m.quaternion);
        const fix = new THREE.Quaternion().setFromUnitVectors(n, new THREE.Vector3(0, 1, 0));
        d.settle = { q0: d.m.quaternion.clone(), q1: fix.multiply(d.m.quaternion.clone()), p0: d.p.clone(), t: 0 };
      }
    } else {
      d.settle.t += dt / 0.45; const k = Math.min(1, d.settle.t), e = 1 - Math.pow(1 - k, 3);
      d.m.quaternion.slerpQuaternions(d.settle.q0, d.settle.q1, e);
      d.p.x += d.v.x * dt * (1 - e); d.p.z += d.v.z * dt * (1 - e); d.p.y = floor;
      if (k >= 1) { d.finished = true; noise(0, .03, .3, 1400); d.done && d.done(d.val); }
    }
  }
}
// zar paneli (ekranda düğme + sonuçlar)
function diceUI(show, opts = {}) {
  const el = $('dicePanel'); if (!el) return;
  const db = $('diceBtn'); if (db && db.parentNode !== document.body) document.body.appendChild(db); // Zar At masanın ortasında (Tavla'daki gibi)
  if (!show && db) db.classList.add('hidden');
  el.classList.toggle('hidden', !show); if (!show) return;
  $('diceTitle').textContent = opts.title || 'Kim başlayacak? Zar atın!';
  $('diceBtn').classList.toggle('hidden', !opts.canRoll); $('goBtn').classList.toggle('hidden', !opts.goBtn);
  const rs = $('diceRes'); rs.innerHTML = '';
  (opts.rows || []).forEach((r) => { const d = document.createElement('div'); d.className = 'drow' + (r.win ? ' win' : ''); d.innerHTML = '<b></b><span></span>'; d.firstChild.textContent = r.name; if (r.v) { const im = document.createElement('img'); im.src = '/img/tiles/d' + (+r.v) + '.jpg'; im.alt = String(r.v); im.style.cssText = 'width:26px;height:26px;border-radius:5px;vertical-align:middle;box-shadow:0 2px 3px rgba(0,0,0,.4)'; d.lastChild.appendChild(im); } else d.lastChild.textContent = r.wait ? 'bekleniyor…' : '—'; rs.appendChild(d); });
}

// ---------- tek kişilik: el başında zarla başlayanı belirle ----------
function localDice(cb) {
  clearTable(); reset101(); try { turnUI(); } catch (e) {} /* yeni el: önceki elin taşları, perleri ve isim levhaları masada kalmasın */
  clearDice(); G.phase = 'dice'; let cand = [0, 1, 2, 3]; let rolls = [null, null, null, null];
  const rowsOf = () => [0, 1, 2, 3].map((s) => ({ name: NAMES[s], v: rolls[s], wait: cand.includes(s) && rolls[s] == null }));
  function round() {
    diceUI(true, { title: cand.length < 4 ? 'Berabere! Eşit atanlar tekrar atsın' : 'Kim başlayacak? Zar at!', canRoll: cand.includes(0), rows: rowsOf() });
    cand.filter((s) => s !== 0).forEach((s, i) => setTimeout(() => { const v = 1 + Math.floor(Math.random() * 6); throwDie(s, v, () => { rolls[s] = v; check(); }); }, 900 + i * 900));
    if (!cand.includes(0)) return;
    $('diceBtn').onclick = () => { unlock(); $('diceBtn').classList.add('hidden'); const v = 1 + Math.floor(Math.random() * 6); throwDie(0, v, () => { rolls[0] = v; check(); }); };
  }
  function check() {
    diceUI(true, { title: $('diceTitle').textContent, canRoll: cand.includes(0) && rolls[0] == null, rows: rowsOf() });
    if (!cand.every((s) => rolls[s] != null)) return;
    const mx = Math.max(...cand.map((s) => rolls[s])); const top = cand.filter((s) => rolls[s] === mx);
    if (top.length === 1) {
      const st = top[0]; const go = () => { diceUI(false); clearDice(); cb(st); };
      diceUI(true, { title: (st === 0 ? 'En büyük zar sende (' + mx + ')! Oyunu başlat' : NAMES[st] + ' en büyük zarı attı (' + mx + '), oyunu başlatıyor…'), rows: rowsOf().map((r, i) => Object.assign(r, { win: i === st })), goBtn: st === 0 });
      if (st === 0) $('goBtn').onclick = () => { unlock(); $('goBtn').classList.add('hidden'); go(); }; else setTimeout(go, 2600);
    } else setTimeout(() => { clearDice(); cand = top; rolls = [null, null, null, null]; round(); }, 2200);
  }
  round();
}

// =================== ÇOK OYUNCULU (davetlilerle) ===================
let DV_BASE = null; try { fetch('/api/net/url').then((r) => r.json()).then((r) => { DV_BASE = r.url || null; }).catch(() => {}); } catch (e) {}
function dvBase() { const h = location.hostname; return (/^(\d+\.){3}\d+$|^localhost$/.test(h) ? (DV_BASE || location.origin) : location.origin).replace(/\/$/, ''); }
function davetSheet(baslik, txt, link){ // davet penceresi: dokunuşla doğrudan WhatsApp/SMS açılır (iPhone engellemez)
  if (window.AO_DAVET) return AO_DAVET.sheet(baslik, txt, link, 'Okey'); /* çevrimiçi olanlara tek dokunuşla çağrı da var */
  var o=document.getElementById('dvSheet'); if(o) o.remove();
  var d=document.createElement('div'); d.id='dvSheet';
  d.setAttribute('style','position:fixed;inset:0;z-index:90;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px;padding-bottom:calc(12px + var(--sa_bottom,env(safe-area-inset-bottom,0px)))');
  var b='display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:6px 0;padding:13px;border-radius:14px;font:inherit;font-weight:800;font-size:17px;text-decoration:none;border:0;cursor:pointer;';
  var e=encodeURIComponent(txt);
  d.innerHTML='<div style="background:#fffaf0;color:#3a2410;border-radius:20px;padding:16px;width:min(440px,100%);box-shadow:0 20px 40px rgba(0,0,0,.4)">'
   +'<div style="font-weight:900;font-size:18px;text-align:center;margin-bottom:4px">'+baslik+'</div>'
   +'<div style="font-size:13px;text-align:center;opacity:.75;word-break:break-all;margin-bottom:8px">'+link+'</div>'
   +'<a href="https://wa.me/?text='+e+'" style="'+b+'background:#25d366;color:#fff">💬 WhatsApp ile gönder</a>'
   +'<a href="sms:?&body='+e+'" style="'+b+'background:#e9e2d4;color:#3a2410">✉️ SMS ile gönder</a>'
   +(navigator.share?'<button data-a="share" style="'+b+'background:#e9e2d4;color:#3a2410">📤 Başka uygulama…</button>':'')
   +'<button data-a="copy" style="'+b+'background:#e9e2d4;color:#3a2410">🔗 Linki kopyala</button>'
   +'<button data-a="close" style="'+b+'background:none;color:#8a5a2a;font-size:15px">Kapat</button></div>';
  document.body.appendChild(d);
  d.onclick=function(ev){ var a=ev.target.closest('[data-a]'); if(ev.target===d){ d.remove(); return; } if(!a) return;
    if(a.dataset.a==='close') d.remove();
    else if(a.dataset.a==='share') navigator.share({text:txt}).catch(function(){});
    else if(a.dataset.a==='copy'){ var ok=function(){ a.textContent='✓ Kopyalandı'; }; try{ navigator.clipboard.writeText(link).then(ok,function(){ prompt('Linki kopyala:',link); }); }catch(x){ prompt('Linki kopyala:',link); } } };
}
function inviteTable() {
  if (!NET.id) return;
  const link = dvBase() + '/okey?masa=' + NET.id;
  davetSheet('🀄 Okey masana davet et', '🀄 Okey masama gel! Linke dokun, doğrudan masaya oturursun: ' + link, link);
}
function autoJoinFromLink() {
  const m = /[?&]masa=([a-f0-9]+)/.exec(location.search); if (!m) return false;
  const id = m[1];
  const go = (name) => { LSs('tb_name', name); setSeatName(0, name); netPost('join', { id, name }).then((r) => { if (r && r.ok) { NET.id = id; LSs('okey_table', id); netConnect(id); try { history.replaceState(null, '', '/okey'); } catch (e) {} } else openMenu(false); }); };
  const nm = LSg('tb_name');
  if (nm) go(nm);
  else fetch('/api/whoami').then((r) => r.json()).then((r) => { const n = (prompt('Adın ne? (masada bu görünecek)', (r && r.name) || '') || '').trim() || 'Misafir'; go(n); }).catch(() => go((prompt('Adın ne?') || 'Misafir').trim()));
  return true;
}
function myPid() { let p = LSg('ao_pid'); if (!p) { p = Math.random().toString(36).slice(2, 12); LSs('ao_pid', p); } return p; }
function vis(s) { return (s - NET.my + 4) % 4; }
function netPost(a, body) {
  if (['draw', 'discard', 'finish', 'isle', 'open'].includes(a)) { const s0 = NET.lastSeq; setTimeout(() => { if (NET.on && NET.id && NET.lastSeq === s0) netConnect(NET.id); }, 5000); } /* 5 sn cevap gelmezse bağlantıyı tazele (taş havada donmasın) */
  return fetch('/api/okey/' + a, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ pid: myPid(), name: LSg('tb_name') || 'Oyuncu', id: NET.id }, body)) })
    .then((r) => r.json()).then((r) => { if (r && r.error) { toast(r.error); if (a === 'discard' || a === 'finish') netRebuild(NET.snap); } return r; }).catch(() => { toast('Bağlantı hatası'); });
}
function netConnect(table) {
  if (NET.es) try { NET.es.close(); } catch (e) {}
  NET.id = table || null; NET.seq = 0;
  const es = new EventSource('/okey/events?pid=' + encodeURIComponent(myPid()) + (table ? '&table=' + encodeURIComponent(table) : ''));
  NET.es = es;
  es.addEventListener('lobby', (e) => { try { renderLobby(JSON.parse(e.data)); } catch (x) {} });
  es.addEventListener('table', (e) => { try { onTable(JSON.parse(e.data)); } catch (x) { console.error(x); } });
  es.addEventListener('kicked', (e) => { let k = {}; try { k = JSON.parse(e.data); } catch (x) {} toast(k.kapat ? 'Yönetici masayı kapattı.' : 'Yönetici seni masadan çıkardı.'); if (window.AO_IZIN) AO_IZIN.show(null); NET.on = false; LSs('okey_table', ''); setTimeout(() => netConnect(null), 300); });
}
function setSeatName(v, name, bot, bd) {
  NAMES[v] = name; seats[v].name = name;
  if (seats[v].panel) { seats[v].panel.material = namePanel(name); }
  if (seats[v].hood) { const hm = namePanel(name); hm.side = THREE.DoubleSide; seats[v].hood.material = hm; }
  if (v > 0) { const lb = $('lb' + v); if (lb) { const bb = lb.querySelector('b'); bb.textContent = name; if (bot) bb.prepend(botImg(), ' '); if (bd) { const sp = document.createElement('span'); sp.className = 'lvb'; sp.textContent = bd.ic + ' ' + bd.lv; bb.appendChild(sp); } lb.querySelector('.av').textContent = name.charAt(0).toLocaleUpperCase('tr'); } }
}
function renderRoom(sn) {
  $('smMain').classList.add('hidden'); $('smModes').classList.add('hidden'); $('smNet').classList.add('hidden'); $('smRoom').classList.remove('hidden'); if (window.__menuEl) window.__menuEl.style.display = 'none';
  $('startMenu').classList.remove('hidden');
  const box = $('roomSeats'); box.innerHTML = '';
  sn.seats.forEach((x, s) => { const d = document.createElement('div'); d.className = 'seatrow' + (s === sn.mySeat ? ' me' : ''); d.textContent = (s + 1) + '. ' + (x ? x.name + (s === sn.mySeat ? ' (sen)' : '') : 'boş — başlayınca bilgisayar oturur'); box.appendChild(d); });
  $('roomStart').classList.toggle('hidden', !sn.host);
  $('roomWait').classList.toggle('hidden', !!sn.host);
  $('roomMode').textContent = MODE_NAME[sn.mode];
}
function renderLobby(list) {
  if (NET.on) return;
  const box = $('netList'); if (!box) return; box.innerHTML = '';
  const open = list;
  if (!open.length) { const d = document.createElement('div'); d.className = 'sub'; d.textContent = 'Henüz açık masa yok. Aşağıdan masa aç, sonra davet ettiklerin buradan otursun.'; box.appendChild(d); }
  open.forEach((t) => {
    const b = document.createElement('button'); b.className = 'mbtn';
    b.innerHTML = '<span class="ic">🀄</span><span><b></b><small></small></span>';
    b.querySelector('b').textContent = t.host + ' masası · ' + MODE_NAME[t.mode];
    { const sm = b.querySelector('small'); sm.textContent = ''; t.seats.forEach((x, i) => { if (i) sm.append('  ·  '); if (x && x.bot) sm.append(botImg()); else sm.append(x ? '👤 ' + x.name : '○ boş'); }); sm.append(t.phase !== 'lobby' ? (t.seats.some((x) => x && x.bot) ? '  (oyun sürüyor — robotun yerine geç)' : '  (dolu — misafir olarak izle, görüşmeye katıl)') : (t.seats.every(Boolean) ? '  (dolu — misafir olarak izle)' : '')); }
    b.onclick = () => { unlock(); netPost('join', { id: t.id }).then((r) => { if (r && r.ok) { NET.id = t.id; LSs('okey_table', t.id); netConnect(t.id); } }); };
    box.appendChild(b);
  });
}
function onTable(msg) {
  const sn = msg.snap; NET.snap = sn;
  if (sn.mySeat < 0) { if (window.AO_IZIN) AO_IZIN.show(null); NET.on = false; LSs('okey_table', ''); netConnect(null); return; }
  if (window.AO_IZIN) AO_IZIN.show(sn.watch ? null : sn.izin, (v) => netPost('izin', { v }));
  const seatChanged = NET.on && (NET.my !== sn.mySeat || !!NET.watch !== !!sn.watch);
  const seatChanged2 = NET.on && NET.watch && !!NET.peeking !== !!sn.peeking;
  NET.watch = !!sn.watch; NET.peeking = sn.peeking !== false; document.documentElement.classList.toggle('watch', NET.watch);
  if (!sn.watch) { const prev = NET.peekers || {}, now = {}; (sn.watchers || []).forEach((w) => { if (w.peek === sn.mySeat) { now[w.ph] = 1; if (!prev[w.ph] && NET.on) toast('👁 ' + w.name + ' senin taşlarına bakıyor'); } }); NET.peekers = now; }
  NET.my = sn.mySeat;
  sn.seats.forEach((x, s) => { if (x) setSeatName(vis(s), s === sn.mySeat && !sn.watch ? (LSg('tb_name') || x.name) : x.name, x.bot, x.b); });
  watchUI(sn);
  if ((seatChanged || seatChanged2) && sn.phase !== 'lobby') { netRebuild(sn); return; }
  if (sn.turnMs) { NET.turnMs = sn.turnMs; NET.warnMs = sn.warnMs; }
  if (sn.left != null) { NET.deadline = performance.now() + sn.left; NET.warned = false; }
  if ($('invBtn')) $('invBtn').classList.remove('hidden');
  /* görüntülü görüşme masaya girer girmez hazır olsun (bekleme salonunda da 📹 düğmesi görünür, Tavla'daki gibi) */
  if (window.CALL && NET.callRoom !== 'okey:' + sn.id) {
    NET.callRoom = 'okey:' + sn.id;
    CALL.setup({ room: NET.callRoom, name: LSg('tb_name') || 'Oyuncu', pid: myPid(), size: camSize, place: (m) => {
      // görüntü, o kişinin oturduğu ıstakanın yanında (kim hangi taraftaysa orada)
      const at = (v) => camSpot(v); /* ıstakanın arka tarafı, herkes eşit boy */
      const seats = (NET.snap && NET.snap.seats) || [];
      for (let v = 1; v < 4; v++) { const s = (NET.my + v) % 4, x = seats[s]; if (x && x.ph && m.ph && x.ph === m.ph) return at(v); }
      for (let v = 1; v < 4; v++) if (NAMES[v] === m.name) return at(v);
      // misafirler: masayı örtmeyen boş yere (dikeyde masanın üstü, yatayda sol alt)
      const ws = (NET.snap && NET.snap.watchers) || []; let k = ws.findIndex((x) => x.ph && m.ph && x.ph === m.ph);
      const port = innerHeight > innerWidth, w = port ? 92 : 88;
      if (k >= 0 && ws[k].peek != null) { // misafir hangi oyuncunun taşına bakıyorsa onun hemen yanında
        const v = vis(ws[k].peek), same = ws.filter((x, j) => j < k && x.peek === ws[k].peek).length;
        if (v > 0) { const r = $('lb' + v).getBoundingClientRect(); const right = r.right + w / 2 + 6 + same * (w + 6); return right + w / 2 < innerWidth ? { x: right, y: r.bottom + 4, w } : { x: r.left - w / 2 - 6 - same * (w + 6), y: r.bottom + 4, w }; }
        return { x: innerWidth - w / 2 - 12 - same * (w + 8), y: innerHeight - R2.h - 8, w };
      }
      if (NET.watch) { const s0 = (NET.snap && NET.snap.seats || [])[NET.my]; if (s0 && s0.ph && m.ph && s0.ph === m.ph) return { x: innerWidth - w / 2 - 12, y: innerHeight - R2.h - 8, w }; }
      k = Math.max(0, ws.filter((x, j) => j < k && x.peek == null).length);
      return port ? { x: 12 + w / 2 + k * (w + 8), y: Math.max(150, (canvas.getBoundingClientRect().top + screenOf(slotWorld(2, 1, 7)).y) - 40), w } : { x: 12 + w / 2 + k * (w + 8), y: innerHeight - R2.h - 8, w }; } });
    CALL.setRoom(NET.callRoom);
  }
  if (sn.phase === 'lobby') { NET.on = false; renderRoom(sn); return; }
  $('startMenu').classList.add('hidden');
  G.mode = sn.mode; G.hand = sn.hand;
  if (!NET.on) { NET.on = true; NET.seq = sn.seq; NET.lastSeq = sn.seq; netRebuild(sn); return; }
  if (!msg.events.length && NET.lastSeq != null && sn.seq !== NET.lastSeq && sn.phase !== 'lobby') { /* bağlantı koptu-geldi, aradaki hamleler kaçtı: masayı sunucudan baştan kur (donma olmasın) */
    NET.lastSeq = sn.seq; NET.q.length = 0; NET.busy = false; NET.dealing = false; netRebuild(sn); return; }
  NET.lastSeq = sn.seq;
  msg.events.forEach((e) => NET.q.push(e));
  netFlush();
}
// olayları sırayla, animasyonlarıyla oynat
function netFlush() {
  if (NET.busy || NET.dealing) return;
  const e = NET.q.shift(); if (!e) return;
  NET.busy = true;
  const wait = netApply(e) || 0;
  setTimeout(() => { NET.busy = false; netFlush(); }, wait);
}
function netRebuild(sn) {
  if (!sn) return;
  NET.q.length = 0; NET.dealing = false; NET.busy = false; clearDice();
  clearTable(); act.forEach((t) => scene.remove(t)); res.forEach((t) => scene.remove(t)); act.length = 0; res.length = 0; deck.length = 0;
  G.scores = [0, 1, 2, 3].map((v) => sn.scores[(v + NET.my) % 4]);
  if (sn.phase === 'dice') { G.phase = 'dice'; showNetDice(sn); return; }
  if (sn.phase === 'ready') { showReady(vis(sn.starter), null); return; }
  diceUI(false);
  G.ind = sn.ind; G.okey = sn.okey; G.deck = new Array(sn.deckN).fill(null);
  buildDeck(sn.deckN);
  const hand0 = sn.myHand.length || !sn.watch ? sn.myHand : new Array((sn.counts || [])[sn.mySeat] || 0).fill('back');
  hand0.forEach((c, i) => { const t = makeTile(c); const [tier, idx] = slotOf(i); t.position.copy(slotWorld(0, tier, idx)); t.quaternion.copy(slotQuat(0)); t.userData.slot = i; scene.add(t); myTiles[i] = t; });
  applyOrder(sortSeri(myCodes()));
  for (let s = 0; s < 4; s++) { const v = vis(s); if (v === 0) continue; for (let r = 0; r < sn.counts[s]; r++) { const t = makeTile('back'); t.position.copy(slotWorld(v, r < 11 ? 1 : 0, r < 11 ? r : r - 11)); t.quaternion.copy(slotQuat(v)); scene.add(t); seats[v].tiles.push(t); } }
  sn.disc.forEach((d, s) => d.forEach((c, k) => { const v = vis(s); const t = makeTile(c); t.position.copy(discPos(v, k + 1)); t.quaternion.copy(faceUpQ(v)); t.scale.setScalar(DISC_SCALE); t.userData.ts = DISC_SCALE; scene.add(t); G.disc[v].push(t); }));
  G.indOpen = true;
  if (sn.ind) { indicator = makeTile(sn.ind); indicator.scale.setScalar(IND_S); indicator.userData.ts = IND_S; indicator.position.copy(IND_POS); indicator.quaternion.copy(IND_Q); scene.add(indicator); showIndicator(); }
  if (sn.o) { reset101(); const mp = (a) => [0, 1, 2, 3].map((v) => a[(v + NET.my) % 4]);
    Object.assign(O, { opened: mp(sn.o.opened), pair: mp(sn.o.pair), openVal: mp(sn.o.openVal), openTurn: mp(sn.o.openTurn), maxOpen: sn.o.maxOpen, maxPair: sn.o.maxPair, turnNo: sn.o.turnNo });
    sn.o.melds.forEach((g) => { const v = vis(g.owner); const meshes = g.tiles.map((c) => { const t = makeTile(c); t.position.set(0, 0.05, 0); scene.add(t); return t; }); O.melds.push({ owner: v, type: g.type, tiles: g.tiles.slice(), meshes }); });
    layout101(); }
  G.turn = vis(sn.turn); G.phase = sn.phase === 'over' ? 'over' : sn.tphase; G.busy = false;
  turnUI(); NET.seq = sn.seq;
}
function showReady(v, mx) {
  G.phase = 'dice';
  diceUI(true, { title: v === 0 ? 'En büyük zar sende' + (mx ? ' (' + mx + ')' : '') + '! Oyunu başlat (birazdan kendiliğinden başlar)' : NAMES[v] + ' başlıyor' + (mx ? ' (en büyük zar ' + mx + ')' : '') + ' — oyun birazdan başlıyor…', rows: [], goBtn: v === 0 });
  $('goBtn').onclick = () => { unlock(); $('goBtn').classList.add('hidden'); netPost('go', {}); };
}
function showNetDice(sn) {
  if (sn.phase && sn.phase !== 'dice') { if (sn.phase === 'ready' && sn.starter != null) showReady(vis(sn.starter), sn.rolls ? sn.rolls[sn.starter] : 0); return; } /* geç biten zar animasyonu "başlıyor" yazısını silmesin */
  const cand = sn.cand || [0, 1, 2, 3];
  const rows = [0, 1, 2, 3].map((s) => ({ name: sn.seats[s] ? sn.seats[s].name : '—', v: sn.rolls ? sn.rolls[s] : null, wait: cand.includes(s) && !(sn.rolls && sn.rolls[s] != null) }));
  const canRoll = cand.includes(sn.mySeat) && !(sn.rolls && sn.rolls[sn.mySeat] != null);
  const hepsi = cand.every((s) => sn.rolls && sn.rolls[s] != null), adlar = cand.map((s) => (sn.seats[s] ? sn.seats[s].name.replace(/^Robot \((.*)\)$/, '$1') : '—'));
  const title = hepsi ? '🎲 Zarlar atıldı, kim başlıyor bakılıyor…' : cand.length < 4 ? '🎲 Berabere! ' + (adlar.length > 1 ? adlar.slice(0, -1).join(', ') + ' ve ' + adlar[adlar.length - 1] : adlar[0]) + ' tekrar atıyor' : 'Kim başlayacak? Herkes zar atsın!'; /* eski "Berabere" yazısı ekranda kalmaz */
  diceUI(true, { title, canRoll, rows });
  $('diceBtn').onclick = () => { unlock(); $('diceBtn').classList.add('hidden'); netPost('roll', {}); };
}
function netApply(e) {
  const sn = NET.snap;
  if (e.t === 'resign') { toast('🏳️ ' + e.name + ' pes etti — yerine bilgisayar oynuyor'); return 0; }
  if (e.t === 'left') { toast('🚪 ' + e.name + ' masadan kalktı — yerine bilgisayar oynuyor' + (NET.watch ? '. Oturmak için "Otur"a bas' : '. Misafir varsa oturabilir')); return 0; }
  if (e.t === 'sit') { toast('🪑 ' + e.name + ' masaya oturdu' + (e.was ? ' (' + e.was + ' yerine)' : '')); return 0; }
  if (e.t === 'dice') { clearDice(); if (e.round === 1 && !e.tie) { clearTable(); act.forEach((t) => scene.remove(t)); res.forEach((t) => scene.remove(t)); act.length = 0; res.length = 0; deck.length = 0; G.deck = []; R2.sig = ''; } G.phase = 'dice'; showNetDice(Object.assign({}, sn, { cand: e.cand, rolls: [null, null, null, null] })); if (e.tie) toast('Berabere! Eşit atanlar tekrar atacak'); return 300; }
  if (e.t === 'roll') { const v = vis(e.s); throwDie(v, e.v, () => { showNetDice(NET.snap); }); return 700; }
  if (e.t === 'starter') { showReady(vis(e.s), e.v); return 300; }
  if (e.t === 'deal') {
    diceUI(false); clearDice();
    NET.dealing = true;
    const go = () => deal({ ind: e.ind, starter: vis(e.starter), gost: e.gs != null && e.gs >= 0 ? { s: vis(e.gs), m: e.gm || 1, scores: e.scores ? [0, 1, 2, 3].map((k) => e.scores[(k + NET.my) % 4]) : null } : null, myHand: sn.myHand.length ? sn.myHand.slice() : new Array(vis(e.starter) === 0 ? 15 : 14).fill('back') });
    const w = machineShuffle(() => { G.busy = false; go(); }); return w ? w + 100 : 0;
  }
  if (e.t === 'draw') {
    const v = vis(e.s); let mesh;
    if (e.from === 'left') { mesh = takeDiscard(leftOf(v)); if (mesh && e.code && mesh.userData.code !== e.code) { scene.remove(mesh); mesh = makeTile(e.code); scene.add(mesh); } }
    else { const dm = takeFromDeck(); G.deck.pop(); mesh = makeTile(v === 0 && e.code ? e.code : 'back'); if (dm) { mesh.position.copy(dm.position); mesh.quaternion.copy(dm.quaternion); scene.remove(dm); } scene.add(mesh); }
    if (!mesh) { netRebuild(NET.snap); return 0; }
    if (v === 0) { const f = landSlot(); myTiles[f] = mesh; placeMine(f, mesh, 600, 0, 0.3); setTimeout(clack, 560); }
    else { const n = seats[v].tiles.length; const p = slotWorld(v, n < 11 ? 1 : 0, n < 11 ? n : n - 11); { scene.remove(mesh); const b = makeTile('back'); b.position.copy(mesh.position); b.quaternion.copy(mesh.quaternion); scene.add(b); mesh = b; } animate(mesh, p, slotQuat(v), 550, 0, 0.25, clack); seats[v].tiles.push(mesh); }
    G.turn = v; G.phase = 'discard'; turnUI(); $('deckTxt').textContent = 'Ortada ' + G.deck.length + ' taş';
    return 650;
  }
  if (e.t === 'disc') {
    const v = vis(e.s);
    if (v === 0) {
      if (NET.pending === e.code) { NET.pending = null; }
      else { let m = myTiles.find((x) => x && x.userData.code === e.code); if (!m) { const o = myTiles.find(Boolean); if (o) { myTiles[o.userData.slot] = null; m = makeTile(e.code); m.position.copy(o.position); m.quaternion.copy(o.quaternion); scene.remove(o); scene.add(m); } } else myTiles[m.userData.slot] = null; if (m) { G.disc[0].push(m); m.userData.ts = DISC_SCALE; animate(m, discPos(0, G.disc[0].length), faceUpQ(0), 420, 0, 0.12, clack); } }
    } else {
      const old = seats[v].tiles.pop(); const t = makeTile(e.code);
      if (old) { t.position.copy(old.position); t.quaternion.copy(old.quaternion); scene.remove(old); }
      scene.add(t); G.disc[v].push(t); t.userData.ts = DISC_SCALE;
      animate(t, discPos(v, G.disc[v].length), faceUpQ(v), 450, 0, 0.12, clack); okeyDropped(v, e.code);
    }
    if (e.scores) { G.scores = [0, 1, 2, 3].map((k) => e.scores[(k + NET.my) % 4]); if (e.islek) toast('⚠️ ' + (v === 0 ? 'İşlenebilecek taşı attın' : NAMES[v] + ' işlenebilecek taş attı') + ' — +101 ceza'); O.turnNo++; }
    G.turn = vis((e.s + 1) % 4); G.phase = 'draw'; turnUI();
    return 500;
  }
  if (e.t === 'auto') { if (vis(e.s) === 0) toast('⏰ Süre doldu — sistem senin yerine oynadı'); return 0; }
  if (e.t === 'end' && e.m101) {
    G.phase = 'over'; turnUI(); const w = e.w >= 0 ? vis(e.w) : -1;
    G.scores = [0, 1, 2, 3].map((v) => e.scores[(v + NET.my) % 4]); G.lastDelta = [0, 1, 2, 3].map((v) => e.delta[(v + NET.my) % 4]);
    if (e.opened) O.opened = [0, 1, 2, 3].map((v) => e.opened[(v + NET.my) % 4]);
    if (w >= 0) celebrate(w === 0 ? 'BİTİRDİN!' : NAMES[w] + ' BİTİRDİ!', (e.okeyDiscard ? 'Okey atarak · ' : '') + (e.elden ? 'Elden · ' : '') + '−' + (e.okeyDiscard ? 202 : 101), w === 0); else setMsg('Ortada taş kalmadı — el bitti');
    setTimeout(() => showScores101(w), w >= 0 ? 3400 : 1500); return 3500;
  }
  if (e.t === 'more') { // sonradan açılan yeni perler
    const v = vis(e.s);
    const from = v === 0 ? myMeshFor : (code) => { const old = seats[v].tiles.pop(); const t = makeTile(code); if (old) { t.position.copy(old.position); scene.remove(old); } scene.add(t); return t; };
    e.melds.forEach((g) => { const m = { owner: v, type: g.type, tiles: g.tiles.slice(), meshes: g.tiles.map((c) => from(c)) }; O.melds.push(m); });
    layout101(); clack(); toast('🃏 ' + (v === 0 ? 'Yeni per açtın' : NAMES[v] + ' yeni per açtı')); turnUI();
    return 600;
  }
  if (e.t === 'open') {
    const v = vis(e.s);
    O.opened[v] = true; O.last = v; O.pair[v] = !!e.pair; O.openVal[v] = e.val; if (e.pair) O.maxPair = Math.max(O.maxPair, e.val); else O.maxOpen = Math.max(O.maxOpen, e.val);
    const from = v === 0 ? myMeshFor : (code) => { const old = seats[v].tiles.pop(); const t = makeTile(code); if (old) { t.position.copy(old.position); scene.remove(old); } scene.add(t); return t; };
    e.melds.forEach((g) => { const m = { owner: v, type: g.type, tiles: g.tiles.slice(), meshes: g.tiles.map((c) => from(c)) }; O.melds.push(m); });
    layout101(); clack(); { const X = e.pair ? e.val + ' çiftle' : e.val + ' ile'; toast('🃏 ' + (v === 0 ? 'Elini ' + X + ' açtın!' : NAMES[v] + ' elini ' + X + ' açtı')); } turnUI();
    return 700;
  }
  if (e.t === 'isle') {
    const v = vis(e.s), m = O.melds[e.meld]; if (!m) { netRebuild(NET.snap); return 0; }
    const newMesh = v === 0 ? myMeshFor(e.code) : (() => { const old = seats[v].tiles.pop(); const t = makeTile(e.code); if (old) { t.position.copy(old.position); scene.remove(old); } scene.add(t); return t; })();
    if (e.swap) {
      const k = m.tiles.indexOf(e.okey); const ok = m.meshes[k]; m.meshes.splice(k, 1); m.tiles.splice(k, 1);
      if (v === 0) { const f = firstFree(); myTiles[f] = ok; ok.userData.ts = 0; ok.scale.setScalar(1); ok.userData.r2d = false; placeMine(f, ok, 520, 0, 0.2); toast('🔄 Okeyi aldın!'); }
      else { const bk = makeTile('back'); bk.position.copy(ok.position); scene.remove(ok); scene.add(bk); seats[v].tiles.push(bk); toast('🔄 ' + NAMES[v] + ' perdeki okeyi aldı'); }
    }
    const pool = m.meshes.concat([newMesh]); m.meshes = e.tiles.map((c) => { const i = pool.findIndex((t) => t.userData.code === c); return pool.splice(i, 1)[0]; }); m.tiles = e.tiles.slice();
    layout101(); clack(); turnUI(); return 450;
  }
  if (e.t === 'end') {
    G.phase = 'over'; turnUI(); const w = e.w >= 0 ? vis(e.w) : -1;
    G.scores = [0, 1, 2, 3].map((v) => e.scores[(v + NET.my) % 4]);
    G.lastDelta = [0, 1, 2, 3].map((v) => e.delta[(v + NET.my) % 4]);
    if (w < 0) { setMsg('Ortada taş kalmadı — el berabere'); setTimeout(() => showScores(-1, 'berabere', false), 1200); return 500; }
    // kazananın elini aç
    if (w > 0) { seats[w].tiles.forEach((m, i) => { const c = e.reveal[i]; if (!c) return; const t = makeTile(c); t.position.copy(m.position); t.quaternion.copy(m.quaternion); scene.remove(m); scene.add(t); seats[w].tiles[i] = t; }); }
    // bitiren taş göstergenin üstüne gelir
    if (w > 0 && e.code) { const ft = makeTile(e.code); ft.position.copy(slotWorld(w, 1, 7)); scene.add(ft); finTiles.push(ft); animate(ft, FIN_POS.clone(), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), 500, 0, 0.2, clack); }
    const how = (e.type === 'cift' ? 'Çiftten ' : '') + (e.okeyDiscard ? 'Okey atarak ' : '') + 'bitirdi' + (e.mult > 1 ? ' · ×' + e.mult : '');
    celebrate(w === 0 ? 'KAZANDIN!' : NAMES[w] + ' KAZANDI!', how, w === 0);
    if (w > 0 && e.reveal && e.reveal.length) showWinHand(w, e.reveal.slice(), e.code, e.type);
    setTimeout(() => showScores(w, how, e.okeyDiscard), w > 0 ? 6800 : 3200);
    return 3300;
  }
  return 0;
}
// sıra süresi: 25 sn'de uyarı, 35 sn'de sistem oynar (sunucu)
setInterval(() => {
  const el = $('turnTimer'); if (!el) return;
  if (!NET.on || G.phase === 'over' || G.phase === 'dice' || G.busy || NET.dealing) { el.classList.add('hidden'); return; }
  const left = Math.max(0, NET.deadline - performance.now()), sec = Math.ceil(left / 1000);
  const mine = G.turn === 0 && !NET.watch;
  const wl = (NET.turnMs || 35000) - (NET.warnMs || 25000);
  el.classList.toggle('hidden', !(mine && left < wl));
  if (mine && left < wl) {
    el.textContent = '⏰ Sıra sende! ' + sec + ' sn içinde oynamazsan sistem senin yerine oynayacak';
    if (!NET.warned) { NET.warned = true; [880, 660].forEach((f, i) => { try { if (!AC || MUTED) return; const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = f; const t = AC.currentTime + i * .18; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .25); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + .3); } catch (x) {} }); }
  }
  [1, 2, 3].forEach((v) => { const sm = $('c' + v); if (!sm) return; const pl = seats[v].tiles.length + ' taş · ' + G.scores[v] + ' puan'; sm.textContent = G.turn === v && !G.busy ? pl + ' · ⏱ ' + sec : pl; });
}, 250);

// ---------- Düğmeler ----------
$('dealBtn').onclick = () => { unlock(); if (!NET.on && G.busy && G.phase === 'deal') return; if (NET.on) { /* online masada kalkış animasyon sürerken de çalışır */ (window.AO_SOR || function (a, b, c) { if (confirm(a + (b ? ' ' + b : ''))) c(); })('Masadan kalkılsın mı?', 'Yerine bilgisayar oynar.', () => { netPost('leave', {}).then(() => { LSs('okey_table', ''); location.reload(); }); }, 'Kalk'); return; } openMenu(true); };
$('autoSeri').onclick = () => { unlock(); if (NET.watch) return; if (G.phase !== 'deal') applyOrder(sortSeri(myCodes())); };
$('autoCift').onclick = () => { unlock(); if (NET.watch) return; if (G.phase !== 'deal') applyOrder(sortCift(myCodes())); };
$('finishBtn').onclick = () => { unlock(); if (NET.watch) return; if (is101()) { open101Me(); return; } meFinish(null); };
$('scoreBtn').onclick = () => (is101() ? showScores101(-2) : showScores(-2, 'şu anki durum', false));
$('scoreModal').addEventListener('click', (e) => { if (e.target.closest('button') || G.scMatch >= 0) return; $('okBtn').onclick(); }); /* oyun sonu tablosu dokununca kapanmaz */ /* tabloya dokununca da kapansın */
$('okCik').onclick = () => { $('okCik').disabled = true; canli(null); const git = () => { location.href = '/'; }; if (NET.on && NET.id) { try { LSs('okey_table', ''); } catch (e) {} Promise.race([netPost('leave', {}), new Promise((r) => setTimeout(r, 1500))]).then(git, git); } else git(); };
$('okBtn').onclick = () => { $('scoreModal').querySelector('.sheet').classList.remove('bitti'); $('okCik').style.display = 'none'; clearInterval(G.scT); const mw = G.scMatch; G.scMatch = -1; $('scoreModal').classList.add('hidden'); if (NET.on) { netPost('next', {}); return; }
  if (G.phase === 'over' && mw >= 0) { machineShuffle(() => { G.busy = false; newGame(G.mode); }); return; } /* oyun bitti: yeni puan tablosuyla yeni oyun */
  if (G.phase === 'over') { G.hand++; G.busy = false; G.starter = ((G.starter || 0) + 1) % 4; machineShuffle(() => { G.busy = false; deal(); }); } };
// ---------- Kayıt: yarım kalan oyuna devam ----------
const SAVE_KEY = 'okey_save_v1';
/* her oyun türünün (Klasik, Renkli, 101'ler) yarım kalan oyunu ayrı saklanır */
const skey = (m) => SAVE_KEY + '_' + (m || 'klasik');
try { const old = localStorage.getItem(SAVE_KEY); if (old) { const o = JSON.parse(old); if (o && !localStorage.getItem(skey(o.mode))) localStorage.setItem(skey(o.mode), old); localStorage.removeItem(SAVE_KEY); } } catch (e) {} /* eski tek kayıt kendi türüne taşınır */
function lsGet(m) { try { return JSON.parse(localStorage.getItem(skey(m || G.mode)) || 'null'); } catch (e) { return null; } }
function lsSet(v, m) { try { const k = skey(m || (v && v.mode) || G.mode); if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) {} }
function saveGame() {
  if (typeof NET !== 'undefined' && NET.on) return;
  if (G.phase !== 'draw' && G.phase !== 'discard') return;
  canli(G.mode);
  if (is101()) { lsSet({ v: 1, mode: G.mode, next: true, cur: true, scores: G.scores.slice(), hand: G.hand, starter: G.starter || 0, level: G.level, t: Date.now() }); return; } /* 101: devam edince bu el yeniden dağıtılır */
  lsSet({ v: 1, mode: G.mode, ind: G.ind, okey: G.okey, deck: G.deck.slice(), bot: G.bot.map((h) => h.slice()),
    disc: G.disc.map((d) => d.map((m) => m.userData.code)), mine: myTiles.map((m) => m ? m.userData.code : null),
    turn: G.turn, phase: G.phase, scores: G.scores.slice(), hand: G.hand, starter: G.starter || 0, level: G.level, t: Date.now() });
}
function canli(m) { try { if (m) sessionStorage.setItem('okey_canli', m); else sessionStorage.removeItem('okey_canli'); } catch (e) {} }
function saveNext() { if (NET.on) return; canli(G.mode); lsSet({ v: 1, mode: G.mode, next: true, scores: G.scores.slice(), hand: G.hand + 1, level: G.level, t: Date.now() }); }
setInterval(() => { if (!G.busy && G.turn === 0 && (G.phase === 'draw' || G.phase === 'discard')) saveGame(); }, 2000);
function restore(st) {
  clearTable();
  G.mode = st.mode || 'klasik'; G.scores = st.scores.slice(); G.hand = st.hand; G.starter = st.starter || 0; G.level = st.level || 'orta'; G.took = [[], [], [], []];
  if (st.next) { G.busy = false; deal(); return; }
  G.ind = st.ind; G.okey = st.okey; G.deck = st.deck.slice(); G.bot = st.bot.map((h) => h.slice());
  buildDeck(G.deck.length);
  st.mine.forEach((c, i) => { if (!c) return; const t = makeTile(c); const [tier, idx] = slotOf(i); t.position.copy(slotWorld(0, tier, idx)); t.quaternion.copy(slotQuat(0)); t.userData.slot = i; t.userData.sel = false; scene.add(t); myTiles[i] = t; });
  for (let s = 1; s < 4; s++) G.bot[s].forEach((c, r) => { const t = makeTile('back'); t.position.copy(slotWorld(s, r < 11 ? 1 : 0, r < 11 ? r : r - 11)); t.quaternion.copy(slotQuat(s)); scene.add(t); seats[s].tiles.push(t); });
  st.disc.forEach((d, s) => d.forEach((c, k) => { const t = makeTile(c); t.position.copy(discPos(s, k + 1)); t.quaternion.copy(faceUpQ(s)); t.scale.setScalar(DISC_SCALE); t.userData.ts = DISC_SCALE; scene.add(t); G.disc[s].push(t); }));
  G.indOpen = true; indicator = makeTile(G.ind); indicator.scale.setScalar(IND_S); indicator.userData.ts = IND_S; indicator.position.copy(IND_POS); indicator.quaternion.copy(IND_Q); scene.add(indicator);
  showIndicator(); G.turn = st.turn; G.phase = st.phase; G.busy = false; turnUI();
  if (G.turn !== 0) setTimeout(botTurn, 1000);
}
function askLevel(go) { /* bilgisayara karşı: zorluk sorulur */
  let m = $('lvModal');
  if (!m) { m = document.createElement('div'); m.className = 'modal hidden'; m.id = 'lvModal';
    m.innerHTML = '<div class="sheet" style="width:min(460px,96vw);text-align:center"><h2 style="margin:0 0 4px"><img class="boti" src="' + BOT_ICON + '" alt=""> Bilgisayar ne kadar iyi oynasın?</h2><div class="sub" style="margin-bottom:10px">Seçimin bir sonraki oyunda da hatırlanır</div>'
      + [['kolay', '🙂', 'Kolay', 'Rahat oyun: bilgisayar arada hata yapar'], ['orta', '😐', 'Orta', 'Dengeli rakip'], ['zor', '😈', 'Zor', 'Taşları iyi değerlendirir, işine yarayanı vermez']].map((x) => '<button class="mbtn" data-lv="' + x[0] + '"><span class="ic">' + x[1] + '</span><span><b>' + x[2] + '</b><small>' + x[3] + '</small></span></button>').join('')
      + '<button class="mback" data-lv="">‹ Geri</button></div>';
    document.body.appendChild(m); }
  const last = LSg('okey_level') || 'orta'; m.querySelectorAll('[data-lv]').forEach((b) => { b.classList.toggle('cont', b.dataset.lv === last);
    b.onclick = () => { unlock(); m.classList.add('hidden'); const lv = b.dataset.lv; if (!lv) { $('startMenu').classList.remove('hidden'); return; } LSs('okey_level', lv); G.level = lv; go(); }; });
  m.classList.remove('hidden');
}
function newGame(mode) { try { fetch('/api/stat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g: 'okey', k: 'bot' }) }).catch(() => {}); } catch (e) {} lsSet(null, mode); G.took = [[], [], [], []]; if (!G.level) G.level = LSg('okey_level') || 'orta'; G.mode = mode; G.scores = mode === '101' || mode === '101k' || mode === '101h' ? [0, 0, 0, 0] : [20, 20, 20, 20]; G.hand = 0; G.phase = 'idle'; clearTable(); localDice((st) => { G.starter = st; deal(); }); }
function openMenu(fromButton) {
  if (fromButton !== false) canli(null); /* kişi menüye kendisi döndü */
  $('smCont').classList.add('hidden'); /* Devam Et artık her oyun türünün içinde ayrı sorulur */
  $('smMain').classList.remove('hidden'); $('smModes').classList.add('hidden'); if (window.__menuSeg) { window.__menuEl.style.display = ''; window.__menuSeg('l'); }
  $('smBack').classList.remove('hidden'); $('smNet').classList.add('hidden'); $('smRoom').classList.add('hidden');
  $('startMenu').classList.remove('hidden');
}
$('smCont').onclick = () => { unlock(); $('startMenu').classList.add('hidden'); const st = lsGet(); if (st) restore(st); };
function askResume(mode, fresh) { /* bilgisayara karşı: bu türün yarım kalan oyunu varsa Devam Et / Yeni Oyun */
  const st = lsGet(mode); if (!(st && (st.next || (st.mine && st.deck)))) { fresh(); return; }
  let m = $('resModal');
  if (!m) { m = document.createElement('div'); m.className = 'modal hidden'; m.id = 'resModal'; document.body.appendChild(m); }
  const pts = /^101/.test(mode) ? 'cezan ' + st.scores[0] : 'puanın ' + st.scores[0];
  m.innerHTML = '<div class="sheet" style="width:min(460px,96vw);text-align:center"><h2 style="margin:0 0 4px">' + MODE_NAME[mode] + '</h2><div class="sub" style="margin-bottom:10px">Yarım kalan bir oyunun var</div>'
    + '<button class="mbtn cont" data-r="c"><span class="ic">▶️</span><span><b>Devam Et</b><small>' + (st.hand + 1) + '. el · ' + pts + (st.cur ? ' · bu el yeniden dağıtılır' : '') + '</small></span></button>'
    + '<button class="mbtn" data-r="n"><span class="ic">🆕</span><span><b>Yeni Oyun</b><small>Puanlar sıfırlanır, yarım kalan oyun silinir</small></span></button>'
    + '<button class="mback" data-r="">‹ Geri</button></div>';
  m.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { unlock(); m.classList.add('hidden'); const r = b.dataset.r;
    if (!r) { $('startMenu').classList.remove('hidden'); return; } if (r === 'c') { restore(st); return; } fresh(); }; });
  m.classList.remove('hidden');
}
$('smNew').onclick = () => { $('smMain').classList.add('hidden'); $('smModes').classList.remove('hidden'); };
$('smNetBtn').onclick = () => { unlock(); $('smMain').classList.add('hidden'); $('smNet').classList.remove('hidden'); netConnect(null); };
$('smNetBack').onclick = () => { $('smNet').classList.add('hidden'); $('smMain').classList.remove('hidden'); };
document.querySelectorAll('#smNet [data-netmode]').forEach((b) => b.onclick = () => { unlock(); netPost('create', { mode: b.dataset.netmode }).then((r) => { if (r && r.ok) { NET.id = r.id; LSs('okey_table', r.id); netConnect(r.id); } }); });
$('roomStart').onclick = () => { unlock(); netPost('start', {}); };
$('roomInvite').onclick = () => inviteTable();
if ($('invBtn')) $('invBtn').onclick = () => inviteTable();
$('roomLeave').onclick = () => { netPost('leave', {}).then(() => { LSs('okey_table', ''); $('smRoom').classList.add('hidden'); $('smNet').classList.remove('hidden'); if (window.__menuEl) window.__menuEl.style.display = ''; netConnect(null); }); };
$('smBack').onclick = () => { $('smModes').classList.add('hidden'); $('smMain').classList.remove('hidden'); };
document.querySelectorAll('#smModes [data-mode]').forEach((b) => b.onclick = () => { if (b.disabled) return; unlock(); $('startMenu').classList.add('hidden'); askResume(b.dataset.mode, () => askLevel(() => newGame(b.dataset.mode))); });
// Resimli tuş menüsü: üstte Bilgisayara karşı / Davetlilerle, altında Klasik · Renkli · 101 (101 → Klasik 101 / Katlamalı 101)
(function () {
  const st = document.createElement('style'); st.textContent = `
#startMenu .sheet{width:min(600px,100%)}
.mseg{display:flex;gap:6px;background:#efe2c8;border-radius:14px;padding:4px;margin:6px 0 12px}
.mseg button{flex:1;border:0;border-radius:10px;padding:10px 6px;font:800 14px inherit;background:transparent;color:#6b4a2a;cursor:pointer}
.mseg button.on{background:linear-gradient(#ffe08a,#f0b93b);color:#5a3a05;box-shadow:0 2px 0 #b07a16}
.mseg button{display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 8px 9px;line-height:1.15}
.mseg button .si{font-size:24px;line-height:1}
.boti{width:1.3em;height:1.3em;vertical-align:-.3em;display:inline-block}
.mseg button b{font-size:15px;font-weight:900}
.mseg button small{font-size:11.5px;font-weight:600;opacity:.85}
#startMenu .sheet{position:relative} #startMenu:has(#smRoom:not(.hidden)) #mstep1{display:none} #smSub{display:none} #startMenu h2{margin-bottom:10px}
.mhome{position:absolute;left:12px;top:12px;display:inline-flex;align-items:center;gap:4px;padding:7px 12px;border-radius:999px;background:#efe2c8;color:#6b4a2a;font-weight:800;font-size:13px;text-decoration:none;box-shadow:0 2px 0 #c9ab78}
.mhome:active{transform:translateY(2px);box-shadow:none}
.mstep{font-weight:900;font-size:13px;color:#8a5a2a;margin:2px 2px 4px;letter-spacing:.2px}
@media (orientation:landscape) and (max-height:520px){ .mseg{margin:2px 0 8px} .mseg button{flex-direction:row;justify-content:center;gap:8px;padding:8px} .mseg button .si{font-size:20px} .mstep{margin:0 2px 2px} }
.mstep span{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:#c98a2c;color:#fff;font-size:12px;margin-right:6px}
.mgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px}
.mgrid .ib{border:0;padding:0;background:none;cursor:pointer;border-radius:16px;overflow:hidden;box-shadow:0 5px 0 #8a5a1c,0 9px 16px rgba(0,0,0,.35);transition:transform .1s}
.mgrid .ib:active{transform:translateY(3px);box-shadow:0 2px 0 #8a5a1c}
.mgrid .ib img{display:block;width:100%;height:auto}
.mgrid .ib.wide{grid-column:1/3}
.mgrid .msub{grid-column:1/3;display:grid;grid-template-columns:1fr 1fr;gap:10px}
.mgrid .msub.three .ib:last-child{grid-column:1/-1;max-width:50%;justify-self:center}
.mgrid .mtitle{grid-column:1/3;text-align:center;font-weight:900;color:#7b4421;margin-top:2px}
@media (orientation:landscape){ .mgrid{grid-template-columns:1fr 1fr 1fr} .mgrid .ib.wide{grid-column:auto} .mgrid .msub,.mgrid .mtitle{grid-column:1/4} .mgrid .msub{grid-template-columns:1fr 1fr;max-width:70%;margin:0 auto;width:100%} .mgrid .msub.three{grid-template-columns:1fr 1fr 1fr;max-width:100%} .mgrid .msub.three .ib:last-child{grid-column:auto;max-width:none} }`;
  document.head.appendChild(st);
  const IMG = CARDS; /* yeni resimli kartlar (menuart.js) */
  function grid(pick) {
    const g = document.createElement('div'); g.className = 'mgrid';
    const ib = (src, alt, cls, fn) => { const b = document.createElement('button'); b.className = 'ib' + (cls ? ' ' + cls : ''); b.innerHTML = '<img alt="' + alt + '" src="' + src + '">'; b.onclick = () => { unlock(); fn(); }; return b; };
    const main = [ib(IMG.klasik, 'Klasik', '', () => pick('klasik')), ib(IMG.renkli, 'Renkli', '', () => pick('renkli')), ib(IMG['101'], '101 Okey', 'wide', () => show(true))];
    const t = document.createElement('div'); t.className = 'mtitle'; t.textContent = '💯 101 Okey — hangisi?';
    const sub = document.createElement('div'); sub.className = 'msub';
    sub.appendChild(ib(IMG['101k_k'], 'Klasik 101', '', () => pick('101'))); sub.appendChild(ib(IMG['101k'], 'Katlamalı 101', '', () => pick('101k')));
    if (pick._local) { sub.classList.add('three'); sub.appendChild(ib(IMG['101h'], 'Halk 101', '', () => pick('101h'))); }
    const back = document.createElement('button'); back.className = 'mback'; back.textContent = '‹ Geri'; back.style.gridColumn = '1/-1'; back.onclick = () => show(false);
    function show(s101) { g.innerHTML = ''; (s101 ? [t, sub, back] : main).forEach((x) => g.appendChild(x)); }
    show(false); g._reset = () => show(false); return g;
  }
  // Bilgisayara karşı
  ['smNew', 'smNetBtn'].forEach((id) => { const e = $(id); if (e) e.style.display = 'none'; });
  const pickL = (mode) => { $('startMenu').classList.add('hidden'); askResume(mode, () => { if (mode === '101' || mode === '101k' || mode === '101h') newGame(mode); else askLevel(() => newGame(mode)); }); }; pickL._local = true; const gl = grid(pickL);
  $('smMain').appendChild(gl);
  // Davetlilerle: açık masalar + resimli tuşlarla yeni masa
  document.querySelectorAll('#smNet [data-netmode]').forEach((b) => { b.style.display = 'none'; });
  const gn = grid((mode) => { netPost('create', { mode }).then((r) => { if (r && r.ok) { NET.id = r.id; LSs('okey_table', r.id); netConnect(r.id); } }); });
  const nb = $('smNetBack'); nb.parentNode.insertBefore(gn, nb); nb.style.display = 'none';
  // üst seçim
  const seg = document.createElement('div'); seg.className = 'mseg'; seg.innerHTML = '<button data-s="l" class="on"><span class="si"><img class="boti" src="' + BOT_ICON + '" alt=""></span><b>Bilgisayara Karşı</b><small>Tek başına oyna</small></button><button data-s="n"><span class="si">👥</span><b>Online Oyna</b><small>Davet et ya da masaya katıl</small></button>';
  const mk = (n, t) => { const d = document.createElement('div'); d.className = 'mstep'; d.innerHTML = '<span>' + n + '</span>' + t; return d; };
  { const m1 = mk(1, 'Kiminle oynayacaksın?'); m1.id = 'mstep1'; $('smMain').parentNode.insertBefore(m1, $('smMain')); }
  $('smMain').parentNode.insertBefore(seg, $('smMain'));
  $('smMain').insertBefore(mk(2, 'Oyun türünü seç'), gl);
  gn.parentNode.insertBefore(mk(2, 'Yeni masa aç — oyun türünü seç'), gn);
  const hm = document.createElement('a'); hm.className = 'mhome'; hm.href = '/'; hm.textContent = '‹ Ana Menü'; $('startMenu').querySelector('.sheet').prepend(hm);
  const setSeg = (w) => { seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.s === w)); $('smMain').classList.toggle('hidden', w !== 'l'); $('smNet').classList.toggle('hidden', w !== 'n'); $('smModes').classList.add('hidden'); if ($('smSub')) $('smSub').textContent = w === 'l' ? 'Bilgisayara karşı tek kişilik' : 'Online: davet ettiklerinle ya da açık masalarda'; gl._reset(); gn._reset(); if (w === 'n') netConnect(null); };
  seg.querySelectorAll('button').forEach((x) => x.onclick = () => { unlock(); setSeg(x.dataset.s); });
  window.__menuSeg = setSeg; window.__menuEl = seg;
})();
setTimeout(() => { if (autoJoinFromLink()) return; if (/[?&]online=1/.test(location.search)) { try { history.replaceState(null, '', '/okey'); } catch (e) {} openMenu(false); setTimeout(() => { if (window.__menuSeg) window.__menuSeg('n'); }, 50); return; } /* davetle gelen online giriş ekranına düşer */ const tb = LSg('okey_table'); if (!tb && devamEt()) return; if (tb) { NET.id = tb; netConnect(tb); setTimeout(() => { if (!NET.on && $('startMenu').classList.contains('hidden')) openMenu(false); }, 1500); } else openMenu(false); }, 300);
// sayfa oyun ortasında kendiliğinden kapanıp açıldıysa (telefon belleği, uygulama arka plana gidip kapandı) oyuncu menüye atılmasın: kaldığı yerden sürer
function devamEt() { let m = null; try { m = sessionStorage.getItem('okey_canli'); } catch (e) {} if (!m) return false;
  const st = lsGet(m); if (!st || Date.now() - (st.t || 0) > 6 * 3600e3) { canli(null); return false; }
  G.level = st.level || LSg('okey_level') || 'orta'; $('startMenu').classList.add('hidden'); if (window.__menuEl) window.__menuEl.style.display = 'none';
  try { if (st.next && !(st.mode === '101' || st.mode === '101k' || st.mode === '101h') && (st.scores || []).some((x) => x <= 0)) newGame(st.mode); else restore(st); } catch (e) { canli(null); openMenu(false); return true; }
  setTimeout(() => toast('Kaldığın yerden devam ediyorsun'), 800); return true; }
// test kancası

// yönetici çekmecesi sıra bende olunca küçülsün; şikâyette masadaki kişiler listelensin
window.AO_SIRA = () => !!(G && G.turn === 0 && G.phase !== 'over' && !NET.watch);
window.AO_SIRA_BENDE = () => G.turn === 0 && G.phase !== 'over';
window.AO_DURAKLAT = () => !NET.on && ['deal', 'dice', 'draw', 'discard'].includes(G.phase);
window.AO_MASA = () => { const me = (LSg('tb_name') || '').toLocaleLowerCase('tr'); const L = NET.on && NET.snap ? NET.snap.seats.filter((x) => x && !x.bot).map((x) => x.name) : [];
  if (!$('startMenu').classList.contains('hidden') && $('smRoom').classList.contains('hidden')) { if ($('smNet').classList.contains('hidden')) return { oyun: 'Okey', masa: '', kisiler: [], bot: false, link: '' }; } /* menü açıkken: Bilgisayara Karşı seçiliyse çevrimiçi penceresi yok (arkada masa olsa bile) */
  if (!$('startMenu').classList.contains('hidden') && !$('smNet').classList.contains('hidden')) return { oyun: 'Okey', masa: '', lobi: true, kisiler: [], bot: false, link: dvBase() + '/okey?online=1' }; /* online giriş ekranı: sağdaki çevrimiçi penceresi burada da */
  if (!NET.on && $('startMenu').classList.contains('hidden')) return { oyun: 'Okey', masa: 'y-okey', kisiler: [], bot: true, link: '' }; /* bilgisayara karşı oyun: çevrimiçi listesinde "🤖 bilgisayara karşı" görünsün */
  return { oyun: 'Okey', masa: NET.id ? NET.id : '', kisiler: L.filter((n) => n.toLocaleLowerCase('tr') !== me), bot: false, link: NET.id ? dvBase() + '/okey?masa=' + NET.id : '' }; };
/* ===== takılma algılama + yöneticiye bildirde oyun durumu =====
   Oyun sürerken sıra birinde uzun süre hiçbir şey değişmezse (bilgisayar oynamıyor, sıra bende ama yerde taş yok vb.)
   hata paneline "⏳ Oyun takıldı" kaydı gider. Telefon ekranı kapalıyken sayılmaz. Pil: 5 sn'de bir küçük bir karşılaştırma. */
window.AO_DURUM = function () { try {
  const kim = (v) => (v === 0 ? 'ben' : NAMES[v] || ('koltuk ' + v));
  let t = 'Okey ' + (MODE_NAME[G.mode] || G.mode) + (NET.on ? ' (online)' : ' (bilgisayara karşı)') + ' · ' + (G.hand + 1) + '. el · sıra: ' + kim(G.turn) + ' · aşama: ' + G.phase + (G.busy ? ' (meşgul)' : '') + ' · yerde ' + G.deck.length + ' taş · elimde ' + myTiles.filter(Boolean).length + ' taş';
  if (is101()) t += ' · açanlar: ' + [0, 1, 2, 3].filter((v) => O.opened[v]).map((v) => kim(v) + ' ' + (O.pair[v] ? O.openVal[v] + ' çift' : O.openVal[v])).join(', ') + ' · masada ' + (O.melds || []).length + ' per';
  return t; } catch (e) { return ''; } };
(() => { let sig = '', since = Date.now(), giz = false, bildi = {};
  document.addEventListener('visibilitychange', () => { if (document.hidden) giz = true; else { giz = false; since = Date.now(); } });
  setInterval(() => { try {
    let durdu = false; try { durdu = !!(window.AO_DUR && window.AO_DUR.durdu()); } catch (e) {}
    if (giz || document.hidden || durdu) { since = Date.now(); return; } /* oyuncu ⏸ Durdur'a bastıysa ya da ekran kapalıysa sayma */
    const oyunda = G.phase === 'draw' || G.phase === 'discard';
    const s = oyunda ? [G.mode, G.hand, G.turn, G.phase, G.deck.length, G.disc.map((d) => d.length).join('.'), (O.melds || []).length, G.busy ? 1 : 0].join('|') : '';
    if (s !== sig) { sig = s; since = Date.now(); return; }
    if (!oyunda || bildi[s]) return;
    const sn = (Date.now() - since) / 1000; let neden = '';
    if (G.turn === 0) { if (!G.deck.length && G.phase === 'draw' && sn > 20) neden = 'Sıra bende ama yerde taş yok, el bitmedi'; }
    else if (sn > (NET.on ? 80 : 25)) neden = 'Sıra ' + (NAMES[G.turn] || G.turn) + (NET.on ? '' : ' (bilgisayar)') + ' oyuncusunda, ' + Math.round(sn) + ' sn\'dir hiçbir şey olmuyor';
    if (!neden) return; bildi[s] = 1;
    if (window.AO_HATA) window.AO_HATA('takildi', neden, location.pathname, window.AO_DURUM());
  } catch (e) {} }, 5000);
})();
/* oyun sırasında (yatay) üst düğmeler karşı köşelerdeki atılan taşları kapatmasın: sağdaki Pes et / Yeni oyun / Puan tablosu tek "☰ Menü" düğmesinde toplanır,
   soldakiler yalnız simge olur, unvan rozeti gizlenir. Menüdeyken (oyun başlamadan) her şey eskisi gibi görünür. */
(() => { const mode = document.querySelector('.hud.mode'); if (!mode) return;
  const more = document.createElement('button'); more.className = 'chipbtn'; more.id = 'moreBtn'; more.textContent = '☰ Menü'; mode.appendChild(more);
  const st = document.createElement('style'); st.textContent = '#moreBtn{display:none}@media (orientation:landscape){html.okOyun #moreBtn{display:inline-block}html.okOyun .hud.mode>.chipbtn:not(#moreBtn){display:none}'
    + 'html.okOyun .hud.mode.acik{flex-direction:column;align-items:stretch;background:rgba(10,6,3,.82);padding:8px;border-radius:14px;border:1px solid rgba(255,255,255,.2);box-shadow:0 10px 24px rgba(0,0,0,.5)}'
    + 'html.okOyun .hud.mode.acik>.chipbtn:not(#moreBtn):not(.hidden){display:block;text-align:left;font-size:14px;padding:9px 12px}html.okOyun .topbar .nm{display:none}html.okOyun #myRank{display:none}}';
  document.head.appendChild(st);
  more.onclick = (e) => { e.stopPropagation(); mode.classList.toggle('acik'); more.textContent = mode.classList.contains('acik') ? '✕ Kapat' : '☰ Menü'; };
  const kapa = () => { mode.classList.remove('acik'); more.textContent = '☰ Menü'; };
  document.addEventListener('pointerdown', (e) => { if (!mode.contains(e.target)) kapa(); }, true);
  mode.addEventListener('click', (e) => { const b = e.target.closest('.chipbtn'); if (b && b !== more) kapa(); });
  const bak = () => { const sm = $('startMenu'); document.documentElement.classList.toggle('okOyun', !!(sm && sm.classList.contains('hidden'))); };
  bak(); setInterval(bak, 600);
})();
window.__okey = { end101: (w, f, c) => end101(w, f, c), endHand: (w, t, o, c) => endHand(w, t, o, c), THREE, seats, slotWorld, slotQuat, celebrate, showScores, CAMT, sortSeri, camSpot, turnUI: () => turnUI(), O, open101Me, throwDie, clearDice, NET, newGame, restore, lsGet, camera, scene, G, myTiles, meDraw, meDiscard, meFinish, isWinning, findFinish, showWinHand, indScreen: () => { const r = canvas.getBoundingClientRect(), c = screenOf(IND_POS); return [r.left + c.x, r.top + c.y]; } };

/* Oyundan Çık: masadan kalk, görüşmeyi kapat, bağlantıları kes, uygulamayı kapatmayı dene */
(function () { const b = document.getElementById('quitBtn'); if (!b) return;
  b.onclick = () => {
    try { if (!NET.on) saveGame(); } catch (e) {}
    canli(null);
    const done = () => {
      window.__quit = 1;
      try { window.CALL && CALL.leave && CALL.leave(); } catch (e) {}
      try { if (NET.es) NET.es.close(); NET.es = null; } catch (e) {}
      try { document.querySelectorAll('video,audio').forEach((v) => { try { v.pause(); (v.srcObject && v.srcObject.getTracks ? v.srcObject.getTracks() : []).forEach((t) => t.stop()); } catch (x) {} }); } catch (e) {}
      try { renderer.setAnimationLoop(null); renderer.dispose(); } catch (e) {}
      try { window.close(); } catch (e) {}
      setTimeout(() => { /* tarayıcı kapatmaya izin vermezse: her şey durmuş boş ekran */
        document.body.innerHTML = '<div style="position:fixed;inset:0;background:#000"></div>';
        try { location.replace('/'); } catch (e) {} /* kapatılamıyorsa (ana ekran uygulaması): Safari'ye atma, oyundan çıkıp ana menüye dön */
      }, 200);
    };
    if (NET.on && NET.id) { try { LSs('okey_table', ''); } catch (e) {} Promise.race([netPost('leave', {}), new Promise((r) => setTimeout(r, 1500))]).then(done, done); } else done();
  };
})();
