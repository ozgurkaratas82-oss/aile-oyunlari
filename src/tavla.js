// Tavla kural motoru + bilgisayar rakip
// Konum: pts[1..24] (+ beyaz, - siyah). Beyaz 24 -> 1 yönünde oynar (evi 1-6),
// siyah 1 -> 24 yönünde oynar (evi 19-24). bar/off: {w, b}
const crypto = require('crypto');

function initialPos() {
  const pts = Array(25).fill(0);
  pts[24] = 2; pts[13] = 5; pts[8] = 3; pts[6] = 5;
  pts[1] = -2; pts[12] = -5; pts[17] = -3; pts[19] = -5;
  return { pts, bar: { w: 0, b: 0 }, off: { w: 0, b: 0 } };
}
function clone(p) { return { pts: p.pts.slice(), bar: { w: p.bar.w, b: p.bar.b }, off: { w: p.off.w, b: p.off.b } }; }
const sgn = c => (c === 'w' ? 1 : -1);
function own(p, c, i) { const v = p.pts[i] * sgn(c); return v > 0 ? v : 0; }
function opp(p, c, i) { const v = -p.pts[i] * sgn(c); return v > 0 ? v : 0; }
function allHome(p, c) {
  if (p.bar[c]) return false;
  for (let i = 1; i <= 24; i++) {
    if (own(p, c, i) && (c === 'w' ? i > 6 : i < 19)) return false;
  }
  return true;
}
// Tek hamle: from = 'bar' ya da 1..24; to = 1..24 ya da 'off'. Geçerliyse hedefi döndür.
function target(p, c, from, die) {
  if (p.bar[c] && from !== 'bar') return null;
  if (from === 'bar') {
    if (!p.bar[c]) return null;
    const t = c === 'w' ? 25 - die : die;
    return opp(p, c, t) >= 2 ? null : t;
  }
  if (!own(p, c, from)) return null;
  const t = c === 'w' ? from - die : from + die;
  if (t >= 1 && t <= 24) return opp(p, c, t) >= 2 ? null : t;
  // toplama
  if (!allHome(p, c)) return null;
  const exact = c === 'w' ? t === 0 : t === 25;
  if (exact) return 'off';
  // fazla zarla toplama: daha geride taş olmamalı
  if (c === 'w') { for (let i = from + 1; i <= 6; i++) if (own(p, c, i)) return null; }
  else { for (let i = from - 1; i >= 19; i--) if (own(p, c, i)) return null; }
  return 'off';
}
function apply(p, c, from, to) {
  const q = clone(p), s = sgn(c), o = c === 'w' ? 'b' : 'w';
  let hit = false;
  if (from === 'bar') q.bar[c]--; else q.pts[from] -= s;
  if (to === 'off') q.off[c]++;
  else {
    if (q.pts[to] * s === -1) { q.pts[to] = 0; q.bar[o]++; hit = true; }
    q.pts[to] += s;
  }
  return { pos: q, hit };
}
function sources(p, c) {
  if (p.bar[c]) return ['bar'];
  const out = [];
  for (let i = 1; i <= 24; i++) if (own(p, c, i)) out.push(i);
  return out;
}
// Tüm hamle dizileri (zarların sıra seçenekleriyle)
function sequences(p, c, dice) {
  const res = [];
  const seen = new Set();
  function rec(pos, rest, seq) {
    let moved = false;
    const tried = new Set();
    for (let k = 0; k < rest.length; k++) {
      const d = rest[k];
      if (tried.has(d)) continue; tried.add(d);
      for (const f of sources(pos, c)) {
        const t = target(pos, c, f, d);
        if (t === null) continue;
        moved = true;
        const r = apply(pos, c, f, t);
        const nr = rest.slice(); nr.splice(k, 1);
        rec(r.pos, nr, seq.concat([{ from: f, to: t, die: d, hit: r.hit }]));
      }
    }
    if (!moved) {
      const key = JSON.stringify(pos) + '|' + seq.length + '|' + (seq[0] ? seq[0].from + '>' + seq[0].to + ':' + seq[0].die : '');
      if (!seen.has(key)) { seen.add(key); res.push({ seq, pos }); }
    }
  }
  rec(p, dice.slice(), []);
  const max = res.reduce((m, r) => Math.max(m, r.seq.length), 0);
  let out = res.filter(r => r.seq.length === max);
  if (max === 1 && dice.length === 2 && dice[0] !== dice[1]) {
    const big = Math.max(dice[0], dice[1]);
    const withBig = out.filter(r => r.seq[0].die === big);
    if (withBig.length) out = withBig;
  }
  return { list: out, max };
}
// Şu an oynanabilecek ilk hamleler
function legalMoves(p, c, dice) {
  if (!dice.length) return [];
  const { list, max } = sequences(p, c, dice);
  if (max === 0) return [];
  const m = new Map();
  for (const r of list) { const s = r.seq[0]; const k = s.from + '>' + s.to + ':' + s.die; if (!m.has(k)) m.set(k, { from: s.from, to: s.to, die: s.die }); }
  return [...m.values()];
}
// Aynı pulla zarları birleştirerek oynama (2+3 = 5): ara haneler de geçerli olmalı
function legalAll(p, c, dice) {
  const base = legalMoves(p, c, dice);
  if (dice.length < 2) return base;
  const max = sequences(p, c, dice).max;
  if (max < 2) return base;
  const have = new Set(base.map(m => m.from + '>' + m.to)), out = base.slice();
  function ch(pos, from, rest, steps) {
    const tried = new Set();
    for (let k = 0; k < rest.length; k++) {
      const d = rest[k]; if (tried.has(d)) continue; tried.add(d);
      const t = target(pos, c, from, d); if (t === null) continue;
      const r = apply(pos, c, from, t); const nr = rest.slice(); nr.splice(k, 1);
      const ns = steps.concat([{ from, to: t, die: d }]);
      if (sequences(r.pos, c, nr).max !== max - ns.length) continue; // bu yol en çok zarı kullanmaya engel olmamalı
      if (ns.length >= 2) { const key = ns[0].from + '>' + t; if (!have.has(key)) { have.add(key); out.push({ from: ns[0].from, to: t, die: ns.reduce((a, x) => a + x.die, 0), steps: ns }); } }
      if (t !== 'off') ch(r.pos, t, nr, ns);
    }
  }
  for (const f of sources(p, c)) ch(p, f, dice.slice(), []);
  return out;
}
function pip(p, c) {
  let s = p.bar[c] * 25;
  for (let i = 1; i <= 24; i++) { const n = own(p, c, i); if (n) s += n * (c === 'w' ? i : 25 - i); }
  return s;
}
// Bilgisayar: tüm dizileri değerlendirip en iyisini seçer
function evaluate(p, c) {
  const o = c === 'w' ? 'b' : 'w';
  let v = (pip(p, o) - pip(p, c)) * 1.0 + p.off[c] * 6 + p.bar[o] * 14 - p.bar[c] * 14;
  // açık taş riski: rakibin arkasında kalan tek taşlar
  let oppBehind = (i) => { // rakip taşları i'yi vurabilecek konumda mı
    for (let j = 1; j <= 24; j++) {
      const n = opp(p, c, j);
      if (!n) continue;
      const dist = c === 'w' ? i - j : j - i; // rakip yönü
      if (dist > 0 && dist <= 12) return true;
    }
    return p.bar[o] > 0;
  };
  for (let i = 1; i <= 24; i++) {
    const n = own(p, c, i);
    if (n === 1 && oppBehind(i)) v -= 9 + (c === 'w' ? (25 - i) : i) * 0.25;
    if (n >= 2) {
      v += 3;
      const home = c === 'w' ? i <= 6 : i >= 19;
      if (home) v += 4;
      const ahead = c === 'w' ? i <= 9 && i >= 4 : i >= 16 && i <= 21;
      if (ahead) v += 2;
    }
  }
  return v;
}
// Açık taşın vurulma olasılığı (36 zar sonucundan kaçında rakip o haneye ulaşır)
function shots(p, c, i) {
  const o = c === 'w' ? 'b' : 'w'; let n = 0;
  const from = []; // rakip taşlarının i'ye uzaklıkları
  if (p.bar[o]) from.push(c === 'w' ? 25 - i : i); // bar'dan giriş: siyah 0'dan, beyaz 25'ten
  for (let j = 1; j <= 24; j++) if (opp(p, c, j)) { const d = c === 'w' ? i - j : j - i; if (d > 0) from.push(d); }
  if (!from.length) return 0;
  const blocked = (k) => own(p, c, k) >= 2;
  const step = (k) => (c === 'w' ? i - k : i + k); // i'den k geri (rakibin geldiği yöne)
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
    let hit = false;
    for (const d of from) {
      if (d === a || d === b) { hit = true; break; }
      if (a === b) { for (let m = 2; m <= 4; m++) if (d === a * m) { let ok = true; for (let s = 1; s < m; s++) { const k = step(d - a * s); if (k >= 1 && k <= 24 && blocked(k)) ok = false; } if (ok) { hit = true; break; } } }
      else if (d === a + b) { const k1 = step(d - a), k2 = step(d - b); if (!(k1 >= 1 && k1 <= 24 && blocked(k1)) || !(k2 >= 1 && k2 <= 24 && blocked(k2))) { hit = true; } }
      if (hit) break;
    }
    if (hit) n++;
  }
  return n;
}
function evaluateHard(p, c) {
  const o = c === 'w' ? 'b' : 'w';
  let v = (pip(p, o) - pip(p, c)) * 1.0 + p.off[c] * 7 + p.bar[o] * 18 - p.bar[c] * 16;
  let points = 0, homePts = 0, prime = 0, run = 0;
  for (let i = 1; i <= 24; i++) {
    const n = own(p, c, i);
    if (n === 1) { const sh = shots(p, c, i); const lose = (c === 'w' ? (25 - i) : i); v -= sh / 36 * (8 + lose * 0.9); }
    if (n >= 2) { points++; const home = c === 'w' ? i <= 6 : i >= 19; if (home) homePts++; run++; prime = Math.max(prime, run); if (n > 3) v -= (n - 3) * 0.8; }
    else run = 0;
  }
  v += points * 2.5 + homePts * 3.5 + (prime >= 3 ? prime * prime * 1.2 : 0);
  if (p.bar[o]) v += homePts * 2.5; // rakip kırıkken kapalı ev çok değerli
  return v;
}
// Zor: en iyi 6 hamleyi, rakibin 21 farklı zarına vereceği en iyi cevaba göre de tartar (bir hamle ileriyi düşünür)
const ROLLS = []; for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) ROLLS.push([a, b, a === b ? 1 : 2]);
function lookahead(p, c, list) {
  const o = c === 'w' ? 'b' : 'w';
  const cand = list.map((r) => ({ r, v: evaluateHard(r.pos, c) })).sort((x, y) => y.v - x.v).slice(0, 6);
  let best = cand[0].r, bv = -Infinity;
  for (const { r } of cand) {
    if (r.pos.off[c] === 15) return r.seq;
    let sum = 0;
    for (const [a, b, w] of ROLLS) {
      const s = sequences(r.pos, o, a === b ? [a, a, a, a] : [a, b]); let ov = -Infinity, op = r.pos;
      if (s.max) for (const x of s.list) { const e = evaluate(x.pos, o); if (e > ov) { ov = e; op = x.pos; } }
      sum += w * evaluateHard(op, c);
    }
    if (sum > bv) { bv = sum; best = r; }
  }
  return best.seq;
}
// level: kolay (çok hata yapar), orta (eski bilgisayar), zor (vurulma olasılığını hesaplar)
function botPlay(p, c, dice, level) {
  const { list, max } = sequences(p, c, dice);
  if (!max) return [];
  if (level === 'kolay' && Math.random() < 0.45) return list[Math.floor(Math.random() * list.length)].seq;
  if (level === 'zor') return lookahead(p, c, list);
  let best = null, bv = -Infinity;
  for (const r of list) {
    const v = evaluate(r.pos, c) + Math.random() * (level === 'kolay' ? 14 : 0.5);
    if (v > bv) { bv = v; best = r; }
  }
  return best.seq;
}
function rollDie() { return crypto.randomInt(1, 7); }

module.exports = { initialPos, clone, target, apply, legalMoves, legalAll, sequences, pip, botPlay, rollDie };
