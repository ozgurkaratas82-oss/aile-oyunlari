// İsimler: puanı olmayan (40 altı) isim serbesttir, kaydedilmez; yalnız o anda oyunda olan biri varsa başkası alamaz.
// 40 puanı geçen isim kendiliğinden onu kazanan cihaza bağlanır; kodla bağlanan isim de sahibinde kalır.
// Uygulamadan girenin ve kodla bağlananın ismi kalıcıdır; yalnız Safari'den giren 60 gün oynamazsa isim serbest kalır. Cihaz kimlikleri telefonda gizli tutulur, kimseye gösterilmez.
// Kayıt Upstash'te kalıcı (anahtar: aile-isim). Kod ve cihaz kimlikleri kimseye gösterilmez; kodu yalnız sahibi görür.
const crypto = require('crypto');
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const KEY = 'aile-isim';
let R = {}; // anahtar -> { ad, ids: [], kod, t }
const key = (n) => String(n || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
const has = (rec, ids) => (ids || []).some((x) => x && rec.ids.includes(String(x)));
function up(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const useUp = () => UP && UPT && typeof fetch === 'function';
const ready = useUp() ? up(['GET', KEY]).then((r) => { try { const d = JSON.parse(r.result || '{}'); for (const k of Object.keys(d)) { if (!R[k]) R[k] = d[k]; else { R[k].ids = [...new Set(R[k].ids.concat(d[k].ids || []))]; } } } catch (e) {} }).catch(() => {}) : Promise.resolve();
let aktif = () => false; // sunucu bağlar: bu isimle şu anda başka bir cihaz oyunda mı (nabız)
let puan = () => 0, sonIds = () => []; // sunucu bağlar: ismin toplam puanı; bu isimle en son görülen cihaz
const SINIR = 40, BOS_GUN = 60 * 864e5;
const korumali = (r) => !!r && (r.kodlu || r.uyg || r.g || puan(r.ad) >= SINIR); /* kodla bağlı, uygulamadan giren ya da 40+ puanlı */
function eskidiMi(k) { const r = R[k]; if (r && !r.uyg && !r.kodlu && !r.g && Date.now() - (r.son || r.t || 0) > BOS_GUN) { /* uygulamadan girenin ve kodla bağlananın ismi hiç silinmez; yalnız Safari'den girenin ismi 60 gün oynamazsa serbest kalır */ delete R[k]; save(); return true; } return false; }
const gunTR = (t) => new Date((t || 0) + 3 * 3600e3).toISOString().slice(0, 10);
function gordum(r) { if (gunTR(r.son) !== gunTR(Date.now())) { r.son = Date.now(); save(); } } /* son görülme: her yeni günün ilk girişinde güncellenir */
// ilk açılışta: kodla bağlanmamış (tek cihazlı) eski kayıtlar serbest bırakılır; eski liste bir kez yedeklenir
const gecis = ready.then(() => { let ch = false; const yedek = JSON.stringify(R);
  for (const k of Object.keys(R)) { const r = R[k]; if (!r.son) { r.son = Date.now(); ch = true; } if (!r.kodlu && (r.ids || []).length > 2) { r.kodlu = true; ch = true; } } /* tek cihazlık kayıtlar silinmez: puanı 40'ı geçenler korunur, geçmeyenler serbest sayılır */
  for (const ad of ['Güven', 'Özkan']) { const r = R[key(ad)]; if (r && !r.kodlu) { r.kodlu = true; r.son = Date.now(); ch = true; } } /* yöneticinin isteğiyle bu isimler sahiplerine geri bağlandı */
  if (ch && useUp()) { up(['SETNX', KEY + '-yedek', yedek]).catch(() => {}); save(); } });
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { if (useUp()) up(['SET', KEY, JSON.stringify(R)]).catch(() => {}); }, 1500); }
const kod4 = () => String(crypto.randomInt(1000, 10000));
const fails = {}; // yanlış kod denemesi sınırı
function clean_ids(ids) { return [...new Set((Array.isArray(ids) ? ids : [ids]).map((x) => String(x || '').slice(0, 64)).filter((x) => x.length >= 6))]; }
// ismi al (ilk kez) ya da sahibi olduğunu doğrula
const misafir = (ad) => /^misafir/.test(key(ad)); // misafir isimleri hiç kaydedilmez, kimseye ayrılmaz
async function al(ad, ids, uyg) {
  await gecis; ad = String(ad || '').trim().slice(0, 20); ids = clean_ids(ids); const k = key(ad);
  if (misafir(ad)) return { ok: true, misafir: true };
  if (!ad || !ids.length) return { error: 'İsim ya da cihaz kimliği yok.' };
  const r = R[k];
  if (r && !eskidiMi(k) && korumali(r)) { if (has(r, ids)) { if (uyg && !r.uyg) { r.uyg = true; save(); } gordum(r); return { ok: true, korumali: true }; } return { error: 'alinmis', ad: r.ad }; }
  // telefona kurulu uygulamadan giren: ismi bu cihaza ayrılır (kaydı varsa ve kendisininse ya da hiç kaydı yoksa)
  if (uyg && R[k] && has(R[k], ids)) { R[k].uyg = true; gordum(R[k]); save(); return { ok: true, korumali: true }; }
  if (uyg && !R[k] && !aktif(ad, ids)) { R[k] = { ad, ids, kod: kod4(), t: Date.now(), son: Date.now(), uyg: true }; save(); return { ok: true, korumali: true }; }
  // puanlı ama kaydı olmayan isim: en son bu isimle oynayan cihaza bağlanır
  if (!R[k] && puan(ad) >= SINIR) { const s = clean_ids(sonIds(ad)); R[k] = { ad, ids: s.length ? s : ids, kod: kod4(), t: Date.now(), son: Date.now() }; save(); if (!has(R[k], ids)) return { error: 'alinmis', ad }; return { ok: true, korumali: true }; }
  // serbest isim: kaydedilmez; yalnız bu isimle şu anda başka biri oyundaysa kabul edilmez
  if (aktif(ad, ids)) return { error: 'aktif', ad };
  return { ok: true };
}
const BEK = {}; // serbest isimler için bekleyen kodlar (yalnız bellekte): anahtar -> [{ ids, kod, t }]
async function bagla(ad, kod, ids) {
  await gecis; ids = clean_ids(ids); const k = key(ad), r = R[k];
  const f = fails[k] || (fails[k] = { n: 0, t: 0 });
  if (f.n >= 5 && Date.now() - f.t < 10 * 60e3) return { error: 'Çok fazla yanlış deneme. 10 dakika sonra tekrar dene.' };
  kod = String(kod || '').trim();
  if (r && korumali(r)) { if (kod !== r.kod) { f.n++; f.t = Date.now(); return { error: 'Kod yanlış.' }; }
    f.n = 0; ids.forEach((x) => { if (!r.ids.includes(x)) r.ids.push(x); }); r.son = Date.now(); save(); return { ok: true, ad: r.ad }; }
  const b = (BEK[k] || []).find((x) => x.kod === kod && !has(x, ids));
  if (!b) { f.n++; f.t = Date.now(); return { error: (BEK[k] || []).length ? 'Kod yanlış.' : 'Bu isim için kod yok. Diğer cihazında ana menüde unvanına dokunup kodu göster.' }; }
  f.n = 0; R[k] = { ad: String(ad || '').trim().slice(0, 20), ids: [...new Set(b.ids.concat(ids))], kod: b.kod, t: Date.now(), son: Date.now(), kodlu: true }; delete BEK[k]; save(); return { ok: true, ad: R[k].ad };
}
async function kod(ad, ids) { await gecis; ad = String(ad || '').trim().slice(0, 20); ids = clean_ids(ids); const k = key(ad); if (!ad || !ids.length) return { error: 'İsim yok.' }; if (misafir(ad)) return { error: 'Misafir ismi kendine ayrılamaz. Önce kendi ismini yaz.' }; const r = R[k];
  if (r && korumali(r)) { if (!has(r, ids)) return { error: 'Bu isim bu cihaza ait değil.' }; return { ok: true, kod: r.kod, korumali: true }; }
  // serbest isim: bu cihaz için bekleyen bir kod; diğer cihazda girilince isim bu kişiye ayrılır
  const L = BEK[k] || (BEK[k] = []); let b = L.find((x) => has(x, ids));
  if (!b) { b = { ids, kod: kod4(), t: Date.now() }; L.push(b); if (L.length > 6) L.shift(); }
  return { ok: true, kod: b.kod, korumali: false }; }
