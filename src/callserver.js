// Oyun içi sesli/görüntülü arama: yalnızca bağlantı kurma mesajlarını aktarır (görüntü ve ses kişiler arasında doğrudan gider)
const rooms = {}; // room -> Map(peer -> { res, name, pid })
function send(res, ev, data) { try { res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) {} }
const crypto = require('crypto');
const ph = (pid) => crypto.createHash('sha1').update(String(pid)).digest('hex').slice(0, 10);
// kimlik açık gönderilmez, yalnızca özeti (oturduğu yeri bulmak için)
function members(room) { const r = rooms[room]; return r ? [...r.entries()].map(([peer, m]) => ({ peer, name: m.name, ph: ph(m.pid), cam: m.cam !== false, mic: m.mic !== false, rot: !!m.rot })) : []; }
const watchers = {}; // room -> Set(res): masada olup aramaya henüz katılmamış olanlar (zil için)
function announce(room) { const list = members(room); const r = rooms[room]; if (r) for (const m of r.values()) send(m.res, 'members', list); const w = watchers[room]; if (w) for (const res of w) send(res, 'members', list); }
function watch(req, res, url) {
  const room = String(url.searchParams.get('room') || '').slice(0, 60); if (!room) { res.writeHead(400); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n'); (watchers[room] = watchers[room] || new Set()).add(res); send(res, 'members', members(room));
  const ka = setInterval(() => { try { res.write(': k\n\n'); } catch (e) {} }, 20000);
  req.on('close', () => { clearInterval(ka); const w = watchers[room]; if (w) { w.delete(res); if (!w.size) delete watchers[room]; } });
}
function cur0(r, peer, res) { const c = r.get(peer); return !!(c && c.res === res && !c.left); }
function events(req, res, url) {
  const room = String(url.searchParams.get('room') || '').slice(0, 60), peer = String(url.searchParams.get('peer') || '').slice(0, 40);
  const name = String(url.searchParams.get('name') || 'Oyuncu').slice(0, 20), pid = String(url.searchParams.get('pid') || '').slice(0, 40);
  if (!room || !peer) { res.writeHead(400); return res.end(); }
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  const r = rooms[room] || (rooms[room] = new Map());
  const old = r.get(peer); if (old) try { old.res.end(); } catch (e) {}
  if (pid) for (const [k, v] of r) if (k !== peer && v.pid === pid) { v.left = true; r.delete(k); try { v.res.end(); } catch (e) {} } /* sayfası yenilenen kişinin eski hayaleti kalmasın */
  r.set(peer, { res, name, pid, cam: url.searchParams.get('cam') !== '0' });
  announce(room);
  const ka = setInterval(() => { try { res.write(': k\n\n'); } catch (e) {} }, 20000);
  req.on('close', () => { clearInterval(ka); /* uygulamadan çıkıp dönen kişi görüşmeden düşmesin: 60 sn bekle */ setTimeout(() => { const cur = r.get(peer); if (cur && cur.res === res) { r.delete(peer); if (!r.size) { if (rooms[room] === r) delete rooms[room]; } else announce(room); } }, cur0(r, peer, res) ? 60e3 : 0); });
}
function api(act, b, res, json) {
  const r = rooms[b.room]; if (!r) return json(res, 404, { error: 'Arama odası yok.' });
  if (act === 'signal') { const to = r.get(b.to); if (to) send(to.res, 'signal', { from: b.from, data: b.data }); return json(res, 200, { ok: true }); }
  if (act === 'leave') { const me = r.get(b.from); if (me) { me.left = true; r.delete(b.from); try { me.res.end(); } catch (e) {} if (!r.size) delete rooms[b.room]; else announce(b.room); } return json(res, 200, { ok: true }); }
  if (act === 'state') { const me = r.get(b.from); if (me) { me.cam = !!b.cam; me.mic = !!b.mic; me.rot = !!b.rot; announce(b.room); } return json(res, 200, { ok: true }); }
  return json(res, 400, { error: 'Bilinmeyen işlem.' });
}
module.exports = { events, api, watch };
