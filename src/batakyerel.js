// Aile Oyunları — Batak bilgisayara karşı oyun telefonun içinde çalışır (internet olmasa da oynanır).
// Sunucudaki masa kodunun aynısı (batakserver.js) tarayıcıda çalışır; sayfa sunucuyla konuşuyormuş gibi konuşur.
// Online masalar eskisi gibi sunucuda kalır. Yerel masaların numarası 'y' ile başlar.
const BK = require('./batakserver.js');
const B = require('./batakrules.js');
const KEY = 'batak_yerel';
const realFetch = window.fetch.bind(window);
const RealES = window.EventSource;
window.__aoFetch = window.__aoFetch || realFetch;
const isY = (id) => typeof id === 'string' && /^y/.test(id);

function save() {
  try {
    const keep = {};
    for (const [id, t] of Object.entries(BK.tables)) if (isY(id) && (t.seats.some((x) => x && !x.bot) || t.seats.some((x) => x && x.back))) keep[id] = JSON.parse(JSON.stringify(t, (k, v) => (/TO$|Timer$/.test(k) ? undefined : v)));
    localStorage.setItem(KEY, JSON.stringify(keep));
  } catch (e) {}
}
// açılışta yarım oyunlar kaldığı yerden (sunucunun yeniden açılışta yaptığının aynısı)
(function restore() {
  let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  for (const [id, t] of Object.entries(d)) {
    if (!isY(id) || Date.now() - (t.touched || 0) > 7 * 24 * 3600e3) continue; // telefonda bir hafta saklanır
    t.izin = {}; BK.tables[id] = t;
    try {
      if (t.trick && t.trick.length === 4) { const w = B.winning(t.trick, t.trump).s; t.last = { cards: t.trick, w }; t.trick = []; t.turn = w; t.turnAt = Date.now(); if (!t.hands[0].length) { BK._t.endRound(t); continue; } }
      if (t.phase === 'end' || t.phase === 'over') t.nextTO = setTimeout(() => BK._t.nextRound(t), 20000);
      if (t.turnAt) t.turnAt = Date.now(); BK._t.schedule(t);
    } catch (e) { delete BK.tables[id]; }
  }
})();

function local(act, b) {
  return new Promise((ok) => {
    BK.api(act, b, null, (res, code, obj) => { save(); ok(new Response(JSON.stringify(obj), { status: code, headers: { 'Content-Type': 'application/json' } })); });
  });
}
window.fetch = function (u, o) {
  try {
    if (typeof u === 'string' && u.indexOf('/api/batak/') === 0 && o && o.body) {
      const act = u.slice(11); const b = JSON.parse(o.body);
      if ((act === 'create' && b.bots && navigator.onLine === false) || isY(b.id)) return local(act, b);
      // internet varken eskisi gibi sunucuda; sunucuya ulaşılamazsa bilgisayara karşı oyun telefonda başlar
      if (act === 'create' && b.bots) return realFetch(u, o).catch(() => local(act, b));
    }
  } catch (e) {}
  return realFetch(u, o);
};

// yerel masanın olay akışı (sunucudaki /batak/events'in aynısı, ağsız)
function FakeES(url) {
  const me = this; const L = {}; let closeFn = null;
  this.readyState = 0; this.onerror = null; this.onopen = null;
  this.addEventListener = (ev, fn) => { (L[ev] = L[ev] || []).push(fn); };
  this.removeEventListener = (ev, fn) => { L[ev] = (L[ev] || []).filter((x) => x !== fn); };
  this.close = () => { if (me.readyState === 2) return; me.readyState = 2; if (closeFn) { const f = closeFn; closeFn = null; f(); } save(); };
  const res = {
    writeHead() {},
    write(s) {
      if (me.readyState === 2) return;
      const m = /^event: (\w+)\ndata: ([\s\S]*)\n\n$/.exec(s); if (!m) return;
      const ev = m[1], data = m[2]; if (ev === 'table' || ev === 'gone') save();
      setTimeout(() => { if (me.readyState === 2) return; (L[ev] || []).forEach((fn) => { try { fn({ data }); } catch (e) { console.error(e); } }); }, 0);
    },
  };
  const req = { on(ev, fn) { if (ev === 'close') closeFn = fn; } };
  setTimeout(() => { if (me.readyState === 2) return; me.readyState = 1; try { me.onopen && me.onopen({}); } catch (e) {} BK.events(req, res, new URL(url, location.href)); }, 0);
}
FakeES.CONNECTING = 0; FakeES.OPEN = 1; FakeES.CLOSED = 2;
window.EventSource = function (url, opt) {
  try { const u = new URL(url, location.href); if (u.pathname === '/batak/events' && isY(u.searchParams.get('table') || '')) return new FakeES(url); } catch (e) {}
  return new RealES(url, opt);
};
window.EventSource.CONNECTING = 0; window.EventSource.OPEN = 1; window.EventSource.CLOSED = 2;
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.BKY = { tables: BK.tables, save };
