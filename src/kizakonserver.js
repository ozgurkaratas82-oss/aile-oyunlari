// Aile Oyunları — Pars Kızakta online yarış masaları (2–5 kişi).
// Sunucu pisti bilmez: yarış başlarken herkese aynı tohumu (seed) ve başlama anını verir, her telefon aynı pisti kurar.
// Yarışta herkes kendi konumunu gönderir, sunucu masadakilere saniyede ~7 kez dağıtır. Bitiş sırası sunucuda tutulur.
// 3 kişiden azsa eksik yarışçılar bilgisayardan gelir (en az 3 yarışçı); onları masa sahibinin telefonu sürer ve konumlarını gönderir.
// Beceri puanını her oyuncu kendi sırasıyla /api/kizak/sonuc'a yazar (aynı kurallar).
const crypto = require('crypto');
const NM_ = require('./names.js');
const MASKOTLAR = ['pars', 'tarcin', 'leksa'];
const tables = {};            // id -> masa
const clients = new Set();    // { res, pid, id }
const phOf = (pid) => crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10);
const temiz = (s, n) => String(s || '').replace(/[<>]/g, '').slice(0, n);
function send(c, ev, d) { try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(d)}\n\n`); } catch (e) {} }
function online(t, pid) { for (const c of clients) if (c.id === t.id && c.pid === pid) return true; return false; }
function seatOf(t, pid) { return t.seats.findIndex((s) => s && s.pid === pid); }
const katilan = (t) => oyuncular(t).concat([...Array(t.botSay || 0).keys()].map((i) => 'b' + i)); /* insanlar + bilgisayar yarışçıları */
const oyuncular = (t) => t.seats.map((s, i) => (s && !s.gitti ? i : -1)).filter((i) => i >= 0);
function pub(t, pid) {
  return { id: t.id, no: t.no, faz: t.faz, sahip: seatOf(t, t.sahip), ben: seatOf(t, pid), bol: t.bol, seed: t.seed, botSay: t.botSay || 0, kalan: t.basT ? t.basT - Date.now() : 0, sonuc: t.sonuc, bitis: t.bitis.map((b) => b.s),
    seats: t.seats.map((s) => (s ? { name: s.name, maskot: s.maskot, sapka: s.sapka, arac: s.arac, gitti: !!s.gitti, online: online(t, s.pid), ph: phOf(s.pid) } : null)) };
}
function push(t) { t.touched = Date.now(); for (const c of clients) if (c.id === t.id) send(c, 'masa', pub(t, c.pid)); }
function yeniId() { let id; do { id = 'z' + crypto.randomBytes(3).toString('hex'); } while (tables[id]); return id; }
function kostAl(b, s) { if (MASKOTLAR.includes(b.maskot)) s.maskot = b.maskot; if (typeof b.sapka === 'string' && /^\w{1,20}$/.test(b.sapka)) s.sapka = b.sapka; if (b.arac === 'simit' || b.arac === 'kizak') s.arac = b.arac; }

/* yarış sonu: bitenler bitiş sırasıyla, bitiremeyenler pistte nerede kaldıysa ona göre; puanlar oyunun kendi sıralamasına ve maskot puanına yazılır */
function sonuclandir(t) {
  if (t.faz !== 'yaris') return; clearTimeout(t.sonT);
  const O = katilan(t), biten = t.bitis.map((b) => b.s), kalan = O.filter((s) => !biten.includes(s)).sort((a, b) => ((t.poz[a] || {}).z || 0) - ((t.poz[b] || {}).z || 0));
  t.sonuc = biten.filter((s) => O.includes(s)).concat(kalan); t.faz = 'bitti'; push(t);
}
/* konumları masadakilere dağıt (yalnız yarışta) */
setInterval(() => { for (const t of Object.values(tables)) { if (t.faz !== 'yaris' || !t.pozKirli) continue; t.pozKirli = false; const p = []; for (const [s, v] of Object.entries(t.poz)) p.push([s[0] === 'b' ? s : +s, v.z, v.x, v.y, v.yon, v.k, v.h || 0]); for (const c of clients) if (c.id === t.id) send(c, 'k', p); } }, 140).unref();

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

function api(act, b, res, json) {
  const pid = String(b.pid || '').slice(0, 40), name = temiz(b.name, 20) || 'Oyuncu';
  if (!pid) return json(res, 400, { error: 'Kimlik yok.' });
  if (act === 'create') {
    const id = yeniId(), s = { pid, name: NM_.misafirAd(name), maskot: 'pars', sapka: 'yok', arac: 'simit' }; kostAl(b, s);
    tables[id] = { id, no: 0, faz: 'lobi', sahip: pid, seats: [s, null, null, null, null], bol: 0, seed: 0, basT: 0, bitis: [], poz: {}, sonuc: null, touched: Date.now() };
    return json(res, 200, { ok: true, id });
  }
  const t = tables[String(b.id || '')];
  if (!t) return json(res, 404, { error: 'Bu masa kapanmış. Yeni masa aç.' });
  let s = seatOf(t, pid);
  if (act === 'join') {
    if (s < 0) {
      if (t.faz === 'yaris') return json(res, 409, { error: 'Bu masada yarış başladı. Bitince katılabilirsin.' });
      const bos = t.seats.findIndex((x) => !x); if (bos < 0) return json(res, 409, { error: 'Masa dolu (5 kişi).' });
      t.seats[bos] = { pid, name: NM_.misafirAd(name, t.seats), maskot: 'pars', sapka: 'yok', arac: 'simit' }; s = bos;
    } else { t.seats[s].name = name; if (t.seats[s].gitti && t.faz !== 'yaris') t.seats[s].gitti = false; }
    kostAl(b, t.seats[s]); push(t); return json(res, 200, { ok: true, seat: s });
  }
  if (s < 0) return json(res, 403, { error: 'Bu masada değilsin.' });
  const me = t.seats[s];
  if (act === 'sec') { if (t.faz === 'yaris') return json(res, 409, { error: 'Yarış sürüyor.' }); kostAl(b, me); push(t); return json(res, 200, { ok: true }); }
  if (act === 'basla') { /* masa sahibi başlatır: en az 2 kişi; herkese aynı pist ve 5 sn sonra aynı anda başlama */
    if (t.sahip !== pid) return json(res, 403, { error: 'Yarışı masa sahibi başlatır.' });
    if (t.faz === 'yaris') return json(res, 409, { error: 'Yarış zaten sürüyor.' });
    t.seats.forEach((x, i) => { if (x && x.gitti) t.seats[i] = null; });
    if (oyuncular(t).length < 2) return json(res, 409, { error: 'En az 2 kişi gerekli. Davet linkini gönder.' });
    t.no++; t.faz = 'yaris'; t.bol = Math.max(0, Math.min(400, parseInt(b.bol, 10) || 0)); t.botSay = Math.max(0, 3 - oyuncular(t).length); t.seed = 1 + crypto.randomInt(1, 1e6); t.basT = Date.now() + 5000; t.bitis = []; t.poz = {}; t.sonuc = null;
    clearTimeout(t.sonT); t.sonT = setTimeout(() => sonuclandir(t), 5 * 60e3); /* en geç 5 dakikada biter */
    push(t); return json(res, 200, { ok: true });
  }
  if (act === 'konum') { if (t.faz !== 'yaris' || +b.no !== t.no) return json(res, 200, { ok: false }); const n = (v) => Math.round((+v || 0) * 100) / 100; t.poz[s] = { z: n(b.z), x: n(b.x), y: n(b.y), yon: n(b.yon), k: b.k ? 1 : 0, h: b.h ? 1 : 0 };
    if (t.sahip === pid && Array.isArray(b.bot)) b.bot.slice(0, t.botSay || 0).forEach((v, i) => { if (Array.isArray(v)) t.poz['b' + i] = { z: n(v[0]), x: n(v[1]), y: n(v[2]), yon: n(v[3]), k: v[4] ? 1 : 0 }; });
    t.pozKirli = true; t.touched = Date.now(); return json(res, 200, { ok: true }); }
  if (act === 'bitti') { /* çizgiyi geçti: bitiş sırasına girer; herkes bitirince ya da ilk bitirenden 40 sn sonra yarış sonuçlanır */
    if (t.faz !== 'yaris' || +b.no !== t.no) return json(res, 200, { ok: true });
    const kim = b.bot != null ? (t.sahip === pid && +b.bot >= 0 && +b.bot < (t.botSay || 0) ? 'b' + (+b.bot) : null) : s; if (kim == null) return json(res, 200, { ok: true });
    if (!t.bitis.some((x) => x.s === kim)) t.bitis.push({ s: kim, t: Date.now() });
    if (t.bitis.length === 1) { clearTimeout(t.sonT); t.sonT = setTimeout(() => sonuclandir(t), 40e3); }
    if (katilan(t).every((i) => t.bitis.some((x) => x.s === i))) sonuclandir(t); else push(t);
    return json(res, 200, { ok: true });
  }
  if (act === 'lobi') { if (t.faz === 'yaris') return json(res, 409, { error: 'Yarış sürüyor.' }); t.seats.forEach((x, i) => { if (x && x.gitti) t.seats[i] = null; }); t.faz = 'lobi'; push(t); return json(res, 200, { ok: true }); }
  if (act === 'ayril') {
    if (t.faz === 'yaris' && !me.gitti) { me.gitti = true; if (oyuncular(t).length && katilan(t).every((i) => t.bitis.some((x) => x.s === i || (typeof i === 'string')))) sonuclandir(t); }
    else t.seats[s] = null;
    if (t.sahip === pid) { const yeni = t.seats.find((x) => x && !x.gitti); if (yeni) t.sahip = yeni.pid; }
    if (!t.seats.some((x) => x && !x.gitti)) { clearTimeout(t.sonT); delete tables[t.id]; } else push(t); return json(res, 200, { ok: true });
  }
  return json(res, 400, { error: 'Bilinmeyen işlem.' });
}
// boş masalar kapanır
setInterval(() => { const now = Date.now(); for (const id of Object.keys(tables)) { const t = tables[id]; if (now - t.touched > 2 * 3600e3 && ![...clients].some((c) => c.id === id)) { clearTimeout(t.sonT); delete tables[id]; } } }, 10 * 60e3).unref();
function adminList() { return Object.values(tables).map((t) => ({ id: t.id, oyun: 'Pars Kızakta', oyuncular: t.seats.filter(Boolean).map((s) => ({ ad: s.name })) })); }
module.exports = { events, api, adminList };
