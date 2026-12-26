// Aile Oyunları — Candy Burst: oyuncuların haritadaki yeri, bölüm sıralaması, haftalık yarışma, can gönderme.
// Kalıcılık: dosya + (varsa) Upstash Redis ('aile-akide'). Oyun telefonda oynanır; sunucu yalnız sonuçları saklar.
const fs = require('fs'), path = require('path');
const BASE = process.pkg ? path.dirname(process.execPath) : process.cwd();
const FILE = path.join(BASE, 'aile-akide.json');
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const temizUrl = (s) => String(s).trim().replace(/^["']|["']$/g, '');
function up(cmd) { return fetch(temizUrl(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + temizUrl(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const BOS = () => ({ o: {}, h: { no: 0, b: 1, sk: {} }, gecmis: [], can: {}, gonder: {} });
let D = BOS();
try { D = Object.assign(BOS(), JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}); } catch (e) {}
const ready = (UP && UPT && typeof fetch === 'function') ? up(['GET', 'aile-akide']).then((r) => { try { const d = JSON.parse(r.result || 'null'); if (d && d.o) { /* sunucudakiyle birleştir: her oyuncunun en ilerisi kalır */ Object.keys(d.o).forEach((k) => { const a = D.o[k], b = d.o[k]; if (!a || (b.lvl || 0) >= (a.lvl || 0)) D.o[k] = b; }); ['h', 'gecmis', 'can', 'gonder'].forEach((k) => { if (d[k]) D[k] = d[k]; }); } } catch (e) {} }).catch(() => {}) : Promise.resolve();
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { const s = JSON.stringify(D); try { fs.writeFileSync(FILE, s); } catch (e) {} if (UP && UPT && typeof fetch === 'function') up(['SET', 'aile-akide', s]).catch(() => {}); }, 300); }
const key = (n) => String(n || '').trim().toLocaleLowerCase('tr');
const ad = (n) => String(n || '').replace(/[<>]/g, '').trim().slice(0, 30);
/* misafir ve robot adları sıralamaya, haftalık yarışmaya ve haritaya hiç girmez (puan kaydedilmez) */
const misafir = (n) => /^\s*(misafir|robot)/i.test(String(n || ''));
const sayi = (v, en) => Math.max(0, Math.min(en, Math.floor(+v || 0)));
const BOLUM_SAYI = 60 * 999; // her 60 bölüm bir Level, bölümler bitmez

/* haftanın bölümü: her pazartesi değişir, herkes aynı bölümde yarışır */
function haftaNo() { return Math.floor((Date.now() + 3 * 864e5) / (7 * 864e5)); }
function hafta() {
  const no = haftaNo();
  if (D.h.no !== no) {
    const L = Object.values(D.h.sk || {}).filter((x) => !misafir(x.ad)).sort((a, b) => b.p - a.p);
    if (D.h.no && L.length) { D.gecmis.unshift({ no: D.h.no, b: D.h.b, ad: L[0].ad, p: L[0].p }); D.gecmis = D.gecmis.slice(0, 20); }
    D.h = { no, b: 1 + ((no * 7) % 12), sk: {} }; save();
  }
  return D.h;
}
function haftaListe() { const h = hafta(); return { no: h.no, b: h.b, liste: Object.values(h.sk).filter((x) => !misafir(x.ad)).sort((a, b) => b.p - a.p).slice(0, 20), sampiyon: D.gecmis.find((x) => !misafir(x.ad)) || null }; }

/* bir bölüm bittiğinde: en ileri bölüm, yıldız ve en iyi puan */
function kaydet(b) {
  const n = ad(b.ad), k = key(n); if (!k || misafir(n)) return { ok: false };
  const o = D.o[k] || (D.o[k] = { ad: n, lvl: 0, yz: {}, sk: {}, t: 0 });
  o.ad = n; o.t = Date.now();
  o.lvl = Math.max(o.lvl || 0, sayi(b.lvl, BOLUM_SAYI));
  if (b.gb != null) { const g = sayi(b.gb, BOLUM_SAYI); if (g % 60 === 0) o.gb = g; } /* oyuncunun kendi cihazındaki eski/yeni level sınırı: level başkalarına da doğru yazılsın */
  const bl = sayi(b.bolum, BOLUM_SAYI), y = sayi(b.yildiz, 3), p = sayi(b.puan, 1e7);
  if (bl >= 1 && y > 0) { if ((o.yz[bl] || 0) < y) o.yz[bl] = y; if ((o.sk[bl] || 0) < p) o.sk[bl] = p; }
  const h = hafta(); if (bl === h.b && y > 0 && (!h.sk[k] || h.sk[k].p < p)) h.sk[k] = { ad: n, p };
  save(); return { ok: true };
}
function oyuncular() {
  return Object.values(D.o).filter((o) => o.lvl > 0 && !misafir(o.ad)).sort((a, b) => b.lvl - a.lvl || yildizTop(b) - yildizTop(a)).slice(0, 120)
    .map((o) => ({ ad: o.ad, lvl: o.lvl, yz: yildizTop(o), t: o.t, gb: o.gb }));
}
function yildizTop(o) { return Object.values(o.yz || {}).reduce((a, b) => a + b, 0); }
function bolumListe(bl) { bl = sayi(bl, BOLUM_SAYI); return Object.values(D.o).filter((o) => o.sk && o.sk[bl]).map((o) => ({ ad: o.ad, p: o.sk[bl], y: o.yz[bl] || 0 })).sort((a, b) => b.p - a.p).slice(0, 20); }

/* can gönderme: aynı kişiye günde bir can */
function gun() { return new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10); }
function canGonder(b) {
  const n = ad(b.ad), kime = ad(b.kime), k1 = key(n), k2 = key(kime); if (!k1 || !k2 || k1 === k2) return { ok: false, hata: 'Kendine can gönderemezsin' };
  const g = gun(), anah = k1 + '>' + k2;
  if (D.gonder[anah] === g) return { ok: false, hata: 'Bugün ' + kime + ' adlı oyuncuya zaten can gönderdin' };
  D.gonder[anah] = g; (D.can[k2] || (D.can[k2] = [])).push({ ad: n, t: Date.now() }); D.can[k2] = D.can[k2].slice(-20);
  Object.keys(D.gonder).forEach((x) => { if (D.gonder[x] !== g) delete D.gonder[x]; });
  save(); return { ok: true };
}
function canAl(n) { const k = key(n); const a = D.can[k] || []; if (a.length) { delete D.can[k]; save(); } return a; }

function durum(n, b) { if (n && b && b.gb != null) { const o = D.o[key(ad(n))]; if (o) { const g = sayi(b.gb, BOLUM_SAYI); if (g % 60 === 0 && o.gb !== g) { o.gb = g; save(); } } } return { oyuncular: oyuncular(), hafta: haftaListe(), gelen: n ? canAl(n) : [] }; }
module.exports = { ready, kaydet, durum, bolumListe, canGonder, haftaListe };
