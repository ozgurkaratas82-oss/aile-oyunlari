// Aile Oyunları — Pis Yedili masaları (2, 3 ya da 4 kişi). Sunucu yetkili; boş koltuklara bilgisayar oturur.
// Pişti / Batak ile aynı düzen: olay akışı, bilgisayar, süre, kayıt (Upstash), yönetici, boş masa kapanması.
const Y = require('./yedilirules.js');
const crypto = require('crypto');
const RK = require('./ranks.js');
const STAT = require('./stats.js');
const NM = require('./names.js');
const AL = require('./adminlog.js');
const ADM = require('./admin.js');
const BN = require('./botnames.js');

const tables = {};
const ydClients = new Set();
const TURN_MS = 30000;
const FAST = process.env.YEDILI_FAST === '1';
const BOT_MS = FAST ? 5 : 900;
const modeN = (m) => ({ y2: 2, y3: 3, y4: 4 }[m] || 2);
const modeName = (m) => modeN(m) + ' kişi';
const step = (t, s, k) => (((s + t.dir * (k || 1)) % t.n) + t.n) % t.n;

function send(c, ev, data) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) {} }
function online(pid) { for (const c of ydClients) if (c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((x) => x && !x.bot && x.pid === pid); }
function phOf(pid) { return crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10); }
const top = (t) => t.pile[t.pile.length - 1];

function lobbyList() {
  return Object.values(tables).filter((t) => !t.botGame && !t.emptySince && t.seats.some((x) => x && !x.bot)).map((t) => ({
    id: t.id, mode: t.mode, phase: t.phase, target: t.target, n: t.n,
    host: (t.seats.find((x) => x && x.pid === t.host) || {}).name || '',
    seats: t.seats.map((x) => (x ? { name: x.name, bot: !!x.bot } : null)),
  }));
}
function snap(t, pid) {
  const me = seatOf(t, pid); const my = me >= 0 && t.hands ? t.hands[me] : [];
  const myTurn = t.phase === 'play' && t.turn === me;
  return {
    id: t.id, mode: t.mode, n: t.n, level: t.level || 'orta', target: t.target, phase: t.phase, host: t.host === pid, botGame: !!t.botGame, round: t.round, seq: t.seq,
    seats: t.seats.map((x) => (x ? { name: x.name, bot: !!x.bot, online: x.bot ? true : online(x.pid), ph: x.bot ? '' : phOf(x.pid), b: x.bot ? null : RK.badge(x.name, 'yedili') } : null)),
    mySeat: me, myHand: Y.sortHand(my),
    legal: myTurn ? (t.drew ? Y.legal(my, top(t), t.suit, t.pen).filter((c) => c === t.drew) : Y.legal(my, top(t), t.suit, t.pen)) : [],
    drew: myTurn ? t.drew || null : null,
    counts: t.hands ? t.hands.map((h) => h.length) : [],
    deckLeft: t.deck ? t.deck.length : 0, top: t.pile && t.pile.length ? top(t) : null, under: t.pile && t.pile.length > 1 ? t.pile[t.pile.length - 2] : null, pileN: t.pile ? t.pile.length : 0,
    suit: t.suit, pen: t.pen || 0, dir: t.dir, dealer: t.dealer, turn: t.turn, last: t.last || null,
    totals: t.totals, history: t.history,
    left: t.turnAt && t.phase === 'play' && t.turn >= 0 ? Math.max(0, t.turnAt + TURN_MS - Date.now()) : null,
    end: t.endInfo || null, acks: Object.keys(t.acks || {}).length,
    izin: (t.izin && t.izin[pid]) || null,
  };
}
function push(t) {
  t.seq = (t.seq || 0) + 1; t.touched = Date.now(); persist();
  for (const c of ydClients) { if (c.table === t.id) send(c, 'table', snap(t, c.pid)); else if (!c.table) send(c, 'lobby', lobbyList()); }
}
function pushLobby() { for (const c of ydClients) if (!c.table) send(c, 'lobby', lobbyList()); }

