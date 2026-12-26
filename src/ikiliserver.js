const NM_ = require('./names.js');
// Aile Oyunları — iki kişilik masa oyunları (Dama, Mangala) için online masalar.
// Sunucu kuralları bilmez: hamleleri sırayla saklar ve aktarır; iki telefon aynı kurallarla aynı oyunu oynatır.
// Bağlantısı kopan oyuncu geri gelince saklanan hamlelerden oyunu kaldığı yerden kurar.
const crypto = require('crypto');
const RK = require('./ranks.js'); // beceri puanı: online kazanan +20, kaybeden kaybetme sayısı, yarıda bırakan -10
const OYUNLAR = { dama: 'Dama', mangala: 'Mangala' };
const tables = {};            // id -> masa
const clients = new Set();    // { res, pid, id }
const phOf = (pid) => crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10);
function send(c, ev, d) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch (e) {} }
function online(t, pid) { for (const c of clients) if (c.id === t.id && c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((s) => s && s.pid === pid); }
function pub(t, pid) {
  return { id: t.id, oyun: t.oyun, no: t.no, ilk: t.ilk, zar: t.zar, ben: seatOf(t, pid), hamleler: t.hamleler, bitti: t.bitti,
    seats: t.seats.map((s) => (s ? { name: s.name, online: online(t, s.pid), ph: phOf(s.pid) } : null)) };
}
function push(t) { t.touched = Date.now(); for (const c of clients) if (c.id === t.id) send(c, 'masa', pub(t, c.pid)); }
/* kim başlar: iki oyuncu zar atar, büyük atan başlar; eşitse yeniden (her tur gönderilir, ekranda aynı zarlar görünür) */
function zarAt2() { const T = []; for (;;) { const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6); T.push([a, b]); if (a !== b) return { turlar: T, ilk: a > b ? 0 : 1 }; } }
function yeniId(o) { let id; do { id = o.charAt(0) + crypto.randomBytes(3).toString('hex'); } while (tables[id]); return id; }
const temiz = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);

function events(oyun, req, res, url) {
  const id = String(url.searchParams.get('id') || ''), pid = String(url.searchParams.get('pid') || '').slice(0, 40);
  const t = tables[id];
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  if (!t || t.oyun !== oyun) { send({ res }, 'yok', {}); return res.end(); }
  const c = { res, pid, id }; clients.add(c); push(t);
  const ka = setInterval(() => { try { res.write(': k\n\n'); } catch (e) {} }, 20000);
  req.on('close', () => { clearInterval(ka); clients.delete(c); setTimeout(() => { if (tables[id]) push(tables[id]); }, 1500); });
}

function api(oyun, act, b, res, json) {
  if (!OYUNLAR[oyun]) return json(res, 404, { error: 'Oyun yok.' });
  const pid = String(b.pid || '').slice(0, 40), name = temiz(b.name, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if (act === 'create') {
    const id = yeniId(oyun);
    const z = zarAt2(); tables[id] = { id, oyun, no: 0, ilk: z.ilk, zar: z.turlar, seats: [{ pid, name: NM_.misafirAd(name) }, null], hamleler: [], bitti: null, touched: Date.now() };
    return json(res, 200, { ok: true, id });
  }
  const t = tables[String(b.id || '')];
  if (!t || t.oyun !== oyun) return json(res, 404, { error: 'Bu masa kapanmış. Yeni masa aç.' });
  let s = seatOf(t, pid);
  if (act === 'join') {
    if (s < 0) { const bos = t.seats.findIndex((x) => !x); if (bos < 0) return json(res, 409, { error: 'Masa dolu.' }); t.seats[bos] = { pid, name: NM_.misafirAd(name, t.seats) }; s = bos; }
    else t.seats[s].name = name;
    push(t); return json(res, 200, { ok: true, seat: s });
  }
  if (s < 0) return json(res, 403, { error: 'Bu masada değilsin.' });
  if (act === 'hamle') { /* sıradaki hamle: numarası tutmalı (çift gönderim ve karışma olmasın) */
    if (+b.no !== t.no) return json(res, 409, { error: 'Eski oyun.' });
    if (+b.i !== t.hamleler.length) return json(res, 409, { error: 'Sıra karıştı.', hamleler: t.hamleler });
    const h = b.h; if (h == null || JSON.stringify(h).length > 400) return json(res, 400, { error: 'Bozuk hamle.' });
    t.hamleler.push({ s, h }); t.touched = Date.now();
    for (const c of clients) if (c.id === t.id) send(c, 'hamle', { no: t.no, i: t.hamleler.length - 1, s, h });
    return json(res, 200, { ok: true });
  }
  if (act === 'bitti') { /* oyun sonu: kazanan sıra no (0/1), berabere -1; puan her oyun için bir kez */
    if (+b.no !== t.no || t.bitti) return json(res, 200, { ok: true });
    const k = +b.kaz; t.bitti = { kaz: k === 0 || k === 1 ? k : -1 };
    if (t.seats[0] && t.seats[1] && (k === 0 || k === 1)) { RK.win(t.seats[k].name, oyun, 20); RK.lose(t.seats[1 - k].name, oyun); }
    push(t); return json(res, 200, { ok: true });
  }
  if (act === 'yeni') { if (t.hamleler.length && !t.bitti && t.seats[1 - s]) { RK.penalty(t.seats[s].name, 10, oyun); } { const k = t.bitti ? t.bitti.kaz : -1; if (k === 0 || k === 1) { t.ilk = k; t.zar = null; } else { const z = zarAt2(); t.ilk = z.ilk; t.zar = z.turlar; } } t.no++; t.hamleler = []; t.bitti = null; push(t); return json(res, 200, { ok: true }); }
  if (act === 'ayril') {
    if (t.hamleler.length && !t.bitti && t.seats[1 - s]) { t.bitti = { kaz: 1 - s, terk: true }; RK.penalty(t.seats[s].name, 10, oyun); RK.win(t.seats[1 - s].name, oyun, 20); }
    t.seats[s] = null; if (!t.seats.some(Boolean)) delete tables[t.id]; else push(t); return json(res, 200, { ok: true });
  }
  return json(res, 400, { error: 'Bilinmeyen işlem.' });
}
// boş masalar 2 saat sonra kapanır
setInterval(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 2 * 3600e3 && ![...clients].some((c) => c.id === id)) delete tables[id]; } }, 10 * 60e3).unref();
try { require('./hatalog.js').temizlikEkle(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 20 * 60e3 && ![...clients].some((c) => c.id === id)) delete tables[id]; } }); } catch (e) {} /* bellek sıkışınca: 20 dakikadır dokunulmamış ve kimsenin bağlı olmadığı masalar */
function adminList() { return Object.values(tables).map((t) => ({ id: t.id, oyun: OYUNLAR[t.oyun], oyuncular: t.seats.filter(Boolean).map((s) => ({ ad: s.name })) })); }
module.exports = { events, api, adminList };
