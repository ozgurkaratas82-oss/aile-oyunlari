// Aile Oyunları — Batak masaları (Koz Maça ve İhaleli). Sunucu yetkili; boş koltuklara bilgisayar oturur.
const B = require('./batakrules.js');
const crypto = require('crypto');
const RK = require('./ranks.js');
const STAT = require('./stats.js');
const NM = require('./names.js');
const AL = require('./adminlog.js');
const ADM = require('./admin.js');

const tables = {};             // id -> masa
const bkClients = new Set();   // { res, pid, table }
const BN = require('./botnames.js');
const nxt = (s) => (s + 1) % 4; // sıra: saat yönünün tersi (ekranda sağdaki oyuncu sıradaki)
const TURN_MS = 40000;          // çevrimiçi oyuncu 40 sn oynamazsa bilgisayar onun yerine en uygun kartı atar
const FAST = process.env.BATAK_FAST === '1';
const BOT_MS = FAST ? 5 : 900;

function send(c, ev, data) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) {} }
function online(pid) { for (const c of bkClients) if (c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((x) => x && !x.bot && x.pid === pid); }
function phOf(pid) { return crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10); }
const modeName = (m) => (m === 'ihale' ? 'İhaleli' : 'Koz Maça');

function lobbyList() {
  return Object.values(tables).filter((t) => !t.botGame && !t.emptySince && t.seats.some((x) => x && !x.bot)).map((t) => ({ // bilgisayara karşı oyunlar listede görünmez
    id: t.id, mode: t.mode, phase: t.phase, round: t.round, rounds: t.rounds,
    host: (t.seats.find((x) => x && x.pid === t.host) || {}).name || '',
    seats: t.seats.map((x) => (x ? { name: x.name, bot: !!x.bot } : null)),
  }));
}
function snap(t, pid) {
  const me = seatOf(t, pid);
  return {
    id: t.id, mode: t.mode, level: t.level || 'orta', phase: t.phase, host: t.host === pid, botGame: !!t.botGame, round: t.round, rounds: t.rounds, seq: t.seq,
    seats: t.seats.map((x) => (x ? { name: x.name, bot: !!x.bot, online: x.bot ? true : online(x.pid), ph: x.bot ? '' : phOf(x.pid), b: x.bot ? null : RK.badge(x.name, 'batak') } : null)),
    mySeat: me,
    myHand: me >= 0 && t.hands ? B.sortHand(t.hands[me], t.trump) : [],
    legal: me >= 0 && t.phase === 'play' && t.turn === me ? B.legal(t.hands[me], t.trick, t.trump, t.broken) : [],
    counts: t.hands ? t.hands.map((h) => h.length) : [0, 0, 0, 0],
    dealer: t.dealer, turn: t.turn, trump: t.trump, broken: !!t.broken,
    bids: t.bids, passed: t.passed, bidder: t.bidder, bid: t.bid, minBid: t.minBid || 5,
    trick: t.trick, last: t.last, taken: t.taken, totals: t.totals, history: t.history,
    left: t.turnAt && t.phase !== 'wait' && t.phase !== 'end' && t.phase !== 'over' ? Math.max(0, t.turnAt + TURN_MS - Date.now()) : null,
    end: t.endInfo || null, acks: Object.keys(t.acks || {}).length,
    izin: (t.izin && t.izin[pid]) || null,
  };
}
function push(t) {
  t.seq = (t.seq || 0) + 1; t.touched = Date.now(); persist();
  for (const c of bkClients) { if (c.table === t.id) send(c, 'table', snap(t, c.pid)); else if (!c.table) send(c, 'lobby', lobbyList()); }
}
function pushLobby() { for (const c of bkClients) if (!c.table) send(c, 'lobby', lobbyList()); }

