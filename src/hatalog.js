// Hata kaydı: oyunlarda çıkan hatalar, masadan atılmalar ve sunucunun yeniden başlamaları.
// Telefonlardan /api/hata ile gelir; son 500 kayıt bellekte ve (varsa) Upstash'te 7 gün kalır.
// GitHub'daki "Hatalar" işi /api/hatalar'dan (yönetici şifresiyle) alıp depoya yazar.
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const KEY = 'aile-hatalar';
const L = []; // en yeni sonda
let AL = null; try { AL = require('./adminlog.js'); } catch (e) {}
const ONEMLI = { takildi: '⏳ Oyun takıldı', masa_yok: '🚪 Oyundan atıldı', kod: '💥 Oyun hatası', cokme: '💥 Sunucu hatası', soz: '💥 Sunucu hatası', yeniden: '🔄 Sunucu kendiliğinden yeniden başladı', bellek: '⚠️ Sunucu belleği yüksek', sunucu: '⚠️ Sunucu hata cevabı', kapandi: '📴 Oyun sayfası kendiliğinden kapandı', grafik: '🖼️ 3D ekran kayboldu', bildirim: '🙋 Oyuncu sorun bildirdi' };
let bildT = 0, bekleyen = 0;
const OAD = { okey: 'Okey', tavla: 'Tavla', iskambil: 'Batak', batak: 'Batak', pisti: 'Pişti', yedili: 'Pis Yedili', tombala: 'Tombala', kizma: 'Kızma Birader', akide: 'Candy Burst', seker: 'Candy Burst', solitaire: 'Solitaire', bilardo: 'Bilardo', blok: 'Blok', dama: 'Dama', mangala: 'Mangala', ana: 'Ana sayfa', sunucu: 'Sunucu' };
const can = UP && UPT && typeof fetch === 'function';
function up(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const kisa = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').slice(0, n);
let son = {}; // aynı hata 1 dakikada bir kez yazılır, tekrarlar sayılır
function add(e, kaynak) {
  const x = {
    t: Date.now(), k: kaynak || 'tel',
    oyun: kisa(e.oyun, 20), tur: kisa(e.tur, 20), mesaj: kisa(e.mesaj, 300), yer: kisa(e.yer, 160),
    ad: kisa(e.ad, 24), cihaz: kisa(e.cihaz, 60), ekran: kisa(e.ekran, 20), surum: kisa(e.surum, 20), not: kisa(e.not, 400),
  };
  if (!x.mesaj) return;
  const anahtar = x.oyun + '|' + x.tur + '|' + x.mesaj + '|' + x.ad;
  const o = son[anahtar];
  if (o && x.t - o.t < 60e3) { o.say = (o.say || 1) + 1; return; }
  son[anahtar] = x; if (Object.keys(son).length > 300) son = {};
  L.push(x); if (L.length > 500) L.shift();
  if (AL && ONEMLI[x.tur] && gercek(x)) { bekleyen++; if (x.t - bildT > 120e3) { bildT = x.t; AL.add('hata', '🐞 ' + ONEMLI[x.tur] + ' · ' + (OAD[x.oyun] || x.oyun || '') + (x.ad ? ' · ' + x.ad : '') + (bekleyen > 1 ? ' (+' + (bekleyen - 1) + ' hata daha)' : '') + ' — Panel › Hatalar'); bekleyen = 0; } }
  if (can) up(['LPUSH', KEY, JSON.stringify(x)]).then(() => up(['LTRIM', KEY, '0', '499'])).then(() => up(['EXPIRE', KEY, String(7 * 864e2)])).catch(() => {});
}
/* yalnız gerçek hatalar: oyun/sunucu kodu hatası, çökme, yüksek bellek, görünürken kapanan sayfa, grafik kaybı.
   Gizlenenler: yayın/Render yeniden başlatmaları, ondan kapanan masalara dönememe, iPhone'un arka plandaki sayfayı kapatması, beklenen 403/404 cevapları */
const gercek = (x) => x && x.tur !== 'basladi' && x.tur !== 'masa_silindi' && x.tur !== 'yeniden' && x.tur !== 'masa_yok' && !(x.tur === 'kapandi' && /arka planda/.test(JSON.stringify(x))) && !(x.tur === 'kapandi' && x.t < 1798305600000) && !(x.tur === 'sunucu' && /durum 403/.test(x.not || '') ) && !(x.tur === 'sunucu' && /durum 404/.test(x.not || '') && /\/api\/\w+\/status/.test(JSON.stringify(x))) /* 'yarım oyun var mı' kontrolünde masa yoksa hata değil */ && !(x.tur === 'sunucu' && /başka bir (cihaza|oyuncuya) ait|şu anda başka/.test(x.mesaj));
async function list() {
  if (can) { try { const r = await up(['LRANGE', KEY, '0', '499']); if (r && Array.isArray(r.result)) return r.result.map((s) => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(gercek).reverse(); } catch (e) {} }
  return L.filter(gercek);
}
// sunucu olayları
const mb = () => Math.round(process.memoryUsage().rss / 1048576);
// sunucu açılışı: yeni yayınsa (program değiştiyse) kayıt yok; aynı programla yeniden açıldıysa sunucu kendiliğinden çökmüş/yeniden başlamış demektir
const BASLA = Date.now();
(function () { let surum = ''; try { surum = require('crypto').createHash('sha1').update(require('fs').readFileSync(process.argv[1] || __filename)).digest('hex').slice(0, 12); surum += require('crypto').createHash('sha1').update(['GOOGLE_CLIENT_ID', 'ADMIN_SIFRE', 'UPSTASH_REDIS_REST_URL'].map((k) => k + '=' + (process.env[k] || '')).join('|')).digest('hex').slice(0, 6); /* ayar değişince (Render'da değişken kaydedilince) yeniden başlama hata sayılmasın */ } catch (e) { return; }
  if (!can) return; up(['GETSET', KEY + '-surum', surum]).then((r) => { const once = r && r.result; if (once && once === surum) add({ oyun: 'sunucu', tur: 'yeniden', mesaj: 'Sunucu kendiliğinden yeniden başladı (yayın yapılmadan). Açık online masalar kapanmış olabilir. Bellek ' + mb() + ' MB.' }, 'sunucu'); }).catch(() => {}); })();
/* bellek 400 MB'ı geçerse önce kendiliğinden temizlik: yalnız yeniden üretilebilen önbellekler ve kimsenin oturmadığı eski masalar silinir; süren oyunlara dokunulmaz */
const TEMIZ = []; function temizlikEkle(f) { TEMIZ.push(f); }
let uyarildi = 0, temizT = 0;
let oyunVar = () => false; function oyunVarBagla(f) { oyunVar = f; } /* sunucu bağlar: şu an oyunda biri var mı */
setInterval(() => { const m = mb(); if (m <= 400) return;
  if (oyunVar() && m < 480) return; /* temizlik kimse oyunda değilken yapılır; bellek tehlikeli yükselirse (480 MB) beklemeden */
  if (Date.now() - temizT > 10 * 60e3) { temizT = Date.now(); TEMIZ.forEach((f) => { try { f(); } catch (e) {} }); try { if (global.gc) global.gc(); } catch (e) {}
    setTimeout(() => { const m2 = mb(); if (m2 > 420 && Date.now() - uyarildi > 30 * 60e3) { uyarildi = Date.now(); add({ oyun: 'sunucu', tur: 'bellek', mesaj: 'Bellek yüksek: ' + m + ' MB, temizlikten sonra ' + m2 + ' MB' }, 'sunucu'); } }, 20000).unref(); } }, 60e3).unref();
process.on('uncaughtException', (err) => { try { add({ oyun: 'sunucu', tur: 'cokme', mesaj: String(err && err.stack || err).slice(0, 300) }, 'sunucu'); } catch (e) {} console.error(err); });
process.on('unhandledRejection', (err) => { try { add({ oyun: 'sunucu', tur: 'soz', mesaj: String(err && err.stack || err).slice(0, 300) }, 'sunucu'); } catch (e) {} });
function zamanlar() { const s = Date.now() - 864e5; return L.filter((x) => x.t > s && gercek(x) && x.tur !== 'yavas').map((x) => x.t); } /* yavaşlık ölçümü 'yeni hata' sayılmaz */
module.exports = { add, list, zamanlar, temizlikEkle, oyunVarBagla };
