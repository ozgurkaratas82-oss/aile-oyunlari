const NM_ = require('./names.js');
// Aile Oyunları — Kızma Birader online masaları (2–6 kişi).
// Sunucu kuralları bilmez: zarı kendisi atar (kimse hile yapamasın), olayları (zar, taş oynatma, ayrılma) sırayla saklar ve herkese aktarır.
// Her telefon aynı kurallarla aynı olayları oynatır; bağlantısı kopan geri gelince saklanan olaylardan oyunu kaldığı yerden kurar.
const crypto = require('crypto');
const RK = require('./ranks.js'); // beceri puanı: 1. +20, 2. +10 (3+ kişide), 3. +5 (5+ kişide), sonuncu kaybetme; yarıda bırakan -10
const RENKLER = ['mavi', 'mor', 'kirmizi', 'beyaz', 'sari', 'yesil']; /* oyun sırası (saat yönü) */
const tables = {};            // id -> masa
const clients = new Set();    // { res, pid, id }
const phOf = (pid) => crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10);
function send(c, ev, d) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch (e) {} }
function online(t, pid) { for (const c of clients) if (c.id === t.id && c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((s) => s && s.pid === pid); }
function pub(t, pid) {
  return { id: t.id, no: t.no, faz: t.faz, sahip: seatOf(t, t.sahip), ben: seatOf(t, pid), sira: t.sira, ilk: t.ilk, zar: t.zar, olay: t.olay, sonuc: t.sonuc, sonKaz: t.sonKaz,
    seats: t.seats.map((s) => (s ? { name: s.name, renk: s.renk, fig: s.fig, gitti: !!s.gitti, online: online(t, s.pid), ph: phOf(s.pid) } : null)) };
}
function push(t) { t.touched = Date.now(); for (const c of clients) if (c.id === t.id) send(c, 'masa', pub(t, c.pid)); }
/* kim başlar: herkes zar atar, en büyük atan başlar; eşitlikte yalnız eşitler yeniden atar (turlar herkese gönderilir, ekranlarda aynı zarlar görünür) */
function zarTurlari(n) { const T = []; let aday = [...Array(n).keys()]; for (;;) { const r = Array(n).fill(0); aday.forEach((i) => { r[i] = 1 + Math.floor(Math.random() * 6); }); T.push(r);
  const en = Math.max(...aday.map((i) => r[i])), ust = aday.filter((i) => r[i] === en); if (ust.length === 1) return { turlar: T, ilk: ust[0] }; aday = ust; } }
function yeniId() { let id; do { id = 'k' + crypto.randomBytes(3).toString('hex'); } while (tables[id]); return id; }
const temiz = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);
const oyuncular = (t) => t.seats.map((s, i) => (s && !s.gitti ? i : -1)).filter((i) => i >= 0);

/* oyunu başlat: oturanlar renk sırasına dizilir; ilk oyunda zar, sonrakilerde geçen oyunun birincisi başlar */
function oyunKur(t) {
  t.sira = oyuncular(t).sort((a, b) => RENKLER.indexOf(t.seats[a].renk) - RENKLER.indexOf(t.seats[b].renk));
  const k = t.sira.findIndex((s) => t.seats[s].renk === t.sonKaz);
  if (k >= 0) { t.ilk = k; t.zar = null; } else { const z = zarTurlari(t.sira.length); t.ilk = z.ilk; t.zar = z.turlar; }
  t.faz = 'oyun'; t.olay = []; t.sonuc = null; t.no++; }

function events(req, res, url) {
  const id = String(url.searchParams.get('id') || ''), pid = String(url.searchParams.get('pid') || '').slice(0, 40);
  const t = tables[id];
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  if (!t) { send({ res }, 'yok', {}); return res.end(); }
  const c = { res, pid, id }; clients.add(c); push(t);
  const ka = setInterval(() => { try { res.write(': k\n\n'); } catch (e) {} }, 20000);
  req.on('close', () => { clearInterval(ka); clients.delete(c); setTimeout(() => { if (tables[id]) push(tables[id]); }, 1500); });
}

function olayEkle(t, o) { t.olay.push(o); t.touched = Date.now(); const i = t.olay.length - 1; for (const c of clients) if (c.id === t.id) send(c, 'olay', { no: t.no, i, o }); }

