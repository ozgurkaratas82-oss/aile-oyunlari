// Aile Oyunları — Tombala kartı 3D görünüm: ceviz masada karton kart (baskı dokulu) ve gerçek plastik pullar.
// Oyun mantığı index.html'de kalır; bu dosya .card'ın DOM düzenini okuyup üstüne birebir 3D "deri" çizer.
// Dokunmalar görünmez DOM hücrelerine gider (kamera dikey ve ortografik olduğu için yerler birebir aynı).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const T = { ok: false };
window.TCARD3D = T;
let renderer, scene, camera, host, cardEl, canvas, W = 1, H = 1, LOW = false;
let table, card, cardKey = '', chips = {}, overlays = [], dealT = 0, bumpTex = null;
const loader = new THREE.TextureLoader();
THREE.DefaultLoadingManager.onLoad = () => { if (T.ok) wake(150); };
const imgs = {};
function img(url) { if (imgs[url]) return imgs[url]; const i = new Image(); i.src = url; imgs[url] = i; i.onload = () => { cardKey = ''; T.sync(); }; return i; }

T.supported = function () { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; } };

// ---------- kart baskısı (canvas) ----------
function rel(el) { const a = el.getBoundingClientRect(), b = host.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; }
function halftone(ctx, x, y, w, h, c1, c2, S) {
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, c1); g.addColorStop(1, c2); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const st = 4 * S; ctx.fillStyle = 'rgba(0,0,0,.14)';
  for (let yy = y; yy < y + h; yy += st) for (let xx = x + ((yy / st) % 2) * st / 2; xx < x + w; xx += st) { ctx.beginPath(); ctx.arc(xx, yy, 0.75 * S, 0, 7); ctx.fill(); }
  ctx.restore();
}
function paintCard(r, info) {
  const S = Math.min(3, 2400 / r.w), cw = Math.round(r.w * S), ch = Math.round(r.h * S);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
  // karton
  x.fillStyle = '#f6f1e4'; x.fillRect(0, 0, cw, ch);
  const pap = img('/img/paper2.jpg'); const tilePaper = (a) => { if (!(pap.complete && pap.naturalWidth)) return; x.globalAlpha = a; const ps = 340 * S; for (let yy = 0; yy < ch; yy += ps) for (let xx = 0; xx < cw; xx += ps) x.drawImage(pap, xx, yy, ps, ps); x.globalAlpha = 1; };
  tilePaper(1);
  const cs = getComputedStyle(cardEl), v = (n, d) => (cs.getPropertyValue(n) || d).trim() || d;
  const c1 = v('--cc1', '#3fb0f0'), c2 = v('--cc2', '#1f7fd0'), c3 = v('--cc3', '#0f4c8a');
  const mis = 0.6 * S; // renk katmanı baskı kayması
  // çerçeve
  x.strokeStyle = c2; x.lineWidth = 3 * S; x.strokeRect(6.5 * S + mis, 6.5 * S, cw - 13 * S, ch - 13 * S);
  x.strokeStyle = c3; x.lineWidth = 1 * S; x.strokeRect(10 * S + mis, 10 * S, cw - 20 * S, ch - 20 * S);
  // başlık bandı
  const hd = info.head;
  if (hd) {
    const hx = hd.x * S + mis, hy = hd.y * S, hw = hd.w * S, hh = hd.h * S;
    halftone(x, hx, hy, hw, hh, c1, c2, S);
    x.font = `900 ${Math.round(hh * 0.58)}px "Arial Black", Arial, sans-serif`; x.textBaseline = 'middle';
    x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowOffsetY = 1 * S; x.shadowBlur = 0.8 * S;
    const word = 'T O M B A L A'; x.fillText(word, hx + 10 * S, hy + hh / 2 + S); x.shadowColor = 'transparent';
    if (info.name) {
      x.font = `800 ${Math.round(hh * 0.48)}px Arial, sans-serif`; const tw = x.measureText(info.name).width + 18 * S;
      x.fillStyle = '#fffdf6'; x.fillRect(hx + hw - tw - 8 * S, hy + hh * 0.17, tw, hh * 0.66);
      x.fillStyle = c3; x.textAlign = 'right'; x.fillText(info.name, hx + hw - 17 * S, hy + hh / 2 + S); x.textAlign = 'left';
    }
  }
  // ızgara: hücre aralarındaki koyu baskı çizgileri
  const gr = info.grid;
  if (gr) { x.fillStyle = c3; x.fillRect(gr.x * S + mis, gr.y * S, gr.w * S, gr.h * S); }
  // hücreler
  info.cells.forEach((cl) => {
    const cx = cl.x * S, cy = cl.y * S, w = cl.w * S, h = cl.h * S;
    if (!cl.n) {
      halftone(x, cx + mis, cy, w, h, c1, c2, S);
      // küçük beyaz yıldız (karttaki süs)
      x.save(); x.translate(cx + w / 2 + mis, cy + h / 2); x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath();
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 - Math.PI / 2, rr = (k % 2 ? 0.16 : 0.36) * Math.min(w, h); x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      x.fill(); x.restore();
    } else {
      if (pap.complete && pap.naturalWidth) x.drawImage(pap, (cl.n * 37) % 600, (cl.n * 53) % 600, w / S * 1.2, h / S * 1.2, cx, cy, w, h); else { x.fillStyle = '#f6f1e4'; x.fillRect(cx, cy, w, h); }
      // rakam: koyu mürekkep, hafif yayılma ve her rakamda küçük kayma
      const fs = Math.min(w * (cl.n > 9 ? 0.56 : 0.72), h * 0.66);
      x.save(); x.translate(cx + w / 2 + ((cl.n * 13) % 3 - 1) * 0.35 * S, cy + h / 2 + 0.03 * h); x.rotate((((cl.n * 7) % 5) - 2) * 0.003);
      x.font = `900 ${Math.round(fs)}px "Arial Black", "Helvetica Neue", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#16130f'; x.shadowColor = 'rgba(20,10,0,.55)'; x.shadowBlur = 0.9 * S; x.fillText(String(cl.n), 0, 0); x.restore();
    }
  });
  // mürekkep kâğıda işlesin (lifler baskının içinden görünür)
  if (pap.complete && pap.naturalWidth) { x.globalCompositeOperation = 'multiply'; tilePaper(0.55); x.globalCompositeOperation = 'source-over'; }
  // baskı yoğunluğu düzensizliği + gren
  const id = x.getImageData(0, 0, cw, ch), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(id, 0, 0);
  // kenarlarda hafif aşınma/sararma
  const eg = (x0, y0, x1, y1) => { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(150,120,70,.16)'); g.addColorStop(1, 'rgba(150,120,70,0)'); return g; };
  const e = 9 * S; x.fillStyle = eg(0, 0, e, 0); x.fillRect(0, 0, e, ch); x.fillStyle = eg(cw, 0, cw - e, 0); x.fillRect(cw - e, 0, e, ch);
  x.fillStyle = eg(0, 0, 0, e); x.fillRect(0, 0, cw, e); x.fillStyle = eg(0, ch, 0, ch - e); x.fillRect(0, ch - e, cw, e);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- pul: opak turuncu plastik, kenarı kalkık, üstünde kabartma rakam ----------
const chipTex = {};
function chipTexture(n) {
  if (chipTex[n]) return chipTex[n];
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const g = x.createRadialGradient(N * 0.38, N * 0.32, N * 0.05, N / 2, N / 2, N / 2);
  g.addColorStop(0, '#ff8c2e'); g.addColorStop(0.55, '#e85a06'); g.addColorStop(1, '#a83c02'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  // kalıp halkası
  x.strokeStyle = 'rgba(120,40,0,.45)'; x.lineWidth = 5; x.beginPath(); x.arc(N / 2, N / 2, N * 0.37, 0, 7); x.stroke();
  x.strokeStyle = 'rgba(255,210,160,.55)'; x.lineWidth = 2; x.beginPath(); x.arc(N / 2 - 1, N / 2 - 1, N * 0.385, 0, 7); x.stroke();
  // kabartma rakam
  x.font = `900 ${n > 9 ? 98 : 120}px "Arial Black", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = 'rgba(60,14,0,1)'; x.fillText(String(n), N / 2 + 5, N / 2 + 10); x.fillText(String(n), N / 2 + 3, N / 2 + 8);
  x.fillStyle = 'rgba(255,214,170,1)'; x.fillText(String(n), N / 2 - 2, N / 2 + 2);
  x.fillStyle = '#b84204'; x.fillText(String(n), N / 2, N / 2 + 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; chipTex[n] = t; return t;
}
let chipGeo = null, chipGeoD = 0;
function chipGeometry(D) {
  if (chipGeo && Math.abs(chipGeoD - D) < 0.5) return chipGeo;
  // döküm plastik pul: yuvarlatılmış kenar, kalkık dudak, içe hafif çukur yüz, kalıp halkası
  const R = D / 2, Hh = D * 0.2, p = [], v = (r, y) => p.push(new THREE.Vector2(r, y));
  v(0, 0); v(R * 0.9, 0);
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; v(R * 0.9 + Math.cos(a) * R * 0.1, Hh * 0.18 + Math.sin(a) * Hh * 0.18); } // alt yuvarlak
  v(R, Hh * 0.72);
  for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI / 2; v(R - (1 - Math.cos(a)) * R * 0.07, Hh * 0.72 + Math.sin(a) * Hh * 0.28); } // üst yuvarlak dudak
  v(R * 0.86, Hh * 0.98); v(R * 0.82, Hh * 0.86); v(R * 0.78, Hh * 0.8); v(R * 0.74, Hh * 0.82); v(R * 0.72, Hh * 0.78); v(R * 0.4, Hh * 0.74); v(0, Hh * 0.73);
  const g = new THREE.LatheGeometry(p, LOW ? 40 : 72); const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / D + 0.5, 0.5 - pos.getZ(i) / D);
  chipGeo = g; chipGeoD = D; return g;
}
let aoTex = null;
function aoTexture() { if (aoTex) return aoTex; const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const g = x.createRadialGradient(N / 2, N / 2, N * 0.2, N / 2, N / 2, N / 2); g.addColorStop(0, 'rgba(30,14,2,.85)'); g.addColorStop(0.6, 'rgba(30,14,2,.45)'); g.addColorStop(1, 'rgba(40,20,5,0)');
  x.fillStyle = g; x.fillRect(0, 0, N, N); aoTex = new THREE.CanvasTexture(c); return aoTex; }

// ---------- vurgular ----------
let frameTex = null;
function frameTexture() {
  if (frameTex) return frameTex; const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  x.strokeStyle = '#f2b705'; x.lineWidth = 10; x.strokeRect(5, 5, N - 10, N - 10); frameTex = new THREE.CanvasTexture(c); return frameTex;
}

// ---------- eşitleme ----------
T.sync = function () {
  if (!T.ok || !cardEl) return;
  const r = host.getBoundingClientRect(); if (!r.width) return;
  if (Math.abs(r.width - W) > 0.5 || Math.abs(r.height - H) > 0.5) resize();
  const cr = rel(cardEl); if (!cr.w) return;
  const cells = [...cardEl.querySelectorAll('.cell')].map((el) => { const q = rel(el); const t = el.firstChild && el.firstChild.nodeType === 3 ? +el.firstChild.nodeValue : 0;
    return { el, n: t, x: q.x - cr.x, y: q.y - cr.y, w: q.w, h: q.h, ax: q.x, ay: q.y, chip: !!el.querySelector('.chip'), drop: !!el.querySelector('.chip.drop'), last: el.classList.contains('last'), done: el.classList.contains('done') }; });
  const head = cardEl.querySelector('.card-head'), grid = cardEl.querySelector('.grid'), nm = (cardEl.querySelector('.card-head .nm') || {}).textContent || '';
  const hr = head ? rel(head) : null, gr = grid ? rel(grid) : null;
  const key = [Math.round(cr.w), Math.round(cr.h), cardEl.className.replace(/\b(deal)\b/g, ''), nm, cells.map((c) => c.n).join(','), imgs['/img/paper2.jpg'] && imgs['/img/paper2.jpg'].complete].join('|');
  if (key !== cardKey) {
    const fresh = cardKey.split('|')[4] !== key.split('|')[4];
    cardKey = key;
    const tex = paintCard(cr, { head: hr && { x: hr.x - cr.x, y: hr.y - cr.y, w: hr.w, h: hr.h }, grid: gr && { x: gr.x - cr.x, y: gr.y - cr.y, w: gr.w, h: gr.h }, cells, name: nm });
    buildCard(cr, tex);
    if (fresh) dealT = performance.now();
  }
  // pullar
  const want = {};
  cells.forEach((c) => {
    if (!c.n || !c.chip) return; want[c.n] = 1;
    const D = Math.min(c.w, c.h) * 1.02, cx = c.ax + c.w / 2 + ((c.n * 7) % 5 - 2) * 0.02 * c.w, cz = c.ay + c.h / 2 + ((c.n * 11) % 5 - 2) * 0.02 * c.h;
    let m = chips[c.n];
    if (!m) {
      m = new THREE.Mesh(chipGeometry(D), new THREE.MeshPhysicalMaterial({ map: chipTexture(c.n), roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.32 }));
      const ao = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: aoTexture(), transparent: true, depthWrite: false }));
      ao.rotation.x = -Math.PI / 2; scene.add(ao); m.userData.ao = ao; m.userData.D = D;
      m.userData.tx = (((c.n * 17) % 7) - 3) * 0.012; m.userData.tz = (((c.n * 29) % 7) - 3) * 0.012;
      m.castShadow = true; m.receiveShadow = true; scene.add(m); chips[c.n] = m;
      m.userData.t0 = c.drop ? performance.now() : 0;
    }
    if (m.geometry !== chipGeometry(D)) m.geometry = chipGeometry(D);
    m.userData.x = cx; m.userData.z = cz; m.rotation.y = (((c.n * 37) % 24) - 12) * Math.PI / 180;
  });
  Object.keys(chips).forEach((n) => { if (!want[n]) { scene.remove(chips[n]); if (chips[n].userData.ao) scene.remove(chips[n].userData.ao); delete chips[n]; } });
  // son çekilen ve tamamlanan sıra vurguları
  overlays.forEach((o) => scene.remove(o)); overlays = [];
  cells.forEach((c) => {
    if (!c.n || !(c.last || c.done)) return;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), c.last ? new THREE.MeshBasicMaterial({ color: 0xffd650, transparent: true, opacity: 0.35, depthWrite: false })
      : new THREE.MeshBasicMaterial({ map: frameTexture(), transparent: true, depthWrite: false }));
    pl.rotation.x = -Math.PI / 2; pl.position.set(c.ax + c.w / 2, 3.2, c.ay + c.h / 2); pl.userData.pulse = c.last; scene.add(pl); overlays.push(pl);
  });
  if (overlays.some((o) => o.userData.pulse)) pulseFrom = performance.now();
  wake(900);
};
function buildCard(cr, tex) {
  if (card) { scene.remove(card); card.geometry.dispose(); }
  const th = 2.0, rr = Math.min(10, cr.w * 0.03), w = cr.w - 1, h = cr.h - 1, sh = new THREE.Shape();
  sh.moveTo(-w / 2 + rr, -h / 2); sh.lineTo(w / 2 - rr, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + rr); sh.lineTo(w / 2, h / 2 - rr); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - rr, h / 2);
  sh.lineTo(-w / 2 + rr, h / 2); sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - rr); sh.lineTo(-w / 2, -h / 2 + rr); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + rr, -h / 2);
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2); // şekil xz düzleminde, kalınlık yukarı
  const pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) { const X = pos.getX(i), Z = pos.getZ(i); uv.setXY(i, X / w + 0.5, 0.5 - Z / h);
    const u = X / (w / 2), v2 = Z / (h / 2); pos.setY(i, pos.getY(i) + (u * u * 0.5 + v2 * v2 * 0.4) * 1.4); } // hafif kıvrım
  g.computeVertexNormals();
  if (!bumpTex) { bumpTex = loader.load('/img/paper2b.png'); bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping; }
  bumpTex.repeat.set(cr.w / 340, cr.h / 340);
  const side = new THREE.MeshStandardMaterial({ color: 0xd9cfba, roughness: 0.95 });
  const top = new THREE.MeshStandardMaterial({ map: tex, bumpMap: bumpTex, bumpScale: 0.6, roughness: 0.86, metalness: 0 });
  card = new THREE.Mesh(g, [top, side]); card.castShadow = true; card.receiveShadow = true;
  card.position.set(cr.x + cr.w / 2, th / 2 + 0.3, cr.y + cr.h / 2); card.userData.base = card.position.clone();
  scene.add(card);
}
function resize() {
  const r = host.getBoundingClientRect(); W = r.width; H = r.height;
  renderer.setSize(W, H, false);
  camera.left = -W / 2; camera.right = W / 2; camera.top = H / 2; camera.bottom = -H / 2; camera.position.set(W / 2, 600, H / 2); camera.lookAt(W / 2, 0, H / 2); camera.updateProjectionMatrix();
  table.scale.set(W + 40, H + 40, 1); table.position.set(W / 2, 0, H / 2);
  const tt = table.material.map; if (tt) tt.repeat.set(W / 420, H / 420);
  key.position.set(W / 2 - 300, 260, H / 2 - 260); key.target.position.set(W / 2, 0, H / 2);
  const sc = key.shadow.camera; const R = Math.max(W, H) * 0.9; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 1; sc.far = 1500; sc.updateProjectionMatrix();
  cardKey = '';
}
let key;
function loop(now) {
  // kart dağıtma: üstten dönerek masaya iner
  if (card) {
    const k = Math.min(1, (now - dealT) / 800), e = 1 - Math.pow(1 - k, 3);
    card.position.y = card.userData.base.y + (1 - e) * 160; card.rotation.z = (1 - e) * 0.5; card.rotation.x = (1 - e) * -0.35;
  }
  Object.keys(chips).forEach((n) => {
    const m = chips[n], u = m.userData; let y = 2.6, lift = 0;
    m.rotation.x = u.tx; m.rotation.z = u.tz; // pul kağıtta hafif eğik durur
    if (u.t0) { const k = Math.min(1, (now - u.t0) / 480); if (k < 1) { const b = k < 0.62 ? 1 - Math.pow(k / 0.62, 2) : Math.sin((k - 0.62) / 0.38 * Math.PI) * 0.12; lift = b * 90; m.rotation.x += (1 - k) * 0.6; } else u.t0 = 0; }
    m.position.set(u.x, y + lift, u.z);
    if (u.ao) { const sc = u.D * (1.25 + lift / 120); u.ao.scale.set(sc, sc, 1); u.ao.position.set(u.x + u.D * 0.1 + lift * 0.25, 2.75, u.z + u.D * 0.1 + lift * 0.2); u.ao.material.opacity = Math.max(0.15, 1 - lift / 110); }
  });
  let pulsing = false; overlays.forEach((o) => { if (o.userData.pulse) { pulsing = true; o.material.opacity = 0.18 + 0.22 * (0.5 + 0.5 * Math.sin(now / 180)); } });
  if (now < wakeUntil) renderer.shadowMap.needsUpdate = true;
  if (!(SERIN && now - lastR < 32 && now < wakeUntil)) { lastR = now; renderer.render(scene, camera); }
  // pil tasarrufu: sadece bir şey değişince tam hızda çiz; son taş parıltısı saniyede ~8 kare, ekran kapalıyken hiç
  if (now < wakeUntil) requestAnimationFrame(loop);
  else if (pulsing && now - pulseFrom < 12000 && !document.hidden) setTimeout(() => requestAnimationFrame(loop), 120);
  else rafOn = false;
}
let rafOn = false, wakeUntil = 0, pulseFrom = 0, lastR = 0, SERIN = false;
function wake(ms) { const n = performance.now(); wakeUntil = Math.max(wakeUntil, n + (ms || 60)); if (!rafOn) { rafOn = true; requestAnimationFrame(loop); } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && T.ok) wake(200); });
T.mount = function (sceneEl, cEl) {
  if (T.ok || !T.supported()) return T.ok;
  host = sceneEl; cardEl = cEl; LOW = (navigator.hardwareConcurrency || 4) <= 4;
  canvas = document.createElement('canvas'); canvas.className = 'tc3d'; canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;border-radius:inherit';
  host.insertBefore(canvas, host.firstChild);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0);
  SERIN = (function(){ try { return localStorage.getItem('ao_serin') === '1'; } catch (e) { return false; } })();
  renderer.setPixelRatio(SERIN ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = !SERIN; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3; pm.dispose(); } catch (e) {}
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 2000); camera.up.set(0, 0, -1);
  scene.add(new THREE.HemisphereLight(0xfff3e0, 0x3a2414, 0.55));
  key = new THREE.DirectionalLight(0xfff4e4, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 3; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.5;
  scene.add(key, key.target);
  const wt = loader.load('/img/walnut_photo.jpg'); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  table = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: wt, color: 0xc8b2a0, roughness: 0.45 }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; table.visible = false; // masa yok: kart kutuyu doldurur
  const sc2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.0 })); sc2.visible = false;
  img('/img/paper2.jpg');
  host.classList.add('skin3d');
  T.ok = true; resize(); T.sync();
  new ResizeObserver(() => T.sync()).observe(host);
  new MutationObserver(() => T.sync()).observe(cardEl, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('scroll', () => {}, { passive: true });
  renderer.shadowMap.autoUpdate = false; wake(1200);
  return true;
};
