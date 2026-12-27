// Aile Oyunları — çok oyunculu Okey masaları (sunucu yetkili; boş koltuklara bilgisayar oturur)
const R = require('./okeyrules.js');
const crypto = require('crypto');
const RK = require('./ranks.js');
const R101 = require('./okey101.js');
const is101 = (t) => t.mode === '101' || t.mode === '101k';

const tables = {};          // id -> masa
const okClients = new Set(); // { res, pid }
const RENK_KAT = { y: 2, b: 3, r: 4, k: 5 };
const BN = require('./botnames.js');
const STAT = require('./stats.js');
const NM = require('./names.js');
const AL = require('./adminlog.js');
const ADM = require('./admin.js');
const left = (s) => (s + 3) % 4;

function send(c, ev, data) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) {} }
function online(pid) { for (const c of okClients) if (c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((x) => x && !x.bot && x.pid === pid); }
// misafir (izleyici): masada oturmaz; görüntülü görüşmeye katılır, bir oyuncunun taşlarına bakabilir ama oynayamaz
function watcherOf(t, pid) { return t.watchers && t.watchers[pid] ? t.watchers[pid] : null; }
function phOf(pid) { return crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10); }
function viewSeat(t, pid) { const s = seatOf(t, pid); if (s >= 0) return s; const w = watcherOf(t, pid); if (!w) return -1; return Number.isInteger(w.peek) && t.seats[w.peek] ? w.peek : 0; }
function evSeat(t, pid) { const s = seatOf(t, pid); if (s >= 0) return s; const w = watcherOf(t, pid); return w && Number.isInteger(w.peek) ? w.peek : -1; }
function lobbyList() {
  return Object.values(tables).filter((t) => !t.emptySince).map((t) => ({ // başında kimse olmayan masa listede görünmez
    id: t.id, mode: t.mode, phase: t.phase, hand: t.hand,
    host: (t.seats.find((x) => x && x.pid === t.host) || {}).name || '',
    seats: t.seats.map((x) => x ? { name: x.name, bot: !!x.bot } : null),
  }));
}
// ---- kişiye özel durum ----
function snap(t, pid) {
  const watch = seatOf(t, pid) < 0 && !!watcherOf(t, pid);
  const me = viewSeat(t, pid);
  return {
    watch, peeking: watch ? (Number.isInteger(watcherOf(t, pid).peek)) : true, watchers: Object.entries(t.watchers || {}).map(([k, w]) => ({ name: w.name, ph: phOf(k), peek: Number.isInteger(w.peek) ? w.peek : null })),
    id: t.id, mode: t.mode, phase: t.phase, host: t.host === pid, hand: t.hand, seq: t.seq,
    seats: t.seats.map((x) => x ? { name: x.name, bot: !!x.bot, online: x.bot ? true : online(x.pid), ph: x.bot ? '' : phOf(x.pid), b: x.bot ? null : RK.badge(x.name, 'okey') } : null),
    mySeat: me,
    myHand: me >= 0 && t.hands && !(watch && !(Number.isInteger(watcherOf(t, pid).peek))) ? t.hands[me].slice() : [],
    counts: t.hands ? t.hands.map((h) => h.length) : [0, 0, 0, 0],
    disc: t.disc ? t.disc.map((d) => d.slice()) : [[], [], [], []],
    deckN: t.deck ? t.deck.length : 0,
    ind: t.ind, okey: t.okey, turn: t.turn, tphase: t.tphase, scores: t.scores, starter: t.starter, rolls: t.rolls || null, cand: t.cand || null, left: t.turnAt ? Math.max(0, t.turnAt + TURN_MS - Date.now()) : null, turnMs: TURN_MS, warnMs: WARN_MS,
    last: t.lastEnd || null, o: t.o && is101(t) ? t.o : null,
    izin: (t.izin && t.izin[pid]) || null,
  };
}
function evFor(e, seat) { // desteden çekilen taşı yalnızca çeken görür
  if (e.t === 'draw' && e.from === 'deck' && e.s !== seat) { const c = Object.assign({}, e); delete c.code; return c; }
  if (e.t === 'deal') { const c = Object.assign({}, e); delete c.hands; return c; }
  return e;
}
function push(t) {
  yedekSonra();
  for (const c of okClients) {
    if (c.table === t.id) {
      const seat = evSeat(t, c.pid);
      const evs = t.log.filter((e) => e.seq > (c.seq || 0)).map((e) => evFor(e, seat));
      c.seq = t.seq;
      send(c, 'table', { snap: snap(t, c.pid), events: evs });
    } else send(c, 'lobby', lobbyList());
  }
}
function pushLobby() { for (const c of okClients) if (!c.table) send(c, 'lobby', lobbyList()); }
function log(t, e) { t.seq++; e.seq = t.seq; t.log.push(e); if (t.log.length > 80) t.log.shift(); }