// ---- oyun akışı ----
function draw(t, s, k) { // destede kart yoksa yerdekiler (en üstteki hariç) karıştırılıp deste olur
  let got = 0;
  for (let i = 0; i < k; i++) {
    if (!t.deck.length) { const keep = t.pile.pop(); t.deck = Y.shuffle(t.pile, () => crypto.randomInt(1e9) / 1e9); t.pile = [keep]; if (!t.deck.length) break; }
    t.hands[s].push(t.deck.shift()); got++;
  }
  return got;
}
function deal(t) {
  t.deck = Y.shuffle(Y.deck(), () => crypto.randomInt(1e9) / 1e9);
  t.hands = Array.from({ length: t.n }, () => []);
  for (let k = 0; k < 7; k++) for (let s = 0; s < t.n; s++) t.hands[s].push(t.deck.shift());
  let i = t.deck.findIndex((c) => ![7, 8, 10, 11].includes(Y.rank(c))); // açılış kartı özel kart olmasın
  t.pile = [t.deck.splice(i, 1)[0]]; t.suit = Y.suit(t.pile[0]);
  t.dir = 1; t.pen = 0; t.drew = null; t.last = null; t.tek = {}; t.voids = {};
  t.endInfo = null; t.acks = {}; t.phase = 'play'; t.turn = step(t, t.dealer); t.turnAt = Date.now(); push(t); schedule(t);
}
function startGame(t) {
  t.izin = {};
  if (t.round) { const bs = t.seats.map((x, k) => k).filter((k) => t.seats[k] && t.seats[k].bot && !t.seats[k].back); const nm = BN.pick(bs.length, t.seats.filter((x) => x && !x.bot).map((x) => x.name)); bs.forEach((k, i) => { t.seats[k].name = nm[i]; }); }
  t.round = 1; t.totals = Array(t.n).fill(0); t.history = []; t.dealer = crypto.randomInt(t.n);
  deal(t);
}
function next(t, from, skip) { t.turn = step(t, from, skip ? 2 : 1); t.drew = null; t.turnAt = Date.now(); }
function doPlay(t, s, c, tek, ch) {
  if (t.phase !== 'play' || t.turn !== s) return 'Sıra sende değil.';
  const h = t.hands[s]; if (!h.includes(c)) return 'Bu kart elinde yok.';
  if (t.drew && c !== t.drew) return 'Çektiğin kartı oynayabilir ya da pas diyebilirsin.';
  if (!Y.legal(h, top(t), t.suit, t.pen).includes(c)) return t.pen ? '7 cezası var: ya 7 at ya da ' + t.pen + ' kart çek.' : 'Bu kart atılamaz: aynı renk, aynı sayı ya da Vale olmalı.';
  h.splice(h.indexOf(c), 1); t.pile.push(c);
  if (t.voids && t.voids[s]) t.voids[s] = t.voids[s].filter((x) => x !== Y.suit(c));
  const r = Y.rank(c); t.suit = r === 11 ? (Y.SUITS.includes(ch) ? ch : Y.bestSuit(h)) : Y.suit(c);
  t.last = { s, c, ev: r === 7 ? 'yedi' : r === 8 ? 'pas' : r === 10 ? 'yon' : r === 11 ? 'vale' : '' };
  if (!h.length) return endRound(t, s, c);
  if (h.length === 1) { if (tek) t.last.tek = true; else { draw(t, s, 2); t.last.tekCeza = true; } } // "Tek" demeyen 2 kart çeker
  if (r === 7) { t.pen += 3; next(t, s); }
  else if (r === 8) next(t, s, true);
  else if (r === 10) { if (t.n === 2) { t.turn = s; t.drew = null; t.turnAt = Date.now(); } else { t.dir = -t.dir; next(t, s); } }
  else next(t, s);
  return null;
}
function doDraw(t, s) {
  if (t.phase !== 'play' || t.turn !== s) return 'Sıra sende değil.';
  if (t.pen) { const k = t.pen; draw(t, s, k); t.pen = 0; t.last = { s, ev: 'cekti', n: k }; next(t, s); return null; }
  if (t.drew) return 'Bir kart çektin: oynayabilirsen oyna, yoksa pas de.';
  t.voids = t.voids || {}; t.voids[s] = Array.from(new Set((t.voids[s] || []).concat([t.suit]))); // bu renkte kartı yokmuş (herkes görür)
  draw(t, s, 1); const c = t.hands[s][t.hands[s].length - 1]; t.last = { s, ev: 'cekti', n: 1 };
  if (c && Y.legal([c], top(t), t.suit, 0).length) { t.drew = c; t.turnAt = Date.now(); } // çektiği kart uyuyorsa oynayabilir
  else next(t, s);
  return null;
}
function doPass(t, s) { if (t.phase !== 'play' || t.turn !== s || !t.drew) return 'Önce kart çekmelisin.'; t.last = { s, ev: 'gecti' }; next(t, s); return null; }
function endRound(t, w, lastCard) {
  const cift = Y.rank(lastCard) === 11; // Vale ile biten elde cezalar iki kat
  const delta = t.hands.map((h, s) => (s === w ? 0 : Y.handPts(h) * (cift ? 2 : 1)));
  delta.forEach((d, s) => { t.totals[s] += d; });
  t.history.push(delta);
  const over = t.totals.some((x) => x >= t.target);
  t.endInfo = { w, cift, delta, kalan: t.hands.map((h) => Y.sortHand(h)), totals: t.totals.slice(), over };
  t.phase = over ? 'over' : 'end'; t.turn = -1; t.turnAt = 0; t.acks = {}; t.drew = null;
  if (over) {
    const mn = Math.min(...t.totals); const bots = t.seats.filter((x) => x && x.bot).length;
    t.endInfo.winners = t.totals.map((x, s) => s).filter((s) => t.totals[s] === mn);
    t.seats.forEach((x, s) => { if (!x || x.bot) return; if (t.totals[s] === mn) RK.win(x.name, 'yedili', bots >= t.n - 1 ? ({ kolay: 5, orta: 10, zor: 15 }[t.level] || 10) : 20); else RK.lose(x.name, 'yedili'); });
  }
  push(t);
  clearTimeout(t.nextTO); if (!over) t.nextTO = setTimeout(() => nextRound(t), 25000); // oyun bitince sayaç yok: biri "Yeni Oyun" deyince başlar
  return null;
}
function nextRound(t) {
  if (tables[t.id] !== t) return; clearTimeout(t.nextTO);
  if (t.phase === 'over') { startGame(t); return; }
  if (t.phase !== 'end') return;
  t.round++; t.dealer = (t.dealer + 1) % t.n; deal(t);
}

