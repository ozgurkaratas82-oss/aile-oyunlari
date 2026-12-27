// Aile Oyunları — Pişti masaları (2 kişi ya da 4 kişi eşli). Sunucu yetkili; boş koltuklara bilgisayar oturur.
// Batak masalarıyla aynı düzen: olay akışı, bilgisayar, süre, kayıt (Upstash), yönetici, boş masa kapanması.
const P = require('./pistirules.js');
const crypto = require('crypto');
const RK = require('./ranks.js');
const STAT = require('./stats.js');
const NM = require('./names.js');
const AL = require('./adminlog.js');
const ADM = require('./admin.js');
const BN = require('./botnames.js');

const tables = {};             // id -> masa
const psClients = new Set();   // { res, pid, table }
const TURN_MS = 30000;          // çevrimiçi oyuncu 30 sn oynamazsa bilgisayar onun yerine atar
const FAST = process.env.PISTI_FAST === '1';
const BOT_MS = FAST ? 5 : 850;
const TAKE_MS = FAST ? 5 : 950; // alınan kartlar bir an yerde görünür, sonra alana gider
const nxt = (t, s) => (s + 1) % t.n;
const team = (t, s) => (t.n === 4 ? s % 2 : s);
const modeName = (m) => (m === 'p4' ? 'Eşli (4 kişi)' : '2 kişi');

function send(c, ev, data) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) {} }
function online(pid) { for (const c of psClients) if (c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((x) => x && !x.bot && x.pid === pid); }
function phOf(pid) { return crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10); }

function lobbyList() {
  return Object.values(tables).filter((t) => !t.botGame && !t.emptySince && t.seats.some((x) => x && !x.bot)).map((t) => ({
    id: t.id, mode: t.mode, phase: t.phase, target: t.target, n: t.n,
    host: (t.seats.find((x) => x && x.pid === t.host) || {}).name || '',
    seats: t.seats.map((x) => (x ? { name: x.name, bot: !!x.bot } : null)),
  }));
}
function snap(t, pid) {
  const me = seatOf(t, pid);
  const vis = t.pile ? t.pile.slice(t.hid || 0) : [];
  return {
    id: t.id, mode: t.mode, n: t.n, level: t.level || 'orta', target: t.target, phase: t.phase, host: t.host === pid, botGame: !!t.botGame, round: t.round, seq: t.seq,
    seats: t.seats.map((x) => (x ? { name: x.name, bot: !!x.bot, online: x.bot ? true : online(x.pid), ph: x.bot ? '' : phOf(x.pid), b: x.bot ? null : RK.badge(x.name, 'pisti') } : null)),
    mySeat: me, myTeam: me >= 0 ? team(t, me) : -1,
    myHand: me >= 0 && t.hands ? t.hands[me].slice() : [],
    counts: t.hands ? t.hands.map((h) => h.length) : [],
    deckLeft: t.deck ? t.deck.length : 0,
    pile: vis, hid: t.hid || 0, pileN: t.pile ? t.pile.length : 0,
    taking: t.taking || null, // { s, c, cards, pisti } : alma anı (yerdekiler alana gidecek)
    capN: t.cap ? t.cap.map((x) => x.cards.length) : [0, 0], pistiN: t.cap ? t.cap.map((x) => x.pn || 0) : [0, 0], pistiP: t.cap ? t.cap.map((x) => x.pisti) : [0, 0],
    dealer: t.dealer, turn: t.turn, lastCap: t.lastCap,
    totals: t.totals, history: t.history,
    left: t.turnAt && t.phase === 'play' && t.turn >= 0 ? Math.max(0, t.turnAt + TURN_MS - Date.now()) : null,
    end: t.endInfo || null, acks: Object.keys(t.acks || {}).length,
    izin: (t.izin && t.izin[pid]) || null,
  };
}
function push(t) {
  t.seq = (t.seq || 0) + 1; t.touched = Date.now(); persist();
  for (const c of psClients) { if (c.table === t.id) send(c, 'table', snap(t, c.pid)); else if (!c.table) send(c, 'lobby', lobbyList()); }
}
function pushLobby() { for (const c of psClients) if (!c.table) send(c, 'lobby', lobbyList()); }