// ---- oyun akışı ----
function rollDice(t) {
  // herkes birer zar; en büyük başlar, eşitlikte eşit olanlar tekrar atar
  const rounds = []; let cand = [0, 1, 2, 3];
  for (let k = 0; k < 6; k++) {
    const r = [null, null, null, null]; cand.forEach((s) => { r[s] = 1 + crypto.randomInt(6); }); rounds.push(r);
    const mx = Math.max(...cand.map((s) => r[s])); const top = cand.filter((s) => r[s] === mx);
    if (top.length === 1) return { rounds, starter: top[0] };
    cand = top;
  }
  return { rounds, starter: cand[0] };
}
function startDice(t) {
  t.phase = 'dice'; t.rolls = [null, null, null, null]; t.cand = [0, 1, 2, 3]; t.droll = 1; t.turnAt = Date.now();
  log(t, { t: 'dice', round: t.droll, cand: t.cand.slice() }); push(t); scheduleDice(t);
}
function scheduleDice(t) {
  t.dt = t.dt || {};
  t.cand.forEach((s, i) => { if (t.rolls[s] == null && isAutoDice(t, s) && !t.dt[s + ':' + t.droll]) t.dt[s + ':' + t.droll] = setTimeout(() => rollFor(t, s), 1400 + i * 1100); });
  // 25 sn içinde atmayanın yerine zar atılır
  clearTimeout(t.diceTO); t.diceTO = setTimeout(() => { t.cand.forEach((s) => { if (t.rolls[s] == null) rollFor(t, s); }); }, t.droll > 1 ? 6000 : 10000); /* atmayanın yerine 10 sn (berabere turunda 6 sn) sonra atılır — eskiden 25 sn */
}
function isAutoDice(t, s) { const x = t.seats[s]; return !x || x.bot || !online(x.pid); }
function rollFor(t, s) {
  if (t.phase !== 'dice' || t.rolls[s] != null || t.cand.indexOf(s) < 0) return;
  const v = 1 + crypto.randomInt(6); t.rolls[s] = v;
  log(t, { t: 'roll', s, v, round: t.droll, seed: crypto.randomInt(1e9) }); push(t);
  if (t.cand.every((c) => t.rolls[c] != null)) {
    const mx = Math.max(...t.cand.map((c) => t.rolls[c])); const top = t.cand.filter((c) => t.rolls[c] === mx);
    clearTimeout(t.diceTO);
    if (top.length === 1) {
      t.starter = top[0]; t.phase = 'ready'; t.turnAt = Date.now(); log(t, { t: 'starter', s: t.starter, v: mx }); push(t);
      // başlayan "Oyunu Başlat" der; bilgisayarsa ya da 20 sn basmazsa kendiliğinden başlar
      const auto = isAutoDice(t, t.starter);
      clearTimeout(t.goTimer); t.goTimer = setTimeout(() => { if (t.phase === 'ready') deal(t); }, auto ? 3600 : 10000); /* başlayan basmazsa 10 sn sonra kendiliğinden başlar (eskiden 27 sn) */
    }
    else { setTimeout(() => { t.cand = top; t.rolls = [null, null, null, null]; t.droll++; log(t, { t: 'dice', round: t.droll, cand: top.slice(), tie: true }); push(t); scheduleDice(t); }, 2000); }
  }
}
function deal(t) {
  const pool = R.shuffle(R.fullSet());
  let ind; do { ind = pool.pop(); if (ind === 'joker') pool.unshift(ind); } while (ind === 'joker');
  t.ind = ind; t.okey = R.nextOf(ind);
  if (t.hand > 0) t.starter = (t.starter + 1) % 4; // sonraki ellerde başlama sırası sağa geçer
  if (t.starter == null) t.starter = 0;
  const hands = [[], [], [], []];
  const NH = is101(t) ? 21 : 14;
  for (let r = 0; r < NH; r++) for (let s = 0; s < 4; s++) hands[s].push(pool.pop());
  hands[t.starter].push(pool.pop());
  if (is101(t)) t.o = { opened: [false, false, false, false], pair: [false, false, false, false], openVal: [0, 0, 0, 0], openTurn: [-1, -1, -1, -1], melds: [], maxOpen: 0, maxPair: 0, turnNo: 0 };
  t.hands = hands; t.deck = pool; t.disc = [[], [], [], []];
  t.turn = t.starter; t.tphase = 'discard'; t.phase = 'play'; t.lastEnd = null; t.acks = {};
  let gs = -1, gm = 1; /* gösterge taşı kimdeyse otomatik: diğerlerinin puanı düşer */
  if (!is101(t)) { gs = hands.findIndex((h) => h.includes(ind)); if (gs >= 0) { gm = t.mode === 'renkli' ? (RENK_KAT[ind[0]] || 1) : 1; for (let s = 0; s < 4; s++) if (s !== gs) t.scores[s] = Math.max(0, t.scores[s] - gm); } }
  log(t, { t: 'deal', hand: t.hand, ind: t.ind, starter: t.starter, gs, gm, scores: t.scores.slice() });
  push(t);
  t.busyUntil = Date.now() + 9000; t.turnAt = t.busyUntil; // istemciler dağıtım animasyonunu oynatsın
  schedule(t);
}
function endHand(t, w, type, code) {
  const okeyDiscard = code === t.okey;
  let lose = 2; if (okeyDiscard) lose *= 2; if (type === 'cift') lose *= 2;
  if (t.mode === 'renkli') lose *= RENK_KAT[t.ind[0]] || 1;
  const delta = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) if (s !== w) { delta[s] = -lose; t.scores[s] = Math.max(0, t.scores[s] - lose); }
  // beceri puanı: eli bitiren kazanır (çiftten / okey atarak bitirene ek puan)
  if (w >= 0 && t.seats[w] && !t.seats[w].bot) RK.win(t.seats[w].name, 'okey', 10 + (type === 'cift' ? 5 : 0) + (okeyDiscard ? 5 : 0));
  for (let s = 0; s < 4; s++) if (s !== w && t.seats[s] && !t.seats[s].bot) RK.lose(t.seats[s].name, 'okey');
  t.phase = 'over';
  t.lastEnd = { w, type, okeyDiscard, code, reveal: w >= 0 ? t.hands[w].slice() : [], delta, scores: t.scores.slice(), mult: t.mode === 'renkli' ? (RENK_KAT[t.ind[0]] || 1) : 1 };
  log(t, Object.assign({ t: 'end' }, t.lastEnd));
  push(t);
  clearTimeout(t.nextTimer); if (macBitti(t)) t.lastEnd.mac = 1; else t.nextTimer = setTimeout(() => nextHand(t), 25000); // oyun bitince sayaç yok
}
// ---- 101 Okey (sunucu yetkili) ----
const thr101 = (t) => t.mode === '101k' ? Math.max(101, t.o.maxOpen + 1) : 101;
const pthr101 = (t) => t.mode === '101k' ? Math.max(5, t.o.maxPair + 1) : 5;
function orderRun(m, okey) {
  const info = R101.meldInfo(m.tiles, okey); if (!info || info.type !== 'run') return;
  const wild = m.tiles.filter((c) => R101.isWild(c, okey)), real = m.tiles.filter((c) => !R101.isWild(c, okey));
  const byN = {}; real.forEach((c) => { byN[parseInt(R101.norm(c, okey).slice(1), 10)] = c; });
  const out = []; for (let v = info.start; v < info.start + info.len; v++) out.push(byN[v] || wild.pop()); m.tiles = out;
}
function open101(t, s, force) {
  const o = t.o;
  const hand = t.hands[s], b = R101.bestMeldsLeave1(hand, t.okey), pr = (() => { const p = R101.bestPairs(hand, t.okey); if (p.rest.length || !p.pairs.length) return p; const l = p.pairs[p.pairs.length - 1]; return { count: p.count - 1, pairs: p.pairs.slice(0, -1), rest: l.slice() }; })(); /* en az 1 taş elde kalsın (son taşı atarak bitirmek için) */
  const take = (codes) => codes.forEach((c) => hand.splice(hand.indexOf(c), 1));
  if (o.opened[s]) { // elini açan oyuncu sonradan yeni per açar (alt sınır yok, elde en az 1 taş kalır)
    let ms = null;
    if (o.pair[s]) { if (pr.pairs.length && pr.rest.length >= 1) ms = pr.pairs.map((g) => ({ owner: s, type: 'pair', tiles: g.slice() })); }
    else if (b.melds.length && b.rest.length >= 1) ms = b.melds.map((g) => { const m = { owner: s, type: 'meld', tiles: g.slice() }; orderRun(m, t.okey); return m; });
    if (!ms) return o.pair[s] ? 'Çiftten açtın: sonradan yalnız çift açabilirsin (aynı renk, aynı sayı). Seri ya da üçlü açamazsın, masadaki perlere taş işleyebilirsin.' : 'Açılacak yeni per yok.';
    ms.forEach((m) => { take(m.tiles); o.melds.push(m); }); log(t, { t: 'more', s, melds: ms }); return null;
  }
  if (b.value >= thr101(t) && b.rest.length >= 1) {
    o.opened[s] = true; o.openVal[s] = b.value; o.openTurn[s] = o.turnNo; o.maxOpen = Math.max(o.maxOpen, b.value);
    const ms = b.melds.map((g) => { const m = { owner: s, type: 'meld', tiles: g.slice() }; orderRun(m, t.okey); return m; }); ms.forEach((m) => { take(m.tiles); o.melds.push(m); });
    log(t, { t: 'open', s, val: b.value, pair: false, melds: ms }); return null;
  }
  if (pr.count >= (force ? Math.max(pthr101(t), 6) : pthr101(t)) && pr.rest.length >= 1) {
    o.opened[s] = true; o.pair[s] = true; o.openVal[s] = pr.count; o.openTurn[s] = o.turnNo; o.maxPair = Math.max(o.maxPair, pr.count);
    const ms = pr.pairs.map((g) => ({ owner: s, type: 'pair', tiles: g.slice() })); ms.forEach((m) => { take(m.tiles); o.melds.push(m); });
    log(t, { t: 'open', s, val: pr.count, pair: true, melds: ms }); return null;
  }
  return 'Henüz açamıyorsun — elin ' + b.value + ' (gereken ' + thr101(t) + ') · çift ' + pr.count + ' (gereken ' + pthr101(t) + ')';
}
function isle101(t, s, code, mi) {
  const o = t.o, hand = t.hands[s], m = o.melds[mi];
  if (!o.opened[s]) return 'Taş işlemek için önce elini açmalısın.';
  if (!m) return 'Masada böyle bir per yok.';
  const i = hand.indexOf(code); if (i < 0) return 'Bu taş elinde yok.';
  const si = R101.swapIndex(m, code, t.okey);
  if (si >= 0) { const ok = m.tiles[si]; m.tiles[si] = code; hand.splice(i, 1); hand.push(ok); orderRun(m, t.okey); log(t, { t: 'isle', s, code, meld: mi, swap: true, okey: ok, tiles: m.tiles.slice() }); return null; }
  if (!R101.canAdd(m, code, t.okey)) return 'Bu taş o pere işlenmez.';
  if (hand.length <= 1) return 'Son taşını atarak bitirmelisin.';
  hand.splice(i, 1); m.tiles.push(code); orderRun(m, t.okey); log(t, { t: 'isle', s, code, meld: mi, tiles: m.tiles.slice() }); return null;
}
function end101(t, w, okeyFin) {
  const o = t.o; if (t.phase === 'over') return;
  const elden = w >= 0 && o.openTurn[w] === o.turnNo - 1;
  const mult = (okeyFin ? 2 : 1) * (elden ? 2 : 1);
  const delta = [0, 0, 0, 0];
  for (let s = 0; s < 4; s++) {
    if (s === w) { delta[s] = -101 * (okeyFin ? 2 : 1); continue; }
    if (!o.opened[s]) { delta[s] = 202 * (w >= 0 ? mult : 1); continue; }
    const sum = t.hands[s].reduce((a, c) => a + R101.tileValue(c, t.okey), 0);
    delta[s] = sum * (o.pair[s] ? 2 : 1) * (w >= 0 ? mult : 1);
  }
  for (let s = 0; s < 4; s++) t.scores[s] += delta[s];
  if (w >= 0 && t.seats[w] && !t.seats[w].bot) RK.win(t.seats[w].name, 'okey', 15);
  for (let s = 0; s < 4; s++) if (s !== w && t.seats[s] && !t.seats[s].bot) RK.lose(t.seats[s].name, 'okey');
  t.phase = 'over';
  t.lastEnd = { w, type: 'm101', okeyDiscard: !!okeyFin, elden, reveal: [], delta, scores: t.scores.slice(), m101: true, opened: o.opened.slice() };
  log(t, Object.assign({ t: 'end' }, t.lastEnd)); push(t);
  clearTimeout(t.nextTimer); if (macBitti(t)) t.lastEnd.mac = 1; else t.nextTimer = setTimeout(() => nextHand(t), 25000); // oyun bitince sayaç yok
}
function bot101(t, s) {
  const o = t.o, hand = t.hands[s];
  if (t.tphase === 'draw') {
    const ld = t.disc[left(s)]; let from = 'deck';
    if (o.opened[s] && ld.length && o.melds.some((m) => R101.canAdd(m, ld[ld.length - 1], t.okey))) from = 'left';
    doDraw(t, s, from); push(t); if (t.phase !== 'play') return;
    t.botTimer = setTimeout(() => botStep(t), 1000 + Math.random() * 500); return;
  }
  if (!o.opened[s]) { if (!open101(t, s, true)) { push(t); } }
  if (o.opened[s]) {
    for (const c of hand.slice()) { const mi = o.melds.findIndex((m) => R101.swapIndex(m, c, t.okey) >= 0); if (mi >= 0) isle101(t, s, c, mi); }
    let added = true; while (added && hand.length > 1) { added = false; for (const c of hand.slice()) { if (hand.length <= 1) break; const mi = o.melds.findIndex((m) => R101.canAdd(m, c, t.okey)); if (mi >= 0 && !isle101(t, s, c, mi)) added = true; } }
    open101(t, s, true); // açtıktan sonra yeni perler
  }
  if (o.mustOpen === s) { if (!o.opened[s]) open101(t, s); o.mustOpen = null; } /* süre dolan oyuncu soldan aldıysa: açabiliyorsa aç, takılı kalmasın */
  R.K.okey = t.okey;
  let di = -1, bu = 1e9; hand.forEach((c, i) => { if (c === t.okey && hand.length > 1) return; const isl = o.melds.some((m) => R101.canAdd(m, c, t.okey)) ? 50 : 0; const u = R.usefulness(c, hand.filter((_, j) => j !== i)) + isl + Math.random() * .3; if (u < bu) { bu = u; di = i; } });
  if (di < 0) di = 0;
  doDiscard(t, s, hand[di]); push(t); schedule(t);
}
function macBitti(t) { return is101(t) ? t.hand + 1 >= 9 : t.scores.some((x) => x <= 0); } // klasik/renkli: biri 0'a indi; 101: 9 el
function nextHand(t) { if (!tables[t.id] || t.phase !== 'over') return; clearTimeout(t.nextTimer);
  /* oyun bitti mi? klasik/renkli: biri 0 puana indi; 101: 9 el oynandı — yeni puan tablosuyla yeni oyun */
  const over = is101(t) ? t.hand + 1 >= 9 : t.scores.some((x) => x <= 0);
  if (over) { t.scores = is101(t) ? [0, 0, 0, 0] : [20, 20, 20, 20]; t.hand = 0; } else t.hand++;
  deal(t); }
