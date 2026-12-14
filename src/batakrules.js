// Aile Oyunları — Batak kuralları (Koz Maça ve İhaleli), bilgisayar oyuncusu ve puanlama
// Kart kodu: renk harfi + değer. S=maça, H=kupa, D=karo, C=sinek; değer 2..14 (14 = As). Örn. 'S14' maça ası.
const SUITS = ['S', 'H', 'D', 'C'];
const suit = (c) => c[0];
const rank = (c) => +c.slice(1);

function deck() { const d = []; for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(s + r); return d; }
function shuffle(a, rnd) { rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function sortHand(h, trump) {
  const order = trump ? [trump].concat(['S', 'H', 'C', 'D'].filter((s) => s !== trump)) : ['S', 'H', 'C', 'D'];
  return h.slice().sort((a, b) => order.indexOf(suit(a)) - order.indexOf(suit(b)) || rank(b) - rank(a));
}
// masadaki elde şu an kazanan kart
function winning(trick, trump) { // trick: [{s, c}]
  if (!trick.length) return null;
  const led = suit(trick[0].c); let best = trick[0];
  for (const x of trick.slice(1)) {
    const bs = suit(best.c), xs = suit(x.c);
    if (xs === bs) { if (rank(x.c) > rank(best.c)) best = x; }
    else if (xs === trump && bs !== trump) best = x;
  }
  return best;
}
// oynanabilecek kartlar — standart: renge uy, geçebiliyorsan büyüğünü at, rengin yoksa koz at (geçebiliyorsan büyük koz), koz kırılmadan kozla açılmaz
function legal(hand, trick, trump, broken) {
  if (!hand.length) return [];
  if (!trick.length) {
    if (trump && !broken) { const nt = hand.filter((c) => suit(c) !== trump); if (nt.length) return nt; }
    return hand.slice();
  }
  const led = suit(trick[0].c), w = winning(trick, trump);
  const same = hand.filter((c) => suit(c) === led);
  if (same.length) {
    if (suit(w.c) === led) { const hi = same.filter((c) => rank(c) > rank(w.c)); if (hi.length) return hi; }
    return same;
  }
  const tr = trump ? hand.filter((c) => suit(c) === trump) : [];
  if (tr.length) {
    if (suit(w.c) === trump) { const hi = tr.filter((c) => rank(c) > rank(w.c)); if (hi.length) return hi; }
    return tr;
  }
  return hand.slice();
}

// ---- bilgisayar: elin kaç alacağını tahmin et ----
function estimate(hand, trump) {
  let n = 0; const by = {}; SUITS.forEach((s) => { by[s] = hand.filter((c) => suit(c) === s).map(rank).sort((a, b) => b - a); });
  for (const s of SUITS) {
    const r = by[s], L = r.length, isT = s === trump;
    if (r.includes(14)) n += 1;
    if (r.includes(13)) n += L >= 2 ? (r.includes(14) ? 0.9 : 0.6) : 0.2;
    if (r.includes(12)) n += L >= 3 ? 0.4 : 0.1;
    if (isT) { n += Math.max(0, L - 3) * 0.85; if (r.includes(11) && L >= 4) n += 0.3; }
    else if (trump && L <= 1) { const t = by[trump].length; n += Math.min(t >= 3 ? (L === 0 ? 1.1 : 0.6) : 0, 1.5); }
  }
  return n;
}
function bestTrump(hand) {
  let bs = 'S', bv = -1;
  for (const s of SUITS) { const v = estimate(hand, s) + hand.filter((c) => suit(c) === s).length * 0.05; if (v > bv) { bv = v; bs = s; } }
  return { s: bs, v: bv };
}
// Koz Maça sözü (1..13)
function botSoz(hand) { return Math.max(1, Math.min(13, Math.round(estimate(hand, 'S') - 0.15))); }
// İhaleli: verilecek en yüksek ihale (0 = pas)
function botIhaleMax(hand) { const b = bestTrump(hand); const v = Math.floor(b.v + 0.35); return v >= 5 ? Math.min(13, v) : 0; }

// ---- bilgisayar: kart seç ----
// st: { hand, trick, trump, broken, played (oynanmış kartlar), wantMore (daha el lazım mı), bidder, me }
function botPlay(st) {
  const L = legal(st.hand, st.trick, st.trump, st.broken);
  if (L.length === 1) return L[0];
  const played = new Set(st.played || []);
  const isTop = (c) => { for (let r = rank(c) + 1; r <= 14; r++) { const k = suit(c) + r; if (!played.has(k) && !st.hand.includes(k)) return false; } return true; };
  const low = (a) => a.slice().sort((x, y) => rank(x) - rank(y) || (suit(x) === st.trump) - (suit(y) === st.trump))[0];
  const high = (a) => a.slice().sort((x, y) => rank(y) - rank(x))[0];
  const trick = st.trick, want = st.wantMore !== false;
  if (!trick.length) { // ilk kart
    const tops = L.filter(isTop);
    if (want && tops.length) { const nt = tops.filter((c) => suit(c) !== st.trump); return high(nt.length ? nt : tops); }
    // en uzun koz olmayan renkten küçük kart (rakibi zorla)
    const cnt = {}; st.hand.forEach((c) => { cnt[suit(c)] = (cnt[suit(c)] || 0) + 1; });
    const nt = L.filter((c) => suit(c) !== st.trump);
    const pool = nt.length ? nt : L;
    const shortS = pool.slice().sort((a, b) => (cnt[suit(a)] - cnt[suit(b)]) || rank(a) - rank(b));
    return want ? shortS[0] : low(pool);
  }
  const w = winning(trick, st.trump);
  const beats = L.filter((c) => winning(trick.concat([{ s: -1, c }]), st.trump).c === c);
  const last = trick.length === 3;
  // ihaleli: ihaleyi alan kazanıyorsa diğerleri onu durdurmaya çalışır
  const stopBidder = st.bidder != null && st.bidder !== st.me && w.s === st.bidder;
  if ((want || stopBidder) && beats.length) {
    if (last) return low(beats);
    const safe = beats.filter(isTop);
    if (safe.length) return low(safe);
    if (suit(beats[0]) === st.trump || beats.every((c) => suit(c) === st.trump)) return low(beats);
    return high(beats);
  }
  // kazanamıyorsa / istemiyorsa en küçüğü at (kozu harcama)
  const nonT = L.filter((c) => suit(c) !== st.trump);
  return low(nonT.length ? nonT : L);
}

// ---- zor bilgisayar: çıkan kartları ve kimin hangi renkte kesik olduğunu hatırlar ----
// st: botPlay alanları + voids: [Set(renk) x4] (o renge uyamamış oyuncular), order: bu elde benden sonra oynayacaklar
function botPlayZor(st) {
  const L = legal(st.hand, st.trick, st.trump, st.broken);
  if (L.length === 1) return L[0];
  const played = new Set(st.played || []), T = st.trump, me = st.me, voids = st.voids || [new Set(), new Set(), new Set(), new Set()];
  const outside = (su) => { let n = 0; for (let r = 2; r <= 14; r++) { const k = su + r; if (!played.has(k) && !st.hand.includes(k)) n++; } return n; };
  const isTop = (c) => { for (let r = rank(c) + 1; r <= 14; r++) { const k = suit(c) + r; if (!played.has(k) && !st.hand.includes(k)) return false; } return true; };
  const low = (a) => a.slice().sort((x, y) => (suit(x) === T) - (suit(y) === T) || rank(x) - rank(y))[0];
  const high = (a) => a.slice().sort((x, y) => rank(y) - rank(x))[0];
  const cnt = {}; st.hand.forEach((c) => { cnt[suit(c)] = (cnt[suit(c)] || 0) + 1; });
  const others = [0, 1, 2, 3].filter((x) => x !== me);
  const foes = st.bidder != null && st.bidder !== me ? [st.bidder] : others; // ihaleli: savunanlar için asıl rakip ihaleyi alan
  const canRuff = (p, su) => su !== T && voids[p].has(su) && !voids[p].has(T) && outside(T) > 0;
  const want = st.wantMore !== false;
  const trick = st.trick;
  if (!trick.length) {
    // 1) koz çekme: kozların çoğu bendeyse ve kesin büyük kozum varsa önce kozları topla
    const myT = st.hand.filter((c) => suit(c) === T);
    if (want && st.broken && myT.length && myT.length >= outside(T) && L.some((c) => suit(c) === T && isTop(c))) return high(L.filter((c) => suit(c) === T));
    // 2) kesin alan kartlar — rakip o rengi kesip kozlayamıyorsa
    const sure = L.filter((c) => suit(c) !== T && isTop(c) && !others.some((p) => canRuff(p, suit(c))));
    if (want && sure.length) return high(sure);
    if (want && L.some((c) => suit(c) === T && isTop(c)) && st.broken) return high(L.filter((c) => suit(c) === T && isTop(c)));
    // 3) rakibin kesik olduğu renkten açma; kısa rengimden küçük kart (sonra ben keseyim)
    let pool = L.filter((c) => suit(c) !== T && !foes.some((p) => canRuff(p, suit(c))));
    if (!pool.length) pool = L.filter((c) => suit(c) !== T);
    if (!pool.length) pool = L;
    return pool.slice().sort((a, b) => (cnt[suit(a)] - cnt[suit(b)]) || rank(a) - rank(b))[0];
  }
  const w = winning(trick, T);
  const beats = L.filter((c) => winning(trick.concat([{ s: -1, c }]), T).c === c);
  const rest = st.after || []; // bu elde benden sonra oynayacaklar
  const led = suit(trick[0].c);
  const stopBidder = st.bidder != null && st.bidder !== me && (w.s === st.bidder || rest.includes(st.bidder));
  const goFor = want || stopBidder;
  if (goFor && beats.length) {
    if (!rest.length) return low(beats); // son oynayan: en küçük yeten kart
    const threat = rest.some((p) => canRuff(p, led)) && suit(beats[0]) !== T;
    const safe = beats.filter((c) => isTop(c) || (suit(c) === T && suit(w.c) !== T && !rest.some((p) => voids[p].has(led) && !voids[p].has(T))));
    if (!threat && safe.length) return low(safe);
    if (threat) { const tr = beats.filter((c) => suit(c) === T); if (tr.length) return high(tr); }
    if (beats.every((c) => suit(c) === T)) return low(beats);
    return high(beats);
  }
  // alamayacaksa: en kısa yan renkten küçük kart at (renk kesilsin, sonra kozlayayım); büyük kartları sakla
  const nonT = L.filter((c) => suit(c) !== T);
  const pool = nonT.length ? nonT : L;
  return pool.slice().sort((a, b) => (isTop(a) - isTop(b)) || (cnt[suit(a)] - cnt[suit(b)]) || rank(a) - rank(b))[0];
}
// kolay bilgisayar: çoğu zaman rastgele geçerli kart
function botPlayKolay(st, rnd) { rnd = rnd || Math.random; const L = legal(st.hand, st.trick, st.trump, st.broken); if (rnd() < 0.55) return L[Math.floor(rnd() * L.length)]; return botPlay(st); }

// ---- puan ----
// Koz Maça: sözü tutturan söz×10 + fazla her el 1; tutturamayan −söz×10
function scoreKoz(soz, taken) { return taken >= soz ? soz * 10 + (taken - soz) : -soz * 10; }
// İhaleli: ihaleyi alan tutturursa aldığı el×10, tutturamazsa −ihale×10; diğerleri aldığı el×10
function scoreIhale(isBidder, bid, taken) { if (!isBidder) return taken * 10; return taken >= bid ? taken * 10 : -bid * 10; }

module.exports = { botPlayZor, botPlayKolay, SUITS, suit, rank, deck, shuffle, sortHand, winning, legal, estimate, bestTrump, botSoz, botIhaleMax, botPlay, scoreKoz, scoreIhale };
