// Aile Oyunları — Pis Yedili kuralları ve bilgisayar oyuncusu (sunucuda ve telefonda aynı kod çalışır).
// Kart: renk harfi + değer ('S7' = Maça 7, 'H11' = Kupa Vale, 'D14' = Karo As).
// Özel kartlar: 7 → sıradaki 3 kart çeker (üstüne 7 atılırsa ceza birikir) · 8 → sıradaki pas geçer
//               10 → yön değişir (2 kişide tekrar oynarsın) · Vale → her zaman atılır, rengi atan seçer
const SUITS = ['S', 'H', 'D', 'C'];
const suit = (c) => c[0];
const rank = (c) => +c.slice(1);
function deck() { const d = []; for (const s of SUITS) for (let r = 2; r <= 14; r++) d.push(s + r); return d; }
function shuffle(a, rnd) { rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// elde kalan kartın ceza puanı: As 11, Papaz/Kız 10, Vale 25, diğerleri üstündeki sayı
function pts(c) { const r = rank(c); return r === 11 ? 25 : r === 14 ? 11 : r >= 12 ? 10 : r; }
const handPts = (h) => h.reduce((a, c) => a + pts(c), 0);
// oynanabilir kartlar: ceza birikmişse yalnız 7; yoksa Vale her zaman, aynı renk ya da aynı değer
function legal(hand, top, activeSuit, pen) {
  if (pen > 0) return hand.filter((c) => rank(c) === 7);
  return hand.filter((c) => rank(c) === 11 || suit(c) === activeSuit || rank(c) === rank(top));
}
function sortHand(h) { const o = { S: 0, H: 1, C: 2, D: 3 }; return h.slice().sort((a, b) => o[suit(a)] - o[suit(b)] || rank(a) - rank(b)); }
function bestSuit(hand, avoidFor) { // avoidFor: sıradakinin olmadığı renkler (zor bilgisayar oraya çevirir)
  if (avoidFor && avoidFor.length) { const n2 = { S: 0, H: 0, D: 0, C: 0 }; hand.forEach((c) => { if (rank(c) !== 11) n2[suit(c)]++; }); const v = avoidFor.filter((s) => n2[s] > 0).sort((a, b) => n2[b] - n2[a]); if (v.length) return v[0]; }
 const n = { S: 0, H: 0, D: 0, C: 0 }; hand.forEach((c) => { if (rank(c) !== 11) n[suit(c)] += 1 + pts(c) / 30; }); return SUITS.slice().sort((a, b) => n[b] - n[a])[0]; }

// ---- bilgisayar ----
// st: { hand, top, suit, pen, lv, nextCount: sıradakinin kart sayısı, minOther: en az kartı olan rakibin kart sayısı }
function botPlay(st) {
  const L = legal(st.hand, st.top, st.suit, st.pen);
  if (!L.length) return null; // çekmesi gerek
  if (st.lv === 'kolay') return L[Math.floor(Math.random() * L.length)];
  const nonJ = L.filter((c) => rank(c) !== 11);
  const danger = st.nextCount <= 2; // sıradaki bitirmek üzere: ona ceza ya da pas
  const score = (c) => {
    const r = rank(c); let v = pts(c); // ağır kartı elden çıkar
    if (r === 7) v += danger ? 40 : 8;
    if (r === 8) v += danger ? 35 : 6;
    if (r === 10) v += st.lv === 'zor' && danger ? 20 : 2;
    if (r === 11) v -= st.lv === 'zor' ? 60 : 45; // Vale'yi sona sakla (her şeye uyar)
    if (st.lv === 'zor' && st.minOther <= 2) { v += pts(c) * 1.2; if (r === 11) v += 55; } // biri bitirmek üzere: ağır kartlar elde kalmasın
    if (st.lv === 'zor') { const same = st.hand.filter((x) => suit(x) === suit(c) && x !== c).length; v += same * 3; // elde çok olan rengi açık tut
      if (st.nextVoid && st.nextVoid.includes(suit(c)) && r !== 11) v += 22; } // sıradakinde olmayan renge çevir: çekmek zorunda kalsın
    return v;
  };
  const pool = nonJ.length && !(st.lv === 'zor' && st.minOther <= 2) ? nonJ : L;
  if (st.hand.length === 1) return L[0];
  return pool.slice().sort((a, b) => score(b) - score(a))[0];
}
module.exports = { SUITS, suit, rank, deck, shuffle, pts, handPts, legal, sortHand, bestSuit, botPlay };