function doDraw(t, s, from) {
  let code;
  if (from === 'left' && is101(t) && !t.o.opened[s]) { /* açmamış oyuncu soldaki taşı ancak onunla elini hemen açabiliyorsa alır */
    const ld = t.disc[left(s)], top = ld[ld.length - 1]; if (!top) return 'Solundaki oyuncu henüz taş atmadı.';
    const h = t.hands[s].concat([top]), b = R101.bestMeldsLeave1(h, t.okey), p0 = R101.bestPairs(h, t.okey), pc = (p0.rest.length || !p0.pairs.length) ? p0 : { count: p0.count - 1, rest: [1] };
    if (!((b.value >= thr101(t) && b.rest.length >= 1) || (pc.count >= pthr101(t) && pc.rest.length >= 1))) return 'Bu taşla elini açamıyorsun — soldan almak için o taşla hemen açman gerekir.';
    t.o.mustOpen = s; }
  if (from !== 'left' && is101(t) && !t.deck.length) { end101(t, -1, false); return null; }
  if (from === 'left') { code = t.disc[left(s)].pop(); if (!code) return 'Solundaki oyuncu henüz taş atmadı.'; }
  else { if (!t.deck.length) { t.phase = 'over'; t.lastEnd = { w: -1, type: 'berabere', delta: [0, 0, 0, 0], scores: t.scores.slice(), reveal: [] }; if (macBitti(t)) t.lastEnd.mac = 1; log(t, Object.assign({ t: 'end' }, t.lastEnd)); push(t); if (!t.lastEnd.mac) t.nextTimer = setTimeout(() => nextHand(t), 15000); return null; } code = t.deck.pop(); from = 'deck'; }
  t.hands[s].push(code); t.tphase = 'discard'; t.turnAt = Date.now();
  log(t, { t: 'draw', s, from, code }); return null;
}
function doDiscard(t, s, code) {
  const i = t.hands[s].indexOf(code); if (i < 0) return 'Bu taş elinde yok.';
  if (is101(t) && t.o.mustOpen === s && !t.o.opened[s]) return 'Soldan aldığın taşla önce elini açmalısın (El Aç).';
  if (is101(t) && t.o.mustOpen === s) t.o.mustOpen = null;
  t.hands[s].splice(i, 1); t.disc[s].push(code);
  if (is101(t)) {
    t.o.turnNo++;
    const isl = t.o.melds.length && t.o.melds.some((m) => R101.canAdd(m, code, t.okey));
    if (isl) t.scores[s] += 101;
    log(t, { t: 'disc', s, code, islek: !!isl, scores: t.scores.slice() });
    if (!t.hands[s].length) { end101(t, s, code === t.okey); return null; }
    t.turn = (s + 1) % 4; t.tphase = 'draw'; t.turnAt = Date.now();
    if (!t.deck.length) doDraw(t, t.turn, 'deck'); /* yerde taş kalmadı: sıradaki beklemeden el biter */
    return null;
  }
  t.turn = (s + 1) % 4; t.tphase = 'draw'; t.turnAt = Date.now();
  log(t, { t: 'disc', s, code });
  if (!t.deck.length) doDraw(t, t.turn, 'deck'); /* yerde taş kalmadı: el berabere biter, kimse beklemez */
  return null;
}
function doFinish(t, s, code) {
  const h = t.hands[s]; const i = h.indexOf(code); if (i < 0) return 'Bu taş elinde yok.';
  const rest = h.slice(); rest.splice(i, 1);
  R.K.okey = t.okey; const type = R.isWinning(rest);
  if (!type) return 'Henüz bitmiyor — eldeki taşlar per ya da seri oluşturmuyor.';
  t.hands[s] = rest; endHand(t, s, type, code); return null;
}
// ---- bilgisayar (boş koltuk ya da 40 sn bağlantısı kopan oyuncu) ----
const TURN_MS = 35000, WARN_MS = 25000;
function isAuto(t, s) { const x = t.seats[s]; if (!x) return true; if (x.bot) return true; return Date.now() - (t.turnAt || 0) >= TURN_MS - 50; }
function schedule(t) {
  clearTimeout(t.botTimer);
  if (t.phase !== 'play') return;
  const wait = Math.max(0, (t.busyUntil || 0) - Date.now());
  const s = t.turn;
  if (!isAuto(t, s)) { t.botTimer = setTimeout(() => schedule(t), Math.max(wait, (t.turnAt || 0) + TURN_MS - Date.now())); return; }
  t.botTimer = setTimeout(() => botStep(t), wait + 1100 + Math.random() * 600);
}
function botStep(t) {
  if (!tables[t.id] || t.phase !== 'play') return;
  const s = t.turn; if (!isAuto(t, s)) return schedule(t);
  const hx = t.seats[s]; if (hx && !hx.bot && t.autoNote !== t.seq) { t.autoNote = t.seq + 1; log(t, { t: 'auto', s }); }
  if (is101(t)) { bot101(t, s); return; }
  R.K.okey = t.okey; const hand = t.hands[s];
  if (t.tphase === 'draw') {
    const ld = t.disc[left(s)]; let from = 'deck';
    if (ld.length) { const c = ld[ld.length - 1]; if (c === t.okey || R.usefulness(c, hand) >= 3.5) from = 'left'; }
    t.botTook = from === 'left' ? ld[ld.length - 1] : null;
    doDraw(t, s, from); push(t);
    if (t.phase !== 'play') return;
    t.botTimer = setTimeout(() => botStep(t), 1000 + Math.random() * 500); return;
  }
  const fin = R.findFinish(hand);
  if (fin) { const code = hand[fin.idx]; doFinish(t, s, code); return; }
  const di = R.botChooseDiscard(hand, t.botTook); t.botTook = null; doDiscard(t, s, hand[di]); push(t); schedule(t);
}

