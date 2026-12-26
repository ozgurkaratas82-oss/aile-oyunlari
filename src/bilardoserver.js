const NM_ = require('./names.js');
// Aile Oyunları — Bilardo online masaları (2 kişi). Sunucu yalnızca aktarır:
// vuran oyuncu vuruşu (açı, güç, falso) gönderir, rakibin telefonu aynı vuruşu oynatır;
// toplar durunca vuran oyuncunun telefonu son durumu (topların yeri, sıra, puan) gönderir, herkes ona eşitlenir.
const crypto = require('crypto');
const RK = require('./ranks.js'); // beceri puanı: online kazanan +20, kaybeden kaybetme sayısı, yarıda bırakan -10
const tables = {};            // id -> masa
const clients = new Set();    // { res, pid, id }
const phOf = (pid) => crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10);
function send(c, ev, d) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch (e) {} }
function online(t, pid) { for (const c of clients) if (c.id === t.id && c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((s) => s && s.pid === pid); }
function pub(t, pid) {
  return { id: t.id, oyun: t.oyun, varyant: t.varyant, no: t.no, ilk: t.ilk, para: t.para, ben: seatOf(t, pid), durum: t.durum || null,
    seats: t.seats.map((s) => (s ? { name: s.name, online: online(t, s.pid), ph: phOf(s.pid) } : null)) };
}
function push(t) { t.touched = Date.now(); for (const c of clients) if (c.id === t.id) send(c, 'masa', pub(t, c.pid)); }
/* açılışı kim yapar: ilk oyunda yazı tura (0 = yazı → 1. oyuncu, 1 = tura → 2. oyuncu); sonraki oyunda son kazanan açar */
function yeniId() { let id; do { id = 'b' + crypto.randomBytes(3).toString('hex'); } while (tables[id]); return id; }
const temiz = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);

function events(req, res, url) {
  const id = String(url.searchParams.get('id') || ''), pid = String(url.searchParams.get('pid') || '').slice(0, 40);
  const t = tables[id];
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  if (!t) { send({ res }, 'yok', {}); return res.end(); }
  const c = { res, pid, id }; clients.add(c); push(t);
  const ka = setInterval(() => { try { res.write(': k\n\n'); } catch (e) {} }, 20000);
  req.on('close', () => { clearInterval(ka); clients.delete(c); const tt = tables[id]; if (tt) setTimeout(() => { if (tables[id]) push(tables[id]); }, 1500); });
}

function api(act, b, res, json) {
  const pid = String(b.pid || '').slice(0, 40), name = temiz(b.name, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if (act === 'create') {
    const id = yeniId(), oyun = b.oyun === '3' ? '3' : '8', varyant = b.varyant === 'bant' ? 'bant' : 'serbest';
    const pz = Math.random() < .5 ? 0 : 1; tables[id] = { id, oyun, varyant, no: 0, ilk: pz, para: pz, seats: [{ pid, name: NM_.misafirAd(name) }, null], durum: null, touched: Date.now() };
    return json(res, 200, { ok: true, id });
  }
  const t = tables[String(b.id || '')];
  if (!t) return json(res, 404, { error: 'Bu masa kapanmış. Yeni masa aç.' });
  if (act === 'bilgi') return json(res, 200, { ok: true, oyun: t.oyun, varyant: t.varyant });
  let s = seatOf(t, pid);
  if (act === 'join') {
    if (s < 0) { const bos = t.seats.findIndex((x) => !x); if (bos < 0) return json(res, 409, { error: 'Masa dolu.' }); t.seats[bos] = { pid, name: NM_.misafirAd(name, t.seats) }; s = bos; }
    else t.seats[s].name = name;
    push(t); return json(res, 200, { ok: true, seat: s });
  }
  if (s < 0) return json(res, 403, { error: 'Bu masada değilsin.' });
  if (act === 'vurus') { /* vuruşu rakibe aktar */
    const sh = b.shot || {}; const v = { no: +sh.no || 0, aci: +sh.aci || 0, g: Math.max(0, Math.min(1, +sh.g || 0)), falso: Array.isArray(sh.falso) ? sh.falso.slice(0, 2).map(Number) : [0, 0], bx: +sh.bx || 0, by: +sh.by || 0, s };
    t.touched = Date.now(); for (const c of clients) if (c.id === t.id && c.pid !== pid) send(c, 'vurus', v);
    return json(res, 200, { ok: true });
  }
  if (act === 'durum') { const d = b.durum; if (!d || typeof d !== 'object' || JSON.stringify(d).length > 6000) return json(res, 400, { error: 'Bozuk durum.' }); t.durum = d;
    if (+d.kaz >= 0 && +d.kaz <= 1 && t.puanNo !== t.no && t.seats[0] && t.seats[1]) { t.puanNo = t.no; const k = +d.kaz; RK.win(t.seats[k].name, 'bilardo', 20); RK.lose(t.seats[1 - k].name, 'bilardo'); }
    push(t); return json(res, 200, { ok: true }); }
  if (act === 'yeni') { { const k = t.durum && +t.durum.kaz >= 0 ? +t.durum.kaz : +b.kaz; if (k === 0 || k === 1) { t.ilk = k; t.para = null; } else { t.ilk = t.para = Math.random() < .5 ? 0 : 1; } } t.no++; t.durum = null; push(t); for (const c of clients) if (c.id === t.id) send(c, 'yeni', { no: t.no }); return json(res, 200, { ok: true }); }
  if (act === 'ayril') { if (t.durum && !(+t.durum.kaz >= 0) && t.puanNo !== t.no && t.seats[1 - s]) { t.puanNo = t.no; RK.penalty(t.seats[s].name, 10, 'bilardo'); } t.seats[s] = null; if (!t.seats.some(Boolean)) delete tables[t.id]; else { t.durum = null; push(t); } return json(res, 200, { ok: true }); }
  return json(res, 400, { error: 'Bilinmeyen işlem.' });
}
// boş masalar 2 saat sonra kapanır
setInterval(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 2 * 3600e3 && ![...clients].some((c) => c.id === id)) delete tables[id]; } }, 10 * 60e3).unref();
try { require('./hatalog.js').temizlikEkle(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 20 * 60e3 && ![...clients].some((c) => c.id === id)) delete tables[id]; } }); } catch (e) {} /* bellek sıkışınca: 20 dakikadır dokunulmamış ve kimsenin bağlı olmadığı masalar */
function adminList() { return Object.values(tables).map((t) => ({ id: t.id, oyun: t.oyun === '3' ? '3 Top' : '8 Top', oyuncular: t.seats.filter(Boolean).map((s) => ({ ad: s.name })) })); }
module.exports = { events, api, adminList };
