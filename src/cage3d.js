// Aile Oyunları — Tombala çekiliş makinesi (gerçekçi 3D): pirinç tel küre, ahşap kaide, kol,
// içeride fizikle yuvarlanan toplar, alttan çıkan top kanaldan kaba iner, sonra öne gelip sayıyı gösterir.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const C = { ok: false };
window.CAGE3D = C;

let renderer, scene, camera, canvas, host = null, running = false, rafId = 0;
let globe, crank, balls = [], spinT = 0, spinning = false, omega = 0, reveal = null, LOW = false;
const R = 0.26, BR = 0.031, CY = 0.44; // küre yarıçapı, top yarıçapı, küre merkezi yüksekliği
const CENTER = new THREE.Vector3(0, CY, 0);
const loader = new THREE.TextureLoader();

// ---------- top dokusu (oyundaki kırmızı taş tasarımıyla aynı) ----------
const texCache = {};
function ballTex(n) {
  if (texCache[n]) return texCache[n];
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#e8304a'); gr.addColorStop(1, '#b3122a');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  for (const cx of [128, 384]) {
    g.fillStyle = '#fffaf2'; g.beginPath(); g.ellipse(cx, 128, 70, 78, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#b3122a'; g.lineWidth = 5; g.beginPath(); g.ellipse(cx, 128, 60, 68, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#a40f25'; g.font = '900 ' + (n > 9 ? 66 : 80) + 'px -apple-system,Segoe UI,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(cx, 132); g.scale(0.62, 1); g.fillText(String(n), 0, 0); g.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; texCache[n] = t; return t;
}
let ballGeo;
function ballMat(n) {
  return LOW ? new THREE.MeshStandardMaterial({ map: ballTex(n), roughness: 0.2 })
    : new THREE.MeshPhysicalMaterial({ map: ballTex(n), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
}

// ---------- makine: dik duran paslanmaz çelik tambur (çekiliş makinesi) ----------
const DD = 0.24; // tambur derinliği (z)
let trayBalls = [], rackGrp = null, counter = null, trayN = 0, rackK = 10;
const TRAY_Y = 0.115, TRAY_Z = 0.42;
// çıkan toplar rafı: her sırada rackK top; en yeni sıra önde, eskiler arkada (her geri sıra biraz yüksekte, basamak gibi)
const RDX = BR * 2 + 0.008, RDZ = BR * 2 + 0.016, RBACK = 0.33; let RSTEP = 0.03;
function rackRows(n) { return Math.max(1, Math.ceil(n / rackK)); }
function rackFrontZ(n) { return RBACK + (rackRows(n) - 1) * RDZ; }
function trayPos(i, n) {
  const rows = rackRows(n), r = Math.floor(i / rackK), c = i % rackK, back = rows - 1 - r;
  return new THREE.Vector3((c - (rackK - 1) / 2) * RDX, TRAY_Y + BR + back * RSTEP, rackFrontZ(n) - back * RDZ);
}
function build() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.16 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0xa9b0b9, metalness: 1, roughness: 0.28 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f8, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  // zemin
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.002; floor.receiveShadow = true; scene.add(floor);
  // beyaz tezgâh + önde topların dizildiği ray
  counter = new THREE.Mesh(new RoundedBoxGeometry(1, 0.1, 1, 4, 0.012), white); counter.castShadow = counter.receiveShadow = true; scene.add(counter);
  C._mats = { white, steel, steelDark };
  // ayaklar: iki yanda çelik A-ayak + mil
  for (const sx of [-1, 1]) {
    const x = sx * (DD / 2 + 0.06);
    for (const sz of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.42, 12), steel); leg.position.set(0, 0, sz * 0.09); leg.rotation.x = -sz * 0.33; const g = new THREE.Group(); g.add(leg); g.position.set(0, 0.1 + 0.2, 0); }
  }
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, CY - 0.1, 20), steel); back.position.set(0, 0.1 + (CY - 0.1) / 2, -DD / 2 - 0.06); back.castShadow = true; scene.add(back);
  const axleB = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.08, 16), steel); axleB.rotation.x = Math.PI / 2; axleB.position.set(0, CY, -DD / 2 - 0.035); scene.add(axleB);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.02, 32), steelDark); base.position.set(0, 0.11, -DD / 2 - 0.06); scene.add(base);
  // dönen tambur
  globe = new THREE.Group(); globe.position.copy(CENTER); scene.add(globe);
  const seg = LOW ? 64 : 120;
  for (const z of [-DD / 2, DD / 2]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.009, 10, seg), steel); rim.position.z = z; rim.castShadow = true; globe.add(rim);
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.985, 0.004, 6, seg), steelDark); rim2.position.z = z * 0.93; globe.add(rim2);
    // yüzlerdeki ince ışınsal teller
    const n = 24;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, R - 0.07, 5), steel); sp.position.set(Math.cos(a) * (R + 0.07) / 2, Math.sin(a) * (R + 0.07) / 2, z); sp.rotation.z = a - Math.PI / 2; globe.add(sp); }
  }
  // çevredeki çubuk kafes
  const nr = LOW ? 40 : 64;
  for (let i = 0; i < nr; i++) { const a = i / nr * Math.PI * 2; const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, DD, 6), steel); rod.rotation.x = Math.PI / 2; rod.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); rod.castShadow = i % 4 === 0; globe.add(rod); }
  // içteki kanatlar (topları kaldıran)
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; const pd = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, DD * 0.9), steelDark); pd.position.set(Math.cos(a) * (R - 0.035), Math.sin(a) * (R - 0.035), 0); pd.rotation.z = a; globe.add(pd); }
  // ön ve arka krom göbek
  for (const z of [-1, 1]) {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 40), steel); hub.rotation.x = Math.PI / 2; hub.position.z = z * (DD / 2 + 0.01); hub.castShadow = true; globe.add(hub);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 10, 40), steelDark); ring.position.z = z * (DD / 2 + 0.03); globe.add(ring);
  }
  // sabit ön huni: çıkan top buradan iner
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.06, 32, 1, true), steel); funnel.material = steel.clone(); funnel.material.side = THREE.DoubleSide;
  funnel.rotation.x = Math.PI / 2; funnel.position.set(0, CY, DD / 2 + 0.075); scene.add(funnel);
  crank = new THREE.Group(); scene.add(crank); // (dönüş tamburun kendisinde)
  // huniden tezgâha inen çelik boru
  const tube = new THREE.CatmullRomCurve3([new THREE.Vector3(0, CY, DD / 2 + 0.1), new THREE.Vector3(0, CY - 0.05, DD / 2 + 0.16), new THREE.Vector3(0.05, 0.2, DD / 2 + 0.2), new THREE.Vector3(0.16, TRAY_Y + BR + 0.01, RBACK - 0.07)]);
  C._path = tube;
  const tm = new THREE.Mesh(new THREE.TubeGeometry(tube, 48, BR + 0.006, 16, false), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: LOW ? 0 : 0.9, transparent: true, opacity: LOW ? 0.25 : 0.5, thickness: 0.01, metalness: 0 }));
  scene.add(tm);
}

