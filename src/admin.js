// Yönetim merkezi: oyuncu bildirimleri (istek / şikâyet / sorun), duyuru, engelleme, çevrimiçi oyuncular, işlem geçmişi.
// Kalıcı kısımlar Upstash'te (anahtar: aile-yonetim). Çevrimiçi bilgisi bellekte (nabızla güncellenir).
const crypto = require('crypto');
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const useUp = () => UP && UPT && typeof fetch === 'function';
function up(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const KEY = 'aile-yonetim';
let D = { msgs: [], bans: {}, log: [], duyuru: null, seq: 0 };
const key = (n) => String(n || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
const ready = useUp() ? up(['GET', KEY]).then((r) => { try { const d = JSON.parse(r.result || '{}'); D = Object.assign(D, d); D.msgs = D.msgs || []; D.bans = D.bans || {}; D.log = D.log || []; } catch (e) {} }).catch(() => {}) : Promise.resolve();
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { if (useUp()) up(['SET', KEY, JSON.stringify(D)]).catch(() => {}); }, 1500); }
const txt = (s, n) => String(s || '').replace(/[\u0000-\u0008\u000b-\u001f<>]/g, '').trim().slice(0, n || 300);

// ---- işlem geçmişi ----
function log(metin) { D.log.push({ t: Date.now(), metin: txt(metin, 200) }); if (D.log.length > 500) D.log.splice(0, D.log.length - 500); save(); }

// ---- günlük girişler: kim, hangi gün, ne kadar süre, hangi oyunlarda (son 7 gün; Upstash: aile-gunluk) + bugüne kadar giren herkes (aile-tumgiren) ----
const GK = 'aile-gunluk', TK = 'aile-tumgiren'; let GN = {}, gnKirli = false, TUM = {};
const gunOf = (t) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10); /* Türkiye günü */
const gnHazir = useUp() ? up(['GET', TK]).then((r) => { try { const d = JSON.parse(r.result || '{}'); if (d && typeof d === 'object') TUM = Object.assign(d, TUM); } catch (e) {} }).catch(() => {}).then(() => up(['GET', GK])).then((r) => { try { const d = JSON.parse(r.result || '{}'); if (d && typeof d === 'object') { for (const g of Object.keys(d)) GN[g] = Object.assign(d[g], GN[g] || {}); } } catch (e) {} }).catch(() => {}) : Promise.resolve();
function gnKaydet() { if (!gnKirli) return Promise.resolve(); gnKirli = false; const gs = Object.keys(GN).sort(); while (gs.length > 7) delete GN[gs.shift()]; return useUp() ? Promise.all([up(['SET', GK, JSON.stringify(GN)]), up(['SET', TK, JSON.stringify(TUM)])]).catch(() => {}) : Promise.resolve(); }
setInterval(gnKaydet, 60e3).unref();
/* yayın/yeniden başlatmada son dakikanın sayımı kaybolmasın: kapanmadan önce kaydet (Render önce SIGTERM gönderir) */
let gnKapan = false; process.on('SIGTERM', () => { if (gnKapan) return; gnKapan = true; const bitir = () => process.exit(0); const hepsi = [gnKaydet()].concat((global.AO_KAPANIS || []).map((f) => { try { return Promise.resolve(f()); } catch (e) { return Promise.resolve(); } })); /* açık masalar da yedeklensin */
  Promise.race([Promise.all(hepsi), new Promise((r) => setTimeout(r, 6000))]).then(bitir, bitir); });