// oyun sunucuları için: bu kimlik bu ismi kullanabilir mi? (kayıtsız isim serbest)
function ok(ad, id) { if (misafir(ad)) return true; const r = R[key(ad)]; if (korumali(r)) return r.ids.includes(String(id || '')); return !aktif(ad, [id]); }
// bir isim puan kazanınca: 40'ı geçtiyse ve kaydı yoksa, o anda bu isimle oynayan cihaza bağla
function puanKazandi(ad) { const k = key(ad); if (!k || misafir(ad) || puan(ad) < SINIR) return; const r = R[k]; const s = clean_ids(sonIds(ad)); if (!s.length) return;
  if (!r) { R[k] = { ad: String(ad).trim().slice(0, 20), ids: s, kod: kod4(), t: Date.now(), son: Date.now() }; save(); } else if (has(r, s)) gordum(r); }
const MSG = 'Bu isim başka bir oyuncuya ait ya da şu anda başkasında. Ana menüde farklı bir isim seç.';
// yönetici: isim listesi ve serbest bırakma
function liste() { return Object.values(R).filter(korumali).map((r) => ({ ad: r.ad, cihaz: Math.max(1, Math.ceil(r.ids.length / 2)), t: r.t, g: !!r.g, uyg: !!r.uyg, kod: !!r.kodlu, son: r.son || r.t || 0 })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')); }
async function birak(ad) { await ready; const k = key(ad); if (!R[k]) return { error: 'İsim bulunamadı.' }; delete R[k]; save(); return { ok: true }; }
function idsOf(ad) { const r = R[key(ad)]; return r ? r.ids.slice() : []; }
// masada birden çok misafir varsa sırayla numaralandır: Misafir 1, Misafir 2, Misafir 3…
function misafirAd(ad, seats) { if (!/^misafir/.test(key(ad))) return ad; const used = new Set((seats || []).filter(Boolean).map((x) => key(x.name)));
  for (let n = 1; n < 100; n++) if (!used.has('misafir ' + n)) return 'Misafir ' + n; return 'Misafir'; }
// Google ile giriş: hesap kimliği (sub) -> isim. E-posta saklanmaz. Hangi cihazdan girerse girsin aynı isim ve puan gelir.
const GKEY = 'aile-google'; let G = {};
const gHazir = useUp() ? up(['GET', GKEY]).then((r) => { try { G = Object.assign(JSON.parse(r.result || '{}'), G); } catch (e) {} }).catch(() => {}) : Promise.resolve();
let gT = null; function gSave() { clearTimeout(gT); gT = setTimeout(() => { if (useUp()) up(['SET', GKEY, JSON.stringify(G)]).catch(() => {}); }, 1000); }
async function google(sub, ad, ids) {
  await gecis; await gHazir; ids = clean_ids(ids); sub = String(sub || ''); if (!sub || !ids.length) return { error: 'Giriş bilgisi eksik.' };
  const kayit = G[sub];
  if (kayit && kayit.ad) { // bu Google hesabı daha önce bir isme bağlandı: o isim bu cihaza da gelir
    const k = key(kayit.ad); let r = R[k];
    if (!r) r = R[k] = { ad: kayit.ad, ids: [], kod: kod4(), t: Date.now() };
    r.g = sub; r.son = Date.now(); ids.forEach((x) => { if (!r.ids.includes(x)) r.ids.push(x); }); save(); return { ok: true, ad: kayit.ad, geri: true };
  }
  ad = String(ad || '').trim().slice(0, 20); if (!ad) return { error: 'Önce oyunlarda görünecek adını yaz.' };
  if (misafir(ad)) return { error: 'Misafir ismiyle giriş yapılamaz. Önce kendi adını yaz.' };
  const k = key(ad); let r = R[k];
  if (r && korumali(r) && !has(r, ids) && r.g !== sub) return { error: '“' + r.ad + '” ismi başka bir oyuncuya ait. Önce farklı bir ad yaz, sonra Google ile giriş yap.' };
  if (!r) r = R[k] = { ad, ids: [], kod: kod4(), t: Date.now() };
  r.g = sub; r.son = Date.now(); ids.forEach((x) => { if (!r.ids.includes(x)) r.ids.push(x); }); save();
  G[sub] = { ad: r.ad, t: Date.now() }; gSave(); return { ok: true, ad: r.ad };
}
// oturumu kapat: bu cihaz Google'a bağlı ismin sahiplerinden çıkarılır (isim ve puan hesapta kalır; Google ile girince geri gelir)
async function cikis(ad, ids) { await gecis; ids = clean_ids(ids); const r = R[key(ad)]; if (!r || !has(r, ids)) return { ok: true };
  if (!r.g) return { error: 'Bu isim Google hesabına bağlı değil.' }; r.ids = r.ids.filter((x) => !ids.includes(x)); save(); return { ok: true }; }
function googleMu(ad, ids) { const r = R[key(ad)]; return !!(r && r.g && has(r, clean_ids(ids))); }
module.exports = { cikis, google, googleMu, misafirAd, puanKazandi, puanBagla: (f) => { puan = f; }, sonIdsBagla: (f) => { sonIds = f; }, aktifBagla: (f) => { aktif = f; }, idsOf, al, bagla, kod, ok, MSG, liste, birak, ready };
