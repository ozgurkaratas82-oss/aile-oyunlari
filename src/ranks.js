// Aile Oyunları — beceri puanı ve unvan (101 Plus'taki gibi: Acemi → Usta)
// Puan oyundan bağımsız birikir; oyuncu adına göre tutulur (aynı ad = aynı kişi)
const fs = require('fs'), path = require('path');
const BASE = process.pkg ? path.dirname(process.execPath) : process.cwd();
const FILE = path.join(BASE, 'aile-puan.json');
let P = {}; try { P = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) { P = {}; }
// Kalıcılık: 1) dosya  2) (varsa) Upstash Redis — UPSTASH_REDIS_REST_URL / _TOKEN ortam değişkenleri
// 3) her oyuncunun telefonu kendi kaydının yedeğini tutar; sunucu sıfırlanırsa telefon geri yükler (restore)
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
function up(cmd) { return fetch(UP, { method: 'POST', headers: { Authorization: 'Bearer ' + UPT, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
if (UP && UPT && typeof fetch === 'function') up(['GET', 'aile-puan']).then((r) => { try { const d = JSON.parse(r.result || '{}'); Object.keys(d).forEach((k) => { if (!P[k] || d[k].pts > P[k].pts) P[k] = d[k]; }); } catch (e) {} }).catch(() => {});
let saveT = null; function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { fs.writeFileSync(FILE, JSON.stringify(P)); } catch (e) {} if (UP && UPT && typeof fetch === 'function') up(['SET', 'aile-puan', JSON.stringify(P)]).catch(() => {}); }, 800); }
const LEVELS = [
  { min: 0, name: 'Acemi', icon: '🌱' }, { min: 40, name: 'Çırak', icon: '🔰' }, { min: 120, name: 'Kalfa', icon: '⭐' },
  { min: 300, name: 'Usta', icon: '🏅' }, { min: 600, name: 'Büyük Usta', icon: '🏆' }, { min: 1200, name: 'Efsane', icon: '👑' },
];
const key = (name) => String(name || '').trim().toLocaleLowerCase('tr').replace(/^robot.*$/, '');
function rec(name) { const k = key(name); if (!k) return null; return P[k] || (P[k] = { name: String(name).trim(), pts: 0, win: 0, lose: 0, okey: 0, tavla: 0 }); }
function level(pts) { let L = LEVELS[0], i = 0; LEVELS.forEach((l, j) => { if (pts >= l.min) { L = l; i = j; } }); const nx = LEVELS[i + 1]; return { name: L.name, icon: L.icon, idx: i, next: nx ? nx.min : null, nextName: nx ? nx.name : null, min: L.min }; }
function info(name) { const r = P[key(name)]; const pts = r ? r.pts : 0; return Object.assign({ pts, win: r ? r.win : 0, lose: r ? r.lose : 0 }, level(pts)); }
function badge(name) { if (!key(name)) return null; const i = info(name); return { lv: i.name, ic: i.icon, pts: i.pts }; }
// game: 'okey' | 'tavla'
function win(name, game, pts) { const r = rec(name); if (!r) return; r.pts += pts; r.win++; r[game] = (r[game] || 0) + 1; save(); }
function lose(name) { const r = rec(name); if (!r) return; r.lose++; save(); }
// pes eden: kaybetmiş sayılır ve beceri puanı düşer
function penalty(name, pts) { const r = rec(name); if (!r) return; r.lose++; r.pts = Math.max(0, r.pts - pts); save(); }
function raw(name) { const r = P[key(name)]; return r ? Object.assign({}, r) : null; }
function restore(name, r) { const k = key(name); if (!k || P[k] || !r) return false; const n = (v) => Math.max(0, Math.min(1e6, parseInt(v, 10) || 0));
  P[k] = { name: String(name).trim().slice(0, 20), pts: n(r.pts), win: n(r.win), lose: n(r.lose), okey: n(r.okey), tavla: n(r.tavla) }; save(); return true; }
function top(n) { return Object.values(P).sort((a, b) => b.pts - a.pts).slice(0, n || 10).map((r) => { const L = level(r.pts); return { name: r.name, pts: r.pts, win: r.win, icon: L.icon, lv: L.name }; }); }
module.exports = { win, lose, penalty, raw, restore, info, badge, top, LEVELS };