function gunlukSay(k, ad, yer, now, onceki, cz) {
  const g = gunOf(now), G = GN[g] || (GN[g] = {}), yeni = !G[k], x = G[k] || (G[k] = { ad, ilk: now, son: now, sn: 0, giris: 1, oyun: {} });
  if (!x.ot) x.ot = [{ b: yeni ? now : x.son, s: x.son, sn: 0, o: {} }]; /* her giriş ayrı: başlangıç, bitiş, süre, oyunlar */
  x.ad = ad; if (!/^(misafir|robot)/i.test(ad) && !TUM[k]) TUM[k] = ad; const ara = onceki ? now - onceki.t : Infinity;
  if (ara <= 90e3) { const d = Math.round(ara / 1000); x.sn += d; const y = onceki.yer || '—'; x.oyun[y] = (x.oyun[y] || 0) + d; const o = x.ot[x.ot.length - 1]; o.sn += d; o.o[y] = (o.o[y] || 0) + d; }
  else if (now - x.son > 5 * 60e3) { x.giris++; x.ot.push({ b: now, s: now, sn: 0, o: {} }); if (x.ot.length > 40) x.ot.splice(0, x.ot.length - 40); }
  x.ot[x.ot.length - 1].s = now; if (cz) { x.ot[x.ot.length - 1].c = cz; x.c = cz; } /* cihaz: uygulama mı tarayıcı mı; 5 dk'dan uzun aradan sonra yeni giriş sayılır */
  x.son = now; gnKirli = true;
}
function gunluk() { return { gunler: Object.keys(GN).sort().reverse(), veri: GN }; }
const tumAdlar = () => Object.values(TUM);

