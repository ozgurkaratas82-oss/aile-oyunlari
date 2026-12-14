// Aile Oyunları — 101 Okey kuralları (saf fonksiyonlar; istemci ve ileride sunucu kullanır)
// Taş kodu: renk harfi + sayı ('r7', 'b13'), sahte okey 'joker'. okey = göstergenin bir fazlası (joker gibi her taşın yerine geçer)
// Seri: aynı renk, art arda en az 3 taş (1 sadece en başta: 1-2-3 olur, 12-13-1 olmaz)
// Per: aynı sayı, farklı renk 3 ya da 4 taş
const COLORS = ['r', 'b', 'k', 'y'];
const num = (c) => parseInt(c.slice(1), 10);

// sahte okey, okeyin rengi/sayısı yerine geçer; gerçek okey joker (wild)
function norm(code, okey) { return code === 'joker' ? okey : code; }
function isWild(code, okey) { return code === okey; }

// bir grubun geçerli olup olmadığı ve değeri (taş sırası önemli değil; jokerler en iyi yere konur)
// dönüş: null ya da { type:'run', color, start, len, value } / { type:'set', n, colors, value }
function meldInfo(tiles, okey) {
  if (!tiles || tiles.length < 3) return null;
  const wild = tiles.filter((c) => isWild(c, okey)).length;
  const real = tiles.filter((c) => !isWild(c, okey)).map((c) => norm(c, okey));
  if (!real.length) return null;
  // per
  const n0 = num(real[0]);
  if (tiles.length <= 4 && real.every((c) => num(c) === n0)) {
    const cols = real.map((c) => c[0]);
    if (new Set(cols).size === cols.length) return { type: 'set', n: n0, colors: cols, wild, value: n0 * tiles.length };
  }
  // seri
  const col = real[0][0];
  if (real.every((c) => c[0] === col)) {
    const ns = real.map(num).sort((a, b) => a - b);
    if (new Set(ns).size !== ns.length) return null;
    const lo = ns[0], hi = ns[ns.length - 1], span = hi - lo + 1;
    const gaps = span - ns.length; if (gaps > wild) return null;
    const extra = wild - gaps; const len = tiles.length;
    // jokerleri önce sona (yükseğe), sığmazsa başa ekle
    let start = lo; let end = hi + extra; if (end > 13) { start = lo - (end - 13); end = 13; }
    if (start < 1) return null;
    let value = 0; for (let v = start; v <= end; v++) value += v;
    return { type: 'run', color: col, start, len, wild, value };
  }
  return null;
}

