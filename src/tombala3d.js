// Aile Oyunları — Tombala 3D sahnesi (masa, mukavva kart, pullar, tel kafes)
import * as THREE from 'three';

const PAL = [
  ['#3fb0f0', '#1f7fd0', '#0f4c8a'], ['#ff6b6b', '#d9303a', '#7d0f1c'], ['#5bd27c', '#22994a', '#0b5326'], ['#ffd84d', '#efa915', '#7a4a00'],
  ['#b18af5', '#7a4fd0', '#3b1c80'], ['#ff8cc0', '#e0458f', '#7c0f45'], ['#47d8cd', '#13a096', '#075450'],
];
const T3D = { ok: false };
window.T3D = T3D;

let renderer, scene, camera, canvas, host;
let cardMesh, cardTex, cardCanvas, cardData = null, cardColor = 0, cardName = '';
const chips = {}; let tapCb = null; let lastRing;
const CW = 1.24, CH = 0.5; // kart boyutu
const CARD_Z = 0.5;
const loader = new THREE.TextureLoader();
function tex(url, rep) { const t = loader.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }

// ---------- animasyon ----------
const anims = [];
function tween(dur, fn, done, delay = 0) { anims.push({ s: performance.now() + delay, dur, fn, done }); }
function stepAnims(now) {
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]; if (now < a.s) continue; const t = Math.min(1, (now - a.s) / a.dur); a.fn(t);
    if (t >= 1) { anims.splice(i, 1); a.done && a.done(); }
  }
}
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ---------- kart dokusu ----------
function drawCard() {
  const W = 1800, H = 726, g = cardCanvas.getContext('2d');
  const [c1, c2, c3] = PAL[cardColor % PAL.length];
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // nokta deseni
  g.fillStyle = 'rgba(255,255,255,.14)'; for (let y = 10; y < H; y += 26) for (let x = 10; x < W; x += 26) { g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill(); }
  // çerçeve
  g.strokeStyle = '#fff'; g.lineWidth = 14; g.strokeRect(10, 10, W - 20, H - 20);
  g.font = '900 46px -apple-system,Segoe UI,Arial'; g.fillStyle = '#fff'; g.textBaseline = 'middle';
  g.fillText('TOMBALA KARTI', 50, 62);
  g.textAlign = 'right'; g.fillText(cardName || '', W - 50, 62); g.textAlign = 'left';
  if (!cardData) { cardTex.needsUpdate = true; return; }
  const x0 = 46, y0 = 110, cw = (W - 92) / 9, ch = (H - 150) / 3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) {
    const n = cardData[r][c], cx = x0 + c * cw + cw / 2, cy = y0 + r * ch + ch / 2, rad = Math.min(cw, ch) * 0.44;
    g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2);
    if (!n) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(); continue; }
    const rg = g.createRadialGradient(cx - rad * .3, cy - rad * .35, rad * .1, cx, cy, rad);
    rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, '#dfe6ee'); g.fillStyle = rg; g.fill();
    g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.18)'; g.stroke();
    g.fillStyle = c3; g.font = '900 ' + Math.round(rad * 1.05) + 'px -apple-system,Segoe UI,Arial'; g.textAlign = 'center';
    g.fillText(String(n), cx, cy + rad * .06); g.textAlign = 'left';
  }
  cardTex.needsUpdate = true;
}
function cellPos(r, c) {
  const W = 1800, H = 726, x0 = 46, y0 = 110, cw = (W - 92) / 9, ch = (H - 150) / 3;
  const u = (x0 + c * cw + cw / 2) / W, v = (y0 + r * ch + ch / 2) / H;
  return new THREE.Vector3(-CW / 2 + u * CW, 0.013, CARD_Z - CH / 2 + v * CH);
}