// ---- oyun akışı ----
function deal(t) {
  const d = B.shuffle(B.deck(), () => crypto.randomInt(1e9) / 1e9);
  t.hands = [0, 1, 2, 3].map((i) => d.slice(i * 13, i * 13 + 13));
  t.trick = []; t.last = null; t.taken = [0, 0, 0, 0]; t.broken = false; t.played = []; t.voids = [[], [], [], []];
  t.bids = [null, null, null, null]; t.passed = [false, false, false, false]; t.bidder = null; t.bid = 0; t.endInfo = null; t.acks = {};
  if (t.mode === 'koz') { t.trump = 'S'; t.phase = 'bid'; t.turn = nxt(t.dealer); }
  else { t.trump = null; t.phase = 'bid'; t.turn = nxt(t.dealer); t.minBid = 5; }
  t.turnAt = Date.now(); push(t); schedule(t);
}
function startGame(t) {
  t.izin = {}; // her yeni oyunda izin baştan sorulur
  if (t.round) { const bs = [0, 1, 2, 3].filter((k) => t.seats[k] && t.seats[k].bot && !t.seats[k].back); const nm = BN.pick(bs.length, t.seats.filter((x) => x && !x.bot).map((x) => x.name)); bs.forEach((k, i) => { t.seats[k].name = nm[i]; }); }
  t.round = 1; t.totals = [0, 0, 0, 0]; t.history = []; t.dealer = crypto.randomInt(4);
  deal(t);
}
// Koz Maça: herkes sırayla söz söyler (1..13)
// İhaleli: en az 5; pas diyen ihaleden çıkar; tek kişi kalınca ihale onundur; herkes pas derse ihale 4 ile dağıtana kalır
function doBid(t, s, v) {
  if (t.phase !== 'bid' || t.turn !== s) return 'Sıra sende değil.';
  if (t.mode === 'koz') {
    v = parseInt(v, 10); if (!(v >= 1 && v <= 13)) return 'Söz 1 ile 13 arasında olmalı.';
    t.bids[s] = v;
    if (t.bids.every((x) => x != null)) { t.phase = 'play'; t.turn = nxt(t.dealer); }
    else t.turn = nxt(s);
    t.turnAt = Date.now(); return null;
  }
  const cur = Math.max(0, ...t.bids.map((x) => x || 0));
  if (v === 'pas' || v === 0 || v === '0') { t.passed[s] = true; }
  else { v = parseInt(v, 10); const min = Math.max(5, cur + 1); if (!(v >= min && v <= 13)) return `İhale en az ${min} olmalı.`; t.bids[s] = v; }
  const act = [0, 1, 2, 3].filter((i) => !t.passed[i]);
  const hi = Math.max(0, ...t.bids.map((x) => x || 0));
  if (act.length === 0) { // herkes pas dedi → dağıtana 4
    t.bidder = t.dealer; t.bid = 4; t.bids = [null, null, null, null]; t.bids[t.dealer] = 4; t.phase = 'trump'; t.turn = t.dealer;
  } else if (act.length === 1 && (hi > 0 || t.passed.filter(Boolean).length === 3)) {
    const w = act[0];
    if (hi === 0) { // üç kişi pas dedi, sonuncu henüz söylemedi → sıra onda (en az 5 ya da pas)
      t.turn = w; t.turnAt = Date.now(); return null;
    }
    t.bidder = t.bids.findIndex((x) => x === hi); t.bid = hi; t.phase = 'trump'; t.turn = t.bidder;
  } else {
    let n = nxt(s); while (t.passed[n]) n = nxt(n); t.turn = n;
  }
  t.turnAt = Date.now(); return null;
}
function doTrump(t, s, k) {
  if (t.phase !== 'trump' || t.turn !== s) return 'Kozu ihaleyi alan seçer.';
  if (!B.SUITS.includes(k)) return 'Geçersiz koz.';
  t.trump = k; t.phase = 'play'; t.turn = t.bidder; t.turnAt = Date.now(); return null;
}
function doPlay(t, s, c) {
  if (t.phase !== 'play' || t.turn !== s) return 'Sıra sende değil.';
  if (t.trick.length === 4) return 'Bekle…';
  const h = t.hands[s]; if (!h.includes(c)) return 'Bu kart elinde yok.';
  const L = B.legal(h, t.trick, t.trump, t.broken);
  if (!L.includes(c)) return ruleMsg(t, h, c);
  h.splice(h.indexOf(c), 1); t.played.push(c);
  if (t.trick.length && B.suit(c) !== B.suit(t.trick[0].c)) { t.voids = t.voids || [[], [], [], []]; if (!t.voids[s].includes(B.suit(t.trick[0].c))) t.voids[s].push(B.suit(t.trick[0].c)); if (B.suit(c) !== t.trump && t.trump && !t.voids[s].includes(t.trump)) t.voids[s].push(t.trump); }
  if (B.suit(c) === t.trump && t.trick.length && B.suit(t.trick[0].c) !== t.trump) t.broken = true;
  if (B.suit(c) === t.trump && !t.trick.length) t.broken = true;
  t.trick.push({ s, c });
  if (t.trick.length < 4) { t.turn = nxt(s); t.turnAt = Date.now(); return null; }
  // el bitti: kazanan alır, biraz bekleyip masayı topla
  const w = B.winning(t.trick, t.trump).s; t.taken[w]++; t.turn = -1; t.trickWin = w;
  clearTimeout(t.collectTO);
  t.collectTO = setTimeout(() => { if (tables[t.id] !== t) return; t.last = { cards: t.trick, w }; t.trick = []; t.turn = w; t.turnAt = Date.now();
    if (!t.hands[0].length) endRound(t); else { push(t); schedule(t); } }, FAST ? 5 : 1300);
  return null;
}
function ruleMsg(t, h, c) {
  if (!t.trick.length) return 'Koz kırılmadan kozla açılmaz.';
  const led = B.suit(t.trick[0].c);
  if (B.suit(c) !== led && h.some((x) => B.suit(x) === led)) return 'Yerdeki renge uymalısın.';
  if (B.suit(c) !== t.trump && h.some((x) => B.suit(x) === t.trump) && !h.some((x) => B.suit(x) === led)) return 'Rengin yok: koz atmalısın.';
  return 'Büyüğün varsa büyüğünü atmalısın.';
}
function endRound(t) {
  const delta = [0, 1, 2, 3].map((s) => (t.mode === 'koz' ? B.scoreKoz(t.bids[s], t.taken[s]) : B.scoreIhale(s === t.bidder, t.bid, t.taken[s])));
  delta.forEach((d, s) => { t.totals[s] += d; });
  t.history.push({ bids: t.bids.slice(), taken: t.taken.slice(), delta, bidder: t.bidder, bid: t.bid, trump: t.trump });
  const over = t.round >= t.rounds;
  t.endInfo = { delta, taken: t.taken.slice(), bids: t.bids.slice(), bidder: t.bidder, bid: t.bid, totals: t.totals.slice(), over };
  t.phase = over ? 'over' : 'end'; t.turn = -1; t.turnAt = 0; t.acks = {};
  if (over) {
    const mx = Math.max(...t.totals); const bots = t.seats.filter((x) => x && x.bot).length;
    t.seats.forEach((x, s) => { if (!x || x.bot) return; if (t.totals[s] === mx) RK.win(x.name, 'batak', bots >= 3 ? ({ kolay: 5, orta: 10, zor: 15 }[t.level] || 10) : 20); else RK.lose(x.name, 'batak'); });
    t.endInfo.winners = [0, 1, 2, 3].filter((s) => t.totals[s] === mx);
  }
  push(t);
  clearTimeout(t.nextTO); if (!over) t.nextTO = setTimeout(() => nextRound(t), 20000); // oyun bitince sayaç yok: biri "Yeni Oyun" deyince başlar
}
function nextRound(t) {
  if (tables[t.id] !== t) return; clearTimeout(t.nextTO);
  if (t.phase === 'over') { startGame(t); return; }
  if (t.phase !== 'end') return;
  t.round++; t.dealer = nxt(t.dealer); deal(t);
}