// ---- API ----
function api(act, b, res, json) {
  const pid = String(b.pid || ''); const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if ((act === 'create' || act === 'join') && !NM.ok(name, pid)) return json(res, 403, { error: NM.MSG });
  if (act === 'create' || act === 'join') { const e = ADM.engelli(name, pid); if (e) return json(res, 403, { error: ADM.ENGEL_MSG(e) }); }
  if (act === 'create') {
    for (const t of Object.values(tables)) if (t.phase === 'lobby' && seatOf(t, pid) >= 0) leave(t, pid);
    const id = crypto.randomBytes(3).toString('hex');
    const t = { id, host: pid, mode: ['renkli', '101', '101k'].includes(b.mode) ? b.mode : 'klasik', seats: [{ pid, name: NM.misafirAd(name) }, null, null, null], phase: 'lobby', scores: ['101', '101k'].includes(b.mode) ? [0, 0, 0, 0] : [20, 20, 20, 20], hand: 0, starter: null, seq: 0, log: [] };
    tables[id] = t; t.created = Date.now(); STAT.hit('okey', 'online'); AL.add('okey', '🌐 ' + name + ' Okey masası açtı'); pushLobby(); return json(res, 200, { ok: true, id });
  }
  const t = tables[b.id]; if (!t) return json(res, 404, { error: 'Masa bulunamadı.' }); t.touched = Date.now();
  if (act === 'izin') { t.izin = t.izin || {}; AL.add('okey', (b.v === 'yes' && t.izin[pid] ? '✅ ' + name + ' elini görmene izin verdi' : '⛔ ' + name + ' izin vermedi / izni kapattı')); if (b.v === 'yes' && t.izin[pid]) t.izin[pid] = 'yes'; else delete t.izin[pid]; push(t); return json(res, 200, { ok: true }); }
  if (act === 'join' && t.ban && t.ban[pid]) return json(res, 403, { error: 'Yönetici seni bu masadan çıkardı.' });
  if (act === 'join') {
    let s = seatOf(t, pid);
    if (s < 0) {
      if (t.phase !== 'lobby') { // oyun sürerken bilgisayarın yerine geçilebilir; yer yoksa misafir olarak izler
        s = b.watch ? -1 : (t.seats.findIndex((x) => x && x.bot && x.back === pid) >= 0 ? t.seats.findIndex((x) => x && x.bot && x.back === pid) : t.seats.findIndex((x) => x && x.bot));
      } else { s = b.watch ? -1 : Number.isInteger(b.seat) && !t.seats[b.seat] ? b.seat : t.seats.findIndex((x) => !x); }
      if (s < 0) { t.watchers = t.watchers || {}; t.watchers[pid] = Object.assign(t.watchers[pid] || {}, { name }); push(t); pushLobby(); return json(res, 200, { ok: true, watch: true }); }
      const was = t.seats[s]; if (t.watchers) delete t.watchers[pid];
      t.seats[s] = { pid, name: NM.misafirAd(name, t.seats) }; AL.add('okey', '👤 ' + name + ' Okey masasına katıldı');
      if (t.phase !== 'lobby') log(t, { t: 'sit', s, name, was: was ? was.name : '' });
    } else t.seats[s].name = name;
    push(t); pushLobby(); return json(res, 200, { ok: true, seat: s });
  }
  if (act === 'leave') { leave(t, pid); return json(res, 200, { ok: true }); }
  if (act === 'resign') { const s0 = seatOf(t, pid); if (s0 < 0) return json(res, 400, { error: 'Bu masada oturmuyorsun.' }); if (t.phase !== 'lobby') { RK.penalty(t.seats[s0].name, 10, 'okey'); if (is101(t)) t.scores[s0] += 202; else { const m = t.mode === 'renkli' && t.ind ? (RENK_KAT[t.ind[0]] || 1) : 1; t.scores[s0] = Math.max(0, t.scores[s0] - 2 * m); } } leave(t, pid, true); return json(res, 200, { ok: true }); }
  if (act === 'start') {
    if (t.host !== pid) return json(res, 403, { error: 'Oyunu masayı açan başlatır.' });
    if (t.phase !== 'lobby') return json(res, 400, { error: 'Oyun zaten başladı.' });
    { const empty = [0, 1, 2, 3].filter((s) => !t.seats[s]); const nm = BN.pick(empty.length, t.seats.filter(Boolean).map((x) => x.name)); empty.forEach((s, i) => { t.seats[s] = { pid: 'bot' + s, name: nm[i], bot: true }; }); }
    startDice(t); pushLobby(); return json(res, 200, { ok: true });
  }
  if (act === 'go') { const s = seatOf(t, pid); if (t.phase !== 'ready' || s !== t.starter) return json(res, 400, { error: 'Oyunu en büyük zarı atan başlatır.' }); clearTimeout(t.goTimer); deal(t); return json(res, 200, { ok: true }); }
  if (act === 'roll') { const s = seatOf(t, pid); if (t.phase !== 'dice' || s < 0) return json(res, 400, { error: 'Şu an zar atılmıyor.' }); if (t.rolls[s] != null) return json(res, 400, { error: 'Zarını attın.' }); if (t.cand.indexOf(s) < 0) return json(res, 400, { error: 'Bu turda sen atmıyorsun.' }); rollFor(t, s); return json(res, 200, { ok: true }); }
  if (act === 'next' && t.phase === 'over' && t.lastEnd && t.lastEnd.mac) { nextHand(t); return json(res, 200, { ok: true }); } // yeni oyunu herhangi biri başlatır
  if (act === 'next') { if (t.phase === 'over') { t.acks[pid] = 1; const humans = t.seats.filter((x) => x && !x.bot && online(x.pid)); if (humans.every((x) => t.acks[x.pid])) nextHand(t); } return json(res, 200, { ok: true }); }
  if (act === 'peek') { const w = watcherOf(t, pid); if (!w) return json(res, 400, { error: 'Misafir değilsin.' }); const k = parseInt(b.seat, 10); w.peek = k >= 0 && k < 4 && t.seats[k] ? k : null; push(t); return json(res, 200, { ok: true }); }
  if (act === 'sit') {
    const w = watcherOf(t, pid); if (!w) return json(res, 400, { error: 'Misafir değilsin.' });
    let k = parseInt(b.seat, 10); if (!(k >= 0 && k < 4 && t.seats[k] && t.seats[k].bot)) k = t.seats.findIndex((x) => x && x.bot);
    if (k < 0) return json(res, 400, { error: 'Boş yer yok — biri kalkınca oturabilirsin.' });
    const was = t.seats[k]; delete t.watchers[pid]; t.seats[k] = { pid, name: w.name || name };
    log(t, { t: 'sit', s: k, name: w.name || name, was: was.name }); push(t); pushLobby(); schedule(t); return json(res, 200, { ok: true, seat: k });
  }
  const s = seatOf(t, pid); if (s < 0) return json(res, 403, { error: 'Bu masada oturmuyorsun.' });
  if (t.phase !== 'play') return json(res, 400, { error: 'El şu an oynanmıyor.' });
  if (t.turn !== s) return json(res, 400, { error: 'Sıra sende değil.' });
  let err = null;
  if (act === 'draw') { if (t.tphase !== 'draw') err = 'Önce taş atmalısın.'; else err = doDraw(t, s, b.from === 'left' ? 'left' : 'deck'); }
  else if (act === 'discard') { if (t.tphase !== 'discard') err = 'Önce taş çekmelisin.'; else err = doDiscard(t, s, String(b.code)); }
  else if (act === 'open') { if (!is101(t)) err = 'Bu masada el açma yok.'; else if (t.tphase !== 'discard') err = 'Önce taş çekmelisin.'; else err = open101(t, s); }
  else if (act === 'isle') { if (!is101(t)) err = 'Bu masada işleme yok.'; else if (t.tphase !== 'discard') err = 'Önce taş çekmelisin.'; else err = isle101(t, s, String(b.code), parseInt(b.meld, 10)); }
  else if (act === 'finish') { if (t.tphase !== 'discard') err = 'Önce taş çekmelisin.'; else err = doFinish(t, s, String(b.code)); }
  else err = 'Bilinmeyen işlem.';
  if (err) return json(res, 400, { error: err });
  push(t); schedule(t);
  return json(res, 200, { ok: true });
}
function leave(t, pid, resign, auto) { if (t.izin) delete t.izin[pid];
  const s = seatOf(t, pid);
  if (s < 0) { if (watcherOf(t, pid)) { delete t.watchers[pid]; for (const c of okClients) if (c.pid === pid && c.table === t.id) c.table = null; push(t); } return; }
  if (t.phase === 'lobby') {
    t.seats[s] = null;
    if (t.host === pid) { const h = t.seats.find((x) => x && !x.bot); if (h) t.host = h.pid; else { delete tables[t.id]; for (const c of okClients) if (c.table === t.id) c.table = null; pushLobby(); return; } }
  } else {
    const gone = t.seats[s].name;
    t.seats[s] = { pid: 'bot' + s, name: 'Robot (' + gone + ')', bot: true, back: auto ? pid : undefined, backName: gone }; /* bağlantısı koptuysa dönünce yerini geri alır */
    log(t, { t: resign ? 'resign' : 'left', s, name: gone });
    if (!t.seats.some((x) => x && !x.bot)) { clearTimeout(t.botTimer); clearTimeout(t.nextTimer); delete tables[t.id]; pushLobby(); return; }
    schedule(t);
  }
  for (const c of okClients) if (c.pid === pid && c.table === t.id) c.table = null;
  push(t); pushLobby();
}
function events(req, res, url) {
  const pid = url.searchParams.get('pid') || ''; const id = url.searchParams.get('table') || '';
  if (id && !tables[id]) { try { require('./hatalog.js').add({ oyun: 'okey', tur: 'masa_yok', mesaj: 'Oyuncu masasına dönemedi: masa yok (silinmiş ya da sunucu yeniden başlamış)', ad: pid.slice(0, 8), not: 'masa ' + id }, 'sunucu'); } catch (e) {} }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  { const t0 = tables[id]; if (t0 && pid && t0.phase !== 'lobby' && seatOf(t0, pid) < 0) { const k = t0.seats.findIndex((x) => x && x.bot && x.back === pid); if (k >= 0) { t0.seats[k] = { pid, name: t0.seats[k].backName || 'Oyuncu' }; log(t0, { t: 'sit', s: k, name: t0.seats[k].name, was: 'Robot' }); } } } /* geri dönen oyuncu robottan yerini alır */
  const c = { res, pid, table: tables[id] && (seatOf(tables[id], pid) >= 0 || watcherOf(tables[id], pid)) ? id : null, seq: 0 };
  okClients.add(c);
  if (c.table) { const t = tables[c.table]; c.seq = t.seq; send(c, 'table', { snap: snap(t, pid), events: [] }); push(t); }
  else send(c, 'lobby', lobbyList());
  req.on('close', () => { okClients.delete(c); const t = tables[c.table]; if (t && t.izin && t.izin[c.pid] && !online(c.pid)) { delete t.izin[c.pid]; AL.add('okey', '🔒 Oyuncu oyundan çıktı, el görme izni bitti'); } if (t) push(t); });
}
// masaya katılınca istemci yeni bir olay akışı açar (table parametresiyle)
setInterval(() => { for (const c of okClients) { try { c.res.write(': k\n\n'); } catch (e) {} } }, 20000);
// kimsenin bağlı olmadığı masalar 15 dk sonra kapanır (uygulamayı kapatıp giden oyuncuların masaları listede kalmasın)
setInterval(() => {
  const now = Date.now(); let gone = false;
  for (const t of Object.values(tables)) {
    const anyone = [...okClients].some((c) => c.table === t.id);
    if (anyone) { if (t.emptySince) { t.emptySince = 0; gone = true; } continue; }
    if (!t.emptySince) { t.emptySince = now; gone = true; continue; }
    if (now - t.emptySince > (t.phase === 'lobby' ? 2 : 15) * 60e3) { /* başlamamış masa 2 dk, oyun 15 dk */ clearTimeout(t.botTimer); clearTimeout(t.nextTimer); clearTimeout(t.diceTO); clearTimeout(t.goTimer); delete tables[t.id]; gone = true; }
  }
  if (gone) pushLobby();
}, 20000);
// bağlantısı kopan oyuncu (şarjı bitti, internet gitti) 60 sn içinde dönmezse yerine robot otursun; diğerleri oyuna devam etsin
setInterval(() => {
  const now = Date.now();
  for (const t of Object.values(tables)) {
    if (t.phase === 'lobby') continue; t.gone = t.gone || {};
    t.seats.forEach((x) => {
      if (!x || x.bot) return;
      const on = [...okClients].some((c) => c.table === t.id && c.pid === x.pid);
      if (on) { delete t.gone[x.pid]; return; }
      if (!t.gone[x.pid]) { t.gone[x.pid] = now; return; }
      if (now - t.gone[x.pid] > 120e3 && t.seats.some((y) => y && !y.bot && y.pid !== x.pid && [...okClients].some((c) => c.table === t.id && c.pid === y.pid))) { delete t.gone[x.pid]; leave(t, x.pid, false, true); }
    });
  }
}, 10000);
function adminAct(islem, id, k) {
  const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' };
  if (islem === 'kapat') { clearTimeout(t.botTimer); clearTimeout(t.nextTimer); delete tables[t.id]; for (const c of okClients) if (c.table === t.id) { send(c, 'kicked', { kapat: 1 }); c.table = null; } pushLobby(); return { ok: true }; }
  const x = t.seats[k]; if (!x || x.bot) return { error: 'Bu koltukta oyuncu yok.' };
  if (islem === 'at') {
    t.ban = t.ban || {}; t.ban[x.pid] = 1; if (t.izin) delete t.izin[x.pid];
    for (const c of okClients) if (c.pid === x.pid && c.table === t.id) send(c, 'kicked', {});
    leave(t, x.pid, false, false);
    if (tables[t.id] && t.seats[k] && t.seats[k].bot) { t.seats[k].name = BN.pick(1, t.seats.filter(Boolean).map((y) => y.name))[0]; push(t); }
    return { ok: true };
  }
  if (islem === 'izin') { t.izin = t.izin || {}; if (t.izin[x.pid] !== 'yes') t.izin[x.pid] = 'asked'; push(t); return { ok: true }; }
  if (islem === 'el') { if (!t.izin || t.izin[x.pid] !== 'yes' || !online(x.pid)) return { error: 'Oyuncu izin vermedi ya da oyunda değil.' }; const nm = (i) => (t.seats[i] ? t.seats[i].name : ''); const dk = t.disc ? t.disc[(k + 3) % 4] : [];
    return { ok: true, el: t.hands ? t.hands[k].filter(Boolean) : [], okey: t.okey, oyun: 'okey', sira: Number.isInteger(t.turn) && t.turn >= 0 ? nm(t.turn) : '', siraSende: t.turn === k,
      yerdeki: dk && dk.length ? dk[dk.length - 1] : null, deste: t.deck ? t.deck.length : 0, durum: t.phase === 'play' ? 'oyun' : t.phase }; }
  return { error: 'Bilinmeyen işlem.' };
}
function adminView(id) { const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' };
  return { ok: true, oyun: 'okey', tur: t.mode, durum: t.phase === 'lobby' ? 'bekliyor' : t.phase === 'play' ? 'oyun' : t.phase, el: t.hand || 1, gosterge: t.ind || null, okey: t.okey || null, deste: t.deck ? t.deck.length : 0,
    oyuncular: t.seats.map((x, i) => (x ? { ad: x.name, bot: !!x.bot, tas: t.hands ? t.hands[i].filter(Boolean).length : 0, puan: (t.scores || [])[i], yer: t.disc && t.disc[i] && t.disc[i].length ? t.disc[i][t.disc[i].length - 1] : null, sira: t.turn === i } : null)) }; }