// ---- oyun akışı ----
function giveCards(t) { // herkese 4'er kart (dağıtanın sağındakinden başlayarak)
  for (let k = 1; k <= t.n; k++) { const s = (t.dealer + k) % t.n; t.hands[s] = t.hands[s].concat(t.deck.splice(0, 4)); }
}
function deal(t) {
  t.deck = P.shuffle(P.deck(), () => crypto.randomInt(1e9) / 1e9);
  t.pile = t.deck.splice(0, 4); // 3 kapalı + 1 açık
  while (P.rank(t.pile[3]) === 11) { t.deck.push(t.pile[3]); t.pile[3] = t.deck.shift(); } // açık kart Vale olamaz: desteye geri koyulur
  t.hid = 3; t.hands = Array.from({ length: t.n }, () => []); giveCards(t);
  t.cap = [{ cards: [], pisti: 0, pn: 0 }, { cards: [], pisti: 0, pn: 0 }]; t.lastCap = -1; t.taking = null;
  t.seen = {}; noteSeen(t, t.pile[3]);
  t.endInfo = null; t.acks = {}; t.phase = 'play'; t.turn = nxt(t, t.dealer); t.turnAt = Date.now(); push(t); schedule(t);
}
function noteSeen(t, c) { const r = P.rank(c); t.seen[r] = (t.seen[r] || 0) + 1; }
function startGame(t) {
  t.izin = {};
  if (t.round) { const bs = t.seats.map((x, k) => k).filter((k) => t.seats[k] && t.seats[k].bot && !t.seats[k].back); const nm = BN.pick(bs.length, t.seats.filter((x) => x && !x.bot).map((x) => x.name)); bs.forEach((k, i) => { t.seats[k].name = nm[i]; }); }
  t.round = 1; t.totals = [0, 0]; t.history = []; t.dealer = crypto.randomInt(t.n);
  deal(t);
}
function doPlay(t, s, c) {
  if (t.phase !== 'play' || t.turn !== s || t.taking) return 'Sıra sende değil.';
  const h = t.hands[s]; if (!h.includes(c)) return 'Bu kart elinde yok.';
  h.splice(h.indexOf(c), 1); noteSeen(t, c);
  if (P.takes(c, t.pile)) {
    const ps = P.pisti(c, t.pile); const tm = team(t, s);
    // kapalı kartlar alınınca açılır (görülmüş sayılır)
    for (let i = 0; i < (t.hid || 0); i++) noteSeen(t, t.pile[i]);
    const cards = t.pile.concat([c]);
    t.taking = { s, c, cards, pisti: ps }; t.turn = -1;
    clearTimeout(t.takeTO);
    t.takeTO = setTimeout(() => { if (tables[t.id] !== t) return; finishTake(t); }, TAKE_MS);
    return null;
  }
  t.pile.push(c); afterPlay(t, s); return null;
}
function finishTake(t) {
  const x = t.taking; if (!x) return; const tm = team(t, x.s);
  t.cap[tm].cards = t.cap[tm].cards.concat(x.cards); if (x.pisti) { t.cap[tm].pisti += x.pisti; t.cap[tm].pn = (t.cap[tm].pn || 0) + 1; }
  t.pile = []; t.hid = 0; t.lastCap = x.s; t.lastTake = { s: x.s, n: x.cards.length, pisti: x.pisti }; t.taking = null;
  afterPlay(t, x.s); push(t); schedule(t);
}
function afterPlay(t, s) {
  if (t.hands.every((h) => !h.length)) {
    if (t.deck.length) { giveCards(t); t.turn = nxt(t, s); t.turnAt = Date.now(); t.dealt = (t.dealt || 0) + 1; return; }
    return endRound(t);
  }
  t.turn = nxt(t, s); t.turnAt = Date.now();
}
function endRound(t) {
  if (t.pile.length && t.lastCap >= 0) { const tm = team(t, t.lastCap); t.cap[tm].cards = t.cap[tm].cards.concat(t.pile); t.lastRest = { s: t.lastCap, n: t.pile.length }; t.pile = []; t.hid = 0; }
  const sc = P.score(t.cap);
  sc.forEach((x, i) => { t.totals[i] += x.toplam; });
  t.history.push(sc.map((x) => x.toplam));
  const mx = Math.max(...t.totals), over = mx >= t.target && t.totals[0] !== t.totals[1];
  t.endInfo = { sc, totals: t.totals.slice(), over, pistiN: t.cap.map((x) => x.pn || 0) };
  t.phase = over ? 'over' : 'end'; t.turn = -1; t.turnAt = 0; t.acks = {};
  if (over) {
    const w = t.totals[0] > t.totals[1] ? 0 : 1; const bots = t.seats.filter((x) => x && x.bot).length;
    t.seats.forEach((x, s) => { if (!x || x.bot) return; if (team(t, s) === w) RK.win(x.name, 'pisti', bots >= t.n - 1 ? ({ kolay: 5, orta: 10, zor: 15 }[t.level] || 10) : 20); else RK.lose(x.name, 'pisti'); });
    t.endInfo.winTeam = w;
  }
  push(t);
  clearTimeout(t.nextTO); if (!over) t.nextTO = setTimeout(() => nextRound(t), 25000); // oyun bitince sayaç yok: biri "Yeni Oyun" deyince başlar
}
function nextRound(t) {
  if (tables[t.id] !== t) return; clearTimeout(t.nextTO);
  if (t.phase === 'over') { startGame(t); return; }
  if (t.phase !== 'end') return;
  t.round++; t.dealer = nxt(t, t.dealer); deal(t);
}