// ---- bilgisayar ----
const YEREL = typeof window !== 'undefined';
function isAuto(t, s) { const x = t.seats[s]; if (!x || x.bot) return true; if (!online(x.pid)) return YEREL ? false : Date.now() - (t.turnAt || 0) > 8000; return Date.now() - (t.turnAt || 0) >= TURN_MS - 50; }
function schedule(t) {
  clearTimeout(t.botTimer);
  if (t.phase !== 'play' || t.turn < 0) return;
  const s = t.turn;
  if (!isAuto(t, s)) { const x = t.seats[s]; if (YEREL && !online(x.pid)) return; const wait = online(x.pid) ? (t.turnAt + TURN_MS - Date.now()) : (t.turnAt + 8000 - Date.now()); t.botTimer = setTimeout(() => schedule(t), Math.max(200, wait + 60)); return; }
  t.botTimer = setTimeout(() => { if (tables[t.id] !== t || t.turn !== s) return; botStep(t, s); push(t); schedule(t); }, t.seats[s] && t.seats[s].bot ? BOT_MS + (FAST ? 0 : Math.random() * 500) : 50);
}
function botStep(t, s) {
  const lv = (t.lv && t.lv[s]) || t.level || 'orta'; const h = t.hands[s];
  const others = t.hands.map((x, k) => (k === s ? 99 : x.length));
  const nv = lv === 'zor' ? ((t.voids || {})[step(t, s)] || []) : null;
  const st = { hand: t.drew ? [t.drew] : h, top: top(t), suit: t.suit, pen: t.pen, lv, nextCount: t.hands[step(t, s)].length, minOther: Math.min(...others), nextVoid: nv };
  const c = Y.botPlay(st);
  if (!c) { if (t.drew) return doPass(t, s); return doDraw(t, s); }
  const tek = h.length === 2 ? (lv === 'kolay' ? Math.random() < 0.7 : true) : false; // kolay bilgisayar bazen "Tek" demeyi unutur
  return doPlay(t, s, c, tek, Y.rank(c) === 11 ? Y.bestSuit(h.filter((x) => x !== c), nv) : null);
}

