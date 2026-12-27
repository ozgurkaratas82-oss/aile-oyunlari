// Yönetici istatistiği: hangi oyunda günde kaç masa açıldı (Türkiye saatine göre). Upstash varsa orada kalıcı.
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const KEY = 'aile-istatistik';
let D = {}; // 'YYYY-MM-DD' -> { 'okey:online': 3, 'batak:bot': 5, ... }
function up(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const ready = (UP && UPT && typeof fetch === 'function') ? up(['GET', KEY]).then((r) => { try { const d = JSON.parse(r.result || '{}'); for (const day of Object.keys(d)) { D[day] = D[day] || {}; for (const k of Object.keys(d[day])) D[day][k] = Math.max(D[day][k] || 0, d[day][k]); } } catch (e) {} }).catch(() => {}) : Promise.resolve();
function today(off) { return new Date(Date.now() + 3 * 3600e3 - (off || 0) * 864e5).toISOString().slice(0, 10); }
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => {
  const keep = new Set([...Array(31)].map((_, i) => today(i))); for (const k of Object.keys(D)) if (!keep.has(k)) delete D[k];
  if (UP && UPT && typeof fetch === 'function') up(['SET', KEY, JSON.stringify(D)]).catch(() => {});
}, 3000); }
// oyun: tombala | tavla | okey | batak ; tür: online | bot
function hit(game, kind) { ready.then(() => { const d = today(); D[d] = D[d] || {}; const k = game + ':' + (kind === 'bot' ? 'bot' : 'online'); D[d][k] = (D[d][k] || 0) + 1; save(); }); }
function summary() {
  const games = ['tombala', 'tavla', 'okey', 'batak', 'pisti', 'yedili'], kinds = ['online', 'bot'];
  const sum = (days) => { const o = {}; games.forEach((g) => kinds.forEach((k) => { o[g + ':' + k] = days.reduce((a, d) => a + ((D[d] || {})[g + ':' + k] || 0), 0); })); return o; };
  const d7 = [...Array(7)].map((_, i) => today(i)), d30 = [...Array(30)].map((_, i) => today(i));
  return { bugun: sum([today()]), dun: sum([today(1)]), hafta: sum(d7), ay: sum(d30), gunler: d7.map((d) => ({ gun: d, say: sum([d]) })) };
}
/* herkese açık: son 7 günde en çok oynanan oyunlar (masa/oyun açılış sayısı, online + bilgisayara karşı) */
function populer(gun) { const g = {}; [...Array(gun || 7)].map((_, i) => today(i)).forEach((d) => { const o = D[d] || {}; for (const k in o) { const oy = k.split(':')[0]; g[oy] = (g[oy] || 0) + o[k]; } });
  return Object.keys(g).map((k) => ({ oyun: k, say: g[k] })).sort((a, b) => b.say - a.say); }
module.exports = { hit, summary, populer };