// ---- bilgisayar ----
const YEREL = typeof window !== 'undefined';
function isAuto(t, s) { const x = t.seats[s]; if (!x || x.bot) return true; if (!online(x.pid)) return YEREL ? false : Date.now() - (t.turnAt || 0) > 8000; return Date.now() - (t.turnAt || 0) >= TURN_MS - 50; }
function schedule(t) {
  clearTimeout(t.botTimer);
  if (t.phase !== 'play' || t.turn < 0 || t.taking) return;
  const s = t.turn;
  if (!isAuto(t, s)) { const x = t.seats[s]; if (YEREL && !online(x.pid)) return; const wait = online(x.pid) ? (t.turnAt + TURN_MS - Date.now()) : (t.turnAt + 8000 - Date.now()); t.botTimer = setTimeout(() => schedule(t), Math.max(200, wait + 60)); return; }
  t.botTimer = setTimeout(() => { if (tables[t.id] !== t || t.turn !== s) return; botStep(t, s); push(t); schedule(t); }, t.seats[s] && t.seats[s].bot ? BOT_MS + (FAST ? 0 : Math.random() * 450) : 50);
}
function botStep(t, s) {
  const lv = (t.lv && t.lv[s]) || t.level || 'orta';
  const c = P.botPlay({ hand: t.hands[s], pile: t.pile, hid: t.hid || 0, seen: t.seen, oppHand: t.hands[(s + 1) % t.n].length, last: !t.deck.length && t.hands.every((h) => h.length <= 1), lv });
  return doPlay(t, s, c);
}

