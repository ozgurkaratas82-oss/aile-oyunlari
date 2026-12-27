// Aile Oyunları — beceri puanı ve unvan (101 Plus'taki gibi: Acemi → Usta)
// Puan oyundan bağımsız birikir; oyuncu adına göre tutulur (aynı ad = aynı kişi)
const fs = require('fs'), path = require('path');
const BASE = process.pkg ? path.dirname(process.execPath) : process.cwd();
const FILE = path.join(BASE, 'aile-puan.json');
let P = {}; try { P = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (e) { P = {}; }
// Kalıcılık: 1) dosya  2) (varsa) Upstash Redis — UPSTASH_REDIS_REST_URL / _TOKEN ortam değişkenleri
// 3) her oyuncunun telefonu kendi kaydının yedeğini tutar; sunucu sıfırlanırsa telefon geri yükler (restore)
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const DEPO = { durum: UP && UPT ? 'bekleniyor' : 'Upstash ayarı yok (yalnız dosya + telefon yedeği)', son: null };
function up(cmd) { return fetch(String(UP).trim().replace(/^["']|["']$/g, ''), { method: 'POST', headers: { Authorization: 'Bearer ' + String(UPT).trim().replace(/^["']|["']$/g, ''), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) })
  .then((r) => r.json().then((j) => { DEPO.son = new Date().toISOString(); if (!r.ok || j.error) { DEPO.durum = 'HATA ' + r.status + ': ' + String(j.error || '').slice(0, 120); console.log('[puan deposu] ' + DEPO.durum); } else if (DEPO.durum !== 'bağlı') { DEPO.durum = 'bağlı'; console.log('[puan deposu] Upstash bağlı'); } return j; }))
  .catch((e) => { DEPO.durum = 'HATA bağlantı: ' + String(e && e.message || e).slice(0, 120); console.log('[puan deposu] ' + DEPO.durum); throw e; }); }
const upReady = (UP && UPT && typeof fetch === 'function') ? up(['GET', 'aile-puan']).then((r) => { try { const d = JSON.parse(r.result || '{}'); Object.keys(d).forEach((k) => { if (d[k] && typeof d[k] === 'object') restore(d[k].name || k, d[k]); }); /* oyun oyun en büyük değer: hiçbir oyunun puanı kaybolmaz */ } catch (e) {} }).catch(() => {}) : Promise.resolve();
let saveT = null; function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { fs.writeFileSync(FILE, JSON.stringify(P)); } catch (e) {} if (UP && UPT && typeof fetch === 'function') up(['SET', 'aile-puan', JSON.stringify(P)]).catch(() => {}); }, 800); }
const LEVELS = [
  { min: 0, name: 'Acemi', icon: '🌱' }, { min: 40, name: 'Çırak', icon: '🔰' }, { min: 120, name: 'Kalfa', icon: '⭐' },
  { min: 300, name: 'Usta', icon: '🏅' }, { min: 600, name: 'Büyük Usta', icon: '🏆' }, { min: 1200, name: 'Efsane', icon: '👑' },
];
const key = (name) => String(name || '').trim().toLocaleLowerCase('tr').replace(/^(robot|misafir).*$/, ''); // robot ve misafir isimlerine puan yazılmaz
// Puan HER OYUN İÇİN AYRI tutulur: g.okey, g.tavla, g.batak … (eski tek puan, kazanılan oyun sayısına göre bölünüp taşınır)
const GAMES = ['okey', 'tavla', 'tombala', 'batak', 'pisti', 'yedili', 'bilardo', 'blok', 'dama', 'mangala', 'kizma', 'solitaire', 'akide'];
const nz = (v) => Math.max(0, Math.min(1e6, parseInt(v, 10) || 0));
function fix(r) { if (!r) return r; if (!r.g) { r.g = {}; const o = nz(r.okey), t = nz(r.tavla), tot = o + t, p = nz(r.pts);
    /* eski tek puan Okey'de gösteriliyordu: Okey puanı olarak kalır; Tavla puanı bundan sonra ayrı birikir */
    r.g.okey = { pts: p, win: o, lose: tot ? Math.round(nz(r.lose) * o / tot) : nz(r.lose) }; r.g.tavla = { pts: 0, win: t, lose: nz(r.lose) - r.g.okey.lose }; }
  GAMES.forEach((g) => { const x = r.g[g] || (r.g[g] = { pts: 0, win: 0, lose: 0 }); x.pts = nz(x.pts); x.win = nz(x.win); x.lose = nz(x.lose); });
  r.pts = GAMES.reduce((a, g) => a + r.g[g].pts, 0); r.win = GAMES.reduce((a, g) => a + r.g[g].win, 0); r.lose = GAMES.reduce((a, g) => a + r.g[g].lose, 0); r.okey = r.g.okey.win; r.tavla = r.g.tavla.win; return r; }
Object.keys(P).forEach((k) => fix(P[k]));
function rec(name) { const k = key(name); if (!k) return null; return fix(P[k] || (P[k] = { name: String(name).trim(), pts: 0, win: 0, lose: 0, okey: 0, tavla: 0 })); }
function level(pts) { let L = LEVELS[0], i = 0; LEVELS.forEach((l, j) => { if (pts >= l.min) { L = l; i = j; } }); const nx = LEVELS[i + 1]; return { name: L.name, icon: L.icon, idx: i, next: nx ? nx.min : null, nextName: nx ? nx.name : null, min: L.min }; }
function gs(r, game) { return r && game && r.g && r.g[game] ? r.g[game] : r; }
function info(name, game) { const r = fix(P[key(name)]); const x = gs(r, game); const pts = x ? x.pts : 0; return Object.assign({ pts, win: x ? x.win : 0, lose: x ? x.lose : 0, game: game || null }, level(pts)); }
function badge(name, game) { if (!key(name)) return null; const i = info(name, game); return { lv: i.name, ic: i.icon, pts: i.pts }; }
let onWin = null; // isim sistemi bağlar: puan kazanan isim belli puanı geçince sahibine bağlansın
function toplam(name) { const r = fix(P[key(name)]); if (!r || !r.g) return 0; return Object.values(r.g).reduce((a, x) => a + ((x && x.pts) || 0), 0); }
function win(name, game, pts) { const r = rec(name); if (!r) return; const x = r.g[game] || r.g.okey; x.pts += pts; x.win++; fix(r); save(); if (onWin) try { onWin(name); } catch (e) {} }
function lose(name, game) { const r = rec(name); if (!r) return; (r.g[game] || r.g.okey).lose++; fix(r); save(); }
// pes eden: kaybetmiş sayılır ve o oyunun beceri puanı düşer
function penalty(name, pts, game) { const r = rec(name); if (!r) return; const x = r.g[game] || r.g.okey; x.lose++; x.pts = Math.max(0, x.pts - pts); fix(r); save(); }
function raw(name) { const r = fix(P[key(name)]); return r ? JSON.parse(JSON.stringify(r)) : null; }
/* telefonun yedeğinden geri yükleme: sunucu yeniden başlayıp kayıt silinse ya da arada yeni kayıt açılsa bile
   her oyunun puanı/kazanma/kaybetme sayısı için yedekteki büyük değer korunur — puan silinmez */
function restore(name, r) { const k = key(name); if (!k || !r || typeof r !== 'object') return false;
  const b = fix(JSON.parse(JSON.stringify({ name: String(name).trim().slice(0, 20), pts: r.pts, win: r.win, lose: r.lose, okey: r.okey, tavla: r.tavla, fix160: r.fix160 ? 1 : undefined, v: +r.v || undefined, g: r.g && typeof r.g === 'object' ? r.g : undefined })));
  const c = P[k]; if (!c) { P[k] = b; save(); return true; } fix(c);
  if ((+r.v || 0) < (+c.v || 0)) return false; // yönetici sonradan puan düzeltti: eski yedek düzeltmeyi bozmasın
  let ch = false; GAMES.forEach((g) => ['pts', 'win', 'lose'].forEach((f) => { if (b.g[g][f] > c.g[g][f]) { c.g[g][f] = b.g[g][f]; ch = true; } })); if (ch) { fix(c); save(); } return ch; }
/* ana menü unvanı: oynanan oyunların (puanı ya da maçı olan) puan ortalamasına göre */
/* ana menü unvanı yalnız rakipli oyunlardan: tek kişilik oyunlar (Candy Burst, Blok Patlat, Solitaire) hızlı puan verdiği için ortalamaya girmez, kendi içlerinde unvanları sürer */
const RAKIPLI = ['okey', 'tavla', 'tombala', 'batak', 'pisti', 'yedili', 'bilardo', 'dama', 'mangala', 'kizma'];
function overall(name) { const r = fix(P[key(name)]); const pl = r ? RAKIPLI.filter((g) => r.g[g] && (r.g[g].pts || r.g[g].win || r.g[g].lose)) : [];
  const avg = pl.length ? Math.round(pl.reduce((a, g) => a + r.g[g].pts, 0) / pl.length) : 0; return Object.assign({ pts: avg, games: pl.length }, level(avg)); }
function rk(r) { return { pts: RAKIPLI.reduce((a, g) => a + r.g[g].pts, 0), win: RAKIPLI.reduce((a, g) => a + r.g[g].win, 0) }; } /* genel liste: yalnız rakipli oyunların toplamı */
function gx(r, game) { return game ? gs(r, game) : rk(r); }
function top(n, game) { return Object.values(P).filter((r) => r && key(r.name)).map(fix).sort((a, b) => gx(b, game).pts - gx(a, game).pts).slice(0, n || 10).filter((r) => gx(r, game).pts > 0 || game).map((r) => { const x = gx(r, game), L = level(x.pts); return { name: r.name, pts: x.pts, win: x.win, icon: L.icon, lv: L.name }; }); }
// tek seferlik düzeltme: Özgür'ün kaybolan 160 Okey puanı geri verilir (bir kez; sonra tekrar etmez)
upReady.then(() => { const r = rec('Özgür'); if (!r || r.fix160) return; if (r.g.okey.pts < 160) r.g.okey.pts = 160; r.fix160 = 1; fix(r); save(); });
function adjust(name, game, delta) { const r = rec(name); if (!r || !GAMES.includes(game)) return null; const x = r.g[game]; x.pts = Math.max(0, x.pts + (parseInt(delta, 10) || 0)); r.v = Date.now(); fix(r); save(); return x.pts; }
/* Blok Patlat: ailedeki en yüksek oyun puanı ve sahibi (dosya + Upstash) */
const BFILE = path.join(BASE, 'aile-blok.json'); let BR = { p: 0, ad: '', liste: [] }; try { BR = Object.assign(BR, JSON.parse(fs.readFileSync(BFILE, 'utf8')) || {}); } catch (e) {}
if (!Array.isArray(BR.liste)) BR.liste = BR.ad ? [{ ad: BR.ad, p: BR.p }] : [];
if (UP && UPT && typeof fetch === 'function') up(['GET', 'blok-rekor']).then((r) => { try { const d = JSON.parse(r.result || '{}'); if (d && Array.isArray(d.liste)) d.liste.forEach(x => blokListe(x.ad, x.p)); if (d && +d.p > BR.p) { BR.p = +d.p; BR.ad = String(d.ad || '').slice(0, 30); blokListe(BR.ad, BR.p); } } catch (e) {} }).catch(() => {});
/* aile rekor tablosu: herkesin en iyi puanı, ilk 5 */
function blokListe(ad, p) { ad = String(ad || '').trim().slice(0, 30); p = Math.floor(+p || 0); if (!ad || p <= 0 || p > 1e7) return false; const v = BR.liste.find(x => x.ad === ad);
  if (v) { if (p <= v.p) return false; v.p = p; } else BR.liste.push({ ad, p }); BR.liste.sort((a, b) => b.p - a.p); BR.liste = BR.liste.slice(0, 5); return true; }
function blokRekor() { return BR; }
function blokKaydet(ad, p) { p = Math.floor(+p || 0); ad = String(ad || '').trim().slice(0, 30); if (!ad || p <= 0 || p > 1e7) return false; const listede = blokListe(ad, p), rek = p > BR.p; if (rek) { BR.p = p; BR.ad = ad; }
  if (!listede && !rek) return false; try { fs.writeFileSync(BFILE, JSON.stringify(BR)); } catch (e) {} if (UP && UPT && typeof fetch === 'function') up(['SET', 'blok-rekor', JSON.stringify(BR)]).catch(() => {}); return rek; }
module.exports = { adlar: () => Object.values(P).map((r) => r && r.name).filter(Boolean), toplam, onWinBagla: (f) => { onWin = f; }, blokRekor, blokKaydet, adjust, DEPO, win, lose, penalty, raw, restore, info, badge, top, overall, LEVELS, GAMES };