// ---- bilgisayar ----
const YEREL = typeof window !== 'undefined'; // telefonda çalışan (internetsiz) masa: oyuncu yokken oyun bekler, onun yerine oynanmaz
function isAuto(t, s) { const x = t.seats[s]; if (!x || x.bot) return true; if (!online(x.pid)) return YEREL ? false : Date.now() - (t.turnAt || 0) > 8000; return Date.now() - (t.turnAt || 0) >= TURN_MS - 50; }
function schedule(t) {
  clearTimeout(t.botTimer);
  if (!['bid', 'trump', 'play'].includes(t.phase) || t.turn < 0 || t.trick.length === 4) return;
  const s = t.turn;
  if (!isAuto(t, s)) { const x = t.seats[s]; if (YEREL && !online(x.pid)) return; const wait = online(x.pid) ? (t.turnAt + TURN_MS - Date.now()) : (t.turnAt + 8000 - Date.now()); t.botTimer = setTimeout(() => schedule(t), Math.max(200, wait + 60)); return; }
  t.botTimer = setTimeout(() => { if (tables[t.id] !== t || t.turn !== s) return; botStep(t, s); push(t); schedule(t); }, t.seats[s] && t.seats[s].bot ? BOT_MS + (FAST ? 0 : Math.random() * 500) : 50);
}
const lvOf = (t, s) => (t.lv && t.lv[s]) || t.level || 'orta'; // (t.lv yalnız testlerde koltuk koltuk seviye için)
function botStep(t, s) {
  const h = t.hands[s], lv = lvOf(t, s), jitter = lv === 'kolay' ? Math.round((Math.random() - 0.5) * 2.4) : 0;
  if (t.phase === 'bid') {
    if (t.mode === 'koz') { const e = B.estimate(h, 'S'); let v = lv === 'zor' ? Math.round(e - 0.35) : B.botSoz(h) + jitter; return doBid(t, s, Math.max(1, Math.min(13, v))); }
    let mx = B.botIhaleMax(h); if (lv === 'kolay' && mx) mx = Math.max(5, mx + jitter); if (lv === 'zor') { const bt = B.bestTrump(h); mx = Math.floor(bt.v + 0.15); if (mx < 5) mx = 0; }
    const cur = Math.max(0, ...t.bids.map((x) => x || 0)); const min = Math.max(5, cur + 1);
    if (mx >= min) return doBid(t, s, min);
    return doBid(t, s, 'pas');
  }
  if (t.phase === 'trump') return doTrump(t, s, B.bestTrump(h).s);
  if (t.phase === 'play') {
    const need = t.mode === 'koz' ? (lv === 'zor' ? true : t.taken[s] < t.bids[s]) : (s === t.bidder ? t.taken[s] < t.bid : true);
    const st = { hand: h, trick: t.trick, trump: t.trump, broken: t.broken, played: t.played, wantMore: need, bidder: t.mode === 'ihale' ? t.bidder : null, me: s };
    let c;
    if (lv === 'kolay') c = B.botPlayKolay(st);
    else if (lv === 'zor') { st.voids = (t.voids || [[], [], [], []]).map((v) => new Set(v)); st.after = []; for (let k = 1; k < 4 - t.trick.length; k++) st.after.push((s + k) % 4); c = B.botPlayZor(st); }
    else c = B.botPlay(st);
    return doPlay(t, s, c);
  }
}