// elden en yüksek toplamlı per/seri kümesi (açma için)
function candidates(hand, okey) {
  const W = hand.filter((c) => isWild(c, okey)).length;
  const cnt = {}; hand.forEach((c) => { if (!isWild(c, okey)) { const k = norm(c, okey); cnt[k] = (cnt[k] || 0) + 1; } });
  const out = [];
  for (const c of COLORS) for (let a = 1; a <= 11; a++) for (let b = a + 2; b <= 13; b++) {
    const need = []; let miss = 0;
    for (let v = a; v <= b; v++) { if (cnt[c + v]) need.push(c + v); else miss++; }
    if (miss > W || need.length === 0 || miss > 2) continue;
    let value = 0; for (let v = a; v <= b; v++) value += v;
    out.push({ real: need, wild: miss, value, run: true });
  }
  for (let n = 1; n <= 13; n++) {
    const have = COLORS.filter((c) => cnt[c + n]);
    const subsets = (arr, k) => { const r = []; const go = (i, cur) => { if (cur.length === k) { r.push(cur.slice()); return; } for (let j = i; j < arr.length; j++) { cur.push(arr[j]); go(j + 1, cur); cur.pop(); } }; go(0, []); return r; };
    for (let size = 3; size <= 4; size++) for (let useR = Math.max(1, size - W); useR <= Math.min(size, have.length); useR++) {
      subsets(have, useR).forEach((cs) => out.push({ real: cs.map((c) => c + n), wild: size - useR, value: n * size }));
    }
  }
  return { out: out.sort((x, y) => y.value - x.value), W, cnt };
}
function bestMelds(hand, okey, opts) {
  const { out, W, cnt } = candidates(hand, okey);
  const kl = !!(opts && opts.klasik); /* klasik okey: puan değil, perlere/serilere en çok taşı sokan; eşitse kalanlarda seriye/pere en yakın olan */
  let best = { value: 0, score: -1, melds: [] }, steps = 0;
  const useC = Object.assign({}, cnt);
  const seen = (opts && opts.seen) || {}; /* masada görünen taşlar (gösterge, atılanlar, açılan perler): beklenen taş çıkmışsa o ihtimal zayıf */
  const avail = (c, v) => { if (v < 1 || v > 13) return 0; const k = c + v; return Math.max(0, 2 - (seen[k] || 0) - (cnt[k] || 0)); };
  const pot = () => { let p = 0; for (const k in useC) { const n = useC[k]; if (n <= 0) continue; const c = k[0], v = parseInt(k.slice(1), 10);
    if (useC[c + (v + 1)] > 0) p += 1 + avail(c, v - 1) + avail(c, v + 2); /* yan yana: iki ucu da bekler */
    else if (useC[c + (v + 2)] > 0 && !(useC[c + (v + 1)] > 0)) p += 1 + avail(c, v + 1); /* arada boşluk: ortayı bekler */
    if (COLORS.indexOf(c) === COLORS.findIndex((o) => useC[o + v] > 0) && COLORS.filter((o) => useC[o + v] > 0).length >= 2) p += 1 + COLORS.filter((o) => !(useC[o + v] > 0)).reduce((a, o) => a + avail(o, v), 0); /* aynı sayı: eksik renkleri bekler */
  } return p; };
  const go = (i, w, val, chosen) => {
    if (++steps > 30000) return;
    const sc = kl ? chosen.reduce((a, m) => a + m.real.length + m.wild, 0) * 1000 + (opts && opts.preferRun ? chosen.reduce((a, m) => a + (m.run ? m.real.length + m.wild : 0), 0) * 100 : 0) + pot() * 10 + val / 100 : val; /* seri diz: aynı sayıda taş girerse seri (1-2-3-4), per (3-3-3) önüne geçer */
    if (sc > best.score) best = { value: val, score: sc, melds: chosen.slice() };
    for (let j = i; j < out.length; j++) {
      const m = out[j]; if (m.wild > w) continue;
      if (!m.real.every((c) => useC[c] > 0)) continue;
      // aynı taş iki kez kullanılmasın
      const tmp = {}; let ok = true; m.real.forEach((c) => { tmp[c] = (tmp[c] || 0) + 1; if (tmp[c] > useC[c]) ok = false; }); if (!ok) continue;
      m.real.forEach((c) => useC[c]--); chosen.push(m);
      go(j + 1, w - m.wild, val + m.value, chosen);
      chosen.pop(); m.real.forEach((c) => useC[c]++);
      if (steps > 30000) return;
    }
  };
  go(0, W, 0, []);
  // gerçek taş kodlarına çevir (sahte okey 'joker' olarak elde duruyorsa onu kullan)
  const pool = hand.slice();
  const take = (code) => { const want = code === okey ? 'joker' : code; const i = pool.indexOf(want); return i < 0 ? null : pool.splice(i, 1)[0]; };
  const melds = best.melds.map((m) => { const t = m.real.map((c) => take(c)); for (let k = 0; k < m.wild; k++) { const i = pool.indexOf(okey); t.push(pool.splice(i, 1)[0]); } return t.filter(Boolean); }).filter((t) => meldInfo(t, okey));
  const value = melds.reduce((s, t) => s + meldInfo(t, okey).value, 0);
  return { value, melds, rest: pool };
}
// elde en az 1 taş kalacak şekilde en iyi perler (son taş atılarak bitirilir).
// En iyi dizilim bütün taşları kullanıyorsa (ör. 4 taş: 5-6-7-8) bir taşı dışarıda bırakıp tekrar dener.
function bestMeldsLeave1(hand, okey, opts) {
  const b = bestMelds(hand, okey, opts); if (b.rest.length >= 1 || !hand.length) return b;
  let best = null;
  for (const c of [...new Set(hand)]) {
    const h2 = hand.slice(); h2.splice(h2.indexOf(c), 1);
    const b2 = bestMelds(h2, okey, opts); b2.rest = b2.rest.concat([c]);
    const sc = b2.value - (isWild(c, okey) || c === 'joker' ? 0.5 : 0);
    if (!best || sc > best.sc) best = Object.assign(b2, { sc });
  }
  return best || b;
}
// çift sayısı (okey herhangi bir tekle çift olur)
function bestPairs(hand, okey) {
  const pool = hand.slice(); const pairs = [];
  const real = pool.filter((c) => !isWild(c, okey));
  const byK = {}; real.forEach((c) => { (byK[c] = byK[c] || []).push(c); });
  const singles = [];
  Object.keys(byK).forEach((k) => { const a = byK[k]; while (a.length >= 2) pairs.push([a.pop(), a.pop()]); if (a.length) singles.push(a.pop()); });
  let wilds = pool.filter((c) => isWild(c, okey));
  singles.sort((a, b) => num(b) - num(a));
  while (wilds.length && singles.length) pairs.push([singles.shift(), wilds.pop()]);
  if (wilds.length >= 2) pairs.push([wilds.pop(), wilds.pop()]);
  const used = pairs.flat(); const rest = hand.slice(); used.forEach((c) => rest.splice(rest.indexOf(c), 1));
  return { count: pairs.length, pairs, rest };
}
// masadaki bir gruba taş işlenebilir mi? (seriyi uzatır, peri 4'e tamamlar)
function canAdd(meld, code, okey) {
  if (meld.type === 'pair') return false;
  return !!meldInfo(meld.tiles.concat([code]), okey);
}
// perdeki okeyi değiştirme: oyuncu okeyin yerini tuttuğu gerçek taşı koyar, okeyi alır
// seri: okeyin durduğu sayı; per: 4'lü perde eksik renk (per tamamlanmış olmalı). Dönüş: değişen okeyin sırası ya da -1
function swapIndex(meld, code, okey) {
  if (meld.type === 'pair' || isWild(code, okey)) return -1;
  const info = meldInfo(meld.tiles, okey); if (!info) return -1;
  for (let i = 0; i < meld.tiles.length; i++) {
    if (!isWild(meld.tiles[i], okey)) continue;
    const t = meld.tiles.slice(); t[i] = code; const n = meldInfo(t, okey);
    if (!n || n.type !== info.type) continue;
    if (info.type === 'run' && n.len !== info.len) continue; /* okey serinin başında da sonunda da olabilir */
    return i;
  }
  return -1;
}
function tileValue(code, okey) { if (code === okey) return 101; return num(norm(code, okey)); }
module.exports = { meldInfo, bestMelds, bestMeldsLeave1, bestPairs, canAdd, swapIndex, tileValue, isWild, norm };