// ---------- top fiziği (dönen tambur içinde yerçekimi, duvar sürtünmesi, top-top çarpışması) ----------
function fillBalls(nums) {
  balls.forEach((b) => scene.remove(b.mesh)); balls = [];
  const N = Math.min(nums.length, LOW ? 18 : 26);
  for (let i = 0; i < N; i++) {
    const m = new THREE.Mesh(ballGeo, ballMat(nums[i])); m.castShadow = !LOW; scene.add(m);
    const p = new THREE.Vector3((Math.random() - .5) * 0.3, -R + BR + 0.02 + Math.random() * 0.1, (Math.random() - .5) * (DD - 0.08));
    balls.push({ mesh: m, p, v: new THREE.Vector3(), n: nums[i] });
  }
}
const G = 3.4, tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
function physics(dt) {
  const sub = 3, h = dt / sub, lim = R - BR - 0.006, zl = DD / 2 - BR - 0.008;
  for (let s = 0; s < sub; s++) {
    for (const b of balls) {
      if (b.out) continue;
      b.v.y -= G * h; b.p.addScaledVector(b.v, h);
      const d = Math.hypot(b.p.x, b.p.y);
      if (d > lim) {
        const nx = b.p.x / d, ny = b.p.y / d; b.p.x = nx * lim; b.p.y = ny * lim;
        const vn = b.v.x * nx + b.v.y * ny; if (vn > 0) { b.v.x -= nx * vn * 1.4; b.v.y -= ny * vn * 1.4; }
        // dönen kafes ve kanatlar topu yukarı taşır (ω × p)
        b.v.x += (-omega * b.p.y - b.v.x) * 0.14; b.v.y += (omega * b.p.x - b.v.y) * 0.14;
      }
      if (b.p.z > zl) { b.p.z = zl; if (b.v.z > 0) b.v.z *= -0.5; } else if (b.p.z < -zl) { b.p.z = -zl; if (b.v.z < 0) b.v.z *= -0.5; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], c = balls[j]; if (a.out || c.out) continue;
      tmp.subVectors(c.p, a.p); const d = tmp.length(), md = BR * 2;
      if (d < md && d > 1e-6) {
        tmp.divideScalar(d); const push = (md - d) / 2;
        a.p.addScaledVector(tmp, -push); c.p.addScaledVector(tmp, push);
        const rel = tmp2.subVectors(c.v, a.v).dot(tmp);
        if (rel < 0) { a.v.addScaledVector(tmp, rel * 0.9); c.v.addScaledVector(tmp, -rel * 0.9); }
      }
    }
  }
  for (const b of balls) {
    if (b.out) continue;
    b.mesh.position.copy(CENTER).add(b.p);
    const sp = b.v.length(); if (sp > 0.01) { tmp.set(-b.v.y, b.v.x, 0).cross(new THREE.Vector3(0, 0, 1)); tmp.set(b.v.z, 0, -b.v.x).normalize(); b.mesh.rotateOnWorldAxis(tmp, sp * dt / BR); }
  }
}
function setTray(list) {
  trayBalls.forEach((m) => scene.remove(m)); trayBalls = [];
  if (rackGrp) { scene.remove(rackGrp); rackGrp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  list = list || []; const n = list.length; trayN = n;
  const rows = rackRows(n), w = rackK * RDX + 0.05, M = C._mats;
  // tezgâh: makinenin arkasından rafın önüne kadar
  const zBack = -DD / 2 - 0.16, zFront = rackFrontZ(n) + RDZ / 2 + 0.05, cw = Math.max(0.62, w + 0.1);
  counter.scale.set(cw, 1, zFront - zBack); counter.position.set(0, 0.05, (zFront + zBack) / 2);
  rackGrp = new THREE.Group(); scene.add(rackGrp);
  for (let r = 0; r < rows; r++) {
    const back = rows - 1 - r, z = rackFrontZ(n) - back * RDZ, y = TRAY_Y + back * RSTEP;
    if (back > 0) { const st = new THREE.Mesh(new THREE.BoxGeometry(w, back * RSTEP, RDZ), M.white); st.position.set(0, TRAY_Y + back * RSTEP / 2 - 0.005, z); st.receiveShadow = true; rackGrp.add(st); }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, RDZ * 0.82), M.steelDark); rail.position.set(0, y - 0.002, z); rail.receiveShadow = true; rackGrp.add(rail);
  }
  list.forEach((num, i) => { const m = new THREE.Mesh(ballGeo, ballMat(num)); m.position.copy(trayPos(i, n)); m.rotation.y = 0; m.castShadow = !LOW; scene.add(m); trayBalls.push(m); });
}
// her şey (küre + raf + çıkan top) ekrana sığacak şekilde kamerayı uzaklaştır
const _v = new THREE.Vector3();
function fitCamera() {
  const portrait = camera.aspect < 0.9, fz = rackFrontZ(trayN) + RDZ / 2, hw = rackK * RDX / 2 + 0.03;
  const pts = [[-R - 0.03, CY + R + 0.03, 0], [R + 0.03, CY + R + 0.03, 0], [-R - 0.03, CY - R, DD / 2 + 0.1], [R + 0.03, CY - R, DD / 2 + 0.1],
    [-0.3, TRAY_Y, fz], [0.3, TRAY_Y, fz], [0, CY - 0.35, 0.2]];
  const el = window.__cEl != null ? window.__cEl[portrait ? 0 : 1] : (portrait ? 0.2 : 0.17); // bakış açısı: eskisi gibi önden, hafif yukarıdan
  camera.fov = portrait ? 46 : 36;
  const tgt = new THREE.Vector3(0, CY - (window.__cUp != null ? window.__cUp : 0.13), DD / 2 + 0.075); /* topların çıkış deliği ortanın biraz üstünde */
  const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el));
  const place = (d) => { camera.position.copy(tgt).addScaledVector(dir, d); camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
  let hi = 6;
  for (let pass = 0; pass < 3; pass++) {
    let lo = 0.3; hi = 6;
    for (let it = 0; it < 22; it++) {
      const d = (lo + hi) / 2; place(d);
      let ok = true; for (const p of pts) { _v.set(p[0], p[1], p[2]).project(camera); if (Math.abs(_v.x) > 0.94 || Math.abs(_v.y) > 0.88 || _v.z > 1) { ok = false; break; } }
      if (ok) hi = d; else lo = d;
    }
    place(hi);
    // resmi ekranın ortasına al (boşluk eşit kalsın)
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { _v.set(p[0], p[1], p[2]).project(camera); x0 = Math.min(x0, _v.x); x1 = Math.max(x1, _v.x); y0 = Math.min(y0, _v.y); y1 = Math.max(y1, _v.y); }
    const hh = Math.tan(camera.fov * Math.PI / 360) * hi, hw2 = hh * camera.aspect;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), rt = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    tgt.addScaledVector(rt, (x0 + x1) / 2 * hw2); /* yalnız yatayda ortala; dikeyde huni ortada kalsın */
  }
  place(hi);
  C._tgt = tgt; C._dir = dir; C._dist = hi;
}