// ---- istekler ----
function api(act, b, res, json) {
  const pid = String(b.pid || ''); const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if ((act === 'create' || act === 'join') && !NM.ok(name, pid)) return json(res, 403, { error: NM.MSG });
  if (act === 'create' || act === 'join') { const e = ADM.engelli(name, pid); if (e) return json(res, 403, { error: ADM.ENGEL_MSG(e) }); }
  if (act === 'create') {
    const mode0 = b.mode === 'ihale' ? 'ihale' : 'koz';
    for (const t of Object.values(tables)) { const s = seatOf(t, pid); if (s >= 0 && t.mode === mode0) leave(t, pid); } // diğer türdeki yarım oyuna dokunma: her türün Devam Et'i ayrı
    const id = crypto.randomBytes(3).toString('hex');
    const rounds = [5, 7, 9, 11].includes(+b.rounds) ? +b.rounds : 11;
    const t = { id, host: pid, mode: b.mode === 'ihale' ? 'ihale' : 'koz', level: ['kolay', 'orta', 'zor'].includes(b.level) ? b.level : 'orta', rounds, round: 0, seats: [{ pid, name: NM.misafirAd(name) }, null, null, null], phase: 'wait', totals: [0, 0, 0, 0], history: [], trick: [], seq: 0, created: Date.now() };
    tables[id] = t; t.created = Date.now(); t.touched = Date.now(); if (b.bots) t.botGame = true; STAT.hit('batak', b.bots ? 'bot' : 'online'); AL.add('batak', (b.bots ? '🤖 ' : '🌐 ') + name + ' ' + (t.mode === 'ihale' ? 'İhaleli' : 'Koz Maça') + ' masası açtı' + (b.bots ? ' (bilgisayara karşı)' : ''));
    if (b.bots) { fillBots(t); startGame(t); }
    pushLobby(); return json(res, 200, { ok: true, id });
  }
  const t = tables[b.id]; if (!t) return json(res, 404, { error: 'Masa bulunamadı.' });
  if (act === 'status') { const mine = seatOf(t, pid) >= 0 || t.seats.some((x) => x && x.bot && x.back === pid); return json(res, mine && t.phase !== 'over' ? 200 : 404, mine && t.phase !== 'over' ? { ok: true, level: t.level, mode: t.mode, round: t.round, rounds: t.rounds } : { error: 'Masa yok.' }); }
  if (act === 'join') {
    if (t.ban && t.ban[pid]) return json(res, 403, { error: 'Yönetici seni bu masadan çıkardı.' });
    let s = seatOf(t, pid);
    if (s < 0) {
      if (t.phase === 'wait') s = t.seats.findIndex((x) => !x);
      else { s = t.seats.findIndex((x) => x && x.bot && x.back === pid); if (s < 0) s = t.seats.findIndex((x) => x && x.bot); }
      if (s < 0) return json(res, 400, { error: 'Masa dolu.' });
      t.seats[s] = { pid, name: NM.misafirAd(name, t.seats) }; AL.add('batak', '👤 ' + name + ' Batak masasına katıldı');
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
  if (act === 'izin') { t.izin = t.izin || {}; AL.add('batak', (b.v === 'yes' && t.izin[pid] ? '✅ ' + name + ' elini görmene izin verdi' : '⛔ ' + name + ' izin vermedi / izni kapattı')); if (b.v === 'yes' && t.izin[pid]) t.izin[pid] = 'yes'; else delete t.izin[pid]; push(t); return json(res, 200, { ok: true }); }
  if (act === 'next' && t.phase === 'over') { nextRound(t); return json(res, 200, { ok: true }); } // yeni oyunu herhangi biri başlatır
  if (act === 'next') { if (t.phase === 'end' || t.phase === 'over') { t.acks[pid] = 1; const humans = t.seats.filter((x) => x && !x.bot && online(x.pid)); if (humans.every((x) => t.acks[x.pid])) nextRound(t); else push(t); } return json(res, 200, { ok: true }); }
  let err = null;
  if (act === 'bid') err = doBid(t, s, b.v);
  else if (act === 'trump') err = doTrump(t, s, String(b.k));
  else if (act === 'play') err = doPlay(t, s, String(b.c));
  else err = 'Bilinmeyen işlem.';
  if (err) return json(res, 400, { error: err });
  push(t); schedule(t); return json(res, 200, { ok: true });
}
function fillBots(t) { const empty = [0, 1, 2, 3].filter((s) => !t.seats[s]); const names = BN.pick(empty.length, t.seats.filter(Boolean).map((x) => x.name)); empty.forEach((s, i) => { t.seats[s] = { pid: 'bot' + s, name: names[i], bot: true }; }); }
function leave(t, pid, auto) { if (t.izin) delete t.izin[pid];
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
  for (const c of bkClients) if (c.pid === pid && c.table === t.id) c.table = null;
  push(t); pushLobby();
}
function kill(t) { setTimeout(persist, 0); clearTimeout(t.botTimer); clearTimeout(t.nextTO); clearTimeout(t.collectTO); delete tables[t.id]; for (const c of bkClients) if (c.table === t.id) { c.table = null; send(c, 'gone', {}); } pushLobby(); }
function events(req, res, url) {
  const pid = url.searchParams.get('pid') || ''; const id = url.searchParams.get('table') || '';
  if (id && !tables[id]) { try { require('./hatalog.js').add({ oyun: 'batak', tur: 'masa_yok', mesaj: 'Oyuncu masasına dönemedi: masa yok (silinmiş ya da sunucu yeniden başlamış)', ad: pid.slice(0, 8), not: 'masa ' + id }, 'sunucu'); } catch (e) {} }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  const t0 = tables[id];
  if (t0 && pid && seatOf(t0, pid) < 0) { const k = t0.seats.findIndex((x) => x && x.bot && x.back === pid); if (k >= 0) t0.seats[k] = { pid, name: t0.seats[k].backName || 'Oyuncu' }; }
  const c = { res, pid, table: t0 && seatOf(t0, pid) >= 0 ? id : null };
  bkClients.add(c);
  if (c.table) { push(t0); schedule(t0); } else send(c, id && !t0 ? 'gone' : 'lobby', lobbyList());
  req.on('close', () => { bkClients.delete(c); const t = tables[c.table]; if (t && t.izin && t.izin[c.pid] && !online(c.pid)) { delete t.izin[c.pid]; AL.add('batak', '🔒 Oyuncu oyundan çıktı, el görme izni bitti'); } if (t) { push(t); schedule(t); } });
}
setInterval(() => { for (const c of bkClients) { try { c.res.write(': k\n\n'); } catch (e) {} } }, 20000);
// kimsenin bağlı olmadığı masalar 20 dk sonra kapanır
setInterval(() => {
  const now = Date.now();
  for (const t of Object.values(tables)) {
    if ([...bkClients].some((c) => c.table === t.id)) { if (t.emptySince) { t.emptySince = 0; pushLobby(); } continue; }
    if (!t.emptySince) { t.emptySince = now; if (!t.botGame) pushLobby(); continue; }
    if (t.botGame) { if (now - t.emptySince > 48 * 3600e3) kill(t); } // bilgisayara karşı yarım oyun 2 gün saklanır (Devam Et)
    else if (now - t.emptySince > (t.phase === 'wait' ? 2 : 15) * 60e3) kill(t); // online masa: başında kimse yoksa bekleyen 2 dk, oyun 15 dk sonra kapanır
  }
}, 20000);
function adminAct(islem, id, k) {
  const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' };
  if (islem === 'kapat') { kill(t); return { ok: true }; }
  const x = t.seats[k]; if (!x || x.bot) return { error: 'Bu koltukta oyuncu yok.' };
  if (islem === 'at') {
    t.ban = t.ban || {}; t.ban[x.pid] = 1; if (t.izin) delete t.izin[x.pid];
    for (const c of bkClients) if (c.pid === x.pid && c.table === t.id) { send(c, 'kicked', {}); c.table = null; }
    if (t.phase === 'wait') t.seats[k] = null; else t.seats[k] = { pid: 'bot' + k, name: BN.pick(1, t.seats.filter(Boolean).map((y) => y.name))[0], bot: true };
    if (t.host === x.pid) { const h = t.seats.find((y) => y && !y.bot); if (h) t.host = h.pid; }
    if (!t.seats.some((y) => y && !y.bot)) { kill(t); return { ok: true }; }
    push(t); pushLobby(); schedule(t); return { ok: true };
  }
  if (islem === 'izin') { t.izin = t.izin || {}; if (t.izin[x.pid] !== 'yes') t.izin[x.pid] = 'asked'; push(t); return { ok: true, durum: t.izin[x.pid] }; }
  if (islem === 'el') { if (!t.izin || t.izin[x.pid] !== 'yes' || !online(x.pid)) return { error: 'Oyuncu izin vermedi ya da oyunda değil.' }; const nm = (i) => (t.seats[i] ? t.seats[i].name : '');
    return { ok: true, el: t.hands ? B.sortHand(t.hands[k], t.trump) : [], koz: t.trump, oyun: 'batak',
      masa: (t.trick || []).map((x) => ({ ad: nm(x.s), c: x.c })), soz: t.mode === 'koz' ? t.bids && t.bids[k] : (t.bidder === k ? t.bid : null), ihaleci: t.mode === 'ihale' && t.bidder != null ? nm(t.bidder) + ' ' + t.bid : null,
      aldi: t.taken ? t.taken[k] : 0, sira: t.turn >= 0 ? nm(t.turn) : '', siraSende: t.turn === k, durum: t.phase === 'bid' ? (t.mode === 'ihale' ? 'ihale' : 'söz söyleniyor') : t.phase === 'trump' ? 'koz seçiliyor' : t.phase === 'play' ? 'oyun' : t.phase === 'end' ? 'tur bitti' : t.phase }; }
  return { error: 'Bilinmeyen işlem.' };
}
function adminView(id) { const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' }; const nm = (i) => (t.seats[i] ? t.seats[i].name : '—');
  return { ok: true, oyun: 'batak', tur: (t.mode === 'ihale' ? 'İhaleli' : 'Koz Maça'), durum: t.phase === 'wait' ? 'bekliyor' : t.phase === 'bid' ? (t.mode === 'ihale' ? 'ihale' : 'söz') : t.phase === 'trump' ? 'koz seçiliyor' : t.phase === 'play' ? 'oyun' : t.phase === 'end' ? 'tur bitti' : t.phase, round: t.round, rounds: t.rounds, koz: t.trump,
    oyuncular: t.seats.map((x, i) => (x ? { ad: x.name, bot: !!x.bot, soz: t.mode === 'koz' ? (t.bids || [])[i] : (t.bidder === i ? t.bid : null), aldi: (t.taken || [])[i] || 0, toplam: (t.totals || [])[i] || 0, kart: t.hands ? t.hands[i].length : 0, sira: t.turn === i } : null)),
    masa: (t.trick || []).map((x) => ({ ad: nm(x.s), c: x.c })), sonEl: t.last ? { ad: nm(t.last.w), kartlar: t.last.cards.map((x) => x.c) } : null }; }
function adminList() { return Object.values(tables).map((t) => ({ oyun: 'batak', id: t.id, tur: (t.mode === 'ihale' ? 'İhaleli' : 'Koz Maça') + ' · ' + ({ kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }[t.level] || 'Orta'), durum: t.phase === 'wait' ? 'bekliyor' : t.phase === 'over' ? 'bitti' : 'tur ' + t.round + '/' + t.rounds, acilis: t.created || null, son: t.touched || null,
  oyuncular: t.seats.map((x) => (x ? { ad: x.name, bot: !!x.bot, cevrimici: x.bot ? false : online(x.pid), izin: x.bot ? null : ((t.izin || {})[x.pid] || null) } : null)) })); }

// ---- yarım oyunlar sunucu uyuyup uyansa da kaybolmasın: Upstash'te saklanır, açılışta geri yüklenir ----
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const useUp = () => UP && UPT && typeof fetch === 'function';
function upc(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
let pT = null, loaded = !useUp();
function kaydetSimdi() { if (global.AO_DEVIR && global.AO_DEVIR.oldu && !global.AO_DEVIR.sonYazim) return Promise.resolve(); /* devredilen eski sunucu yeni sunucunun kaydını ezmesin */
  const keep = {}; for (const [id, t] of Object.entries(tables)) if (t.seats.some((x) => x && !x.bot) || t.seats.some((x) => x && x.back)) keep[id] = JSON.parse(JSON.stringify(t, (k, v) => (/TO$|Timer$/.test(k) ? undefined : v)));
  return useUp() ? upc(['SET', 'aile-batak', JSON.stringify(keep)]).catch(() => {}) : Promise.resolve();
}
function persist() { if (!loaded) return; clearTimeout(pT); pT = setTimeout(kaydetSimdi, 5000); }
(global.AO_KAPANIS = global.AO_KAPANIS || []).push(() => (loaded ? kaydetSimdi() : Promise.resolve()));
(global.AO_DEVREDENLER = global.AO_DEVREDENLER || []).push(() => { clearTimeout(pT); Object.values(tables).forEach((t) => { clearTimeout(t.botTimer); clearTimeout(t.nextTO); clearTimeout(t.collectTO); }); return (loaded ? kaydetSimdi() : Promise.resolve()).then(() => { for (const c of bkClients) { try { c.res.end(); } catch (e) {} } bkClients.clear(); }); }); /* eski sunucu: dur, yaz, bağlantıları kapat */ /* yayın/yeniden başlatmada son durum hemen yazılsın */
function revive(t) { t.izin = {};
  if (t.trick && t.trick.length === 4) { const w = B.winning(t.trick, t.trump).s; t.last = { cards: t.trick, w }; t.trick = []; t.turn = w; t.turnAt = Date.now(); if (!t.hands[0].length) { endRound(t); return; } }
  if (t.phase === 'end') { t.nextTO = setTimeout(() => nextRound(t), 20000); }
  if (t.turnAt) t.turnAt = Date.now(); schedule(t); }
const hazir = !useUp() ? Promise.resolve() : upc(['GET', 'aile-batak']).then((r) => {
  try { const d = JSON.parse(r.result || '{}'); for (const [id, t] of Object.entries(d)) { if (tables[id] || Date.now() - (t.touched || 0) > 48 * 3600e3) continue;
    tables[id] = t; revive(t); } } catch (e) {}
}).catch(() => {}).then(() => { loaded = true; });
if (!useUp()) loaded = true;

/* Render yeni sürümü eskisi kapanmadan açabilir: ilk 5 dakika kayıt tekrar okunur; eski sunucunun son hâli daha ilerideyse devralınır */
const BOOT = Date.now();
function geriAl() { if (global.AO_DEVIR && global.AO_DEVIR.oldu) return Promise.resolve(); /* devreden eski sunucu geri almaz */ if (!useUp()) return Promise.resolve(); return upc(['GET', 'aile-batak']).then((r) => { try { const d = JSON.parse(r.result || '{}');
  for (const [id, t] of Object.entries(d)) { const yer = tables[id]; if (Date.now() - (t.touched || 0) > 48 * 3600e3) continue; if (yer && (yer.seq || 0) >= (t.seq || 0)) continue;
    if (yer) { clearTimeout(yer.botTimer); clearTimeout(yer.nextTO); clearTimeout(yer.collectTO); } tables[id] = t; try { revive(t); push(t); } catch (e) {} } } catch (e) {} }).catch(() => {}); }
const gTik = setInterval(() => { if (Date.now() - BOOT > 300e3) { clearInterval(gTik); return; } geriAl(); }, 3000); gTik.unref && gTik.unref();
async function bekle(id) { if (!id || tables[id] || Date.now() - BOOT > 300e3) return; for (let i = 0; i < 8 && !tables[id]; i++) { await geriAl(); if (!tables[id]) await new Promise((r) => setTimeout(r, 1000)); } }
module.exports = { bekle, hazir, adminView, adminAct, adminList, api, events, tables, _t: { doBid, doTrump, doPlay, botStep, startGame, fillBots, nextRound, endRound, schedule } };