function adminList() { return Object.values(tables).map((t) => ({ oyun: 'okey', id: t.id, tur: { klasik: 'Klasik', renkli: 'Renkli', '101': '101', '101k': '101 Katlamalı' }[t.mode] || t.mode, durum: t.phase === 'lobby' ? 'bekliyor' : t.phase === 'over' ? 'el bitti' : 'el ' + (t.hand || 1), acilis: t.created || null, son: t.touched || null,
  oyuncular: t.seats.map((x) => (x ? { ad: x.name, bot: !!x.bot, cevrimici: x.bot ? false : online(x.pid), izin: x.bot ? null : ((t.izin || {})[x.pid] || null) } : null)) })); }
/* ---- masa yedeği ve sunucu devri ----
   Render yeni sürümü açınca trafik yeni sunucuya geçer, eski sunucu 60 sn daha çalışır. Bu yüzden:
   - açık masalar her değişiklikten 2 sn sonra Upstash'e yazılır (aile-okey-yedek)
   - eski sunucu devredildiğini anlayınca (server.js lider anahtarı) botlarını durdurur, son hâli yazar, bağlantıları kapatır
   - yeni sunucu ilk 5 dakika kaydı tekrar tekrar okur; eski sunucudaki daha ileri hâli devralır */
const UPu = process.env.UPSTASH_REDIS_REST_URL, UPt = process.env.UPSTASH_REDIS_REST_TOKEN, cl = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const upOK = () => UPu && UPt && typeof fetch === 'function';
const upc = (cmd) => fetch(cl(UPu), { method: 'POST', headers: { Authorization: 'Bearer ' + cl(UPt), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json());
const YK = 'aile-okey-yedek';
const temizle = (t) => JSON.parse(JSON.stringify(t, (k, v) => (/TO$|Timer$/.test(k) || k === 'dt' || k === 'gone' || (v && typeof v === 'object' && v.constructor && v.constructor.name === 'Timeout') ? undefined : v)));
function yedekle() { if (!upOK() || (global.AO_DEVIR && global.AO_DEVIR.oldu && !global.AO_DEVIR.sonYazim)) return Promise.resolve();
  const keep = {}; for (const [id, t] of Object.entries(tables)) if (t.phase !== 'lobby' && t.seats.some((x) => x && !x.bot)) { try { keep[id] = temizle(t); } catch (e) {} }
  return upc(['SET', YK, JSON.stringify({ t: Date.now(), tables: keep }), 'EX', '7200']).catch(() => {}); }
let yT = null; function yedekSonra() { clearTimeout(yT); yT = setTimeout(yedekle, 2000); }
(global.AO_KAPANIS = global.AO_KAPANIS || []).push(yedekle);
function durdur(t) { ['botTimer', 'nextTimer', 'diceTO', 'goTimer'].forEach((k) => clearTimeout(t[k])); Object.values(t.dt || {}).forEach((x) => clearTimeout(x)); t.dt = {}; }
(global.AO_DEVREDENLER = global.AO_DEVREDENLER || []).push(() => { /* eski sunucu: dur, son hâli yaz, bağlantıları kapat (telefonlar yeni sunucuya bağlanır) */
  clearTimeout(yT); Object.values(tables).forEach(durdur); return yedekle().then(() => { for (const c of okClients) { try { c.res.end(); } catch (e) {} } okClients.clear(); }); });
function canlandir(t) {
  t.izin = {}; t.gone = {}; t.emptySince = 0; t.busyUntil = 0;
  if (t.phase === 'dice') { t.rolls = [null, null, null, null]; scheduleDice(t); }
  else if (t.phase === 'ready') { t.goTimer = setTimeout(() => { if (t.phase === 'ready') deal(t); }, 10000); }
  else if (t.phase === 'play') { t.turnAt = Date.now(); schedule(t); }
  else if (t.phase === 'over' && !(t.lastEnd && t.lastEnd.mac)) { t.nextTimer = setTimeout(() => nextHand(t), 25000); }
}
const BOOT = Date.now();
function geriAl() { if (global.AO_DEVIR && global.AO_DEVIR.oldu) return Promise.resolve(); /* devreden eski sunucu geri almaz */ if (!upOK()) return Promise.resolve(); return upc(['GET', YK]).then((r) => { try { const d = JSON.parse(r.result || 'null'); if (!d || Date.now() - d.t > 60 * 60e3) return;
  for (const [id, t] of Object.entries(d.tables || {})) { const yer = tables[id]; if (yer && (yer.seq || 0) >= (t.seq || 0)) continue; /* buradaki daha ileride ya da aynı */
    if (yer) durdur(yer); tables[id] = t; try { canlandir(t); } catch (e) {} push(t); } } catch (e) {} }).catch(() => {}); }
const hazir = geriAl();
const gTik = setInterval(() => { if (Date.now() - BOOT > 300e3) { clearInterval(gTik); return; } geriAl(); }, 3000); gTik.unref && gTik.unref();
/* ilk dakikalarda bilinmeyen masa sorulursa hemen "yok" deme: eski sunucunun son yazımını birkaç saniye bekle */
async function bekle(id) { if (!id || tables[id] || Date.now() - BOOT > 300e3) return; for (let i = 0; i < 8 && !tables[id]; i++) { await geriAl(); if (!tables[id]) await new Promise((r) => setTimeout(r, 1000)); } }
module.exports = { adminView, adminAct, adminList, api, events, tables, hazir, bekle };