// ---------- döngü ----------
const anims = [];
function tween(dur, fn, done, delay = 0) { anims.push({ s: performance.now() + delay, dur, fn, done }); }
let lastR = 0, SERIN = false;
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
let last = 0;
function loop(now) {
  if (!running) return;
  const dt = Math.min(0.04, (now - (last || now)) / 1000); last = now;
  const target = spinning ? 5.2 : 0; omega += (target - omega) * Math.min(1, dt * (spinning ? 1.6 : 2.4));
  globe.rotation.z += omega * dt;
  physics(dt);
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; if (now < a.s) continue; const t = Math.min(1, (now - a.s) / a.dur); a.fn(t); if (t >= 1) { anims.splice(i, 1); a.done && a.done(); } }
  if (!(SERIN && now - lastR < 32)) { lastR = now; renderer.render(scene, camera); }
  rafId = requestAnimationFrame(loop);
}
function resize() {
  if (!host) return; const w = host.clientWidth || 300, h = host.clientHeight || 300;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  const k = camera.aspect < 0.9 ? 10 : 15; if (k !== rackK && C._list) { rackK = k; setTray(C._list); } rackK = k;
  fitCamera();
}

// ---------- dış arayüz ----------
C.supported = function () { try { const c = document.createElement('canvas'); return !!(window.WebGL2RenderingContext && c.getContext('webgl2')); } catch (e) { return false; } };
function setup() {
  if (renderer) return true;
  if (!C.supported()) return false;
  LOW = (navigator.hardwareConcurrency || 4) <= 4 || Math.min(screen.width, screen.height) < 380;
  canvas = document.createElement('canvas'); canvas.className = 'cage3d';
  canvas.style.cssText = 'width:100%;height:100%;display:block';
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  SERIN = (function(){ try { return localStorage.getItem('ao_serin') === '1'; } catch (e) { return false; } })();
  renderer.setPixelRatio(SERIN ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)); /* pil: en çok 1.5 kat çözünürlük */
  renderer.shadowMap.enabled = !SERIN; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  try { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.7; pm.dispose(); } catch (e) {}
  camera = new THREE.PerspectiveCamera(34, 1, 0.05, 20);
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x1c140c, 0.55));
  const key = new THREE.SpotLight(0xffe7c2, 26, 6, Math.PI / 5, 0.5, 1.4); key.position.set(0.5, 2.2, 1.1); key.target.position.set(0, 0.3, 0);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0003; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xbcd0ff, 0.6); rim.position.set(-1.5, 1.2, -1.5); scene.add(rim);
  ballGeo = new THREE.SphereGeometry(BR, 32, 20);
  build();
  C.ok = true; return true;
}
C.mount = function (el, nums, recent) {
  if (!setup()) return false;
  host = el; host.appendChild(canvas); C._list = []; /* çıkan toplar artık makinenin altında ayrı panelde (index.html): makine büyük ve önden görünsün */
  { const w = host.clientWidth || 300, h = host.clientHeight || 300; rackK = (w / h) < 0.9 ? 10 : 15; }
  if (!C._rz) { C._rz = true; window.addEventListener('resize', () => { if (running) resize(); }); }
  anims.length = 0; if (reveal) { scene.remove(reveal); reveal = null; }
  const list = (nums && nums.length ? nums : Array.from({ length: 90 }, (_, i) => i + 1)).slice().sort(() => Math.random() - .5);
  fillBalls(list); setTray(C._list); resize(); omega = 0; spinning = false;
  running = true; last = 0; cancelAnimationFrame(rafId); rafId = requestAnimationFrame(loop);
  // topların yerine oturması için birkaç adım
  for (let i = 0; i < 40; i++) physics(0.016);
  return true;
};
C.spin = function () { spinning = true; };
C.reveal = function (n, cb) {
  spinning = false;
  // en alttaki topu seç, numarasını çıkan sayı yap, kanala gönder
  let best = null; for (const b of balls) if (!b.out && (!best || b.p.y < best.p.y)) best = b;
  if (!best) { cb && cb(); return; }
  best.out = true; const m = best.mesh; m.material = ballMat(n);
  const path = C._path, start = m.position.clone(), p0 = path.getPoint(0);
  const mid = CENTER.clone().add(new THREE.Vector3(0, -0.02, 0.02));
  tween(420, (t) => { const e = ease(t); m.position.lerpVectors(start, mid, e); }, () => tween(260, (t) => { m.position.lerpVectors(mid, p0, t); }, () => {
    tween(900, (t) => { const k = t * t * (3 - 2 * t); m.position.copy(path.getPoint(k)); m.rotateX(0.35); }, () => {
      // kaptan kalkıp öne gelir, büyür ve sayıyı gösterir
      const from = m.position.clone(), to = C._tgt.clone().addScaledVector(C._dir, C._dist * 0.42).add(new THREE.Vector3(0, 0.02, 0)), q0 = m.quaternion.clone();
      const q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, 0, 0));
      tween(650, (t) => { const e = ease(t); m.position.lerpVectors(from, to, e); m.position.y += Math.sin(e * Math.PI) * 0.08; m.scale.setScalar(1 + e * 1.6 * Math.max(1, C._dist)); m.quaternion.slerpQuaternions(q0, q1, e); }, () => { reveal = m; cb && cb(); });
    }, 0);
  }), 250);
};
C.unmount = function () { running = false; cancelAnimationFrame(rafId); if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas); host = null; };