// ---- istekler ----
function api(act, b, res, json) {
  const pid = String(b.pid || ''); const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if ((act === 'create' || act === 'join') && !NM.ok(name, pid)) return json(res, 403, { error: NM.MSG });
  if (act === 'create' || act === 'join') { const e = ADM.engelli(name, pid); if (e) return json(res, 403, { error: ADM.ENGEL_MSG(e) }); }
  if (act === 'create') {
    const mode = ['y2', 'y3', 'y4'].includes(b.mode) ? b.mode : 'y4';
    for (const t of Object.values(tables)) { const s = seatOf(t, pid); if (s >= 0 && t.mode === mode) leave(t, pid); }
    const id = crypto.randomBytes(3).toString('hex'); const n = modeN(mode);
    const target = [51, 101, 151].includes(+b.target) ? +b.target : 101;
    const seats = Array(n).fill(null); seats[0] = { pid, name: NM.misafirAd(name) };
    const t = { id, host: pid, mode, n, target, level: ['kolay', 'orta', 'zor'].includes(b.level) ? b.level : 'orta', round: 0, seats, phase: 'wait', totals: Array(n).fill(0), history: [], pile: [], dir: 1, seq: 0, created: Date.now() };
    tables[id] = t; t.touched = Date.now(); if (b.bots) t.botGame = true; STAT.hit('yedili', b.bots ? 'bot' : 'online'); AL.add('yedili', (b.bots ? '🤖 ' : '🌐 ') + name + ' Pis Yedili (' + modeName(mode) + ') masası açtı' + (b.bots ? ' (bilgisayara karşı)' : ''));
    if (b.bots) { fillBots(t); startGame(t); }
    pushLobby(); return json(res, 200, { ok: true, id });
  }
  const t = tables[b.id]; if (!t) return json(res, 404, { error: 'Masa bulunamadı.' });
  if (act === 'status') { const mine = seatOf(t, pid) >= 0 || t.seats.some((x) => x && x.bot && x.back === pid); const me = seatOf(t, pid); return json(res, mine && t.phase !== 'over' ? 200 : 404, mine && t.phase !== 'over' ? { ok: true, level: t.level, mode: t.mode, round: t.round, target: t.target, mine: me >= 0 ? t.totals[me] : null } : { error: 'Masa yok.' }); }
  if (act === 'join') {
    if (t.ban && t.ban[pid]) return json(res, 403, { error: 'Yönetici seni bu masadan çıkardı.' });
    let s = seatOf(t, pid);
    if (s < 0) {
      if (t.phase === 'wait') s = t.seats.findIndex((x) => !x);
      else { s = t.seats.findIndex((x) => x && x.bot && x.back === pid); if (s < 0) s = t.seats.findIndex((x) => x && x.bot); }
      if (s < 0) return json(res, 400, { error: 'Masa dolu.' });
      t.seats[s] = { pid, name: NM.misafirAd(name, t.seats) }; AL.add('yedili', '👤 ' + name + ' Pis Yedili masasına katıldı');
    } else t.seats[s].name = name;
    push(t); pushLobby(); schedule(t); return json(res, 200, { ok: true, seat: s });
  }
  if (act === 'leave') { leave(t, pid); return json(res, 200, { ok: true }); }
  if (act === 'start') {
    if (t.host !== pid) return json(res, 403, { error: 'Oyunu masayı açan başlatır.' });
    if (t.phase !== 'wait') return json(res, 400, { error: 'Oyun zaten başladı.' });
    fillBots(t); startGame(t); pushLobby(); return json(res, 200, { ok: true });
  }
  const s = seatOf(t, pid); if (s < 0) return json(res, 403, { error: 'Bu masada oturmuyorsun.' });
  if (act === 'izin') { t.izin = t.izin || {}; AL.add('yedili', (b.v === 'yes' && t.izin[pid] ? '✅ ' + name + ' elini görmene izin verdi' : '⛔ ' + name + ' izin vermedi / izni kapattı')); if (b.v === 'yes' && t.izin[pid]) t.izin[pid] = 'yes'; else delete t.izin[pid]; push(t); return json(res, 200, { ok: true }); }
  if (act === 'next' && t.phase === 'over') { nextRound(t); return json(res, 200, { ok: true }); } // yeni oyunu herhangi biri başlatır
  if (act === 'next') { if (t.phase === 'end' || t.phase === 'over') { t.acks[pid] = 1; const humans = t.seats.filter((x) => x && !x.bot && online(x.pid)); if (humans.every((x) => t.acks[x.pid])) nextRound(t); else push(t); } return json(res, 200, { ok: true }); }
  let err = null;
  if (act === 'play') err = doPlay(t, s, String(b.c), !!b.tek, String(b.suit || ''));
  else if (act === 'draw') err = doDraw(t, s);
  else if (act === 'pass') err = doPass(t, s);
  else err = 'Bilinmeyen işlem.';
  if (err) return json(res, 400, { error: err });
  push(t); schedule(t); return json(res, 200, { ok: true });
}
function fillBots(t) { const empty = t.seats.map((x, k) => k).filter((s) => !t.seats[s]); const names = BN.pick(empty.length, t.seats.filter(Boolean).map((x) => x.name)); empty.forEach((s, i) => { t.seats[s] = { pid: 'bot' + s, name: names[i], bot: true }; }); }
function leave(t, pid) { if (t.izin) delete t.izin[pid];
  const s = seatOf(t, pid); if (s < 0) return;
  if (t.phase === 'wait') {
    t.seats[s] = null;
    if (t.host === pid) { const h = t.seats.find((x) => x && !x.bot); if (h) t.host = h.pid; else { kill(t); return; } }
  } else {
    const gone = t.seats[s].name;
    t.seats[s] = { pid: 'bot' + s, name: 'Robot (' + gone + ')', bot: true, back: pid, backName: gone };
    if (!t.seats.some((x) => x && !x.bot)) { kill(t); return; }
    if (t.host === pid) { const h = t.seats.find((x) => x && !x.bot); if (h) t.host = h.pid; }
    schedule(t);
  }
  for (const c of ydClients) if (c.pid === pid && c.table === t.id) c.table = null;
  push(t); pushLobby();
}
function kill(t) { setTimeout(persist, 0); clearTimeout(t.botTimer); clearTimeout(t.nextTO); delete tables[t.id]; for (const c of ydClients) if (c.table === t.id) { c.table = null; send(c, 'gone', {}); } pushLobby(); }
function events(req, res, url) {
  const pid = url.searchParams.get('pid') || ''; const id = url.searchParams.get('table') || '';
  if (id && !tables[id]) { try { require('./hatalog.js').add({ oyun: 'yedili', tur: 'masa_yok', mesaj: 'Oyuncu masasına dönemedi: masa yok (silinmiş ya da sunucu yeniden başlamış)', ad: pid.slice(0, 8), not: 'masa ' + id }, 'sunucu'); } catch (e) {} }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  const t0 = tables[id];
  if (t0 && pid && seatOf(t0, pid) < 0) { const k = t0.seats.findIndex((x) => x && x.bot && x.back === pid); if (k >= 0) t0.seats[k] = { pid, name: t0.seats[k].backName || 'Oyuncu' }; }
  const c = { res, pid, table: t0 && seatOf(t0, pid) >= 0 ? id : null };
  ydClients.add(c);
  if (c.table) { push(t0); schedule(t0); } else send(c, id && !t0 ? 'gone' : 'lobby', lobbyList());
  req.on('close', () => { ydClients.delete(c); const t = tables[c.table]; if (t && t.izin && t.izin[c.pid] && !online(c.pid)) { delete t.izin[c.pid]; AL.add('yedili', '🔒 Oyuncu oyundan çıktı, el görme izni bitti'); } if (t) { push(t); schedule(t); } });
}
if (!YEREL) setInterval(() => { for (const c of ydClients) { try { c.res.write(': k\n\n'); } catch (e) {} } }, 20000);
if (!YEREL) setInterval(() => {
  const now = Date.now();
  for (const t of Object.values(tables)) {
    if ([...ydClients].some((c) => c.table === t.id)) { if (t.emptySince) { t.emptySince = 0; pushLobby(); } continue; }
    if (!t.emptySince) { t.emptySince = now; if (!t.botGame) pushLobby(); continue; }
    if (t.botGame) { if (now - t.emptySince > 48 * 3600e3) kill(t); }
    else if (now - t.emptySince > (t.phase === 'wait' ? 2 : 15) * 60e3) kill(t);
  }
}, 20000);
function adminAct(islem, id, k) {
  const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' };
  if (islem === 'kapat') { kill(t); return { ok: true }; }
  const x = t.seats[k]; if (!x || x.bot) return { error: 'Bu koltukta oyuncu yok.' };
  if (islem === 'at') {
    t.ban = t.ban || {}; t.ban[x.pid] = 1; if (t.izin) delete t.izin[x.pid];
    for (const c of ydClients) if (c.pid === x.pid && c.table === t.id) { send(c, 'kicked', {}); c.table = null; }
    if (t.phase === 'wait') t.seats[k] = null; else t.seats[k] = { pid: 'bot' + k, name: BN.pick(1, t.seats.filter(Boolean).map((y) => y.name))[0], bot: true };
    if (t.host === x.pid) { const h = t.seats.find((y) => y && !y.bot); if (h) t.host = h.pid; }
    if (!t.seats.some((y) => y && !y.bot)) { kill(t); return { ok: true }; }
    push(t); pushLobby(); schedule(t); return { ok: true };
  }
  if (islem === 'izin') { t.izin = t.izin || {}; if (t.izin[x.pid] !== 'yes') t.izin[x.pid] = 'asked'; push(t); return { ok: true, durum: t.izin[x.pid] }; }
  if (islem === 'el') { if (!t.izin || t.izin[x.pid] !== 'yes' || !online(x.pid)) return { error: 'Oyuncu izin vermedi ya da oyunda değil.' }; const nm = (i) => (t.seats[i] ? t.seats[i].name : '');
    return { ok: true, el: t.hands ? Y.sortHand(t.hands[k]) : [], oyun: 'yedili', ust: t.pile && t.pile.length ? top(t) : null, renk: t.suit, ceza: t.pen || 0, sira: t.turn >= 0 ? nm(t.turn) : '', siraSende: t.turn === k, durum: t.phase === 'play' ? 'oyun' : t.phase === 'end' ? 'el bitti' : t.phase }; }
  return { error: 'Bilinmeyen işlem.' };
}
function adminView(id) { const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' };
  return { ok: true, oyun: 'yedili', tur: 'Pis Yedili ' + modeName(t.mode), durum: t.phase === 'wait' ? 'bekliyor' : t.phase === 'play' ? 'oyun' : t.phase === 'end' ? 'el bitti' : t.phase, round: t.round, hedef: t.target, deste: t.deck ? t.deck.length : 0, ust: t.pile && t.pile.length ? top(t) : null, renk: t.suit, ceza: t.pen || 0,
    oyuncular: t.seats.map((x, i) => (x ? { ad: x.name, bot: !!x.bot, kart: t.hands ? t.hands[i].length : 0, toplam: (t.totals || [])[i] || 0, sira: t.turn === i } : null)) }; }
