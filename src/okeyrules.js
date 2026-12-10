// Okey kuralları (sunucu tarafı) — okey3d.js ile aynı mantık
const COLORS = ['r', 'b', 'k', 'y'];
const K = { okey: null };
function cnum(c) { return parseInt(c.slice(1), 10); }
function nextOf(c) { const n = cnum(c) % 13 + 1; return c[0] + n; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function fullSet() { const all = []; for (const c of COLORS) for (let n = 1; n <= 13; n++) { all.push(c + n); all.push(c + n); } all.push('joker', 'joker'); return all; }

// ---------- El kontrolü (okey = joker, sahte okey = okeyin değeri) ----------
function normalize(codes) {
  let w = 0; const t = [];
  for (const c of codes) { if (c === K.okey) w++; else if (c === 'joker') t.push(K.okey); else t.push(c); }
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
    if (r) { const score = (d === K.okey ? 2 : 0) + (r === 'cift' ? 1 : 0); if (!best || score > best.score) best = { idx: i, type: r, okeyDiscard: d === K.okey, score }; }
  }
  return best;
}
// ---------- Bilgisayar zekâsı ----------
function usefulness(code, hand) {
  if (code === K.okey) return 99;
  const c = code === 'joker' ? K.okey : code; let u = 0;
  const col = c[0], n = cnum(c);
  for (const h of hand) {
    if (h === code) { u += 1.5; continue; }
    const x = h === 'joker' ? K.okey : h; if (x === K.okey && h !== 'joker') continue;
    if (x[0] === col) { const d = Math.abs(cnum(x) - n); if (d === 1 || d === 12) u += 2; else if (d === 2 || d === 11) u += 1; }
    else if (cnum(x) === n) u += 1.8;
  }
  return u;
}
function botChooseDiscard(hand, avoid) { /* avoid: yerden yeni aldığı taş, hemen geri atılmaz */ const skip = (c) => avoid && c === avoid && hand.some((x) => x !== avoid); let bi = 0, bu = 1e9; hand.forEach((c, i) => { if (skip(c)) return; const u = usefulness(c, hand.filter((_, j) => j !== i)) + Math.random() * .3; if (u < bu) { bu = u; bi = i; } }); return bi; }


module.exports = { K, COLORS, cnum, nextOf, shuffle, fullSet, isWinning, findFinish, usefulness, botChooseDiscard };