function api(act, b, res, json) {
  const pid = String(b.pid || '').slice(0, 40), name = temiz(b.name, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if (act === 'create') {
    const id = yeniId();
    tables[id] = { id, no: 0, faz: 'lobi', sahip: pid, seats: [{ pid, name: NM_.misafirAd(name), renk: null, fig: null }, null, null, null, null, null], sira: [], ilk: 0, zar: null, olay: [], sonuc: null, sonKaz: null, touched: Date.now() };
    return json(res, 200, { ok: true, id });
  }
  const t = tables[String(b.id || '')];
  if (!t) return json(res, 404, { error: 'Bu masa kapanmış. Yeni masa aç.' });
  let s = seatOf(t, pid);
  if (act === 'join') {
    if (s < 0) {
      if (t.faz === 'oyun') return json(res, 409, { error: 'Bu masada oyun başladı. Bitince yeni oyuna katılabilirsin.' });
      const bos = t.seats.findIndex((x) => !x); if (bos < 0) return json(res, 409, { error: 'Masa dolu (6 kişi).' });
      t.seats[bos] = { pid, name: NM_.misafirAd(name, t.seats), renk: null, fig: null }; s = bos;
    } else { t.seats[s].name = name; if (t.seats[s].gitti && t.faz !== 'oyun') t.seats[s].gitti = false; }
    push(t); return json(res, 200, { ok: true, seat: s });
  }
  if (s < 0) return json(res, 403, { error: 'Bu masada değilsin.' });
  const me = t.seats[s];
  if (act === 'sec') { /* lobide renk ve taş seçimi: aynı renk ve aynı taş iki kişide olamaz */
    if (t.faz === 'oyun') return json(res, 409, { error: 'Oyun sürüyor.' });
    const renk = RENKLER.includes(b.renk) ? b.renk : me.renk, fig = typeof b.fig === 'string' && /^\w{1,20}$/.test(b.fig) ? b.fig : me.fig;
    if (renk && t.seats.some((x, i) => x && i !== s && !x.gitti && x.renk === renk)) return json(res, 409, { error: 'Bu renk alındı.' });
    if (fig && t.seats.some((x, i) => x && i !== s && !x.gitti && x.fig === fig)) return json(res, 409, { error: 'Bu taş alındı.' });
    me.renk = renk; me.fig = fig; push(t); return json(res, 200, { ok: true });
  }
  if (act === 'basla') { /* masa sahibi başlatır: en az 2 kişi, herkes rengini ve taşını seçmiş olmalı */
    if (t.sahip !== pid) return json(res, 403, { error: 'Oyunu masa sahibi başlatır.' });
    if (t.faz === 'oyun') return json(res, 409, { error: 'Oyun zaten sürüyor.' });
    const O = oyuncular(t); if (O.length < 2) return json(res, 409, { error: 'En az 2 kişi gerekli.' });
    if (O.some((i) => !t.seats[i].renk || !t.seats[i].fig)) return json(res, 409, { error: 'Herkes rengini ve taşını seçmeli.' });
    oyunKur(t); push(t); return json(res, 200, { ok: true });
  }
  if (act === 'zar' || act === 'oyna') { /* sıradaki olay: numara tutmalı (çift gönderim ve karışma olmasın) */
    if (t.faz !== 'oyun' || +b.no !== t.no) return json(res, 409, { error: 'Eski oyun.' });
    if (+b.i !== t.olay.length) return json(res, 409, { error: 'Sıra karıştı.', olay: t.olay });
    if (act === 'zar') olayEkle(t, { t: 'zar', s, v: 1 + Math.floor(Math.random() * 6) });
    else { const h = +b.h; if (!(h >= 0 && h < 4)) return json(res, 400, { error: 'Bozuk hamle.' }); olayEkle(t, { t: 'oyna', s, h }); }
    return json(res, 200, { ok: true });
  }
  if (act === 'bitti') { /* oyun sonu sıralaması (renkler, 1.'den sonuncuya); puan her oyun için bir kez */
    if (+b.no !== t.no || t.faz !== 'oyun') return json(res, 200, { ok: true });
    const sira = Array.isArray(b.sira) ? b.sira.filter((r) => RENKLER.includes(r)).slice(0, 6) : [];
    if (!sira.length) return json(res, 400, { error: 'Sıralama yok.' });
    t.faz = 'bitti'; t.sonuc = sira; t.sonKaz = sira[0];
    const kim = (r) => t.seats.find((x) => x && x.renk === r), n = t.sira.length;
    sira.forEach((r, i) => { const x = kim(r); if (!x || x.gitti) return; const p = i === 0 ? 20 : i === 1 && n >= 3 ? 10 : i === 2 && n >= 5 ? 5 : 0;
      if (p) RK.win(x.name, 'kizma', p); else if (i === sira.length - 1) RK.lose(x.name, 'kizma'); });
    push(t); return json(res, 200, { ok: true });
  }
  if (act === 'yeni') { /* yeni oyun: aynı kişiler, aynı renkler; geçen oyunun birincisi başlar */
    if (t.faz === 'oyun') return json(res, 409, { error: 'Oyun sürüyor.' });
    t.seats.forEach((x, i) => { if (x && x.gitti) t.seats[i] = null; });
    if (oyuncular(t).length < 2) { t.faz = 'lobi'; push(t); return json(res, 200, { ok: true, lobi: true }); }
    oyunKur(t); push(t); return json(res, 200, { ok: true });
  }
  if (act === 'lobi') { if (t.faz === 'oyun') return json(res, 409, { error: 'Oyun sürüyor.' }); t.seats.forEach((x, i) => { if (x && x.gitti) t.seats[i] = null; }); t.faz = 'lobi'; push(t); return json(res, 200, { ok: true }); }
  if (act === 'ayril') {
    if (t.faz === 'oyun' && !me.gitti) { me.gitti = true; RK.penalty(me.name, 10, 'kizma'); olayEkle(t, { t: 'ayril', s }); }
    else t.seats[s] = null;
    if (t.sahip === pid) { const yeni = t.seats.find((x) => x && !x.gitti); if (yeni) t.sahip = yeni.pid; }
    if (!t.seats.some((x) => x && !x.gitti)) delete tables[t.id]; else push(t); return json(res, 200, { ok: true });
  }
  return json(res, 400, { error: 'Bilinmeyen işlem.' });
}
// boş masalar 2 saat sonra kapanır
setInterval(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 2 * 3600e3 && ![...clients].some((c) => c.id === id)) delete tables[id]; } }, 10 * 60e3).unref();
try { require('./hatalog.js').temizlikEkle(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 20 * 60e3 && ![...clients].some((c) => c.id === id)) delete tables[id]; } }); } catch (e) {} /* bellek sıkışınca: 20 dakikadır dokunulmamış ve kimsenin bağlı olmadığı masalar */
function adminList() { return Object.values(tables).map((t) => ({ id: t.id, oyun: 'Kızma Birader', oyuncular: t.seats.filter(Boolean).map((s) => ({ ad: s.name })) })); }
module.exports = { events, api, adminList };
