// Aile Oyunları — Pişti kuralları ve bilgisayar oyuncusu (sunucuda ve telefonda aynı kod çalışır).
// Kart: renk harfi + değer ('S14' = Maça As, 'C2' = Sinek 2, 'D10' = Karo 10, J = 11).
const SUITS = ['S', 'H', 'D', 'C'];
const suit = (c) => c[0];
const rank = (c) => +c.slice(1);
function deck() { const d = []; for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(s + r); return d; }
function shuffle(a, rnd) { rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// kartın puanı: As 1, Vale 1, Sinek 2'li 2, Karo 10'lu 3
function val(c) { const r = rank(c); if (c === 'C2') return 2; if (c === 'D10') return 3; return r === 14 || r === 11 ? 1 : 0; }
const pileVal = (p) => p.reduce((a, c) => a + val(c), 0);
// atılan kart yerdekileri alır mı? (aynı değer ya da Vale; yer boşsa almaz)
function takes(c, pile) { if (!pile.length) return false; const top = pile[pile.length - 1]; return rank(c) === rank(top) || rank(c) === 11; }
// pişti: yerde tek kart varken aynı değerle almak (Vale ile Vale pişti 20, diğerleri 10; Vale başka kartı alırsa pişti değil)
function pisti(c, pile) { if (pile.length !== 1) return 0; const top = pile[0]; if (rank(c) !== rank(top)) return 0; return rank(c) === 11 ? 20 : 10; }
function sortHand(h) { const o = { S: 0, H: 1, C: 2, D: 3 }; return h.slice().sort((a, b) => rank(a) - rank(b) || o[suit(a)] - o[suit(b)]); }

// el sonu puanı (takım başına): kartlar + pişti + en çok kart 3
function score(cap) { // cap: [{ cards: [...], pisti: puan }, { ... }]
  const n = cap.map((x) => x.cards.length);
  const most = n[0] > n[1] ? 0 : n[1] > n[0] ? 1 : -1;
  return cap.map((x, i) => {
    const as = x.cards.filter((c) => rank(c) === 14).length, vale = x.cards.filter((c) => rank(c) === 11).length;
    const s2 = x.cards.includes('C2') ? 2 : 0, d10 = x.cards.includes('D10') ? 3 : 0, cok = most === i ? 3 : 0;
    return { kart: n[i], as, vale, s2, d10, cok, pisti: x.pisti, toplam: as + vale + s2 + d10 + cok + x.pisti };
  });
}

// ---- bilgisayar ----
// st: { hand, pile, seen: { değer: kaç kez görüldü }, pileHidden: yerdeki kapalı kart sayısı, deckLeft, last: son el mi, lv }
function botPlay(st) {
  const { hand, pile, lv } = st;
  if (hand.length === 1) return hand[0];
  if (lv === 'kolay') {
    const t = hand.filter((c) => takes(c, pile) && (rank(c) !== 11 || pile.length >= 2));
    if (t.length && Math.random() < 0.6) return t[Math.floor(Math.random() * t.length)];
    return hand[Math.floor(Math.random() * hand.length)];
  }
  const seen = st.seen || {};
  const seenOf = (c) => (seen[rank(c)] || 0) + hand.filter((x) => rank(x) === rank(c)).length; // bu değerden kaç tanesinin yerini biliyorum
  const hid = st.hid || 0; // kapalı kartların değeri bilinmez: ortalama sayılır
  const worth = pileVal(pile.slice(hid)) + hid * 0.3 + pile.length * (lv === 'zor' ? 0.22 : 0.18); // yerdekilerin değeri (kart çoğunluğu dahil)
  // 1) pişti yapabiliyorsam yaparım
  const p = hand.filter((c) => pisti(c, pile)).sort((a, b) => pisti(b, pile) - pisti(a, pile));
  if (p.length) return p[0];
  // 2) aynı değerle alabiliyorsam alırım (Vale'yi saklarım)
  const same = hand.filter((c) => rank(c) !== 11 && takes(c, pile));
  if (same.length) return same.sort((a, b) => val(b) - val(a))[0];
  // 3) Vale ile almaya değer mi?
  const jack = hand.find((c) => rank(c) === 11);
  if (jack && pile.length) {
    const need = lv === 'zor' ? (st.last ? 0.1 : 1.6) : 1.2;
    const topJ = rank(pile[pile.length - 1]) === 11;
    if (worth + val(jack) >= need || topJ || (st.last && pile.length)) return jack;
  }
  // 4) atılacak kart: rakip almasın; yer boşsa karşının pişti yapamayacağı (çoğu görülmüş) kart
  const cands = hand.filter((c) => rank(c) !== 11 || hand.every((x) => rank(x) === 11));
  const jLeft = 4 - (seen[11] || 0) - hand.filter((x) => rank(x) === 11).length; // karşıda olabilecek Vale
  const risk = (c) => {
    const left = 4 - seenOf(c); // karşıda olabilecek aynı değerden kart
    if (lv !== 'zor') {
      let r = left * (pile.length ? 1 : 2.2) + val(c) * 2.5; // boş yere atılan kartla pişti yapılabilir
      if (pile.length) r += (worth + val(c)) * 0.35 * (left > 0 ? 1 : 0.3);
      return r;
    }
    // zor: rakibin elindeki olası kartları sayar (görülmeyenler destede ya da rakipte)
    const unseen = Math.max(1, 52 - Object.values(seen).reduce((a, x) => a + x, 0) - hand.length);
    const oh = st.oppHand || 4; // rakibin elindeki kart sayısı
    const pHave = (k) => 1 - Math.pow(1 - Math.min(1, k / unseen), oh); // rakipte bu değerden en az bir kart olma ihtimali
    const pSame = pHave(left), pJ = pHave(jLeft);
    const gain = pile.length ? worth + val(c) + 0.2 : val(c) + 10; // rakip alırsa kazanacağı (boş yerde pişti)
    let r = pSame * gain + (pile.length ? pJ * (worth + val(c)) * 0.8 : 0);
    r += val(c) * 0.9; // değerli kartı boşa atma
    if (!pile.length && rank(c) === 11) r += 6;
    return r;
  };
  return cands.sort((a, b) => risk(a) - risk(b) || rank(a) - rank(b))[0];
}
module.exports = { SUITS, suit, rank, deck, shuffle, val, pileVal, takes, pisti, sortHand, score, botPlay };
