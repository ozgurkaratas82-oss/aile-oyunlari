// Aile Oyunları — Tavla bilgisayara karşı oyun telefonun içinde çalışır (internet olmasa da oynanır).
// Kurallar ve bilgisayarın aklı sunucudakiyle aynı dosya (tavla.js); masa akışı sunucudakinin aynısı.
// Online masalar eskisi gibi sunucuda kalır. Yerel masanın numarası 'y' ile başlar.
const T = require('./tavla.js');
const RK = require('./ranks.js');
const STAT = require('./stats.js');
const KEY = 'tavla_yerel';
const tavla = {}; const tTimers = {}; let listeners = [];

function save() { try { const keep = {}; for (const [id, t] of Object.entries(tavla)) keep[id] = t; localStorage.setItem(KEY, JSON.stringify(keep)); } catch (e) {} }
function state() {
  return Object.values(tavla).map((t) => ({
    id: t.id, name: t.name, target: t.target, score: t.score, players: t.players, pos: t.pos, turn: t.turn,
    phase: t.phase, dice: t.dice, rolled: t.rolled, rollId: t.rollId, opening: t.opening, msg: t.msg,
    last: t.last, legal: t.phase === 'move' ? T.legalAll(t.pos, t.turn, t.dice) : [], canUndo: !!(t.turnStart && t.phase === 'move' && t.moved),
    winner: t.winner, created: t.created, yerel: true,
  }));
}
function broadcastTavla() { save(); const st = state(); listeners.forEach((fn) => { try { fn(st); } catch (e) { console.error(e); } }); }
function announce() {}
function tSeat(t, uid) { return t.players.w && t.players.w.uid === uid ? 'w' : t.players.b && t.players.b.uid === uid ? 'b' : null; }
function tOther(c) { return c === 'w' ? 'b' : 'w'; }
function tLater(t, ms, fn) { clearTimeout(tTimers[t.id]); tTimers[t.id] = setTimeout(() => { if (tavla[t.id] === t) fn(); }, ms); }
function tStartGame(t, starter) {
  t.pos = T.initialPos(); t.dice = []; t.rolled = []; t.last = []; t.winner = null; t.turnStart = null; t.moved = false;
  if (starter) { t.turn = starter; t.phase = 'roll'; t.readyAt = Date.now() + 3200; t.msg = `${t.players[starter].name} başlıyor`; t.opening = null; broadcastTavla(); tBot(t); return; }
  t.opening = { w: 0, b: 0 }; t.phase = 'opening'; t.turn = null; t.readyAt = Date.now() + 2600;
  t.msg = 'Kim başlayacak? Herkes bir zar atsın';
  broadcastTavla(); tOpenBot(t);
}
function tOpenBot(t) {
  const c = ['w', 'b'].find((x) => t.players[x] && t.players[x].bot && !t.opening[x]);
  if (c) tLater(t, Math.max(1400, (t.readyAt || 0) - Date.now() + 900), () => { if (t.phase === 'opening' && !t.opening[c]) tOpenRoll(t, c); });
}
function tOpenRoll(t, c) {
  t.opening[c] = T.rollDie(); t.rollId++;
  const a = t.opening.w, b = t.opening.b;
  if (!a || !b) { t.msg = `${t.players[c].name} ${t.opening[c]} attı. ${t.players[tOther(c)].name} zar atsın`; broadcastTavla(); tOpenBot(t); return; }
  if (a === b) {
    t.msg = `İkisi de ${a} attı, berabere! Tekrar atın`; broadcastTavla();
    tLater(t, 2600, () => { t.opening = { w: 0, b: 0 }; t.rollId++; t.msg = 'Tekrar: herkes bir zar atsın'; broadcastTavla(); tOpenBot(t); });
    return;
  }
  t.msg = `${t.players[a > b ? 'w' : 'b'].name} büyük attı (${Math.max(a, b)}), başlıyor`;
  broadcastTavla();
  tLater(t, 3400, () => { t.turn = a > b ? 'w' : 'b'; t.phase = 'roll'; t.readyAt = Date.now() + 3600; broadcastTavla(); tBot(t); });
}
/* zar torbası: her oyuncu için 36 olası atış karıştırılır ve sırayla çekilir; şans adil kalır, çiftler 36 atışta tam 6 kez gelir (art arda yığılmaz) */
function tZar(t, c) {
  t.torba = t.torba || {}; let b = t.torba[c];
  if (!b || !b.length) { b = []; for (let i = 1; i <= 6; i++) for (let j = 1; j <= 6; j++) b.push([i, j]);
    for (let i = b.length - 1; i > 0; i--) { let r; try { const u = new Uint32Array(1); crypto.getRandomValues(u); r = u[0] % (i + 1); } catch (e) { r = Math.floor(Math.random() * (i + 1)); } [b[i], b[r]] = [b[r], b[i]]; } t.torba[c] = b; }
  return b.pop();
}
function tRoll(t) {
  const zz = tZar(t, t.turn), d1 = zz[0], d2 = zz[1];
  t.rolled = [d1, d2]; t.dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]; t.rollId++;
  t.turnStart = { pos: T.clone(t.pos), dice: t.dice.slice() }; t.moved = false; t.last = [];
  const legal = T.legalMoves(t.pos, t.turn, t.dice);
  if (!legal.length) { t.phase = 'nomove'; t.msg = `${t.players[t.turn].name}: oynanacak hamle yok`; broadcastTavla(); tLater(t, 2200, () => tNext(t)); }
  else { t.phase = 'move'; t.msg = d1 === d2 ? `Çift ${d1}! (${['', 'hep yek', 'dubara', 'dü se', 'dört cihar', 'pencü', 'düşeş'][d1]})` : ''; broadcastTavla(); tBot(t); }
}
function tNext(t) { t.turn = tOther(t.turn); t.phase = 'roll'; t.dice = []; t.turnStart = null; t.moved = false; t.msg = ''; broadcastTavla(); tBot(t); }
function tMove(t, from, to) {
  const legal = T.legalAll(t.pos, t.turn, t.dice);
  const m = legal.filter((x) => String(x.from) === String(from) && String(x.to) === String(to)).sort((a, b) => ((a.steps ? a.steps.length : 1) - (b.steps ? b.steps.length : 1)) || (a.die - b.die))[0];
  if (!m) return false;
  for (const st of (m.steps || [m])) {
    const r = T.apply(t.pos, t.turn, st.from, st.to);
    t.pos = r.pos; t.dice.splice(t.dice.indexOf(st.die), 1); t.moved = true;
    t.last.push({ from: st.from, to: st.to, hit: r.hit, c: t.turn });
    if (r.hit) t.msg = `${t.players[t.turn].name} kırdı! 💥`;
  }
  if (t.pos.off[t.turn] === 15) { tWin(t); return true; }
  if (!t.dice.length || !T.legalMoves(t.pos, t.turn, t.dice).length) { t.phase = 'done'; broadcastTavla(); tLater(t, 900, () => tNext(t)); }
  else broadcastTavla();
  return true;
}
function tWin(t) {
  const c = t.turn, mars = t.pos.off[tOther(c)] === 0; const pts = mars ? 2 : 1;
  t.score[c] += pts; t.winner = c; t.dice = []; t.turnStart = null;
  const match = t.score[c] >= t.target; t.phase = match ? 'matchover' : 'over';
  tPoints(t, c, pts, match);
  t.msg = `${t.players[c].name} ${mars ? 'MARS etti! (2 sayı)' : 'eli kazandı (1 sayı)'}` + (match ? ' — MAÇI KAZANDI! 🏆' : '');
  broadcastTavla();
  if (!match) tLater(t, 6500, () => tStartGame(t, c));
}
// beceri puanı (sunucudakiyle aynı): bilgisayara karşı el +5×yarım (mars +10×yarım), maç +20×yarım
function tPoints(t, c, pts, match) {
  const W = t.players[c], L = t.players[tOther(c)]; if (!W || W.bot) { if (match && L && !L.bot) RK.lose(L.name, 'tavla'); return; }
  const vsBot = !L || L.bot, k = vsBot ? 0.5 : 1;
  RK.win(W.name, 'tavla', Math.round((pts * 5 + (match ? 20 : 0)) * k));
  if (match && L && !L.bot) RK.lose(L.name, 'tavla');
}
function tBot(t) {
  const c = t.turn; if (!c || !t.players[c] || !t.players[c].bot) return;
  if (t.phase === 'roll') tLater(t, Math.max(1100, (t.readyAt || 0) - Date.now() + 600), () => { if (t.phase === 'roll' && t.turn === c) tRoll(t); });
  else if (t.phase === 'move') {
    const seq = T.botPlay(t.pos, c, t.dice, t.level); let i = 0;
    const step = () => { if (t.phase !== 'move' || t.turn !== c) return; const m = seq[i++]; if (!m) return; tMove(t, m.from, m.to); if (t.phase === 'move') tLater(t, 750, step); };
    tLater(t, 1500, step);
  }
}
const R = (code, obj) => Object.assign({ __code: code }, obj);
function api(act, b) {
  const uid = String(b.uid || ''), name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || 'Oyuncu';
  if (!uid) return R(400, { error: 'Kimlik yok.' });
  if (act === 'create') {
    for (const k2 of Object.keys(tavla)) { clearTimeout(tTimers[k2]); delete tavla[k2]; } // telefonda tek bilgisayar masası: yenisi eskisinin yerine
    const id = require('crypto').randomBytes(3).toString('hex');
    STAT.hit('tavla', 'bot');
    const t = tavla[id] = { created: Date.now(), id, name: 'Bilgisayar masası', target: 5, score: { w: 0, b: 0 }, players: { w: { uid, name }, b: { uid: 'bot', name: '🤖 Bilgisayar' + ({ kolay: ' (Kolay)', zor: ' (Zor)' }[b.level] || ''), bot: true } }, level: ['kolay', 'orta', 'zor'].includes(b.level) ? b.level : 'orta',
      pos: T.initialPos(), turn: null, phase: 'waiting', dice: [], rolled: [], rollId: 0, opening: null, msg: '', last: [] };
    tStartGame(t);
    return R(200, { id });
  }
  const t = tavla[b.id];
  if (!t) return R(400, { error: 'Masa bulunamadı.' });
  t.touched = Date.now();
  const seat = tSeat(t, uid);
  if (act === 'join') return seat ? R(200, { ok: true }) : R(400, { error: 'Masa dolu.' });
  if (act === 'leave') { clearTimeout(tTimers[t.id]); delete tavla[t.id]; broadcastTavla(); return R(200, { ok: true }); }
  if (act === 'rematch') { if (!seat || t.phase !== 'matchover') return R(400, { error: 'Şu an yapılamaz.' }); t.score = { w: 0, b: 0 }; tStartGame(t, t.winner || undefined); /* rövanş: geçen maçı kazanan başlar */ return R(200, { ok: true }); }
  if (!seat) return R(400, { error: 'Bu masada oyuncu değilsin.' });
  if (act === 'roll' && t.phase === 'opening') {
    if (t.opening[seat]) return R(400, { error: 'Zarını attın, rakibi bekle.' });
    const w0 = (t.readyAt || 0) - Date.now();
    if (w0 > 0) { setTimeout(() => { if (tavla[t.id] === t && t.phase === 'opening' && !t.opening[seat]) tOpenRoll(t, seat); }, w0); return R(200, { ok: true, wait: w0 }); }
    tOpenRoll(t, seat); return R(200, { ok: true });
  }
  if (act === 'resign') {
    if (t.phase === 'waiting' || t.phase === 'matchover') return R(400, { error: 'Şu an pes edilemez.' });
    const o = tOther(seat); clearTimeout(tTimers[t.id]);
    t.score[o] = Math.max(t.score[o], t.target); t.winner = o; t.dice = []; t.turnStart = null; t.phase = 'matchover';
    t.msg = `${t.players[seat].name} pes etti — ${t.players[o].name} MAÇI KAZANDI! 🏆`;
    RK.penalty(t.players[seat].name, 10, 'tavla');
    broadcastTavla(); return R(200, { ok: true });
  }
  if (t.turn !== seat) return R(400, { error: 'Sıra sende değil.' });
  if (act === 'roll') {
    if (t.phase !== 'roll') return R(400, { error: 'Şu an zar atılamaz.' });
    const w1 = (t.readyAt || 0) - Date.now();
    if (w1 > 0) { const rid = t.rollId; setTimeout(() => { if (tavla[t.id] === t && t.phase === 'roll' && t.turn === seat && t.rollId === rid) tRoll(t); }, w1); return R(200, { ok: true, wait: w1 }); }
    tRoll(t); return R(200, { ok: true });
  }
  if (act === 'move') {
    if (t.phase !== 'move') return R(400, { error: 'Şu an hamle yapılamaz.' });
    const from = b.from === 'bar' ? 'bar' : parseInt(b.from, 10), to = b.to === 'off' ? 'off' : parseInt(b.to, 10);
    if (!tMove(t, from, to)) return R(400, { error: 'Bu hamle kurala uygun değil.' });
    return R(200, { ok: true });
  }
  if (act === 'undo') {
    if (t.phase !== 'move' || !t.turnStart || !t.moved) return R(400, { error: 'Geri alınacak hamle yok.' });
    t.pos = T.clone(t.turnStart.pos); t.dice = t.turnStart.dice.slice(); t.last = []; t.moved = false; t.msg = '';
    broadcastTavla(); return R(200, { ok: true });
  }
  return R(400, { error: 'Bilinmeyen işlem' });
}
// açılışta yarım oyun kaldığı yerden (sunucunun yeniden açılışta yaptığının aynısı)
(function restore() {
  let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  for (const [id, t] of Object.entries(d)) {
    if (!/^y/.test(id) || Date.now() - (t.touched || t.created || 0) > 7 * 24 * 3600e3) continue;
    tavla[id] = t;
  }
  setTimeout(() => {
    for (const t of Object.values(tavla)) {
      try {
        if (t.phase === 'opening' || t.phase === 'nomove' || t.phase === 'done') { if (t.turn) tNext(t); else tStartGame(t); }
        else if (t.phase === 'over' && t.winner) tStartGame(t, t.winner);
        else tBot(t);
      } catch (e) { delete tavla[t.id]; }
    }
  }, 300);
})();
window.TVY = {
  isY: (id) => typeof id === 'string' && /^y/.test(id),
  // bu istek telefondaki masaya mı?
  // bilgisayara karşı masalar telefonda tutulur; online masalar sunucuda
  handles(url, data) { return url.indexOf('/api/tavla/') === 0 && ((url === '/api/tavla/create' && data.bot) || this.isY(data.id)); }, /* bilgisayara karşı oyun her zaman telefonda: sunucu yeniden başlasa ya da masa temizlense de oyun kaybolmaz */
  yedek(url, data) { return url === '/api/tavla/create' && data.bot; },
  api(url, data) { const r = api(url.slice(11), data); const code = r.__code; delete r.__code; if (code >= 400 && !r.error) r.error = 'Hata'; return Promise.resolve(r); },
  tables: state,
  onChange(fn) { listeners.push(fn); },
};