function adminList() { return Object.values(tables).map((t) => ({ oyun: 'yedili', id: t.id, tur: 'Pis Yedili ' + modeName(t.mode) + ' · ' + ({ kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }[t.level] || 'Orta'), durum: t.phase === 'wait' ? 'bekliyor' : t.phase === 'over' ? 'bitti' : 'el ' + t.round + ' · ' + t.target + '\'e', acilis: t.created || null, son: t.touched || null,
  oyuncular: t.seats.map((x) => (x ? { ad: x.name, bot: !!x.bot, cevrimici: x.bot ? false : online(x.pid), izin: x.bot ? null : ((t.izin || {})[x.pid] || null) } : null)) })); }

// ---- yarım oyunlar sunucu uyuyup uyansa da kaybolmasın ----
const UP = !YEREL && process.env.UPSTASH_REDIS_REST_URL, UPT = !YEREL && process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const useUp = () => UP && UPT && typeof fetch === 'function';
function upc(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
let pT = null, loaded = !useUp();
function kaydetSimdi() { if (global.AO_DEVIR && global.AO_DEVIR.oldu && !global.AO_DEVIR.sonYazim) return Promise.resolve(); /* devredilen eski sunucu yeni sunucunun kaydını ezmesin */
  const keep = {}; for (const [id, t] of Object.entries(tables)) if (t.seats.some((x) => x && !x.bot) || t.seats.some((x) => x && x.back)) keep[id] = JSON.parse(JSON.stringify(t, (k, v) => (/TO$|Timer$/.test(k) ? undefined : v)));
  return useUp() ? upc(['SET', 'aile-yedili', JSON.stringify(keep)]).catch(() => {}) : Promise.resolve();
}
function persist() { if (!loaded || YEREL) return; clearTimeout(pT); pT = setTimeout(kaydetSimdi, 5000); }
(global.AO_KAPANIS = global.AO_KAPANIS || []).push(() => (loaded ? kaydetSimdi() : Promise.resolve()));
(global.AO_DEVREDENLER = global.AO_DEVREDENLER || []).push(() => { clearTimeout(pT); Object.values(tables).forEach((t) => { clearTimeout(t.botTimer); clearTimeout(t.nextTO); }); return (loaded ? kaydetSimdi() : Promise.resolve()).then(() => { for (const c of ydClients) { try { c.res.end(); } catch (e) {} } ydClients.clear(); }); }); /* eski sunucu: dur, yaz, bağlantıları kapat */ /* yayın/yeniden başlatmada son durum hemen yazılsın */
function revive(t) { t.izin = {}; if (t.phase === 'end') t.nextTO = setTimeout(() => nextRound(t), 25000); if (t.turnAt) t.turnAt = Date.now(); schedule(t); }
const hazir = !useUp() ? Promise.resolve() : upc(['GET', 'aile-yedili']).then((r) => {
  try { const d = JSON.parse(r.result || '{}'); for (const [id, t] of Object.entries(d)) { if (tables[id] || Date.now() - (t.touched || 0) > 48 * 3600e3) continue; tables[id] = t; revive(t); } } catch (e) {}
}).catch(() => {}).then(() => { loaded = true; });
if (!useUp()) loaded = true;

/* Render yeni sürümü eskisi kapanmadan açabilir: ilk 5 dakika kayıt tekrar okunur; eski sunucunun son hâli daha ilerideyse devralınır */
const BOOT = Date.now();
function geriAl() { if (global.AO_DEVIR && global.AO_DEVIR.oldu) return Promise.resolve(); /* devreden eski sunucu geri almaz */ if (!useUp()) return Promise.resolve(); return upc(['GET', 'aile-yedili']).then((r) => { try { const d = JSON.parse(r.result || '{}');
  for (const [id, t] of Object.entries(d)) { const yer = tables[id]; if (Date.now() - (t.touched || 0) > 48 * 3600e3) continue; if (yer && (yer.seq || 0) >= (t.seq || 0)) continue;
    if (yer) { clearTimeout(yer.botTimer); clearTimeout(yer.nextTO); } tables[id] = t; try { revive(t); push(t); } catch (e) {} } } catch (e) {} }).catch(() => {}); }
const gTik = setInterval(() => { if (Date.now() - BOOT > 300e3) { clearInterval(gTik); return; } geriAl(); }, 3000); gTik.unref && gTik.unref();
async function bekle(id) { if (!id || tables[id] || Date.now() - BOOT > 300e3) return; for (let i = 0; i < 8 && !tables[id]; i++) { await geriAl(); if (!tables[id]) await new Promise((r) => setTimeout(r, 1000)); } }
module.exports = { bekle, hazir, adminView, adminAct, adminList, api, events, tables, _t: { doPlay, doDraw, doPass, botStep, startGame, fillBots, nextRound, endRound, schedule, revive } };