// ---------- pul ----------
const chipGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.012, 40);
const chipMat = new THREE.MeshPhysicalMaterial({ color: 0xff7a1a, roughness: 0.22, metalness: 0, transparent: true, opacity: 0.78, clearcoat: 1, clearcoatRoughness: 0.2 });
const chipRim = new THREE.TorusGeometry(0.044, 0.006, 8, 40);
function makeChip() { const g = new THREE.Group(); const b = new THREE.Mesh(chipGeo, chipMat); b.castShadow = true; g.add(b); const r = new THREE.Mesh(chipRim, chipMat); r.rotation.x = Math.PI / 2; r.position.y = 0.007; g.add(r); return g; }
function findCell(n) { if (!cardData) return null; for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) if (cardData[r][c] === n) return [r, c]; return null; }

// ---------- tel kafes ----------
let drum, balls = [], spinning = false, spinSpeed = 0, tray = [], ballTexCache = {};
const CAGE = new THREE.Vector3(0, 0.46, -0.72), DR = 0.27, DL = 0.46;
function ballTex(n) {
  if (ballTexCache[n]) return ballTexCache[n];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
  g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, 512, 256);
  for (const cx of [128, 384]) { g.fillStyle = '#d21f3c'; g.beginPath(); g.arc(cx, 128, 74, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.font = '900 86px -apple-system,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), cx, 132); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; ballTexCache[n] = t; return t;
}
function makeBall(n) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.042, 32, 20), new THREE.MeshStandardMaterial({ map: ballTex(n), roughness: 0.25 })); m.castShadow = true; return m; }
function buildCage() {
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8ac55, metalness: 0.9, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.42), new THREE.MeshStandardMaterial({ map: tex('/img/walnut.jpg', [2, 1]), color: 0xcfa088, roughness: .45 }));
  base.position.set(CAGE.x, 0.025, CAGE.z); base.castShadow = true; base.receiveShadow = true; scene.add(base);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, CAGE.y, 16), brass); post.position.set(CAGE.x + sx * (DL / 2 + 0.06), CAGE.y / 2 + 0.05, CAGE.z); post.castShadow = true; scene.add(post);
  }
  drum = new THREE.Group(); drum.position.copy(CAGE); scene.add(drum);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, DL + 0.16, 12), brass); axle.rotation.z = Math.PI / 2; drum.add(axle);
  for (const x of [-DL / 2, -DL / 6, DL / 6, DL / 2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(DR, 0.006, 8, 64), brass); ring.rotation.y = Math.PI / 2; ring.position.x = x; ring.castShadow = true; drum.add(ring); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, DL, 6), brass); rod.rotation.z = Math.PI / 2; rod.position.set(0, Math.cos(a) * DR, Math.sin(a) * DR); rod.castShadow = true; drum.add(rod); }
  // kol
  const crank = new THREE.Group(); crank.position.x = DL / 2 + 0.09; drum.add(crank);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.012), brass); arm.position.y = 0.08; crank.add(arm);
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 12), dark); knob.rotation.z = Math.PI / 2; knob.position.set(0.03, 0.16, 0); crank.add(knob);
  // kanal ve tepsi
  const chute = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.36), brass); chute.position.set(0, 0.2, CAGE.z + 0.36); chute.rotation.x = 0.55; scene.add(chute);
  const trayM = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.11), new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: .5 })); trayM.position.set(0, 0.01, CAGE.z + 0.55); trayM.receiveShadow = true; scene.add(trayM);
  for (const sz of [-1, 1]) { const lip = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.01), brass); lip.position.set(0, 0.025, CAGE.z + 0.55 + sz * 0.055); scene.add(lip); }
  // içerideki toplar
  for (let i = 0; i < 16; i++) { const b = makeBall(1 + Math.floor(Math.random() * 90)); b.userData = { a: Math.random() * 6.28, r: Math.random() * (DR - 0.06), x: (Math.random() - .5) * (DL - 0.1), w: (Math.random() * 3 + 2) * (Math.random() < .5 ? -1 : 1) }; scene.add(b); balls.push(b); }
}
function updateCage(dt, tt) {
  spinSpeed += ((spinning ? 9 : 0) - spinSpeed) * Math.min(1, dt * 2.5);
  drum.rotation.x += spinSpeed * dt;
  for (const b of balls) {
    const u = b.userData;
    if (spinSpeed > 0.5) { u.a += u.w * dt * (spinSpeed / 9); const rr = (DR - 0.06) * (0.4 + 0.6 * Math.abs(Math.sin(tt * 1.7 + u.x * 9))); b.position.set(CAGE.x + u.x, CAGE.y + Math.cos(u.a) * rr, CAGE.z + Math.sin(u.a) * rr); b.rotation.x += dt * 6; }
    else { const ta = Math.PI + (u.x * 3) % 0.9; const tp = new THREE.Vector3(CAGE.x + u.x, CAGE.y - (DR - 0.06) * 0.85 + Math.abs(u.x) * 0.1, CAGE.z + Math.sin(u.a) * 0.08); b.position.lerp(tp, Math.min(1, dt * 4)); }
  }
}