// ---- çevrimiçi oyuncular (nabız) ----
const ON = {}; // anahtar -> { ad, yer, t, ids }
const YER = { '/': 'Ana menü', '/tombala': 'Tombala', '/tavla': 'Tavla', '/okey': 'Okey', '/kahvehane': 'Kahvehane Okey', '/iskambil': 'İskambil / Batak', '/batak': 'Batak', '/pisti': 'Pişti', '/yedili': 'Pis Yedili', '/blok': 'Blok Patlat', '/dama': 'Dama', '/mangala': 'Mangala', '/kizma': 'Kızma Birader', '/solitaire': 'Solitaire', '/akide': 'Candy Burst', '/kizak': 'Pars Kızakta', '/bilardo': 'Bilardo' };
// bu isimle şu anda (son 75 sn) başka bir cihaz oyunda mı?
function baskasiAktif(ad, ids) { const x = ON[key(ad)]; if (!x || Date.now() - x.t > 75e3) return false; const my = (ids || []).map(String); return !my.some((i) => i && x.ids.includes(i)); }
function nabiz(ad, ids, yer, durum, masa, link, cz) { const k = key(ad); if (!k) return; if (baskasiAktif(ad, ids)) return; /* aynı isimle oyunda olan kişinin kaydı ezilmesin */ const onceki = ON[k]; try { gunlukSay(k, txt(ad, 20), YER[yer] || txt(yer, 30) || '—', Date.now(), onceki, txt(cz, 30)); } catch (e) {} ON[k] = { ad: txt(ad, 20), yer: YER[yer] || txt(yer, 30) || '—', t: Date.now(), ids: (ids || []).slice(0, 4).map(String), durum: ['online', 'bot'].includes(durum) ? durum : '', masa: txt(masa, 20), link: /^\/[\w\-\/?=&.%#]{0,140}$/.test(String(link || '')) ? String(link) : '', yon: !!(onceki && onceki.yon) }; }
function masadaVar(id) { const now = Date.now(); return !!id && Object.values(ON).some((x) => x.masa === id && now - x.t < 30e3); } // masada çevrimiçi oyuncu var mı (son 30 sn) // durum: online masada / bilgisayara karşı / boşta
function cevrimici() { const now = Date.now(); return Object.values(ON).filter((x) => now - x.t < 75e3).map((x) => ({ ad: x.ad, yer: x.yer, t: x.t, durum: x.durum || '', engel: !!engelli(x.ad), yon: !!x.yon })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')); }
function sonGorulen() { return Object.values(ON).map((x) => ({ ad: x.ad, yer: x.yer, t: x.t })).sort((a, b) => b.t - a.t).slice(0, 60); }

// ---- engelleme (bütün oyunlar) ----
function engelli(ad, id) { // isim ya da cihaz kimliği engelliyse { ad, until, sebep } döner
  const now = Date.now();
  for (const [k, b] of Object.entries(D.bans)) { if (b.until && b.until < now) { delete D.bans[k]; save(); continue; }
    if (k === key(ad) || (id && (b.ids || []).includes(String(id)))) return b; }
  return null; }
function engelle(ad, sure, sebep, ids) { // sure: dakika (0 = süresiz)
  const k = key(ad); if (!k) return { error: 'İsim yok.' };
  const until = sure ? Date.now() + sure * 60e3 : 0;
  D.bans[k] = { ad: txt(ad, 20), until, sebep: txt(sebep, 120), t: Date.now(), ids: [...new Set([...(ids || []), ...((ON[k] && ON[k].ids) || [])])].slice(0, 8) };
  log('⛔ ' + D.bans[k].ad + ' engellendi (' + (sure ? (sure >= 1440 ? sure / 1440 + ' gün' : sure >= 60 ? sure / 60 + ' saat' : sure + ' dk') : 'süresiz') + ')' + (sebep ? ' — ' + txt(sebep, 80) : ''));
  save(); return { ok: true }; }
function engelKaldir(ad) { const k = key(ad); if (!D.bans[k]) return { error: 'Engel bulunamadı.' }; const n = D.bans[k].ad; delete D.bans[k]; log('✅ ' + n + ' engeli kaldırıldı'); save(); return { ok: true }; }
function engeller() { engelli(''); return Object.values(D.bans).map((b) => ({ ad: b.ad, until: b.until, sebep: b.sebep, t: b.t })); }
const ENGEL_MSG = (b) => 'Yönetici seni ' + (b.until ? new Date(b.until + 3 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' saatine kadar' : 'süresiz') + ' engelledi.' + (b.sebep ? ' Sebep: ' + b.sebep : '');

// ---- oyuncu bildirimleri: İstek / Şikâyet / Sorun ----
const sinir = {}; // kişi başı: dakikada 1, günde 10
const RESIM = {};
function resim(id) { id = parseInt(id, 10); if (RESIM[id]) return Promise.resolve(RESIM[id]); if (!useUp()) return Promise.resolve(''); return up(['GET', 'aile-bresim-' + id]).then((r) => (r && r.result) || '').catch(() => ''); }
function bildir(b) {
  const ad = txt(b.ad, 20), tur = ['istek', 'sikayet', 'sorun'].includes(b.tur) ? b.tur : 'istek', metin = txt(b.metin, 500);
  if (!ad) return { error: 'Önce bir isim seç.' };
  if (tur === 'sikayet' && !txt(b.hakkinda, 20) && !metin) return { error: 'Kimi şikâyet ettiğini seç ya da yaz.' };
  if (tur !== 'sikayet' && metin.length < 3) return { error: 'Kısa da olsa bir şey yaz.' };
  const s = sinir[key(ad)] || (sinir[key(ad)] = []); const now = Date.now(); while (s.length && now - s[0] > 864e5) s.shift();
  if (s.length && now - s[s.length - 1] < 60e3) return { error: 'Bir dakika sonra tekrar gönderebilirsin.' };
  if (s.length >= 10) return { error: 'Bugün en fazla 10 bildirim gönderebilirsin.' };
  s.push(now);
  const m = { id: ++D.seq, t: now, tur, ad, ids: (b.ids || []).slice(0, 3).map(String), hakkinda: txt(b.hakkinda, 20), oyun: txt(b.oyun, 30), masa: txt(b.masa, 20), metin, durum: 'yeni', cevap: '', ct: 0 };
  if (txt(b.durum, 600)) m.od = txt(b.durum, 600); /* oyunun o anki durumu (sıra, aşama, yerde kaç taş…) */
  if (typeof b.resim === 'string' && b.resim.length < 120000 && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(b.resim)) { m.resim = 1; RESIM[m.id] = b.resim; const ks = Object.keys(RESIM); if (ks.length > 40) delete RESIM[ks[0]];
    if (useUp()) up(['SET', 'aile-bresim-' + m.id, b.resim, 'EX', String(30 * 864e2)]).catch(() => {}); } /* ekran görüntüsü ayrı anahtarda, 30 gün; yönetim verisini şişirmez */
  D.msgs.push(m); if (D.msgs.length > 300) D.msgs.splice(0, D.msgs.length - 300); save();
  return { ok: true, id: m.id, m }; }
function mesajlarim(ad, ids) { const k = key(ad); return D.msgs.filter((m) => key(m.ad) === k && (!m.ids.length || (ids || []).some((x) => m.ids.includes(String(x))))).slice(-20).reverse()
  .map((m) => ({ id: m.id, t: m.t, tur: m.tur, hakkinda: m.hakkinda, metin: m.metin, durum: m.durum, cevap: m.cevap, ct: m.ct, kon: m.kon || [] })); }
function mesajlar() { return D.msgs.slice().reverse(); }
/* yönetici mesaj siler (gelen ya da gönderilen); hepsi: true ise hepsi. Oyuncunun ekranından da kalkar */
function mesajSil(id, hepsi) { if (hepsi) { const n = D.msgs.length; D.msgs = []; log('🗑️ Bütün mesajlar silindi (' + n + ')'); save(); return { ok: true, silinen: n }; }
  const i = D.msgs.findIndex((x) => x.id === +id); if (i < 0) return { error: 'Mesaj yok.' }; const m = D.msgs.splice(i, 1)[0]; log('🗑️ Mesaj silindi (' + m.ad + ')'); save(); return { ok: true, silinen: 1 }; }
function okundu(id) { const m = D.msgs.find((x) => x.id === +id); if (!m) return { error: 'Mesaj yok.' }; if (m.durum === 'yeni') { m.durum = 'okundu'; save(); } return { ok: true }; }
function cevapla(id, cevap) { const m = D.msgs.find((x) => x.id === +id); if (!m) return { error: 'Mesaj yok.' }; m.cevap = txt(cevap, 300); m.durum = m.tur === 'yonetici' ? 'gonderildi' : 'cevap'; m.ct = Date.now(); (m.kon = m.kon || []).push({ k: 'y', t: m.ct, metin: m.cevap }); log('💬 Cevap (' + m.ad + '): ' + m.cevap); save(); return { ok: true }; }
function ozelMesaj(ad, metin) { // yöneticiden oyuncuya (oyuncunun bildirimi olmadan)
  const m = { id: ++D.seq, t: Date.now(), tur: 'yonetici', ad: txt(ad, 20), ids: [], hakkinda: '', oyun: '', masa: '', metin: '', durum: 'gonderildi', cevap: txt(metin, 300), ct: Date.now() };
  m.kon = [{ k: 'y', t: m.ct, metin: m.cevap }];
  D.msgs.push(m); log('💬 Mesaj (' + m.ad + '): ' + m.cevap); save(); return { ok: true }; }

// oyuncu, yöneticinin mesajına/cevabına cevap yazar (karşılıklı konuşma)
const csinir = {};
function oyuncuCevap(b) {
  const ad = txt(b.ad, 20), metin = txt(b.metin, 300), ids = Array.isArray(b.ids) ? b.ids.map(String) : [];
  const m = D.msgs.find((x) => x.id === +b.id); if (!m || !ad || key(m.ad) !== key(ad) || (m.ids.length && !ids.some((x) => m.ids.includes(x)))) return { error: 'Mesaj bulunamadı.' };
  if (metin.length < 1) return { error: 'Bir şey yaz.' };
  const s = csinir[key(ad)] || (csinir[key(ad)] = []); const now = Date.now(); while (s.length && now - s[0] > 864e5) s.shift();
  if (s.length && now - s[s.length - 1] < 5e3) return { error: 'Biraz bekle, sonra tekrar gönder.' };
  if (s.length >= 40) return { error: 'Bugün daha fazla cevap gönderemezsin.' };
  s.push(now); (m.kon = m.kon || []).push({ k: 'o', t: now, metin }); m.durum = 'yeni'; m.ot = now; save();
  return { ok: true, m }; }

// ---- duyuru (bakım duyurusu dahil) ----
function duyur(metin, dk, bakim) { metin = txt(metin, 200); if (!metin) { D.duyuru = null; log('📢 Duyuru kaldırıldı'); save(); return { ok: true }; }
  D.duyuru = { id: crypto.randomInt(1, 1e9), metin, t: Date.now(), until: Date.now() + (dk || 60) * 60e3, bakim: !!bakim }; log((bakim ? '🛠️ Bakım duyurusu: ' : '📢 Duyuru: ') + metin); save(); return { ok: true }; }
const TEMALAR = ['sik', 'yilbasi', 'kahve', 'vitrin', 'nese', 'kardan', 'okyanus', 'gunbatimi', 'yeniyil'];
function tema() { return TEMALAR.includes(D.tema) ? D.tema : 'sik'; }
function temaAyarla(t) { if (!TEMALAR.includes(t)) return { error: 'Tema bulunamadı.' }; D.tema = t; save(); log('🎨 Ana menü teması herkes için değiştirildi: ' + t); return { ok: true, tema: t }; }
function duyuru() { if (D.duyuru && D.duyuru.until < Date.now()) { D.duyuru = null; save(); } return D.duyuru; }

// ---- yönetici hediyesi: belirli oyunlarda herkese can + kemik/jeton (oyun açılınca bildirimle verilir, her cihaza bir kez) ----
const HED_OYUN = ['kizak', 'akide'];
function hediyeler() { const now = Date.now(), L = (D.hediye || []).filter((h) => h.until > now); if (L.length !== (D.hediye || []).length) { D.hediye = L; save(); } return L; }
function hediyeVer(b) { const oy = (Array.isArray(b.oyunlar) ? b.oyunlar : []).filter((o) => HED_OYUN.includes(o)); if (!oy.length) return { error: 'En az bir oyun seç.' };
  const can = Math.max(0, Math.min(9, parseInt(b.can, 10) || 0)), kemik = Math.max(0, Math.min(1000, parseInt(b.kemik, 10) || 0)), jeton = Math.max(0, Math.min(5000, parseInt(b.jeton, 10) || 0));
  if (!can && !kemik && !jeton) return { error: 'Can, kemik ya da jeton yaz.' }; const saat = Math.max(1, Math.min(168, parseInt(b.saat, 10) || 24));
  const kime = txt(b.kime, 20); /* boşsa herkese, doluysa yalnız o oyuncuya; yönetici istediği kadar, istediği zaman verir */
  const h = { id: crypto.randomInt(1, 1e9), oyunlar: oy, can, kemik, jeton, mesaj: txt(b.mesaj, 120), kime: kime || '', t: Date.now(), until: Date.now() + saat * 3600e3 };
  D.hediye = hediyeler().concat(h).slice(-60); log('🎁 Hediye ' + (kime ? kime + ' adlı oyuncuya verildi' : 'dağıtıldı') + ' (' + oy.join(', ') + '): ' + [can && can + ' can', kemik && kemik + ' kemik', jeton && jeton + ' jeton'].filter(Boolean).join(', ') + (h.mesaj ? ' · ' + h.mesaj : '')); save(); return { ok: true }; }
function hediyeKaldir(id) { D.hediye = hediyeler().filter((h) => h.id !== +id); log('🎁 Hediye kaldırıldı'); save(); return { ok: true }; }
// ---- oyuncu puanları (1-5 yıldız + yorum); her isim bir oy, yeniden verirse güncellenir. Ortalama Google'a (yıldızlı sonuç) verilir ----
const PS_SINIR = {};
function oyVer(ad, y, yorum) { ad = txt(ad, 20); y = parseInt(y, 10); if (!ad) return { error: 'Önce bir isim seç.' }; if (!(y >= 1 && y <= 5)) return { error: 'Yıldız seç.' };
  const k = key(ad), now = Date.now(); if (now - (PS_SINIR[k] || 0) < 10e3) return { error: 'Biraz bekle.' }; PS_SINIR[k] = now; D.oy = D.oy || {};
  const yeni = !D.oy[k]; D.oy[k] = { ad, y, yorum: txt(yorum, 300), t: now }; log('⭐ ' + ad + (yeni ? ' puan verdi: ' : ' puanını değiştirdi: ') + y + ' yıldız' + (D.oy[k].yorum ? ' · “' + D.oy[k].yorum.slice(0, 60) + '”' : '')); save(); return { ok: true }; }
function oyOzet() { const L = Object.values(D.oy || {}); if (!L.length) return { ort: 0, say: 0 }; return { ort: Math.round(L.reduce((a, b) => a + b.y, 0) / L.length * 10) / 10, say: L.length }; }
function oylar() { return Object.values(D.oy || {}).sort((a, b) => b.t - a.t); }
function oySil(ad) { const k = key(ad); if (D.oy && D.oy[k]) { delete D.oy[k]; log('⭐ ' + ad + ' kişisinin puanı silindi'); save(); } return { ok: true }; }
// ---- Pars Kızakta beceri sıralaması (yalnız oyunun içinde; ana menü puanına sayılmaz) ----
const KZ_SINIR = {}, KZ_MASKOT = ['pars', 'tarcin', 'leksa'];
function kizakSonuc(ad, maskot, sira, n) { ad = txt(ad, 20); sira = parseInt(sira, 10); n = parseInt(n, 10); if (!ad || /^(misafir|robot)/i.test(ad) || !(n >= 3 && n <= 5) || !(sira >= 1 && sira <= n)) return { ok: false };
  const k = key(ad), now = Date.now(); if (now - (KZ_SINIR[k] || 0) < 20e3) return { ok: false }; KZ_SINIR[k] = now; D.kz = D.kz || {};
  const p = sira === n ? 0 : sira === 1 ? 5 : sira === 2 ? 3 : sira === 3 ? 2 : 1, x = D.kz[k] || (D.kz[k] = { ad, maskot: 'pars', puan: 0, kazan: 0, yaris: 0 });
  x.ad = ad; if (KZ_MASKOT.includes(maskot)) x.maskot = maskot; x.puan += p; x.yaris++; if (sira === 1) x.kazan++; x.t = now;
  if (KZ_MASKOT.includes(maskot)) { D.kzM = D.kzM || {}; const m = D.kzM[maskot] || (D.kzM[maskot] = { puan: 0, kazan: 0, yaris: 0 }); m.puan += p; m.yaris++; if (sira === 1) m.kazan++; } /* maskot başına herkesin toplamı */
  save(); return { ok: true, puan: x.puan }; }
function kizakMaskot() { const M = D.kzM || {}; return KZ_MASKOT.map((k) => Object.assign({ maskot: k, puan: 0, kazan: 0, yaris: 0 }, M[k] || {})); }
function kizakSira() { return Object.values(D.kz || {}).sort((a, b) => b.puan - a.puan || b.kazan - a.kazan).slice(0, 30).map((x) => ({ ad: x.ad, maskot: x.maskot, puan: x.puan, kazan: x.kazan, yaris: x.yaris })); }
// ---- oyuncunun 30 sn'de bir sorduğu: duyuru, cevaplar, engel ----
// ---- oyun içinden davet: çevrimiçi oyuncuya çağrı, cevabı ve kodla katılma ----
const DV = {}, DVY = {}, dvSinir = {}, KOD = {}; let dvSeq = 0;
const YOL = /^\/(tavla|okey|iskambil|batak|pisti|yedili|tombala|bilardo|blok|dama|mangala|kizma|solitaire|akide)(\?[\w=&%-]{0,60})?(#[\w=&%-]{0,60})?$/;
function oyuncular(ad) { const k = key(ad), now = Date.now(); return Object.values(ON).filter((x) => now - x.t < 75e3 && key(x.ad) !== k && !engelli(x.ad)).map((x) => ({ ad: x.ad, yer: x.yer, durum: x.durum || '', link: x.durum === 'online' ? (x.link || '') : '' })).sort((a, b) => (a.durum === 'online') - (b.durum === 'online') || a.ad.localeCompare(b.ad, 'tr')); } // online masada oynayanlar da görünür: davet yerine 'Masasına git'
/* ikram (Çaycı Hüseyin): masa başına son ikramlar, 30 sn tutulur; ayrı bağlantı yok, 5 sn'lik nabız cevabıyla gider */
const IK = {}, IKS = {}; let ikNo = Date.now();
function ikramEt(ad, masa, kime, tur) { masa = txt(masa, 40); if (!masa || !['cay', 'oralet'].includes(tur)) return { error: 'Olmadı.' }; const now = Date.now(), k = key(ad);
  if (now - (IKS[k] || 0) < 4000) return { error: 'Biraz bekle, Hüseyin yolda!' }; IKS[k] = now;
  const L = (IK[masa] || []).filter((x) => now - x.t < 30e3); L.push({ id: ++ikNo, t: now, kimden: txt(ad, 20), kime: txt(kime, 20), tur }); IK[masa] = L.slice(-10); return { ok: true, id: ikNo }; }
function ikramlar(masa, son) { masa = txt(masa, 40); if (!masa || !IK[masa]) return []; const now = Date.now(); IK[masa] = IK[masa].filter((x) => now - x.t < 30e3); if (!IK[masa].length) { delete IK[masa]; return []; }
  return IK[masa].filter((x) => x.id > (+son || 0)).map((x) => ({ id: x.id, kimden: x.kimden, kime: x.kime, tur: x.tur, yas: now - x.t })); }
function davetEt(b) {
  const from = txt(b.ad, 20), kime = txt(b.kime, 20), yol = String(b.yol || ''), oyun = txt(b.oyun, 20) || 'oyun';
  if (!from || !kime) return { error: 'Kimi çağıracağını seç.' }; if (!YOL.test(yol)) return { error: 'Masa bilgisi yok.' };
  const o = ON[key(kime)]; if (!o || Date.now() - o.t > 75e3) return { error: kime + ' şu an çevrimiçi değil.' };
  const s = dvSinir[key(from)] || (dvSinir[key(from)] = []); const now = Date.now(); while (s.length && now - s[0] > 600e3) s.shift();
  if (s.length >= 30) return { error: 'Çok fazla çağrı gönderdin, biraz bekle.' }; s.push(now);
  const L = (DV[key(kime)] || []).filter((x) => now - x.t < 180e3 && key(x.from) !== key(from));
  L.push({ id: ++dvSeq, from, oyun, yol, t: now }); DV[key(kime)] = L.slice(-3); return { ok: true }; }
function davetlerim(ad) { const k = key(ad), now = Date.now(); const L = (DV[k] || []).filter((x) => now - x.t < 180e3); DV[k] = L;
  const Y = (DVY[k] || []).filter((x) => now - x.t < 120e3); DVY[k] = []; return { davetler: L.map((x) => ({ id: x.id, from: x.from, oyun: x.oyun, yol: x.yol })), yanitlar: Y }; }
function davetYanit(ad, id, kabul) { const k = key(ad); const L = DV[k] || []; const d = L.find((x) => x.id === +id); if (!d) return { ok: true };
  DV[k] = L.filter((x) => x.id !== d.id); (DVY[key(d.from)] = DVY[key(d.from)] || []).push({ ad: txt(ad, 20), kabul: !!kabul, oyun: d.oyun, t: Date.now() }); return { ok: true, yol: d.yol }; }
function kodAl(yol) { if (!YOL.test(String(yol || ''))) return { error: 'Masa bilgisi yok.' }; const now = Date.now();
  for (const [k, v] of Object.entries(KOD)) { if (now - v.t > 6 * 3600e3) delete KOD[k]; else if (v.yol === yol) return { ok: true, kod: k }; }
  let k = ''; for (let i = 0; i < 50 && (!k || KOD[k]); i++) k = String(crypto.randomInt(1000, 10000)); KOD[k] = { yol, t: now }; return { ok: true, kod: k }; }
// Davet linki Safari'de açılınca iz bırakır; aynı telefondaki uygulama açılınca davet kendiliğinden sorulur (iPhone link → Safari açtığı için)
const IZ = {}, IZT = {};
/* eşleşme: önce aynı internet adresi + aynı telefon modeli/iOS sürümü; iCloud Özel Geçiş Safari'nin internet adresini değiştirdiği için
   bulunamazsa son 15 dakikada aynı model/sürümden tek bir iz varsa o da kabul edilir */
function izBirak(cihaz, yol, tel, oto) { if (!cihaz || !YOL.test(String(yol || ''))) return { ok: true }; const now = Date.now();
  for (const [k, v] of Object.entries(IZ)) if (now - v.t > 15 * 60e3) delete IZ[k];
  for (const [k, v] of Object.entries(IZT)) if (now - v.t > 15 * 60e3) delete IZT[k];
  IZ[cihaz] = { yol, t: now, tel: tel || '', oto: !!oto };
  if (tel) IZT[tel] = { yol, t: now, cihaz, oto: !!oto }; /* aynı model/sürümden en son açılan davet geçerli */
  return { ok: true }; }
function izAl(cihaz, sil, tel) { const now = Date.now(); let v = IZ[cihaz], anah = cihaz;
  if (!v || now - v.t > 15 * 60e3) { const t = tel && IZT[tel]; if (t && t.yol && now - t.t < 15 * 60e3) { v = { yol: t.yol, t: t.t, oto: t.oto }; anah = t.cihaz; } else return { ok: true }; }
  if (sil) { delete IZ[anah]; for (const [k, x] of Object.entries(IZT)) if (x.yol === v.yol) delete IZT[k]; return { ok: true }; }
  return { ok: true, yol: v.yol, oto: !!v.oto && now - v.t < 3 * 60e3 }; }
function kodCoz(kod) { const v = KOD[String(kod || '').trim()]; if (!v || Date.now() - v.t > 6 * 3600e3) return { error: 'Kod bulunamadı ya da süresi geçti.' }; return { ok: true, yol: v.yol }; }

function yonMu(s) { const w = String(process.env.ADMIN_SIFRE || '').trim().replace(/^["']|["']$/g, ''); if (!w || !s) return false; const a = Buffer.from(String(s)), c = Buffer.from(w); return a.length === c.length && require('crypto').timingSafeEqual(a, c); }
function nabizCevap(b, yer) {
  const ad = txt(b.ad, 20), ids = Array.isArray(b.ids) ? b.ids.slice(0, 3).map(String) : [];
  if (ad) { nabiz(ad, ids, yer, b.durum, b.masa, undefined, b.cz); const o = ON[key(ad)]; if (o) o.yon = yonMu(b.ys); }
  const e = engelli(ad, ids[0]) || (ids[1] && engelli('', ids[1]));
  const yeni = mesajlarim(ad, ids).filter((m) => m.cevap && m.ct > (+b.sonCevap || 0)); // yöneticinin yeni yazdığı (cevap ya da mesaj)
  return { ok: true, duyuru: duyuru(), cevaplar: yeni, engel: e ? ENGEL_MSG(e) : null, hediye: hediyeler().filter((h) => !h.kime || (ad && key(h.kime) === key(ad))).map((h) => ({ id: h.id, oyunlar: h.oyunlar, can: h.can, kemik: h.kemik, jeton: h.jeton, mesaj: h.mesaj, kisi: h.kime ? 1 : 0 })) }; }
function sonIds(ad) { const x = ON[key(ad)]; return x && Date.now() - x.t < 10 * 60e3 ? x.ids.slice() : []; }
module.exports = { mesajSil, kizakSonuc, kizakSira, kizakMaskot, oyVer, oyOzet, oylar, oySil, hediyeler, hediyeVer, hediyeKaldir, resim, sonIds, baskasiAktif, ikramEt, ikramlar, masadaVar, izBirak, izAl, oyuncular, davetEt, davetlerim, davetYanit, kodAl, kodCoz, ready, log, nabiz, nabizCevap, cevrimici, sonGorulen, engelli, engelle, engelKaldir, engeller, ENGEL_MSG, bildir, mesajlarim, mesajlar, okundu, cevapla, ozelMesaj, oyuncuCevap, duyur, duyuru, tema, temaAyarla, gecmis: () => D.log.slice().reverse(), gunluk, gnHazir, tumAdlar };