// ---- istekler ----
function api(act, b, res, json) {
  const pid = String(b.pid || ''); const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if ((act === 'create' || act === 'join') && !NM.ok(name, pid)) return json(res, 403, { error: NM.MSG });
  if (act === 'create' || act === 'join') { const e = ADM.engelli(name, pid); if (e) return json(res, 403, { error: ADM.ENGEL_MSG(e) }); }
  if (act === 'create') {
    const mode = b.mode === 'p4' ? 'p4' : 'p2';
    for (const t of Object.values(tables)) { const s = seatOf(t, pid); if (s >= 0 && t.mode === mode) leave(t, pid); } // diğer türdeki yarım oyuna dokunma
    const id = crypto.randomBytes(3).toString('hex'); const n = mode === 'p4' ? 4 : 2;
    const target = [51, 101, 151].includes(+b.target) ? +b.target : 101;
    const seats = Array(n).fill(null); seats[0] = { pid, name: NM.misafirAd(name) };
    const t = { id, host: pid, mode, n, target, level: ['kolay', 'orta', 'zor'].includes(b.level) ? b.level : 'orta', round: 0, seats, phase: 'wait', totals: [0, 0], history: [], pile: [], seq: 0, created: Date.now() };
    tables[id] = t; t.touched = Date.now(); if (b.bots) t.botGame = true; STAT.hit('pisti', b.bots ? 'bot' : 'online'); AL.add('pisti', (b.bots ? '🤖 ' : '🌐 ') + name + ' Pişti (' + modeName(mode) + ') masası açtı' + (b.bots ? ' (bilgisayara karşı)' : ''));
    if (b.bots) { fillBots(t); startGame(t); }
    pushLobby(); return json(res, 200, { ok: true, id });
  }
  const t = tables[b.id]; if (!t) return json(res, 404, { error: 'Masa bulunamadı.' });
  if (act === 'status') { const mine = seatOf(t, pid) >= 0 || t.seats.some((x) => x && x.bot && x.back === pid); return json(res, mine && t.phase !== 'over' ? 200 : 404, mine && t.phase !== 'over' ? { ok: true, level: t.level, mode: t.mode, round: t.round, target: t.target, totals: t.totals } : { error: 'Masa yok.' }); }
  if (act === 'join') {
    if (t.ban && t.ban[pid]) return json(res, 403, { error: 'Yönetici seni bu masadan çıkardı.' });
    let s = seatOf(t, pid);
    if (s < 0) {
      if (t.phase === 'wait') s = t.seats.findIndex((x) => !x);
      else { s = t.seats.findIndex((x) => x && x.bot && x.back === pid); if (s < 0) s = t.seats.findIndex((x) => x && x.bot); }
      if (s < 0) return json(res, 400, { error: 'Masa dolu.' });
      t.seats[s] = { pid, name: NM.misafirAd(name, t.seats) }; AL.add('pisti', '👤 ' + name + ' Pişti masasına katıldı');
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
  if (act === 'izin') { t.izin = t.izin || {}; AL.add('pisti', (b.v === 'yes' && t.izin[pid] ? '✅ ' + name + ' elini görmene izin verdi' : '⛔ ' + name + ' izin vermedi / izni kapattı')); if (b.v === 'yes' && t.izin[pid]) t.izin[pid] = 'yes'; else delete t.izin[pid]; push(t); return json(res, 200, { ok: true }); }
  if (act === 'next' && t.phase === 'over') { nextRound(t); return json(res, 200, { ok: true }); } // yeni oyunu herhangi biri başlatır
  if (act === 'next') { if (t.phase === 'end' || t.phase === 'over') { t.acks[pid] = 1; const humans = t.seats.filter((x) => x && !x.bot && online(x.pid)); if (humans.every((x) => t.acks[x.pid])) nextRound(t); else push(t); } return json(res, 200, { ok: true }); }
  let err = null;
  if (act === 'play') err = doPlay(t, s, String(b.c));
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
  for (const c of psClients) if (c.pid === pid && c.table === t.id) c.table = null;
  push(t); pushLobby();
}
function kill(t) { setTimeout(persist, 0); clearTimeout(t.botTimer); clearTimeout(t.nextTO); clearTimeout(t.takeTO); delete tables[t.id]; for (const c of psClients) if (c.table === t.id) { c.table = null; send(c, 'gone', {}); } pushLobby(); }
function events(req, res, url) {
  const pid = url.searchParams.get('pid') || ''; const id = url.searchParams.get('table') || '';
  if (id && !tables[id]) { try { require('./hatalog.js').add({ oyun: 'pisti', tur: 'masa_yok', mesaj: 'Oyuncu masasına dönemedi: masa yok (silinmiş ya da sunucu yeniden başlamış)', ad: pid.slice(0, 8), not: 'masa ' + id }, 'sunucu'); } catch (e) {} }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  const t0 = tables[id];
  if (t0 && pid && seatOf(t0, pid) < 0) { const k = t0.seats.findIndex((x) => x && x.bot && x.back === pid); if (k >= 0) t0.seats[k] = { pid, name: t0.seats[k].backName || 'Oyuncu' }; }
  const c = { res, pid, table: t0 && seatOf(t0, pid) >= 0 ? id : null };
  psClients.add(c);
  if (c.table) { push(t0); schedule(t0); } else send(c, id && !t0 ? 'gone' : 'lobby', lobbyList());
  req.on('close', () => { psClients.delete(c); const t = tables[c.table]; if (t && t.izin && t.izin[c.pid] && !online(c.pid)) { delete t.izin[c.pid]; AL.add('pisti', '🔒 Oyuncu oyundan çıktı, el görme izni bitti'); } if (t) { push(t); schedule(t); } });
}
if (!YEREL) setInterval(() => { for (const c of psClients) { try { c.res.write(': k\n\n'); } catch (e) {} } }, 20000);
// boş masalar: online bekleyen 2 dk, oyun 15 dk; bilgisayara karşı yarım oyun 2 gün saklanır (Devam Et)
if (!YEREL) setInterval(() => {
  const now = Date.now();
  for (const t of Object.values(tables)) {
    if ([...psClients].some((c) => c.table === t.id)) { if (t.emptySince) { t.emptySince = 0; pushLobby(); } continue; }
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
    for (const c of psClients) if (c.pid === x.pid && c.table === t.id) { send(c, 'kicked', {}); c.table = null; }
    if (t.phase === 'wait') t.seats[k] = null; else t.seats[k] = { pid: 'bot' + k, name: BN.pick(1, t.seats.filter(Boolean).map((y) => y.name))[0], bot: true };
    if (t.host === x.pid) { const h = t.seats.find((y) => y && !y.bot); if (h) t.host = h.pid; }
    if (!t.seats.some((y) => y && !y.bot)) { kill(t); return { ok: true }; }
    push(t); pushLobby(); schedule(t); return { ok: true };
  }
  if (islem === 'izin') { t.izin = t.izin || {}; if (t.izin[x.pid] !== 'yes') t.izin[x.pid] = 'asked'; push(t); return { ok: true, durum: t.izin[x.pid] }; }
  if (islem === 'el') { if (!t.izin || t.izin[x.pid] !== 'yes' || !online(x.pid)) return { error: 'Oyuncu izin vermedi ya da oyunda değil.' }; const nm = (i) => (t.seats[i] ? t.seats[i].name : '');
    return { ok: true, el: t.hands ? P.sortHand(t.hands[k]) : [], oyun: 'pisti', masa: (t.pile || []).slice(t.hid || 0).map((c) => ({ ad: '', c })), yerde: t.pile ? t.pile.length : 0,
      aldi: t.cap ? t.cap[team(t, k)].cards.length : 0, sira: t.turn >= 0 ? nm(t.turn) : '', siraSende: t.turn === k, durum: t.phase === 'play' ? 'oyun' : t.phase === 'end' ? 'el bitti' : t.phase }; }
  return { error: 'Bilinmeyen işlem.' };
}
function adminView(id) { const t = tables[id]; if (!t) return { error: 'Masa bulunamadı.' };
  return { ok: true, oyun: 'pisti', tur: 'Pişti ' + modeName(t.mode), durum: t.phase === 'wait' ? 'bekliyor' : t.phase === 'play' ? 'oyun' : t.phase === 'end' ? 'el bitti' : t.phase, round: t.round, hedef: t.target, yerde: t.pile ? t.pile.length : 0, deste: t.deck ? t.deck.length : 0, ust: t.pile && t.pile.length > (t.hid || 0) ? t.pile[t.pile.length - 1] : null, toplam: t.totals,
    oyuncular: t.seats.map((x, i) => (x ? { ad: x.name, bot: !!x.bot, takim: team(t, i), aldi: t.cap ? t.cap[team(t, i)].cards.length : 0, toplam: (t.totals || [])[team(t, i)] || 0, kart: t.hands ? t.hands[i].length : 0, sira: t.turn === i } : null)) }; }
function adminList() { return Object.values(tables).map((t) => ({ oyun: 'pisti', id: t.id, tur: 'Pişti ' + modeName(t.mode) + ' · ' + ({ kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }[t.level] || 'Orta'), durum: t.phase === 'wait' ? 'bekliyor' : t.phase === 'over' ? 'bitti' : 'el ' + t.round + ' · ' + t.totals.join('–') + ' / ' + t.target, acilis: t.created || null, son: t.touched || null,
  oyuncular: t.seats.map((x) => (x ? { ad: x.name, bot: !!x.bot, cevrimici: x.bot ? false : online(x.pid), izin: x.bot ? null : ((t.izin || {})[x.pid] || null) } : null)) })); }

// ---- yarım oyunlar sunucu uyuyup uyansa da kaybolmasın: Upstash'te saklanır ----
const UP = !YEREL && process.env.UPSTASH_REDIS_REST_URL, UPT = !YEREL && process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const useUp = () => UP && UPT && typeof fetch === 'function';
function upc(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
let pT = null, loaded = !useUp();
function kaydetSimdi() { if (global.AO_DEVIR && global.AO_DEVIR.oldu && !global.AO_DEVIR.sonYazim) return Promise.resolve(); /* devredilen eski sunucu yeni sunucunun kaydını ezmesin */
  const keep = {}; for (const [id, t] of Object.entries(tables)) if (t.seats.some((x) => x && !x.bot) || t.seats.some((x) => x && x.back)) keep[id] = JSON.parse(JSON.stringify(t, (k, v) => (/TO$|Timer$/.test(k) ? undefined : v)));
  return useUp() ? upc(['SET', 'aile-pisti', JSON.stringify(keep)]).catch(() => {}) : Promise.resolve();
}
function persist() { if (!loaded || YEREL) return; clearTimeout(pT); pT = setTimeout(kaydetSimdi, 5000); }
(global.AO_KAPANIS = global.AO_KAPANIS || []).push(() => (loaded ? kaydetSimdi() : Promise.resolve()));
(global.AO_DEVREDENLER = global.AO_DEVREDENLER || []).push(() => { clearTimeout(pT); Object.values(tables).forEach((t) => { clearTimeout(t.botTimer); clearTimeout(t.nextTO); clearTimeout(t.takeTO); }); return (loaded ? kaydetSimdi() : Promise.resolve()).then(() => { for (const c of psClients) { try { c.res.end(); } catch (e) {} } psClients.clear(); }); }); /* eski sunucu: dur, yaz, bağlantıları kapat */ /* yayın/yeniden başlatmada son durum hemen yazılsın */
function revive(t) { // yeniden açılışta: yarım kalan alma işi tamamlanır, sıra kaldığı yerden
  t.izin = {};
  if (t.taking) finishTake(t);
  if (t.phase === 'end') t.nextTO = setTimeout(() => nextRound(t), 25000);
  if (t.turnAt) t.turnAt = Date.now(); schedule(t);
}
const hazir = !useUp() ? Promise.resolve() : upc(['GET', 'aile-pisti']).then((r) => {
  try { const d = JSON.parse(r.result || '{}'); for (const [id, t] of Object.entries(d)) { if (tables[id] || Date.now() - (t.touched || 0) > 48 * 3600e3) continue; tables[id] = t; revive(t); } } catch (e) {}
}).catch(() => {}).then(() => { loaded = true; });
if (!useUp()) loaded = true;

/* Render yeni sürümü eskisi kapanmadan açabilir: ilk 5 dakika kayıt tekrar okunur; eski sunucunun son hâli daha ilerideyse devralınır */
const BOOT = Date.now();
function geriAl() { if (global.AO_DEVIR && global.AO_DEVIR.oldu) return Promise.resolve(); /* devreden eski sunucu geri almaz */ if (!useUp()) return Promise.resolve(); return upc(['GET', 'aile-pisti']).then((r) => { try { const d = JSON.parse(r.result || '{}');
  for (const [id, t] of Object.entries(d)) { const yer = tables[id]; if (Date.now() - (t.touched || 0) > 48 * 3600e3) continue; if (yer && (yer.seq || 0) >= (t.seq || 0)) continue;
    if (yer) { clearTimeout(yer.botTimer); clearTimeout(yer.nextTO); clearTimeout(yer.takeTO); } tables[id] = t; try { revive(t); push(t); } catch (e) {} } } catch (e) {} }).catch(() => {}); }
const gTik = setInterval(() => { if (Date.now() - BOOT > 300e3) { clearInterval(gTik); return; } geriAl(); }, 3000); gTik.unref && gTik.unref();
async function bekle(id) { if (!id || tables[id] || Date.now() - BOOT > 300e3) return; for (let i = 0; i < 8 && !tables[id]; i++) { await geriAl(); if (!tables[id]) await new Promise((r) => setTimeout(r, 1000)); } }
module.exports = { bekle, hazir, adminView, adminAct, adminList, api, events, tables, _t: { doPlay, botStep, startGame, fillBots, nextRound, endRound, schedule, finishTake, revive } };