// ---------- kurulum ----------
T3D.init = function (el) {
  try { const c = document.createElement('canvas'); if (!(window.WebGL2RenderingContext && c.getContext('webgl2'))) return false; } catch (e) { return false; }
  host = el; canvas = document.createElement('canvas'); canvas.className = 'c3d'; host.appendChild(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const LOW = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) < 380;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.05, 30);
  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x2a1a10, 0.7));
  const key = new THREE.SpotLight(0xffe6c4, 32, 8, Math.PI / 3.8, 0.6, 1.5); key.position.set(0.3, 2.8, 1.0); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048); key.shadow.bias = -0.0004; scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xc8d8ff, 0.3); fill.position.set(-2, 2, -1); scene.add(fill);
  const table = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), new THREE.MeshStandardMaterial({ map: tex('/img/tablewood.jpg', [6, 4]), roughness: 0.5, color: 0xd8b08a }));
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);
  // kart
  cardCanvas = document.createElement('canvas'); cardCanvas.width = 1800; cardCanvas.height = 726;
  cardTex = new THREE.CanvasTexture(cardCanvas); cardTex.colorSpace = THREE.SRGBColorSpace; cardTex.anisotropy = 8;
  const edge = new THREE.MeshStandardMaterial({ color: 0xe9e2d0, roughness: .9 });
  cardMesh = new THREE.Mesh(new THREE.BoxGeometry(CW, 0.012, CH), [edge, edge, new THREE.MeshStandardMaterial({ map: cardTex, roughness: 0.75 }), edge, edge, edge]);
  cardMesh.position.set(0, 0.006, CARD_Z); cardMesh.castShadow = true; cardMesh.receiveShadow = true; scene.add(cardMesh);
  lastRing = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 8, 40), new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffb020, emissiveIntensity: 1.5 }));
  lastRing.rotation.x = Math.PI / 2; lastRing.visible = false; scene.add(lastRing);
  buildCage(); drawCard();
  // dokunma
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera); const hit = ray.intersectObject(cardMesh, false)[0]; if (!hit || !cardData || !hit.uv) return;
    const W = 1800, H = 726, x0 = 46, y0 = 110, cw = (W - 92) / 9, ch = (H - 150) / 3;
    const px = hit.uv.x * W, py = (1 - hit.uv.y) * H; const c = Math.floor((px - x0) / cw), rr = Math.floor((py - y0) / ch);
    if (c < 0 || c > 8 || rr < 0 || rr > 2) return; const n = cardData[rr][c]; if (n && tapCb) tapCb(n);
  });
  window.addEventListener('resize', resize); resize();
  let last = performance.now(), t0 = last;
  (function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const tt = (now - t0) / 1000;
    stepAnims(now); updateCage(dt, tt);
    if (lastRing.visible) { const s = 1 + Math.sin(tt * 6) * 0.12; lastRing.scale.set(s, s, s); }
    renderer.render(scene, camera); requestAnimationFrame(loop);
  })(last);
  T3D.ok = true; return true;
};
function resize() {
  const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const portrait = h > w * 0.95;
  if (portrait) { camera.fov = 62; camera.position.set(0, 2.1, 1.75); camera.lookAt(0, 0.05, -0.08); }
  else { camera.fov = 44; camera.position.set(0, 1.5, 1.8); camera.lookAt(0, 0.12, -0.18); }
  camera.updateProjectionMatrix();
}
T3D.resize = () => { if (T3D.ok) resize(); };
T3D.onTap = (fn) => { tapCb = fn; };
T3D.setCard = function (card, color, name) {
  const sig = JSON.stringify(card) + color + name; if (sig === T3D._sig) return; T3D._sig = sig;
  const newCard = !cardData || JSON.stringify(cardData) !== JSON.stringify(card);
  cardData = card; cardColor = color || 0; cardName = name || ''; drawCard();
  if (newCard) { // kart masaya dönerek gelir
    Object.keys(chips).forEach((k) => { scene.remove(chips[k]); delete chips[k]; });
    cardMesh.position.y = 0.5; cardMesh.rotation.z = Math.PI;
    tween(900, (t) => { const e = ease(t); cardMesh.position.y = 0.006 + (1 - e) * 0.5; cardMesh.rotation.z = Math.PI * (1 - e); });
  }
};
T3D.setMarks = function (marks, lastNum) {
  if (!cardData) return;
  // eklenecek pullar
  Object.keys(marks).forEach((k) => {
    const n = +k; if (chips[n] || !findCell(n)) return;
    const [r, c] = findCell(n); const p = cellPos(r, c); const chip = makeChip(); chip.position.set(p.x, 0.35, p.z); scene.add(chip); chips[n] = chip;
    tween(380, (t) => { const b = t < .7 ? (t / .7) : 1 - Math.sin((t - .7) / .3 * Math.PI) * 0.15; chip.position.y = 0.35 - (0.35 - 0.019) * Math.min(1, b); }, null);
  });
  Object.keys(chips).forEach((k) => { if (!marks[k]) { scene.remove(chips[k]); delete chips[k]; } });
  const lc = lastNum && !marks[lastNum] ? findCell(lastNum) : null;
  if (lc) { const p = cellPos(lc[0], lc[1]); lastRing.position.set(p.x, 0.016, p.z); lastRing.visible = true; } else lastRing.visible = false;
};
T3D.spin = function () { spinning = true; };
T3D.reveal = function (n, cb) {
  spinning = false;
  const b = makeBall(n); const start = new THREE.Vector3(0, CAGE.y - DR + 0.02, CAGE.z + 0.06); b.position.copy(start); scene.add(b);
  const mid = new THREE.Vector3(0, 0.26, CAGE.z + 0.3), end = new THREE.Vector3(0, 0.06, CAGE.z + 0.55);
  // tepsideki eskiler kayar
  tray.forEach((t, i) => { const tx = -0.24 + (i + 1) * 0.088; const fx = t.position.x; tween(400, (k) => { t.position.x = fx + (tx - fx) * ease(k); }); });
  tray.unshift(b); if (tray.length > 6) { const old = tray.pop(); scene.remove(old); }
  tween(500, (t) => { b.position.lerpVectors(start, mid, t); b.rotation.x += 0.2; }, () => {
    tween(450, (t) => { b.position.lerpVectors(mid, end, ease(t)); b.rotation.x += 0.25; }, () => {
      // öne çıkıp sayıyı göster
      const up = new THREE.Vector3(0, 0.5, CAGE.z + 0.9); const fq = b.quaternion.clone();
      const lookQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, 0));
      tween(500, (t) => { b.position.lerpVectors(end, up, ease(t)); b.scale.setScalar(1 + ease(t) * 1.6); b.quaternion.slerpQuaternions(fq, lookQ, ease(t)); }, () => {
        tween(450, (t) => { b.position.lerpVectors(up, new THREE.Vector3(-0.24, 0.06, CAGE.z + 0.55), ease(t)); b.scale.setScalar(2.6 - ease(t) * 1.6); }, () => { cb && cb(); }, 1100);
      });
    });
  });
};
T3D.setDrawn = function (list) {
  // ilk yüklemede tepsiye son çekilenleri koy
  if (T3D._trayInit) return; T3D._trayInit = true;
  list.slice(-6).reverse().forEach((n, i) => { const b = makeBall(n); b.position.set(-0.24 + i * 0.088, 0.06, CAGE.z + 0.55); scene.add(b); tray.push(b); });
};
