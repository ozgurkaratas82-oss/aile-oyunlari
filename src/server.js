// Yılbaşı Tombalası - yerel ağ sunucusu (bağımlılıksız Node.js)
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const qrcode = require('qrcode-generator');
const PAGE = require('./index.html');
const HOME = require('./home.html');
const TAVLA_PAGE = require('./tavla.html');
const OKEY_PAGE = require('./okey.html');
const OKEY3D = require('./okey3d.bundle.txt');
const TOMB3D = require('./tombala3d.bundle.txt');
const T3DPREV = require('./t3dpreview.html');
const CAGE3D = require('./cage3d.bundle.txt');
const TCARD3D = require('./tcard3d.bundle.txt');
const CAGEPREV = require('./cagepreview.html');
const T = require('./tavla.js');
const ICONS = require('./icons.js');
const IMGS = Object.assign({}, require('./imgs.js'), require('./imgs2.js'));
const TILES = require('./tiles.js');
const OK = require('./okeyserver.js');
const BK = require('./batakserver.js');
const BATAK_PAGE = require('./batak.html');
const PS = require('./pistiserver.js');
const PISTI_PAGE = require('./pisti.html');
const YD = require('./yediliserver.js');
const YEDILI_PAGE = require('./yedili.html');
const BL = require('./bilardoserver.js');
const BILARDO_PAGE = require('./bilardo.html');
const BLOK_PAGE = require('./blok.html');
const KIZAK_PAGE = require('./kizak.html'); // Pars Kızakta: kar kızağı yarışı
const IK = require('./ikiliserver.js'); // Dama ve Mangala online masaları
const AKS = require('./akideserver.js'); // Candy Burst: harita, sıralama, haftalık yarışma, can gönderme
const KZ = require('./kizmaserver.js'); // Kızma Birader online masaları (2–6 kişi)
const DAMA_PAGE = require('./dama.html');
const MANGALA_PAGE = require('./mangala.html');
const KIZMA_PAGE = require('./kizma.html');
const SOL_PAGE = require('./solitaire.html');
const GIZLILIK_PAGE = require('./gizlilik.html'); /* gizlilik politikası ve kullanım koşulları (Google girişi için gerekli) */
const KUR_PAGE = require('./kur.html'); /* davet: Aile Oyunları'nı telefona kurma sayfası */
const AKIDE_PAGE = require('./seker1.txt') + require('./seker2.txt') + require('./seker3.txt'); /* Candy Burst sayfası (kaynak/seker.html'den parçalanır) */
const MODELLER = require('./modeller.js'); // Kızma Birader figürleri
const MODEL_BUF = {}; for (const k of Object.keys(MODELLER)) MODEL_BUF[k] = Buffer.from(MODELLER[k], 'base64');
const MUZIK = require('./muzik.js'); // Candy Burst müzikleri (src/muzik/*.mp3, CC0)
const MUZIK_BUF = {}; for (const k of Object.keys(MUZIK)) MUZIK_BUF[k] = Buffer.from(MUZIK[k], 'base64');
const IKILIJS = require('./ikili.js.txt');
const duzelt64 = (t, F) => F.slice().reverse().reduce((s, [a, b, r]) => s.slice(0, a) + r + s.slice(b), t); /* yüklemede kayan birkaç harfi onarır */
const BK8 = duzelt64(require('./bilkart8a.txt') + require('./bilkart8b.txt'), [[1363, 1364, 'C'], [1366, 1367, 'M']]), BK3 = duzelt64(require('./bilkart3a.txt') + require('./bilkart3b.txt'), [[1899, 1900, 'C'], [1902, 1903, 'E'], [2445, 2446, ''], [2447, 2447, 'E']]); // bilardo oyun türü kartları (kendi çizimimiz)
const BILRES = require('./bilardoresim.txt').slice(0, 15699) + require('./bilardoresim2.txt'); // ana menü bilardo resmi (kendi çizimimiz)
const RK = require('./ranks.js');
const STAT = require('./stats.js');
const NM = require('./names.js');
const AL = require('./adminlog.js');
const PIL = require('./pil.js'); /* şarj ölçer: oyunların çizim/istek/pil harcaması */
const HL = require('./hatalog.js'); /* hata kaydı: telefonlardan gelen hatalar + sunucu yeniden başlamaları */
const HL_IP = new Map(); setInterval(() => HL_IP.clear(), 10 * 60e3).unref();
const ADM = require('./admin.js');
NM.aktifBagla((ad, ids) => ADM.baskasiAktif(ad, ids)); HL.oyunVarBagla(() => ADM.cevrimici().some((x) => x.yer !== 'Ana menü')); NM.sonIdsBagla((ad) => ADM.sonIds(ad)); NM.puanBagla((ad) => RK.toplam(ad)); RK.onWinBagla((ad) => NM.puanKazandi(ad));
const YONETIM_PAGE = require('./yonetim.html');
const CALL = require('./callserver.js');
const KZON = require('./kizakonserver.js'); // Pars Kızakta online yarış (2–5 kişi, eksik yarışçı bilgisayardan)
const CALLJS = require('./call.js.txt');
const TAVLA3D = require('./tavla3d.bundle.txt');
/* Sitenin adresi: kendi alan adı alınınca Render'da SITE_URL ayarı girilir (ör. https://aileoyunlari.com); girilmezse eski adres kullanılır */
const ESKI_SITE = 'https://aile-oyunlari-vwp1.onrender.com', SITE = String(process.env.SITE_URL || ESKI_SITE).trim().replace(/\/+$/, ''), YENI_ADRES = SITE !== ESKI_SITE;
const SITEMAP_TARIH = '2026-12-28'; /* site haritası son güncelleme: sayfalar değişince bu tarihi yenile */
const DERLEME = (() => { try { return Math.round(fs.statSync(__filename).mtimeMs); } catch (e) { return Date.now(); } })(); /* sürümün yayın zamanı (yönetim panelinde gösterilir) */
const FSJS = require('./fs.txt').split('__AO_SITE__').join(YENI_ADRES ? SITE : '').split('__AO_DERLEME__').join(String(DERLEME));
const ROTJS = require('./rot.txt');
const THREEJS = require('./three.bundle.txt'); // ortak 3D motoru (bütün 3D oyunlar bunu kullanır)
const BATAKY = require('./batakyerel.bundle.txt'); // Batak: bilgisayara karşı oyun telefonun içinde
const PISTIY = require('./pistiyerel.bundle.txt'); // Pişti: bilgisayara karşı oyun telefonun içinde
const YEDILIY = require('./yediliyerel.bundle.txt'); // Pis Yedili: bilgisayara karşı oyun telefonun içinde
const TAVLAY = require('./tavlayerel.bundle.txt'); // Tavla: bilgisayara karşı oyun telefonun içinde
const IMGW = (() => { try { return JSON.parse(require('./imgsw.bundle.txt')); } catch (e) { return {}; } })(); // resimlerin küçük (WebP) hâli
const TILESW = (() => { try { return JSON.parse(require('./tilesw.bundle.txt')); } catch (e) { return {}; } })(); // Okey taşlarının küçük hâli (görüntü aynı)
const SWSRC = require('./sw.txt');
const CAYSES = String(require('./caylar.txt')).trim(); /* Özgür'ün kendi sesi: Çaylaaar */
const zlib = require('zlib');
/* hızlı açılış: büyük dosyalar sıkıştırılıp (gzip) gönderilir; değişmeyen dosya telefonda saklanır, yeniden indirilmez (ETag) */
const ZC = new Map();
const YAC = new Map();
HL.temizlikEkle(() => { ZC.clear(); YAC.clear(); HL_IP.clear(); }); /* sıkıştırılmış sayfa önbelleği: gerekince kendiliğinden yeniden üretilir */
/* ana sayfa: oyuncu puanlarının ortalaması Google'a yıldızlı sonuç bilgisi olarak eklenir (en az 3 oy olunca) */
let HOME_PUANLI = null, HOME_ANAH = '';
function homeYenile() { HOME_ANAH = ''; }
function homeSayfa() { const o = ADM.oyOzet(), an = o.say >= 3 ? o.ort + '/' + o.say : ''; if (an === HOME_ANAH && HOME_PUANLI) return HOME_PUANLI;
  const eski = HOME_PUANLI; HOME_ANAH = an; HOME_PUANLI = !an ? HOME : HOME.replace('</head>', '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Aile Oyunları', applicationCategory: 'GameApplication', operatingSystem: 'Web, Android, iOS', url: SITE + '/', offers: { '@type': 'Offer', price: '0', priceCurrency: 'TRY' }, aggregateRating: { '@type': 'AggregateRating', ratingValue: String(o.ort), ratingCount: o.say, bestRating: '5', worstRating: '1' } }) + '</script></head>');
  if (eski && eski !== HOME && eski !== HOME_PUANLI) { ZC.delete(eski); if (typeof YAC !== 'undefined') YAC.delete(eski); } return HOME_PUANLI; }
function sendC(req, res, type, body) {
  if (YENI_ADRES && typeof body === 'string' && /html|xml/.test(type)) { let y = YAC.get(body); if (!y) { y = body.split(ESKI_SITE).join(SITE); YAC.set(body, y); } body = y; }
  let z = ZC.get(body); if (!z) { const b = Buffer.from(body); z = { gz: zlib.gzipSync(b, { level: 9 }), raw: b, tag: '"' + crypto.createHash('sha1').update(b).digest('hex').slice(0, 16) + '"' }; ZC.set(body, z); }
  const h = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'ETag': z.tag, 'Vary': 'Accept-Encoding' };
  if (req.headers['if-none-match'] === z.tag) { res.writeHead(304, h); return res.end(); }
  if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) { h['Content-Encoding'] = 'gzip'; res.writeHead(200, h); return res.end(z.gz); }
  res.writeHead(200, h); return res.end(z.raw);
}
const JS = 'application/javascript; charset=utf-8';
const MANIFEST = JSON.stringify({
  id: '/', name: 'Aile Oyunları', short_name: 'Aile Oyunları', start_url: '/', scope: '/', launch_handler: { client_mode: ['navigate-existing', 'auto'] }, handle_links: 'preferred', display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'any',
  background_color: '#0a1640', theme_color: '#0c1a4a', lang: 'tr',
  icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }],
});
const YEREL_ID = new Set(); // aynı puan iki kez yazılmasın
const IBUF = {};
function imgBuf(nm) { return IBUF[nm] || (IBUF[nm] = Buffer.from(IMGW[nm] && IMGW[nm].w ? IMGW[nm].w : IMGS[nm], 'base64')); }
const TBUF = {};
function tileBuf(nm) { return TBUF[nm] || (TBUF[nm] = Buffer.from(TILESW[nm] && TILESW[nm].w ? TILESW[nm].w : TILES[nm], 'base64')); }
/* Telefonda saklanan dosyalar (internetsiz açılış için). Oyunların varsayılan görünümünde kullanılan resimler;
   başka resimler (tema değişince) ilk görüldüğünde telefona kaydedilir. Tombala ve online oyunlar internet ister. */
const ON_RESIM = ["u_tombala.jpg", "u_tavla.jpg", "u_okey2.jpg", "room.jpg", "rack_carved.png", "woodtable.webp", "tablewood.jpg", "walnut_photo.jpg", "rback_photo.jpg", "tv_side.jpg", "tv_lid.jpg", "chkL.png", "chkD.png", "board.jpg", "tv_L.jpg", "tv_R.jpg", "tv_tray.jpg", "tv_medal.png", "felt.jpg", "tv_ebony.jpg", "walnut.jpg", "tv_side2.jpg", "tv_pw.jpg", "tv_pd.jpg", "tv_pbump.png", "tv_pbump2.png"];
let SWC = null, SURUMV = '';
function swKod() {
  if (SWC) return SWC;
  const h = (v) => crypto.createHash('sha1').update(v).digest('hex').slice(0, 12);
  const L = {};
  const dosya = { '/': HOME, '/okey': OKEY_PAGE, '/kahvehane': OKEY_PAGE, '/tavla': TAVLA_PAGE, '/iskambil': BATAK_PAGE, '/pisti': PISTI_PAGE, '/pistiyerel.js': PISTIY, '/yedili': YEDILI_PAGE, '/bilardo': BILARDO_PAGE, '/blok': BLOK_PAGE, '/kizak': KIZAK_PAGE, '/dama': DAMA_PAGE, '/mangala': MANGALA_PAGE, '/kizma': KIZMA_PAGE, '/solitaire': SOL_PAGE, '/akide': AKIDE_PAGE, '/ikili.js': IKILIJS, '/yediliyerel.js': YEDILIY, '/rot.js': ROTJS, '/fs.js': FSJS, '/call.js': CALLJS, '/three.js': THREEJS, '/okey3d.js': OKEY3D, '/tavla3d.js': TAVLA3D, '/tavlayerel.js': TAVLAY, '/batakyerel.js': BATAKY, '/manifest.webmanifest': MANIFEST };
  for (const [k, v] of Object.entries(dosya)) L[k] = h(v);
  for (const n of ['180', '192', '512']) L['/icon-' + n + '.png'] = h(ICONS[n]);
  const RH = {};
  for (const k of Object.keys(IMGS)) RH[k] = h(imgBuf(k));
  for (const f of ON_RESIM) { const k = f.replace(/\.\w+$/, ''); if (RH[k]) L['/img/' + f] = RH[k]; }
  for (const k of Object.keys(TILES)) { const th = h(tileBuf(k)); RH['tiles/' + k.replace(/\.\w+$/, '')] = th; if (/^[fnd]/.test(k)) L['/img/tiles/' + k] = th; } // Okey taşları ve zarlar (internetsiz Okey için)
  SURUMV = h(JSON.stringify([L, RH]));
  SWC = SWSRC.replace('__SURUM__', SURUMV).replace('__LISTE__', JSON.stringify(L)).replace('__RH__', JSON.stringify(RH));
  return SWC;
}
function SURUM() { if (!SWC) swKod(); return SURUMV; }

const BASE_DIR = process.pkg ? path.dirname(process.execPath) : process.cwd();
const SAVE_FILE = path.join(BASE_DIR, 'tombala-kayit.json');
// İnternette (bulut sunucuda) çalışırken PORT ortamdan gelir; adres sabittir, tünele gerek yoktur
const CLOUD = !!process.env.PORT;
let PORT = CLOUD ? +process.env.PORT : 3000;
const CLOUD_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '');

// ---------------- Oyun durumu ----------------
let S = {
  gameId: newId(),
  drawn: [],
  winners: { 1: [], 2: [], 3: [] }, // {pid, name, draw}
  players: {}, // pid -> {name, card}
};
try {
  const raw = JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8'));
  if (raw && raw.players && raw.drawn) S = raw;
} catch (e) {}
if (S.adminPid === undefined) S.adminPid = null;
/* ---- tavla ve tombala yedeği + sunucu devri ----
   Render yeni sürümü açınca trafik yeniye geçer, eski sunucu 60 sn daha çalışır (Render'da dosya yeni sürümde silinir).
   Tavla/tombala durumu her değişiklikten 3 sn sonra Upstash'e yazılır; yeni sunucu 'lider' olur, eski sunucu bunu görünce
   bütün oyunlarda botları durdurur, son hâli yazar, bağlantıları kapatır; yeni sunucu ilk 5 dk kaydı tekrar okuyup devralır. */
const SYK = 'aile-durum-yedek', LK = 'aile-lider', sUP = process.env.UPSTASH_REDIS_REST_URL, sUT = process.env.UPSTASH_REDIS_REST_TOKEN, sCl = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const sUpc = (cmd) => fetch(sCl(sUP), { method: 'POST', headers: { Authorization: 'Bearer ' + sCl(sUT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json());
const sOk = () => sUP && sUT && typeof fetch === 'function';
const PUSH = require('./push.js')(sUpc, sOk, SITE); /* web bildirimi */
global.AO_DEVIR = global.AO_DEVIR || { oldu: false, sonYazim: false };
function sYaz() { if (!sOk() || (global.AO_DEVIR.oldu && !global.AO_DEVIR.sonYazim)) return Promise.resolve(); let j; try { j = JSON.stringify({ t: Date.now(), S }); } catch (e) { return Promise.resolve(); } return sUpc(['SET', SYK, j, 'EX', '7200']).catch(() => {}); }
let sYT = null; function sYazSonra() { clearTimeout(sYT); sYT = setTimeout(sYaz, 3000); }
(global.AO_KAPANIS = global.AO_KAPANIS || []).push(sYaz);
function tvImza(t) { try { return JSON.stringify([t.pos, t.turn, t.phase, t.dice, t.rolled, t.score, t.opening, t.winner]); } catch (e) { return ''; } }
function tvSay() { for (const t of Object.values(S.tavla || {})) { const im = tvImza(t); if (im !== t._im) { t._im = im; t.v = (t.v || 0) + 1; } } } /* masa sürümü: devirde daha ileri olanı seçmek için */
function tvCanlandir(t) { try { t.touched = Date.now(); t.bosSince = 0; if (t.readyAt) t.readyAt = Date.now() + 1500;
  if (t.phase === 'opening') tOpenBot(t); else if (t.phase === 'roll' || t.phase === 'move') tBot(t); else if (t.phase === 'done') tLater(t, 1500, () => tNext(t)); } catch (e) {} }
const S_BOOT = Date.now(); let sIlk = true;
function sGeriAl() { if (!sOk() || global.AO_DEVIR.oldu) return Promise.resolve(); return sUpc(['GET', SYK]).then((r) => { try { const d = JSON.parse(r.result || 'null'); if (!d || !d.S || Date.now() - d.t > 60 * 60e3) return;
    S.tavla = S.tavla || {}; let deg = false;
    for (const [id, t] of Object.entries(d.S.tavla || {})) { const yer = S.tavla[id]; if (yer && (yer.v || 0) >= (t.v || 0)) continue; if (yer) clearTimeout(tTimers[id]); S.tavla[id] = t; tvCanlandir(t); deg = true; }
    if (sIlk && !Object.keys(S.players || {}).length && d.S.players && d.S.drawn) { ['gameId', 'drawn', 'winners', 'players', 'adminPid'].forEach((k) => { if (d.S[k] !== undefined) S[k] = d.S[k]; }); deg = true; }
    sIlk = false; if (deg) setTimeout(() => { try { broadcastTavla(); broadcast(); } catch (e) {} }, 0); } catch (e) {} }).catch(() => {}); }
const sHazir = new Promise((r) => setTimeout(r, 0)).then(sGeriAl); /* tTimers vb. tanımlansın diye bir tur sonra */
const sTik = setInterval(() => { if (Date.now() - S_BOOT > 300e3) { clearInterval(sTik); return; } sGeriAl(); }, 3000); sTik.unref && sTik.unref();
async function tvBekle(id) { if (!id || (S.tavla || {})[id] || Date.now() - S_BOOT > 300e3) return; for (let i = 0; i < 8 && !(S.tavla || {})[id]; i++) { await sGeriAl(); if (!(S.tavla || {})[id]) await new Promise((r) => setTimeout(r, 1000)); } }
/* lider: en son açılan sunucu. Eski sunucu yeni lideri görünce devreder. */
const BENIM = crypto.randomBytes(6).toString('hex');
function devret() { if (global.AO_DEVIR.oldu) return; global.AO_DEVIR.oldu = true; global.AO_DEVIR.sonYazim = true; console.log('[devir] yeni sunucu açıldı: masalar devrediliyor');
  clearTimeout(sYT); try { Object.keys(tTimers).forEach((k) => clearTimeout(tTimers[k])); } catch (e) {}
  const isler = [sYaz()].concat((global.AO_DEVREDENLER || []).map((f) => { try { return Promise.resolve(f()); } catch (e) { return Promise.resolve(); } }));
  Promise.race([Promise.all(isler), new Promise((r) => setTimeout(r, 8000))]).then(() => { global.AO_DEVIR.sonYazim = false; for (const c of clients) { try { c.res.end(); } catch (e) {} } clients.clear(); }); }
if (sOk()) { const ben = JSON.stringify({ id: BENIM, t: S_BOOT });
  sUpc(['SET', LK, ben]).catch(() => {});
  const lT = setInterval(() => { if (global.AO_DEVIR.oldu) { clearInterval(lT); return; } sUpc(['GET', LK]).then((r) => { let d = null; try { d = JSON.parse(r.result || 'null'); } catch (e) {} if (!d || d.id === BENIM) return;
    if ((d.t || 0) < S_BOOT) { sUpc(['SET', LK, ben]).catch(() => {}); return; } /* daha eski biri yazmış: lider benim */
    devret(); }).catch(() => {}); }, 3000); lT.unref && lT.unref(); }
// İnternet tüneli (Cloudflare) üzerinden gelen istek: bilgisayardan gelmiş gibi görünür ama yerel DEĞİLDİR
function viaTunnel(req) { return CLOUD || !!(req.headers['cf-ray'] || req.headers['cf-connecting-ip'] || req.headers['cdn-loop']); }
function isLocal(req) { if (CLOUD || viaTunnel(req)) return false; const a = String(req.socket.remoteAddress || ''); return a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'; }

// ---------------- İnternetten davet (Cloudflare geçici tünel) ----------------
const TUN = { url: CLOUD && CLOUD_URL ? CLOUD_URL : null, status: CLOUD && CLOUD_URL ? 'on' : 'off', proc: null, err: '' };
function cfPath() {
  const name = process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
  for (const d of [BASE_DIR, path.join(BASE_DIR, 'bin'), process.cwd()]) { const f = path.join(d, name); try { if (fs.existsSync(f)) return f; } catch (e) {} }
  return null;
}
function netInfo(full) {
  if (!full) return { status: TUN.status };
  return { status: TUN.status, url: TUN.url ? TUN.url + '/' : null, err: TUN.err };
}
function startTunnel() {
  if (TUN.proc) return;
  const bin = cfPath();
  if (!bin) { TUN.status = 'off'; TUN.err = 'Tünel programı (cloudflared) bulunamadı. Klasördeki dosyaların hepsinin birlikte durduğundan emin ol.'; broadcast(); return; }
  try { if (process.platform !== 'win32') fs.chmodSync(bin, 0o755); } catch (e) {}
  TUN.status = 'starting'; TUN.err = ''; broadcast();
  const { spawn } = require('child_process');
  let pr;
  try { pr = spawn(bin, ['tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:' + PORT], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true }); }
  catch (e) { TUN.status = 'off'; TUN.err = e.message; broadcast(); return; }
  TUN.proc = pr;
  const onData = (d) => {
    const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(d));
    if (m && TUN.url !== m[0]) {
      TUN.url = m[0];
      setTimeout(() => { if (TUN.proc === pr) { TUN.status = 'on'; broadcast(); } }, 2500); // adres dünyaya yayılsın
      console.log('');
      console.log('  İNTERNETTEN DAVET LİNKİ (farklı evdekiler için):');
      console.log('     ' + TUN.url + '/');
      console.log('');
    }
  };
  pr.stdout.on('data', onData); pr.stderr.on('data', onData);
  pr.on('exit', () => { if (TUN.proc === pr) { TUN.proc = null; TUN.url = null; if (TUN.status !== 'off') TUN.err = TUN.err || 'Bağlantı kapandı.'; TUN.status = 'off'; broadcast(); } });
  pr.on('error', (e) => { if (TUN.proc === pr) { TUN.proc = null; TUN.status = 'off'; TUN.err = e.message; broadcast(); } });
  setTimeout(() => { if (TUN.proc === pr && !TUN.url) { TUN.err = 'İnternet bağlantısı kurulamadı. İnterneti kontrol edip tekrar dene.'; try { pr.kill(); } catch (e) {} } }, 40000);
}
function stopTunnel() { const pr = TUN.proc; TUN.proc = null; TUN.url = null; TUN.status = 'off'; TUN.err = ''; if (pr) try { pr.kill(); } catch (e) {} broadcast(); }
process.on('exit', () => { if (TUN.proc) try { TUN.proc.kill(); } catch (e) {} });
process.on('SIGINT', () => process.exit(0));
function ensureAdmin() {
  if (S.adminPid && S.players[S.adminPid]) return;
  const online = new Set([...clients].filter(x => x.pid).map(x => x.pid));
  const ids = Object.keys(S.players);
  S.adminPid = ids.find(id => online.has(id)) || ids[0] || null;
}
let spinning = false;
const SPIN_MS = 3000;

function newId() { return crypto.randomBytes(8).toString('hex'); }
function save() { try { fs.writeFileSync(SAVE_FILE, JSON.stringify(S)); } catch (e) {} }

function makeCard() {
  // 3 satır x 9 sütun, 15 sayı, her satırda 5 sayı, her sütunda en az 1 sayı
  for (;;) {
    const counts = Array(9).fill(1);
    let extra = 6;
    while (extra > 0) {
      const c = crypto.randomInt(0, 9);
      const max = c === 0 ? 3 : 3;
      if (counts[c] < max) { counts[c]++; extra--; }
    }
    const grid = [Array(9).fill(0), Array(9).fill(0), Array(9).fill(0)];
    const rowCount = [0, 0, 0];
    let ok = true;
    // önce dolu sütunlar, sonra az olanlar
    const order = [...Array(9).keys()].sort((a, b) => counts[b] - counts[a]);
    for (const c of order) {
      const rows = [0, 1, 2].filter(r => rowCount[r] < 5).sort(() => Math.random() - 0.5)
        .sort((a, b) => rowCount[a] - rowCount[b]);
      if (rows.length < counts[c]) { ok = false; break; }
      // biraz rastgelelik: en az dolu satırları tercih et ama karıştır
      const pick = rows.slice(0, counts[c]);
      for (const r of pick) { grid[r][c] = -1; rowCount[r]++; }
    }
    if (!ok || rowCount.some(x => x !== 5)) continue;
    for (let c = 0; c < 9; c++) {
      const lo = c === 0 ? 1 : c * 10;
      const hi = c === 8 ? 90 : c * 10 + 9;
      const pool = [];
      for (let n = lo; n <= hi; n++) pool.push(n);
      const nums = [];
      const need = grid.filter(r => r[c] === -1).length;
      while (nums.length < need) {
        const n = pool.splice(crypto.randomInt(0, pool.length), 1)[0];
        nums.push(n);
      }
      nums.sort((a, b) => a - b);
      let i = 0;
      for (let r = 0; r < 3; r++) if (grid[r][c] === -1) grid[r][c] = nums[i++];
    }
    return grid;
  }
}

function pickColor() {
  const used = Array(7).fill(0);
  for (const p of Object.values(S.players)) if (p.card && typeof p.color === 'number') used[p.color]++;
  let best = 0; for (let i = 1; i < 7; i++) if (used[i] < used[best]) best = i;
  return best;
}
function rowsDone(card) {
  if (!card) return 0;
  const d = new Set(S.drawn);
  return card.filter(row => row.filter(n => n).every(n => d.has(n))).length;
}
function remaining(card) {
  if (!card) return 99;
  const d = new Set(S.drawn);
  let k = 0;
  for (const row of card) for (const n of row) if (n && !d.has(n)) k++;
  return k;
}
/* Tombala: oyun 3. tombalaya kadar sürer (aynı taşta yapanlar aynı sırayı paylaşır); kartı olan herkes tombala yaptıysa ya da 90 taş çıktıysa da biter */
function tomSira(d) { return new Set(S.winners[3].filter((x) => x.draw <= d).map((x) => x.draw)).size; }
function isOver() { const T = S.winners[3]; if (!T.length) return false; if (new Set(T.map((x) => x.draw)).size >= 3 || S.drawn.length >= 90) return true;
  const kart = Object.keys(S.players).filter((id) => S.players[id] && S.players[id].card); return kart.length > 0 && kart.every((id) => T.some((x) => x.pid === id)); }

// ---------------- Canlı bağlantılar (SSE) ----------------
const clients = new Set(); // {res, pid, admin}
let annId = 0;

function publicState(c) {
  ensureAdmin();
  const isAdm = !!(c.local || (c.pid && c.pid === S.adminPid));
  const online = new Set([...clients].filter(x => x.pid).map(x => x.pid));
  const players = Object.entries(S.players).map(([pid, p]) => ({
    id: isAdm ? pid : undefined,
    name: p.name,
    online: online.has(pid),
    left: remaining(p.card),
    watch: !p.card,
    admin: pid === S.adminPid,
    me: pid === c.pid,
  })).sort((a, b) => a.left - b.left || a.name.localeCompare(b.name, 'tr'));
  const w = k => S.winners[k].map(x => x.name);
  const mp = c.pid && S.players[c.pid];
  if (mp && mp.card && typeof mp.color !== 'number') mp.color = pickColor();
  const me = mp ? { id: c.pid, name: mp.name, card: mp.card, color: mp.color } : null;
  return {
    gameId: S.gameId, drawn: S.drawn, winners: { 1: w(1), 2: w(2), 3: w(3) }, tomb: S.winners[3].map((x) => ({ name: x.name, sira: tomSira(x.draw) })),
    over: isOver(), spinning, players, me, recent, tavlaTables: Object.keys(S.tavla || {}).length, admin: isAdm, local: !!c.local, unknown: !!(c.pid && !me),
    urls: CLOUD_URL ? [CLOUD_URL] : lanUrls(), net: netInfo(isAdm || CLOUD), // internette çalışırken davet linki herkese açık adres
  };
}
function send(c, ev, data) {
  try { c.res.write(`event: ${ev}\ndata: ${JSON.stringify(data)}\n\n`); } catch (e) {}
}
function broadcast() { save(); for (const c of clients) send(c, 'state', publicState(c)); }
function tPlayersB(ps) { const o = {}; ['w', 'b'].forEach((c) => { const x = ps[c]; o[c] = x ? Object.assign({}, x, { b: x.bot ? null : RK.badge(x.name, 'tavla') }) : null; }); return o; }
function tavlaState() {
  return { tables: Object.values(S.tavla || {}).map(t => ({
    id: t.id, name: t.name, target: t.target, score: t.score, players: tPlayersB(t.players), pos: t.pos, turn: t.turn,
    phase: t.phase, dice: t.dice, rolled: t.rolled, rollId: t.rollId, opening: t.opening, msg: t.msg,
    last: t.last, legal: t.phase === 'move' ? T.legalAll(t.pos, t.turn, t.dice) : [], canUndo: !!(t.turnStart && t.phase === 'move' && t.moved),
    winner: t.winner, created: t.created,
  })) };
}
function broadcastTavla() { save(); tvSay(); sYazSonra(); const st = tavlaState(); for (const c of clients) send(c, 'tavla', st); }
const recent = [];
function announce(text, kind, extra) {
  const a = Object.assign({ id: ++annId, text, kind, t: Date.now() }, extra || {});
  if (kind === 'cinko' || kind === 'tombala' || kind === 'win') { recent.unshift({ text: (kind === 'win' ? '' : 'Tombala: ') + text, t: a.t }); if (recent.length > 8) recent.pop(); }
  for (const c of clients) send(c, 'announce', a);
}
setInterval(() => { for (const c of clients) { try { c.res.write(': ping\n\n'); } catch (e) {} } }, 15000);
// Yönetici çıkarsa (telefon kapandı, uygulamadan çıktı) 30 sn sonra yöneticilik, oyuna ilk girenlerden çevrimiçi olan ilk kişiye geçer
let admOffSince = 0;
setInterval(() => {
  if (!S.adminPid || !S.players[S.adminPid]) return;
  const online = new Set([...clients].filter(x => x.pid).map(x => x.pid));
  if (online.has(S.adminPid)) { admOffSince = 0; return; }
  if (!admOffSince) { admOffSince = Date.now(); return; }
  if (Date.now() - admOffSince < 30000) return;
  const next = Object.keys(S.players).find(id => id !== S.adminPid && online.has(id));
  if (!next) return;
  const old = S.players[S.adminPid]; S.adminPid = next; admOffSince = 0; broadcast();
  announce(`👑 ${old ? old.name + ' oyundan çıktı, ' : ''}${S.players[next].name} artık yönetici`, 'info');
}, 5000);

// ---------------- Yardımcılar ----------------
function lanUrls() {
  const out = [];
  const ifs = os.networkInterfaces();
  for (const name of Object.keys(ifs)) {
    for (const i of ifs[name] || []) {
      if ((i.family === 'IPv4' || i.family === 4) && !i.internal && !i.address.startsWith('169.254.')) {
        out.push(`http://${i.address}:${PORT}`);
      }
    }
  }
  out.sort((a, b) => (b.includes('//192.168.') ? 1 : 0) - (a.includes('//192.168.') ? 1 : 0));
  return out;
}
function body(req) {
  return new Promise(res => {
    let b = '';
    req.on('data', d => { b += d; if (b.length > 2.5e5) req.destroy(); });
    req.on('end', () => { try { res(JSON.parse(b || '{}')); } catch (e) { res({}); } });
  });
}
function jsonZ(req, res, obj) { /* büyük cevaplar sıkıştırılarak gider (yönetim paneli) */
  const b = Buffer.from(JSON.stringify(obj)), h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Vary': 'Accept-Encoding' };
  if (b.length > 8000 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { h['Content-Encoding'] = 'gzip'; res.writeHead(200, h); return res.end(zlib.gzipSync(b, { level: 4 })); }
  res.writeHead(200, h); return res.end(b);
}
let TUMG = { t: 0, n: 0 }; /* "toplam giren" sayısı pahalı: 2 dakikada bir hesaplanır */
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
// Telefonun ağ adından oyuncu adı tahmini (ör. "Ozgur-iPhone.local" -> "Ozgur")
const dns = require('dns');
function withTimeout(p, ms) { return Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]); }
function nameFromHost(h) {
  if (!h) return '';
  let x = String(h).split('.')[0];
  if (/^(desktop|laptop|android|localhost|unknown|dhcp|host|ip)[-_]?[0-9a-z]*$/i.test(x)) return '';
  x = x.replace(/[_-]+/g, ' ');
  x = x.replace(/\b(iphone|ipad|ipod|macbook|air|pro|max|mini|mac|android|galaxy|samsung|xiaomi|redmi|huawei|oppo|phone|telefonu?|tablet|pc|laptop|desktop|[0-9]+)(u|su|si)?\b/gi, ' ');
  x = x.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü ]/g, ' ').replace(/\s+/g, ' ').trim();
  x = x.split(' ').filter(w => w.length > 1 && !/^(nin|nın|nun|nün|in|un|adli|adlı|kullanicinin|kullanıcının|s|ve)$/i.test(w)).join(' ');
  if (!x || x.length < 2) return '';
  x = x.split(' ').slice(0, 2).map(w => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1)).join(' ');
  return x.slice(0, 20);
}
async function guessName(ip) {
  ip = String(ip || '').replace(/^::ffff:/, '');
  if (!ip || ip === '127.0.0.1' || ip === '::1') return '';
  const names = [];
  const a = await withTimeout(dns.promises.lookupService(ip, 80).then(r => r.hostname).catch(() => null), 1500);
  if (a && a !== ip) names.push(a);
  const b = await withTimeout(dns.promises.reverse(ip).catch(() => null), 1500);
  if (b) names.push(...b);
  for (const h of names) { const n = nameFromHost(h); if (n) return n; }
  return '';
}

function cleanName(n) {
  return String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20);
}

// ---------------- İstekler ----------------
function doClaim(pid, type) { /* Tombala: çinko / tombala iddiası (oyuncu ya da bilgisayar) */
      const pl = S.players[pid];
      if (!pl) return [400, { error: 'Oyuncu bulunamadı.' }];
      if (!pl.card) return [400, { error: 'Kartın yok, önce oyuna katıl.' }];
      if (!S.drawn.length) return [400, { error: 'Henüz taş çekilmedi.' }];
      const rows = rowsDone(pl.card);
      const n = S.drawn.length;
      const has = k => S.winners[k].some(x => x.pid === pid);
      if (type === 'tombala') {
        if (isOver() && Math.max(...S.winners[3].map((x) => x.draw)) !== n) return [400, { error: 'Oyun bitti.' }];
        if (has(3)) return [400, { error: 'Zaten Tombala yaptın!' }];
        if (rows < 3) {
          announce(`${pl.name} hatalı TOMBALA dedi! 😅`, 'hata');
          return [200, { ok: false, msg: 'Kartında hâlâ çıkmamış sayılar var. Hatalı Tombala!' }];
        }
        S.winners[3].push({ pid: pid, name: pl.name, draw: n }); const sira = tomSira(n); RK.win(pl.name, 'tombala', [15, 10, 7][sira - 1] || 7); /* Tombala beceri puanı */
        broadcast();
        announce(`${pl.name} ${sira}. TOMBALA yaptı!` + (isOver() ? ' Oyun bitti 🏁' : ''), 'tombala', { who: pl.name, stage: 3, sira: sira });
        return [200, { ok: true }];
      }
      // çinko
      if (isOver()) return [400, { error: 'Oyun bitti.' }];
      if (S.winners[3].length) return [200, { ok: false, msg: 'Tombala çıktı, artık çinko yok. Sıra Tombala\'da!' }];
      for (const k of [1, 2]) {
        const W = S.winners[k];
        if (W.length) {
          if (W[0].draw === n && !has(k) && rows >= k) { // aynı taşta beraberlik
            W.push({ pid: pid, name: pl.name, draw: n }); RK.win(pl.name, 'tombala', 5); broadcast();
            announce(`${pl.name} de ${k}. ÇİNKO yaptı!`, 'cinko', { who: pl.name, stage: k });
            return [200, { ok: true }];
          }
          continue;
        }
        if (rows >= k) {
          W.push({ pid: pid, name: pl.name, draw: n }); RK.win(pl.name, 'tombala', 5); broadcast();
          announce(`${pl.name} ${k}. ÇİNKO yaptı!`, 'cinko', { who: pl.name, stage: k });
          return [200, { ok: true }];
        }
        announce(`${pl.name} hatalı ÇİNKO dedi! 😅`, 'hata');
        return [200, { ok: false, msg: k === 1 ? 'Tamamlanmış bir sıran yok. Hatalı Çinko!' : '2. Çinko için iki sıranın tamamlanması gerekiyor. Hatalı Çinko!' }];
      }
      return [200, { ok: false, msg: 'Çinkolar tamamlandı, şimdi sıra Tombala\'da!' }];
    }
/* deneme bitti: kalmış bilgisayar oyuncular (Tombala) sunucu açılınca masadan kalkar */
try { let gone = 0; for (const [id, x] of Object.entries(S.players || {})) if (x && x.bot) { delete S.players[id]; gone++; } if (gone) for (const w of [1, 2, 3]) S.winners[w] = (S.winners[w] || []).filter((x) => S.players[x.pid]); } catch (e) {}
const server = http.createServer(async (req, res) => {
  if (CLOUD && !TUN.url && req.headers.host) { TUN.url = 'https://' + req.headers.host; TUN.status = 'on'; }
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    /* Google ve diğer arama motorları için: robots.txt ve site haritası */
    if (req.method === 'GET' && p === '/googlefed79104094cfde5.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end('google-site-verification: googlefed79104094cfde5.html'); } /* Search Console sahiplik doğrulaması: kaldırma */
    if (YENI_ADRES && req.method === 'GET' && (req.headers.host || '') === ESKI_SITE.replace('https://', '') && /bot|crawl|spider|slurp|facebookexternalhit|whatsapp/i.test(req.headers['user-agent'] || '') && !p.startsWith('/api/')) { res.writeHead(301, { Location: SITE + req.url }); return res.end(); }
    if (req.method === 'GET' && p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=86400' }); return res.end('User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /yonetim\n\nSitemap: ' + SITE + '/sitemap.xml\n'); }
    if (req.method === 'GET' && p === '/sitemap.xml') { res.writeHead(200, { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=86400' }); return res.end('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + SITE + '/</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url><url><loc>' + SITE + '/okey</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/tavla</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/iskambil</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/pisti</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/yedili</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/solitaire</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/akide</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/kizma</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/tombala</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/bilardo</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/blok</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/kizak</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/dama</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/mangala</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url><url><loc>' + SITE + '/kur</loc><lastmod>' + SITEMAP_TARIH + '</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url></urlset>\n'); }
    if (req.method === 'GET' && p === '/kur') return sendC(req, res, 'text/html; charset=utf-8', KUR_PAGE);
    if (req.method === 'GET' && (p === '/gizlilik' || p === '/privacy' || p === '/kosullar')) return sendC(req, res, 'text/html; charset=utf-8', GIZLILIK_PAGE);
    if (req.method === 'GET' && (p === '/' || p === '/tombala' || p === '/tavla' || p === '/okey' || p === '/kahvehane' || p === '/batak' || p === '/iskambil' || p === '/pisti' || p === '/yedili' || p === '/bilardo' || p === '/blok' || p === '/kizak' || p === '/dama' || p === '/mangala' || p === '/kizma' || p === '/solitaire' || p === '/akide' || p === '/yonetici' || p === '/yonetim')) {
      return sendC(req, res, 'text/html; charset=utf-8', p === '/' ? homeSayfa() : p === '/tavla' ? TAVLA_PAGE : (p === '/okey' || p === '/kahvehane') ? OKEY_PAGE : (p === '/batak' || p === '/iskambil') ? BATAK_PAGE : p === '/pisti' ? PISTI_PAGE : p === '/yedili' ? YEDILI_PAGE : p === '/bilardo' ? BILARDO_PAGE : p === '/blok' ? BLOK_PAGE : p === '/kizak' ? KIZAK_PAGE : p === '/dama' ? DAMA_PAGE : p === '/mangala' ? MANGALA_PAGE : p === '/kizma' ? KIZMA_PAGE : p === '/solitaire' ? SOL_PAGE : p === '/akide' ? AKIDE_PAGE : p === '/yonetim' ? YONETIM_PAGE : PAGE);
    }
    const icon = /^\/icon-(180|192|512)\.png$/.exec(p);
    if (req.method === 'GET' && icon) {
      res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'max-age=86400' });
      return res.end(Buffer.from(ICONS[icon[1]], 'base64'));
    }
    if (req.method === 'GET' && p === '/manifest.webmanifest') {
      res.writeHead(200, { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' });
      return res.end(MANIFEST);
    }
    const tm = /^\/img\/tiles\/([a-z0-9]+\.(png|jpg))$/.exec(p);
    if (req.method === 'GET' && tm && TILES[tm[1]]) {
      res.writeHead(200, { 'Content-Type': TILESW[tm[1]] ? 'image/webp' : tm[2] === 'png' ? 'image/png' : 'image/jpeg', 'Cache-Control': 'max-age=86400' });
      return res.end(tileBuf(tm[1]));
    }
    /* paylaşım kartları (WhatsApp, Google): src/ekresim/og_*.jpg, her oyunun kendi kartı + og_aile (ana menü ve kurulum daveti) */
    /* Candy Burst maskotu Pars: src/ekresim/pars_*.webp */
    const prk = /^\/img\/((?:pars|arac|harita|rally)_[a-z0-9]+)\.webp$/.exec(p); /* arac_*: Pars Kızakta araçları; rally_*: Kızak Rallisi köy evleri, hayvanlar */
    if (req.method === 'GET' && prk) { const v = IMGS[prk[1]]; if (!v) { res.writeHead(404); return res.end(); } const bf = imgBuf(prk[1]); /* küçültülmüş webp sürümü (yüklenen büyük PNG telefona inmesin) */ res.writeHead(200, { 'Content-Type': IMGW[prk[1]] && IMGW[prk[1]].w ? 'image/webp' : /^iVBOR/.test(v) ? 'image/png' : 'image/webp', 'Content-Length': bf.length, 'Cache-Control': 'public, max-age=86400' }); return res.end(bf); }
    const ogk = /^\/img\/(og_[a-z]+)\.jpg$/.exec(p);
    if (req.method === 'GET' && ogk) { const v = IMGS[ogk[1]] || IMGS.og_aile; if (!v) { res.writeHead(404); return res.end(); } const bf = IBUF[ogk[1]] || (IBUF[ogk[1]] = Buffer.from(v, 'base64'));
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': bf.length, 'Cache-Control': 'public, max-age=86400' }); return res.end(bf); }
    const im = /^\/img\/(tombala|tavla|okey|board|chkL|chkD|u_tombala|u_tavla|u_pullar|u_okey|u_okey2|istaka|rack|felt|okeytable|room|rackw|rack_modern|rack_wood|rback_modern|rback_wood|woodtable|rack_carved|rback_carved|walnut|tablewood|rback_photo|walnut_photo|chip|paper|tv_L|tv_R|tv_lid|tv_side|tv_ebony|tv_tray|tv_pw|tv_pd|tv_medal|tv_side2|tv_pbump|tv_pbump2|paper2|paper2b|m_klasik|m_renkli|m_c101|m_c101klasik|m_c101katlamali)\.(jpg|png|webp)$/.exec(p);
    if (req.method === 'GET' && im) {
      const nm = IMGS[im[1]] ? im[1] : im[1].replace(/2$/, ''); // yeni resim henüz yüklenmediyse eskisi
      if (!IMGS[nm]) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': IMGW[nm] && IMGW[nm].w ? 'image/webp' : im[2] === 'png' ? 'image/png' : im[2] === 'webp' ? 'image/webp' : 'image/jpeg', 'Cache-Control': IMGS[im[1]] ? 'max-age=86400' : 'no-cache' }); // yedek resim önbelleğe takılmasın
      return res.end(imgBuf(nm));
    }
    if (req.method === 'GET' && p === '/favicon.ico') {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      return res.end(Buffer.from(ICONS['192'], 'base64'));
    }
    if (req.method === 'GET' && p === '/cage3d.js') {
      return sendC(req, res, JS, CAGE3D);
    }
    if (req.method === 'GET' && p === '/cagepreview') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(CAGEPREV);
    }
    if (req.method === 'GET' && p === '/tombala3d.js') {
      return sendC(req, res, JS, TOMB3D);
    }
    if (req.method === 'GET' && p === '/t3dpreview') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(T3DPREV);
    }
    if (req.method === 'GET' && p === '/okey3d.js') {
      return sendC(req, res, JS, OKEY3D);
    }
    if (req.method === 'GET' && p === '/qr.svg') {
      const target = url.searchParams.get('u') || lanUrls()[0] || '';
      const qr = qrcode(0, 'M'); qr.addData(target); qr.make();
      res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      return res.end(qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }));
    }
    if (req.method === 'GET' && /^\/(okey|batak|pisti|yedili)\/events$/.test(p)) { await Promise.all([OK.hazir, BK.hazir, PS.hazir, YD.hazir]); const tid = url.searchParams.get('table'); if (tid) await ({ okey: OK, batak: BK, pisti: PS, yedili: YD })[p.split('/')[1]].bekle(tid); } /* yeniden açılışta masalar geri kurulmadan 'masa yok' denmesin */
    if (req.method === 'GET' && p === '/okey/events') return OK.events(req, res, url);
    if (req.method === 'GET' && p === '/batak/events') return BK.events(req, res, url);
    if (req.method === 'GET' && p === '/pisti/events') return PS.events(req, res, url);
    if (req.method === 'GET' && p === '/yedili/events') return YD.events(req, res, url);
    if (req.method === 'GET' && p === '/bilardo/events') return BL.events(req, res, url);
    if (req.method === 'GET' && (p === '/dama/events' || p === '/mangala/events')) return IK.events(p.slice(1, -7), req, res, url);
    if (req.method === 'GET' && p === '/kizma/events') return KZ.events(req, res, url);
    if (req.method === 'GET' && p === '/ikili.js') return sendC(req, res, JS, IKILIJS);
    { const m = /^\/muzik\/([\w-]+)\.mp3$/.exec(p); if ((req.method === 'GET' || req.method === 'HEAD') && m) { const buf = MUZIK_BUF[m[1].toLowerCase()]; if (!buf) { res.writeHead(404); return res.end(); }
      const rg = /bytes=(\d*)-(\d*)/.exec(req.headers.range || ''), N = buf.length; let a = 0, z = N - 1, kod = 200;
      if (rg){ if (rg[1]) a = +rg[1]; if (rg[2]) z = Math.min(N - 1, +rg[2]); if (!rg[1] && rg[2]) { a = Math.max(0, N - +rg[2]); z = N - 1; } kod = 206; }
      const h = { 'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=604800', 'Content-Length': z - a + 1 }; if (kod === 206) h['Content-Range'] = 'bytes ' + a + '-' + z + '/' + N;
      res.writeHead(kod, h); return res.end(req.method === 'HEAD' ? undefined : buf.subarray(a, z + 1)); } }
    { const m = /^\/model\/(\w+)\.glb$/.exec(p); if (req.method === 'GET' && m && MODEL_BUF[m[1]]) { res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Cache-Control': 'public, max-age=604800', 'Content-Length': MODEL_BUF[m[1]].length }); return res.end(MODEL_BUF[m[1]]); } }
    if (req.method === 'GET' && p === '/api/kizak/sira') { await ADM.ready; return json(res, 200, { liste: ADM.kizakSira(), maskot: ADM.kizakMaskot() }); }
    if (req.method === 'GET' && p === '/api/blok/rekor') return json(res, 200, RK.blokRekor());
    if (req.method === 'GET' && p === '/api/net/url') return json(res, 200, { url: TUN.status === 'on' && TUN.url ? TUN.url : null, lan: (lanUrls()[0] || null) });
    if (req.method === 'GET' && p === '/kizak/events') return KZON.events(req, res, url);
    if (req.method === 'GET' && p === '/call/events') return CALL.events(req, res, url);
    if (req.method === 'GET' && p === '/call/watch') return CALL.watch(req, res, url);
    if (req.method === 'GET' && p === '/tcard3d.js') return sendC(req, res, JS, TCARD3D);
    if (p.startsWith('/api/push/') && PUSH(req, res, p)) return;
    if (req.method === 'GET' && p === '/fs.js') return sendC(req, res, JS, FSJS);
    if (req.method === 'GET' && p === '/rot.js') return sendC(req, res, JS, ROTJS);
    if (req.method === 'GET' && p === '/three.js') return sendC(req, res, JS, THREEJS);
    if (req.method === 'GET' && p === '/api/populer') return json(res, 200, { ok: true, liste: STAT.populer(7).slice(0, 12) }); /* ana menüde en çok oynananlar */
    if (req.method === 'GET' && p === '/batakyerel.js') return sendC(req, res, JS, BATAKY);
    if (req.method === 'GET' && p === '/pistiyerel.js') return sendC(req, res, JS, PISTIY);
    if (req.method === 'GET' && p === '/yediliyerel.js') return sendC(req, res, JS, YEDILIY);
    if (req.method === 'GET' && p === '/tavlayerel.js') return sendC(req, res, JS, TAVLAY);
    if (req.method === 'GET' && (p === '/img/bil8.jpg' || p === '/img/bil3.jpg')) { const n = p[8]; const b = Buffer.from(n === '8' ? BK8 : BK3, 'base64'); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': b.length, 'Cache-Control': 'max-age=86400' }); return res.end(b); }
    if (req.method === 'GET' && p === '/img/u_bilardo.jpg') { const b = Buffer.from(BILRES, 'base64'); res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': b.length, 'Cache-Control': 'max-age=86400' }); return res.end(b); }
    if (req.method === 'GET' && p === '/ses/caylar.mp3') { const b = Buffer.from(CAYSES, 'base64'); res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': b.length, 'Cache-Control': 'public, max-age=31536000, immutable' }); return res.end(b); }
    if (req.method === 'GET' && p === '/sw.js') { res.writeHead(200, { 'Content-Type': JS, 'Cache-Control': 'no-cache', 'Service-Worker-Allowed': '/' }); return res.end(swKod()); }
    if (req.method === 'GET' && p === '/api/surum') return json(res, 200, { surum: SURUM(), derleme: DERLEME });
    if (req.method === 'GET' && p === '/api/tema') { await ADM.ready; res.setHeader('Cache-Control', 'no-store'); return json(res, 200, { tema: ADM.tema() }); }
    if (req.method === 'GET' && p === '/tavla3d.js') return sendC(req, res, JS, TAVLA3D);
    if (req.method === 'GET' && p === '/call.js') return sendC(req, res, JS, CALLJS);
    if (req.method === 'GET' && p === '/events') await sHazir; /* tavla/tombala yedeği geri kurulmadan bağlanan eski durumu görmesin */
    if (req.method === 'GET' && p === '/events') {
      const pid = url.searchParams.get('pid') || '';
      const local = isLocal(req);
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      res.write('retry: 2000\n\n');
      const c = { res, pid, local };
      clients.add(c);
      send(c, 'state', publicState(c));
      send(c, 'tavla', tavlaState());
      broadcast();
      req.on('close', () => { clients.delete(c); broadcast(); });
      return;
    }
    if (req.method === 'GET' && p === '/api/rank/depo') return json(res, 200, { depo: RK.DEPO.durum, son: RK.DEPO.son, oyuncu: Object.keys(RK.top(1000)).length });
    if (req.method === 'GET' && p === '/api/rank') { const u = new URL(req.url, 'http://x'); const nm = u.searchParams.get('name') || '', gm = RK.GAMES.includes(u.searchParams.get('game')) ? u.searchParams.get('game') : null; return json(res, 200, { me: RK.info(nm, gm), rec: RK.raw(nm), top: RK.top(Math.max(1, Math.min(100, +u.searchParams.get('n') || 10)), gm), levels: RK.LEVELS, games: RK.GAMES.reduce((o, g) => (o[g] = RK.info(nm, g), o), {}), overall: RK.overall(nm) }); }
    if (req.method === 'POST' && (p === '/api/rank/okeybot' || p === '/api/rank/restore')) { let bd = ''; req.on('data', (d) => { bd += d; if (bd.length > 4000) req.destroy(); }); req.on('end', () => { try { const b = JSON.parse(bd || '{}'); const nm = String(b.name || '');
      if (p === '/api/rank/restore') RK.restore(nm, b.rec); else if (b.resign) RK.penalty(nm, 5, 'okey'); else if (b.win) RK.win(nm, 'okey', 5); else RK.lose(nm, 'okey'); } catch (e) {} json(res, 200, { ok: true }); }); return; }
    if (req.method === 'GET' && p === '/api/whoami') {
      const name = viaTunnel(req) ? '' : await guessName(req.socket.remoteAddress);
      return json(res, 200, { name });
    }
    if (req.method !== 'POST') { res.writeHead(404); return res.end('Bulunamadı'); }
    const b = await body(req);
    { const v = req.headers['x-ao-v']; // telefondaki sürüm eskiyse online masaya girmeden önce güncellensin (herkes aynı sürümle oynasın)
      if (v && v !== SURUM() && (/^\/api\/(okey|batak|pisti|yedili|tavla|bilardo|dama|mangala)\/(create|join)$/.test(p) || p === '/api/join')) return json(res, 409, { error: 'Yeni sürüm var. Online oynamadan önce güncelle.', guncelle: true }); }

    if (p === '/api/join') {
      let name = cleanName(b.name);
      if (!name) return json(res, 400, { error: 'Lütfen bir isim yaz.' });
      if (/^misafir/i.test(name) && !(b.pid && S.players[b.pid])) name = NM.misafirAd(name, Object.values(S.players)); /* tombala: misafirler sırayla numaralanır */
      let pid = b.pid && S.players[b.pid] ? b.pid : null;
      const watch = !!b.watch && isLocal(req);
      const taken = Object.entries(S.players).find(([id, x]) => x.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr') && id !== pid);
      if (taken) return json(res, 400, { error: 'Bu isim alınmış, başka bir isim yaz.' });
      if (!NM.ok(name, b.dev)) return json(res, 403, { error: NM.MSG });
      { const e = ADM.engelli(name, b.dev); if (e) return json(res, 403, { error: ADM.ENGEL_MSG(e) }); }
      if (!pid) {
        if (Object.keys(S.players).length >= 60) return json(res, 400, { error: 'Oyun dolu.' });
        pid = newId();
        S.players[pid] = { name, card: watch ? null : makeCard() }; AL.add('tombala', '👤 ' + name + ' Tombala\'ya katıldı');
        if (!S.adminPid || !S.players[S.adminPid]) S.adminPid = pid;
        announce(watch ? `${name} oyunu yönetiyor` : `${name} oyuna katıldı`, 'info');
      } else {
        if (!(/^misafir/i.test(name) && /^misafir/i.test(S.players[pid].name))) S.players[pid].name = name; /* misafir numarası korunur */
        if (!watch && !S.players[pid].card) { S.players[pid].card = makeCard(); announce(`${name} oyuna katıldı`, 'info'); }
      }
      ensureAdmin();
      broadcast();
      return json(res, 200, { pid });
    }
    if (p === '/api/newcard') {
      const pl = S.players[b.pid];
      if (!pl) return json(res, 400, { error: 'Oyuncu bulunamadı.' });
      if (S.drawn.length) return json(res, 400, { error: 'Oyun başladı, kart artık değiştirilemez.' });
      if (!pl.card) return json(res, 400, { error: 'Önce oyuna katıl.' });
      pl.card = makeCard(); broadcast();
      return json(res, 200, { ok: true });
    }
    if (p === '/api/claim') { const r = doClaim(b.pid, b.type); return json(res, r[0], r[1]); }

    // ---- Tavla ----
    if (p.startsWith('/api/tavla/')) { await sHazir; await tvBekle(b.id); return tavlaApi(p.slice(11), b, res); }
    if (p === '/api/isim/al') { const e = ADM.engelli(b.ad, (b.ids || [])[0]); if (e) return json(res, 200, { error: 'engelli', mesaj: ADM.ENGEL_MSG(e) }); return json(res, 200, await NM.al(b.ad, b.ids, !!b.uyg)); }
    if (p === '/api/kizak/sonuc') { await ADM.ready; if (b.ad && !NM.ok(b.ad, (b.ids || [])[0])) return json(res, 403, { error: NM.MSG }); return json(res, 200, ADM.kizakSonuc(b.ad, b.maskot, b.sira, b.n)); }
    if (p === '/api/oy') { await ADM.ready; if (b.ad && !NM.ok(b.ad, (b.ids || [])[0])) return json(res, 403, { error: NM.MSG }); const r = ADM.oyVer(b.ad, b.y, b.yorum); if (r.ok) homeYenile(); return json(res, 200, r); }
    if (p === '/api/nabiz') { await ADM.ready; return json(res, 200, ADM.nabizCevap(b, String(b.yer || '').slice(0, 20))); }
    if (p === '/api/bildir') { await ADM.ready; if (b.ad && !NM.ok(b.ad, (b.ids || [])[0])) return json(res, 403, { error: NM.MSG }); const r = ADM.bildir(b); if (r.ok) { const T = { istek: '🙋 İSTEK', sikayet: '🚩 ŞİKÂYET', sorun: '🐞 SORUN' }[r.m.tur]; AL.add('bildir', T + ' · ' + r.m.ad + (r.m.hakkinda ? ' → ' + r.m.hakkinda : '') + (r.m.metin ? ': ' + r.m.metin.slice(0, 60) : ''));
      if (r.m.tur === 'sorun') HL.add({ oyun: r.m.oyun || 'genel', tur: 'bildirim', mesaj: '🙋 Oyuncu bildirdi: ' + r.m.metin, ad: r.m.ad, cihaz: b.cihaz || '', not: [r.m.masa ? 'masa ' + r.m.masa : '', r.m.od || '', r.m.resim ? 'ekran görüntüsü yönetim panelinde' : ''].filter(Boolean).join(' · ') }, 'oyuncu'); /* hata bildirimi Hatalar'a da düşer */ } return json(res, 200, r.ok ? { ok: true, id: r.id } : r); }
    // oyun içinden davet (çevrimiçi oyuncuya çağrı) ve kodla katılma
    if (p === '/api/cevrimici') { await ADM.ready; return json(res, 200, { ok: true, liste: ADM.oyuncular(b.ad) }); }
    if (p === '/api/davet' || p === '/api/davetim' || p === '/api/davet/yanit' || p === '/api/ikram') { await ADM.ready;
      if (!b.ad || !NM.ok(b.ad, (b.ids || [])[0]) || ADM.engelli(b.ad, (b.ids || [])[0])) return json(res, 403, { error: NM.MSG });
      if (p === '/api/davet') { const r = ADM.davetEt(b); /* davetler yöneticiyi rahatsız etmesin: bildirim yok */ return json(res, 200, r); }
      if (p === '/api/ikram') return json(res, 200, ADM.ikramEt(b.ad, b.masa, b.kime, b.tur));
      if (p === '/api/davetim') { ADM.nabiz(b.ad, b.ids, String(b.yer || '').slice(0, 20), b.durum, b.masa, b.link); return json(res, 200, Object.assign({ ok: true }, ADM.davetlerim(b.ad), b.masa ? { ikramlar: ADM.ikramlar(b.masa, b.ikSon) } : {})); } /* her kontrol aynı zamanda 'buradayım' der: liste taze kalır */
      return json(res, 200, ADM.davetYanit(b.ad, b.id, b.kabul)); }
    if (p === '/api/davet/kod') return json(res, 200, ADM.kodAl(b.yol));
    if (p === '/api/davet/kodcoz') return json(res, 200, ADM.kodCoz(b.kod));
    if (p === '/api/davet/iz' || p === '/api/davet/izim') { // aynı telefon: aynı internet adresi + aynı tarayıcı kimliği
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), ua = String(req.headers['user-agent'] || '').replace(/Version\/[\d.]+|Safari\/[\d.]+|CriOS\/[\d.]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const cihaz = crypto.createHash('sha1').update(ip + '|' + ua).digest('hex').slice(0, 16);
      const tel = /iPhone|iPad/.test(ua) ? crypto.createHash('sha1').update(ua).digest('hex').slice(0, 16) : '';
      return json(res, 200, p === '/api/davet/iz' ? ADM.izBirak(cihaz, String(b.yol || ''), tel, !!b.oto) : ADM.izAl(cihaz, !!b.sil, tel)); }
    if (p === '/api/bildir/cevap') { await ADM.ready; if (b.ad && !NM.ok(b.ad, (b.ids || [])[0])) return json(res, 403, { error: NM.MSG }); const r = ADM.oyuncuCevap(b); if (r.ok) { AL.add('bildir', '💬 CEVAP · ' + r.m.ad + ': ' + String(b.metin || '').slice(0, 80)); ADM.log('💬 ' + r.m.ad + ' cevap yazdı: ' + String(b.metin || '').slice(0, 80)); } return json(res, 200, r.ok ? { ok: true } : r); }
    if (p === '/api/mesajlarim') { await ADM.ready; return json(res, 200, { ok: true, liste: ADM.mesajlarim(b.ad, b.ids) }); }
    if (p === '/api/isim/al') return json(res, 200, await NM.al(b.ad, b.ids, !!b.uyg));
    if (p === '/api/isim/bagla') return json(res, 200, await NM.bagla(b.ad, b.kod, b.ids));
    if (p === '/api/isim/kod') return json(res, 200, await NM.kod(b.ad, b.ids));
    if (p === '/api/isim/cikis') return json(res, 200, await NM.cikis(b.ad, b.ids));
    if (p === '/api/google/ayar') return json(res, 200, { id: String(process.env.GOOGLE_CLIENT_ID || '').trim(), bagli: NM.googleMu(b.ad, b.ids) });
    if (p === '/api/isim/google') { // Google ile giriş: kimlik belgesini Google'a doğrulatır, yalnız hesap kimliğini (sub) kullanır
      const cid = String(process.env.GOOGLE_CLIENT_ID || '').trim(); if (!cid) return json(res, 200, { error: 'Google ile giriş henüz açılmadı.' });
      const TI = process.env.GOOGLE_TOKENINFO_URL || 'https://oauth2.googleapis.com/tokeninfo', erisim = !b.credential && b.access_token; /* bizim düğme erişim anahtarı, Google kartı kimlik belgesi gönderir */
      let tk = null; try { const r = await fetch(TI + (erisim ? '?access_token=' + encodeURIComponent(String(b.access_token).slice(0, 4000)) : '?id_token=' + encodeURIComponent(String(b.credential || '').slice(0, 4000)))); tk = await r.json(); } catch (e) { return json(res, 200, { error: 'Google\'a ulaşılamadı, tekrar dene.' }); }
      const gecerli = tk && tk.sub && (erisim ? ((tk.aud === cid || tk.azp === cid) && +tk.expires_in > 0) : (tk.aud === cid && /^(https:\/\/)?accounts\.google\.com$/.test(tk.iss || '') && +tk.exp * 1000 > Date.now()));
      if (!gecerli) return json(res, 200, { error: 'Google girişi doğrulanamadı.' });
      return json(res, 200, await NM.google(tk.sub, b.ad, b.ids)); }
    if (p === '/api/blok/rekor') return json(res, 200, { ok: RK.blokKaydet(b.ad, b.p), rekor: RK.blokRekor() });
    if (p === '/api/stat') { if (['okey', 'tavla', 'batak', 'pisti', 'yedili', 'bilardo', 'blok', 'dama', 'mangala', 'kizma', 'solitaire', 'akide', 'kizak'].includes(b.g)) STAT.hit(b.g, 'bot'); return json(res, 200, { ok: true }); }
    if (p === '/api/rank/yerel') { // internetsiz (telefonda) kazanılan puanlar internet gelince buraya gelir
      const nm = cleanName(b.name), al = [];
      if (nm && Array.isArray(b.items)) {
        const izin = NM.ok(nm, b.dev) && !ADM.engelli(nm, b.dev);
        for (const x of b.items.slice(0, 200)) {
          const id = String((x && x.id) || '').slice(0, 40); if (!id) continue; al.push(id);
          if (!izin || YEREL_ID.has(id) || !['okey', 'tavla', 'batak', 'pisti', 'yedili', 'bilardo', 'blok', 'dama', 'mangala', 'kizma', 'solitaire', 'akide', 'kizak'].includes(x.g)) continue;
          YEREL_ID.add(id); if (YEREL_ID.size > 5000) YEREL_ID.delete(YEREL_ID.values().next().value);
          const pt = Math.max(0, Math.min(30, Math.round(+x.p || 0)));
          if (x.k === 'win') RK.win(nm, x.g, pt); else if (x.k === 'lose') RK.lose(nm, x.g); else if (x.k === 'penalty') RK.penalty(nm, pt, x.g);
        }
      }
      return json(res, 200, { ok: true, alindi: al });
    }
    if (p === '/api/pil') { const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); const n = (HL_IP.get('pil' + ip) || 0) + 1; HL_IP.set('pil' + ip, n); if (n <= 200) PIL.add(b); return json(res, 200, { ok: true }); }
    if (p === '/api/hata') { const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); const n = (HL_IP.get(ip) || 0) + 1; HL_IP.set(ip, n); if (n <= 40) HL.add(b, 'tel'); return json(res, 200, { ok: true }); }
    if (p === '/api/pil-ozet') {
      const want = String(process.env.ADMIN_SIFRE || '').trim().replace(/^["']|["']$/g, '');
      const h = (x) => crypto.createHash('sha256').update(String(x || '')).digest();
      if (!want || !crypto.timingSafeEqual(h(b.sifre), h(want))) { await new Promise((r) => setTimeout(r, 1200)); return json(res, 403, { error: 'Şifre yanlış.' }); }
      await PIL.hazir; await PIL.thazir; if (b.test) return json(res, 200, PIL.testEkle(b.test)); return json(res, 200, { ok: true, liste: PIL.ozet(), yavas: (await HL.list()).filter((x) => x.tur === 'yavas').slice(0, 40) });
    }
    if (p === '/api/hatalar') {
      const want = String(process.env.ADMIN_SIFRE || '').trim().replace(/^["']|["']$/g, '');
      const h = (x) => crypto.createHash('sha256').update(String(x || '')).digest();
      if (!want || !crypto.timingSafeEqual(h(b.sifre), h(want))) { await new Promise((r) => setTimeout(r, 1200)); return json(res, 403, { error: 'Şifre yanlış.' }); }
      const mem = process.memoryUsage();
      return json(res, 200, { ok: true, simdi: Date.now(), calisma_dk: Math.round(process.uptime() / 60), bellek_mb: Math.round(mem.rss / 1048576), masalar: [].concat(Object.keys(S.tavla || {}), Object.keys(OK.tables), Object.keys(BK.tables), Object.keys(PS.tables), Object.keys(YD.tables)).length, hatalar: (await HL.list()).concat((await PIL.hazir, PIL.ozet()).slice(0, 12).reverse().map((x) => ({ t: Date.now(), oyun: x.oyun, tur: 'şarj', mesaj: '🔋 ' + x.ad + ': ' + x.dk + ' dk oynandı · saniyede ' + x.kps + ' kare · ' + x.cps + ' çizim/sn · ' + x.ipd + ' istek/dk · işlemci %' + x.cpu + ' · ' + x.mpix + ' milyon piksel/sn' + (x.isinma != null ? ' · uzun oyunda kare hızı %' + x.isinma + ' düştü' : '') + ' · şarj yükü ' + x.yuk + (x.saatte != null ? ' · ölçülen pil: saatte %' + x.saatte : ''), yer: '', ad: '', cihaz: x.cihaz.join(', '), not: '' }))).concat((await PIL.thazir, PIL.testler()).slice(0, 8).reverse().map((x) => ({ t: x.t, oyun: x.oyun, tur: 'şarj-testi', mesaj: '🔋 Elle şarj testi · ' + x.ad + ': %' + x.bas + ' → %' + x.bit + ' (' + x.dk + ' dk) = saatte %' + x.saatte + (x.serin ? ' · pil tasarrufu açık' : ''), yer: '', ad: '', cihaz: '', not: x.not || '' }))) });
    }
    if (p === '/api/yonetim' || p === '/api/yonetim/islem' || p === '/api/yonetim/olay') {
      const want = String(process.env.ADMIN_SIFRE || '').trim().replace(/^["']|["']$/g, '');
      if (!want) return json(res, 503, { error: 'Yönetici şifresi ayarlı değil. Render → Environment içine ADMIN_SIFRE ekle.' });
      const h = (x) => crypto.createHash('sha256').update(String(x || '')).digest();
      if (!crypto.timingSafeEqual(h(b.sifre), h(want))) { await new Promise((r) => setTimeout(r, 1200)); return json(res, 403, { error: 'Şifre yanlış.' }); }
      if (p === '/api/yonetim/olay') return json(res, 200, Object.assign({ ok: true, masa: [].concat(Object.keys(S.tavla || {}), Object.keys(OK.tables), Object.keys(BK.tables), Object.keys(PS.tables), Object.keys(YD.tables)).length }, AL.since(b.son)));
      if (p === '/api/yonetim/islem') {
        const k = parseInt(b.koltuk, 10);
        await ADM.ready;
        const ok = (r, metin) => { if (r && r.ok && metin) ADM.log(metin); return json(res, 200, r); };
        const nmOf = (o, id, k) => { try { const L = (o === 'batak' ? BK : o === 'pisti' ? PS : o === 'yedili' ? YD : OK).adminList().find((x) => x.id === id); return L && L.oyuncular[k] ? L.oyuncular[k].ad : '?'; } catch (e) { return '?'; } };
        if (b.islem === 'isim-birak') return ok(await NM.birak(b.ad), '🏷️ "' + b.ad + '" ismi serbest bırakıldı');
        if (b.islem === 'okundu') return json(res, 200, ADM.okundu(b.mid));
        if (b.islem === 'resim') return json(res, 200, { ok: true, resim: await ADM.resim(b.mid) });
        if (b.islem === 'tema') return json(res, 200, ADM.temaAyarla(String(b.tema || '')));
        if (b.islem === 'cevap') return json(res, 200, ADM.cevapla(b.mid, b.metin));
        if (b.islem === 'mesaj-sil') return json(res, 200, ADM.mesajSil(b.mid, !!b.hepsi));
        if (b.islem === 'ozel') return json(res, 200, ADM.ozelMesaj(b.ad, b.metin));
        if (b.islem === 'duyur') return json(res, 200, ADM.duyur(b.metin, +b.dk || 60, !!b.bakim));
        if (b.islem === 'hediye') return json(res, 200, ADM.hediyeVer(b));
        if (b.islem === 'oy-sil') { const r = ADM.oySil(b.ad); homeYenile(); return json(res, 200, r); }
        if (b.islem === 'hediye-kaldir') return json(res, 200, ADM.hediyeKaldir(b.id));
        if (b.islem === 'engel-kaldir') return json(res, 200, ADM.engelKaldir(b.ad));
        if (b.islem === 'engelle') {
          const r = ADM.engelle(b.ad, +b.dk || 0, b.sebep, NM.idsOf ? NM.idsOf(b.ad) : []); if (!r.ok) return json(res, 200, r);
          const low = (x) => String(x || '').toLocaleLowerCase('tr').trim(), who = low(b.ad);
          for (const L of [BK, OK, PS, YD]) for (const t of L.adminList()) t.oyuncular.forEach((x, k) => { if (x && !x.bot && low(x.ad) === who) L.adminAct('at', t.id, k); });
          for (const t of Object.values(S.tavla || {})) if (['w', 'b'].some((c) => t.players[c] && low(t.players[c].name) === who)) { clearTimeout(tTimers[t.id]); delete S.tavla[t.id]; }
          broadcastTavla();
          for (const [pid, pl] of Object.entries(S.players)) if (low(pl.name) === who) { delete S.players[pid]; ensureAdmin(); broadcast(); }
          return json(res, 200, { ok: true });
        }
        if (b.islem === 'puan') { const g = String(b.oyun || ''), d = parseInt(b.miktar, 10) || 0; if (!d) return json(res, 200, { error: 'Miktar yaz (ör. 20 ya da -20).' });
          const yeni = RK.adjust(b.ad, g, d); if (yeni == null) return json(res, 200, { error: 'Oyuncu ya da oyun bulunamadı.' });
          return ok({ ok: true, yeni }, '🏆 ' + b.ad + ' · ' + g + ' puanı ' + (d > 0 ? '+' : '') + d + ' → ' + yeni + (b.sebep ? ' (' + String(b.sebep).slice(0, 80) + ')' : '')); }
        if (b.islem === 'tombala-yeni') { STAT.hit('tombala', 'online'); S.gameId = newId(); S.drawn = []; S.winners = { 1: [], 2: [], 3: [] }; for (const pl of Object.values(S.players)) if (pl.card) pl.card = makeCard(); broadcast(); announce('Yeni oyun başladı! Kartlar yenilendi 🎉', 'info', { reset: true }); return ok({ ok: true }, '🎱 Tombala yeni oyun başlatıldı'); }
        if (b.islem === 'tombala-devret') { const to = S.players[b.id]; if (!to) return json(res, 200, { error: 'Oyuncu bulunamadı.' }); S.adminPid = b.id; broadcast(); announce(`👑 ${to.name} artık yönetici`, 'info'); return ok({ ok: true }, '👑 Tombala masa yöneticisi artık: ' + to.name); }
        if (b.islem === 'izle') {
          if (b.oyun === 'batak') return json(res, 200, BK.adminView(b.id));
          if (b.oyun === 'pisti') return json(res, 200, PS.adminView(b.id));
          if (b.oyun === 'yedili') return json(res, 200, YD.adminView(b.id));
          if (b.oyun === 'okey') return json(res, 200, OK.adminView(b.id));
          if (b.oyun === 'tavla') { const t = S.tavla[b.id]; if (!t) return json(res, 200, { error: 'Masa bulunamadı.' }); return json(res, 200, { ok: true, oyun: 'tavla', pos: t.pos, sira: t.turn, zar: t.dice, skor: t.score, hedef: t.target, durum: t.phase, beyaz: t.players.w ? t.players.w.name : '—', siyah: t.players.b ? t.players.b.name : '—' }); }
          if (b.oyun === 'tombala') return json(res, 200, { ok: true, oyun: 'tombala', cekilen: S.drawn.slice(), kazananlar: S.winners });
          return json(res, 200, { error: 'Bilinmeyen oyun.' }); }
        if (b.islem === 'at' || b.islem === 'kapat' || b.islem === 'izin') ADM.log((b.islem === 'at' ? '🚫 Masadan atıldı: ' + (b.oyun === 'tombala' ? ((S.players[b.id] || {}).name || '?') : nmOf(b.oyun, b.id, parseInt(b.koltuk, 10))) : b.islem === 'kapat' ? '✖ Masa kapatıldı' : '👁 El görmek için izin istendi: ' + nmOf(b.oyun, b.id, parseInt(b.koltuk, 10))) + ' (' + b.oyun + ')');

        if (b.oyun === 'batak') return json(res, 200, BK.adminAct(b.islem, b.id, k));
        if (b.oyun === 'pisti') return json(res, 200, PS.adminAct(b.islem, b.id, k));
        if (b.oyun === 'yedili') return json(res, 200, YD.adminAct(b.islem, b.id, k));
        if (b.oyun === 'okey') return json(res, 200, OK.adminAct(b.islem, b.id, k));
        if (b.oyun === 'tavla') { const t = S.tavla[b.id]; if (!t) return json(res, 200, { error: 'Masa bulunamadı.' }); if (b.islem !== 'kapat') return json(res, 200, { error: 'Tavlada sadece masa kapatılabilir.' }); clearTimeout(tTimers[t.id]); delete S.tavla[t.id]; broadcastTavla(); return json(res, 200, { ok: true }); }
        if (b.oyun === 'tombala' && b.islem === 'at') { const pl = S.players[b.id]; if (pl) { delete S.players[b.id]; ensureAdmin(); broadcast(); announce(`${pl.name} yönetici tarafından oyundan çıkarıldı`, 'info'); } return json(res, 200, { ok: true }); }
        return json(res, 200, { error: 'Bilinmeyen işlem.' });
      }
      const tv = Object.values(S.tavla || {}).map((t) => ({ oyun: 'tavla', id: t.id, tur: t.players.b && t.players.b.bot ? 'Bilgisayara karşı · ' + ({ kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }[t.level] || 'Orta') : 'Online', durum: ({ waiting: 'rakip bekleniyor', opening: 'açılış zarı', roll: 'oyunda', move: 'oyunda', over: 'bitti' }[t.phase] || t.phase || '') + ' · skor ' + ((t.score || {}).w || 0) + '-' + ((t.score || {}).b || 0) + ' / ' + (t.target || ''), acilis: t.created || null, son: t.touched || null,
        oyuncular: ['w', 'b'].map((c) => (t.players[c] ? { ad: t.players[c].name, bot: !!t.players[c].bot, cevrimici: null } : null)) }));
      const onl = new Set([...clients].filter((x) => x.pid).map((x) => x.pid));
      const tb = { liste: Object.entries(S.players).map(([k, pl]) => ({ id: k, ad: pl.name, cevrimici: onl.has(k), izleyici: !pl.card })), oyuncu: Object.keys(S.players).length, cevrimici: Object.keys(S.players).filter((k) => onl.has(k)).length, cekilen: S.drawn.length, bitti: isOver(), yonetici: (S.players[S.adminPid] || {}).name || '' };
      return jsonZ(req, res, { ok: true, oylar: ADM.oylar(), oyOzet: ADM.oyOzet(), hediyeler: ADM.hediyeler(), saat: Date.now(), tombala: tb, masalar: [].concat(tv, OK.adminList(), BK.adminList(), PS.adminList(), YD.adminList(), KZON.adminList()), istatistik: STAT.summary(), isimler: NM.liste(), mesajlar: (await ADM.ready, ADM.mesajlar()).slice(0, 100), cevrimici: ADM.cevrimici(), sonGorulen: ADM.sonGorulen(), engeller: ADM.engeller(), gecmis: ADM.gecmis(), gunluk: (await ADM.gnHazir, ADM.gunluk()), tumGiren: Date.now() - TUMG.t < 120e3 ? TUMG.n : (TUMG = { t: Date.now(), n: (() => { const k = new Set(); const ekle = (a) => { const x = String(a || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' '); if (x && !/^(misafir|robot)/.test(x)) k.add(x); }; try { ADM.tumAdlar().forEach(ekle); NM.liste().forEach((n) => ekle(n.ad)); RK.adlar().forEach(ekle); } catch (e) {} return k.size; })() }).n, duyuru: ADM.duyuru(), hataT: HL.zamanlar(), oyuncuPuan: RK.top(200, 'okey').map((x) => x.name) });
    }
    if (/^\/api\/(okey|batak|pisti|yedili)\//.test(p)) await Promise.all([OK.hazir, BK.hazir, PS.hazir, YD.hazir]);
    if (b && b.id) { if (p.startsWith('/api/okey/')) await OK.bekle(b.id); else if (p.startsWith('/api/batak/')) await BK.bekle(b.id); else if (p.startsWith('/api/pisti/')) await PS.bekle(b.id); else if (p.startsWith('/api/yedili/')) await YD.bekle(b.id); } /* yeni sunucu: eski sunucunun son yazımını bekle */
    if (p.startsWith('/api/okey/')) return OK.api(p.slice(10), b, res, json);
    if (p.startsWith('/api/batak/')) return BK.api(p.slice(11), b, res, json);
    if (p.startsWith('/api/pisti/')) return PS.api(p.slice(11), b, res, json);
    if (p.startsWith('/api/yedili/')) return YD.api(p.slice(12), b, res, json);
    if (p.startsWith('/api/bilardo/')) return BL.api(p.slice(13), b, res, json);
    { const m = /^\/api\/(dama|mangala)\/(\w+)$/.exec(p); if (m) return IK.api(m[1], m[2], b, res, json); }
    { const m = /^\/api\/kizma\/(\w+)$/.exec(p); if (m) return KZ.api(m[1], b, res, json); }
    { const m = /^\/api\/kizakon\/(\w+)$/.exec(p); if (m) return KZON.api(m[1], b, res, json); }
    if (p.startsWith('/api/akide/')) { await AKS.ready; const ne = p.slice(11), nm = cleanName(b.ad), izin = !!nm && NM.ok(nm, b.dev) && !ADM.engelli(nm, b.dev);
      if (ne === 'durum') return json(res, 200, AKS.durum(izin ? nm : null, b));
      if (ne === 'bolum') return json(res, 200, { liste: AKS.bolumListe(b.b) });
      if (!izin) return json(res, 403, { error: NM.MSG });
      if (ne === 'kaydet') return json(res, 200, AKS.kaydet(Object.assign({}, b, { ad: nm })));
      if (ne === 'can') return json(res, 200, AKS.canGonder(Object.assign({}, b, { ad: nm })));
      return json(res, 404, { error: 'yok' }); }
    if (p.startsWith('/api/call/')) return CALL.api(p.slice(10), b, res, json);

    // ---- İnternetten davet ----
    if ((p === '/api/net/start' || p === '/api/net/stop') && CLOUD) return json(res, 200, { ok: true });
    if (p === '/api/net/start' || p === '/api/net/stop') {
      ensureAdmin();
      if (!(isLocal(req) || (b.pid && b.pid === S.adminPid))) return json(res, 403, { error: 'İnternet linkini sadece yönetici açabilir.' });
      if (p === '/api/net/start') startTunnel(); else stopTunnel();
      return json(res, 200, { ok: true, net: netInfo(true) });
    }
    // ---- Yönetici ----
    if (p.startsWith('/api/admin/')) {
      ensureAdmin();
      if (!(isLocal(req) || (b.pid && b.pid === S.adminPid))) return json(res, 403, { error: 'Bu işlemi sadece yönetici yapabilir.' });
      const act = p.slice(11);
      if (act === 'transfer') {
        const to = S.players[b.to];
        if (!to) return json(res, 400, { error: 'Oyuncu bulunamadı.' });
        S.adminPid = b.to; broadcast();
        announce(`👑 ${to.name} artık yönetici`, 'info');
        return json(res, 200, { ok: true });
      }
      if (act === 'draw' || act === 'pick') {
        if (isOver()) return json(res, 400, { error: 'Oyun bitti. Yeni oyun başlat.' });
        if (spinning) return json(res, 400, { error: 'Taş çekiliyor, bekle…' });
        const left = []; for (let i = 1; i <= 90; i++) if (!S.drawn.includes(i)) left.push(i);
        if (!left.length) return json(res, 400, { error: 'Torbada taş kalmadı.' });
        let num = act === 'draw' ? left[crypto.randomInt(0, left.length)] : parseInt(b.n, 10);
        if (!left.includes(num)) return json(res, 400, { error: 'Bu taş zaten çekildi.' });
        if (act === 'pick') {
          S.drawn.push(num); broadcast();
          announce(String(num), 'draw', { n: num, manual: true });
          return json(res, 200, { ok: true });
        }
        spinning = true; broadcast();
        announce('', 'spin', { ms: SPIN_MS });
        setTimeout(() => {
          spinning = false;
          if (!S.drawn.includes(num) && !isOver()) S.drawn.push(num);
          broadcast();
          announce(String(num), 'draw', { n: num });
        }, SPIN_MS);
        return json(res, 200, { ok: true });
      }
      if (spinning && (act === 'undo' || act === 'newgame')) return json(res, 400, { error: 'Taş çekiliyor, bekle…' });
      if (act === 'undo') {
        const num = S.drawn.pop();
        if (num === undefined) return json(res, 400, { error: 'Geri alınacak taş yok.' });
        for (const k of [1, 2, 3]) S.winners[k] = S.winners[k].filter(x => x.draw <= S.drawn.length);
        broadcast(); announce(`${num} numaralı taş geri alındı`, 'info');
        return json(res, 200, { ok: true });
      }
      if (act === 'newgame') { STAT.hit('tombala', 'online');
        S.gameId = newId(); S.drawn = []; S.winners = { 1: [], 2: [], 3: [] };
        for (const pl of Object.values(S.players)) if (pl.card) pl.card = makeCard();
        broadcast(); announce('Yeni oyun başladı! Kartlar yenilendi 🎉', 'info', { reset: true });
        return json(res, 200, { ok: true });
      }
      if (act === 'kick') {
        const pl = S.players[b.id];
        if (b.id === b.pid) return json(res, 400, { error: 'Kendini çıkaramazsın.' });
        if (pl) { delete S.players[b.id]; ensureAdmin(); broadcast(); announce(`${pl.name} oyundan çıkarıldı`, 'info'); }
        return json(res, 200, { ok: true });
      }
    }
    json(res, 404, { error: 'Bilinmeyen işlem' });
  } catch (e) {
    try { json(res, 500, { error: 'Sunucu hatası' }); } catch (_) {}
  }
});

// ================= TAVLA MASALARI =================
if (!S.tavla) S.tavla = {};
const tTimers = {};
function tSeat(t, uid) { return t.players.w && t.players.w.uid === uid ? 'w' : t.players.b && t.players.b.uid === uid ? 'b' : null; }
function tOther(c) { return c === 'w' ? 'b' : 'w'; }
function tLater(t, ms, fn) { clearTimeout(tTimers[t.id]); tTimers[t.id] = setTimeout(() => { if (S.tavla[t.id] === t) fn(); }, ms); }
function tStartGame(t, starter) {
  t.pos = T.initialPos(); t.dice = []; t.rolled = []; t.last = []; t.winner = null; t.turnStart = null; t.moved = false;
  if (starter) { t.turn = starter; t.phase = 'roll'; t.readyAt = Date.now() + 3200; t.msg = `${t.players[starter].name} başlıyor`; t.opening = null; broadcastTavla(); tBot(t); return; }
  // Başlangıç: herkes kendi zarını "Zar At" ile atar (bilgisayar kendisi atar), büyük atan başlar; eşitse tekrar
  t.opening = { w: 0, b: 0 }; t.phase = 'opening'; t.turn = null; t.readyAt = Date.now() + 2600;
  t.msg = 'Kim başlayacak? Herkes bir zar atsın';
  broadcastTavla(); tOpenBot(t);
}
function tOpenBot(t) {
  const c = ['w', 'b'].find((x) => t.players[x] && t.players[x].bot && !t.opening[x]);
  if (c) tLater(t, Math.max(1400, (t.readyAt || 0) - Date.now() + 900), () => { if (t.phase === 'opening' && !t.opening[c]) tOpenRoll(t, c); });
}
function tOpenRoll(t, c) {
  t.opening[c] = T.rollDie(); t.rollId++;
  const a = t.opening.w, b = t.opening.b;
  if (!a || !b) { t.msg = `${t.players[c].name} ${t.opening[c]} attı. ${t.players[tOther(c)].name} zar atsın`; broadcastTavla(); tOpenBot(t); return; }
  if (a === b) {
    t.msg = `İkisi de ${a} attı, berabere! Tekrar atın`; broadcastTavla();
    tLater(t, 2600, () => { t.opening = { w: 0, b: 0 }; t.rollId++; t.msg = 'Tekrar: herkes bir zar atsın'; broadcastTavla(); tOpenBot(t); });
    return;
  }
  t.msg = `${t.players[a > b ? 'w' : 'b'].name} büyük attı (${Math.max(a, b)}), başlıyor`;
  broadcastTavla();
  tLater(t, process.env.TAVLA_SLOW ? 12000 : 3400, () => {
    t.turn = a > b ? 'w' : 'b'; t.phase = 'roll'; t.readyAt = Date.now() + 3600;
    broadcastTavla(); tBot(t);
  });
}
function tReady(t) { return t.players.w && t.players.b; }
function tRoll(t) {
  const d1 = T.rollDie(), d2 = T.rollDie();
  t.rolled = [d1, d2]; t.dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]; t.rollId++;
  t.turnStart = { pos: T.clone(t.pos), dice: t.dice.slice() }; t.moved = false; t.last = [];
  const legal = T.legalMoves(t.pos, t.turn, t.dice);
  if (!legal.length) {
    t.phase = 'nomove'; t.msg = `${t.players[t.turn].name}: oynanacak hamle yok`;
    broadcastTavla(); tLater(t, 2200, () => tNext(t));
  } else { t.phase = 'move'; t.msg = d1 === d2 ? `Çift ${d1}! (${['','hep yek','dubara','dü se','dört cihar','pencü','düşeş'][d1]})` : ''; broadcastTavla(); tBot(t); }
}
function tNext(t) {
  t.turn = tOther(t.turn); t.phase = 'roll'; t.dice = []; t.turnStart = null; t.moved = false; t.msg = '';
  broadcastTavla(); tBot(t);
}
function tMove(t, from, to) {
  const legal = T.legalAll(t.pos, t.turn, t.dice);
  const m = legal.filter(x => String(x.from) === String(from) && String(x.to) === String(to)).sort((a, b) => ((a.steps ? a.steps.length : 1) - (b.steps ? b.steps.length : 1)) || (a.die - b.die))[0];
  if (!m) return false;
  for (const st of (m.steps || [m])) { /* birleşik hamle: zarlar sırayla oynanır */
    const r = T.apply(t.pos, t.turn, st.from, st.to);
    t.pos = r.pos; t.dice.splice(t.dice.indexOf(st.die), 1); t.moved = true;
    t.last.push({ from: st.from, to: st.to, hit: r.hit, c: t.turn });
    if (r.hit) t.msg = `${t.players[t.turn].name} kırdı! 💥`;
  }
  if (t.pos.off[t.turn] === 15) { tWin(t); return true; }
  if (!t.dice.length || !T.legalMoves(t.pos, t.turn, t.dice).length) {
    t.phase = 'done'; broadcastTavla(); tLater(t, 900, () => tNext(t));
  } else broadcastTavla();
  return true;
}
function tWin(t) {
  const c = t.turn, mars = t.pos.off[tOther(c)] === 0;
  const pts = mars ? 2 : 1;
  t.score[c] += pts; t.winner = c; t.dice = []; t.turnStart = null;
  const match = t.score[c] >= t.target;
  t.phase = match ? 'matchover' : 'over';
  tPoints(t, c, pts, match);
  t.msg = `${t.players[c].name} ${mars ? 'MARS etti! (2 sayı)' : 'eli kazandı (1 sayı)'}` + (match ? ' — MAÇI KAZANDI! 🏆' : '');
  broadcastTavla();
  announce(`Tavla ${t.name}: ${t.msg}`, 'win', { table: t.id, game: 'tavla', who: t.players[c].name });
  if (!match) tLater(t, 6500, () => tStartGame(t, c));
}
// beceri puanı: el kazanan +5 (mars +10), maçı kazanan +20 (bilgisayara karşı yarısı)
function tPoints(t, c, pts, match) {
  const W = t.players[c], L = t.players[tOther(c)]; if (!W || W.bot) { if (match && L && !L.bot) RK.lose(L.name, 'tavla'); return; }
  const vsBot = !L || L.bot, k = vsBot ? 0.5 : 1;
  RK.win(W.name, 'tavla', Math.round((pts * 5 + (match ? 20 : 0)) * k));
  if (match && L && !L.bot) RK.lose(L.name, 'tavla');
}
function tBot(t) {
  const c = t.turn; if (!c || !t.players[c] || !t.players[c].bot) return;
  if (t.phase === 'roll') tLater(t, Math.max(1100, (t.readyAt || 0) - Date.now() + 600), () => { if (t.phase === 'roll' && t.turn === c) tRoll(t); });
  else if (t.phase === 'move') {
    const seq = T.botPlay(t.pos, c, t.dice, t.level);
    let i = 0;
    const step = () => {
      if (t.phase !== 'move' || t.turn !== c) return;
      const m = seq[i++]; if (!m) return;
      tMove(t, m.from, m.to);
      if (t.phase === 'move') tLater(t, 750, step);
    };
    tLater(t, 1500, step);
  }
}
function tavlaApi(act, b, res) {
  const uid = String(b.uid || ''), name = cleanName(b.name) || 'Oyuncu';
  if ((act === 'create' || act === 'join') && !NM.ok(name, uid)) return json(res, 403, { error: NM.MSG });
  if (act === 'create' || act === 'join') { const e = ADM.engelli(name, uid); if (e) return json(res, 403, { error: ADM.ENGEL_MSG(e) }); }
  if (!uid) return json(res, 400, { error: 'Kimlik yok.' });
  if (b.id && S.tavla[b.id]) S.tavla[b.id].touched = Date.now();
  if (act === 'create') {
    // aynı kişinin eski bilgisayar masaları ve uzun süredir boş duran masalar yer açsın
    for (const [k2, x] of Object.entries(S.tavla)) {
      const mine = (x.players.w && x.players.w.uid === uid) || (x.players.b && x.players.b.uid === uid);
      const botOnly = !(x.players.w && !x.players.w.bot) || !(x.players.b && !x.players.b.bot);
      if ((b.bot && mine && botOnly) || Date.now() - (x.touched || (x.touched = Date.now())) > 6 * 3600e3) delete S.tavla[k2];
    }
    if (Object.keys(S.tavla).length >= 10) { const old = Object.entries(S.tavla).sort((a, c) => (a[1].touched || 0) - (c[1].touched || 0))[0]; if (old) delete S.tavla[old[0]]; }
    let k = 1; const names = new Set(Object.values(S.tavla).map(x => x.name)); while (names.has('Masa ' + k)) k++;
    const id = newId();
    const target = 5;
    STAT.hit('tavla', b.bot ? 'bot' : 'online'); AL.add('tavla', (b.bot ? '🤖 ' : '🌐 ') + name + ' Tavla masası açtı' + (b.bot ? ' (bilgisayara karşı)' : ''));
    const t = S.tavla[id] = { created: Date.now(), id, name: 'Masa ' + k, target, score: { w: 0, b: 0 }, players: { w: { uid, name: NM.misafirAd(name) }, b: b.bot ? { uid: 'bot', name: '🤖 Bilgisayar' + ({ kolay: ' (Kolay)', zor: ' (Zor)' }[b.level] || ''), bot: true } : null }, level: ['kolay', 'orta', 'zor'].includes(b.level) ? b.level : 'orta',
      pos: T.initialPos(), turn: null, phase: 'waiting', dice: [], rolled: [], rollId: 0, opening: null, msg: 'Rakip bekleniyor…', last: [], created: Date.now() };
    if (tReady(t)) tStartGame(t); else broadcastTavla();
    return json(res, 200, { id });
  }
  const t = S.tavla[b.id];
  if (!t) return json(res, 400, { error: 'Masa bulunamadı.' });
  const seat = tSeat(t, uid);
  if (act === 'join') {
    if (seat) return json(res, 200, { ok: true });
    const free = !t.players.w ? 'w' : !t.players.b ? 'b' : null;
    if (!free) return json(res, 400, { error: 'Masa dolu, izleyebilirsin.' }); AL.add('tavla', '👤 ' + name + ' Tavla masasına katıldı');
    t.players[free] = { uid, name: NM.misafirAd(name, [t.players.w, t.players.b]) };
    if (t.phase === 'waiting') tStartGame(t); else broadcastTavla();
    return json(res, 200, { ok: true });
  }
  if (act === 'leave') {
    if (!seat) return json(res, 200, { ok: true });
    const other = t.players[tOther(seat)];
    if (!other || other.bot) { clearTimeout(tTimers[t.id]); delete S.tavla[t.id]; broadcastTavla(); return json(res, 200, { ok: true }); }
    t.players[seat] = null; clearTimeout(tTimers[t.id]);
    t.phase = 'waiting'; t.score = { w: 0, b: 0 }; t.pos = T.initialPos(); t.dice = []; t.turn = null; t.msg = `${name} masadan kalktı. Rakip bekleniyor…`;
    broadcastTavla(); return json(res, 200, { ok: true });
  }
  if (act === 'rematch') {
    if (!seat || t.phase !== 'matchover') return json(res, 400, { error: 'Şu an yapılamaz.' });
    t.score = { w: 0, b: 0 }; tStartGame(t, t.winner || undefined); /* rövanş: geçen maçı kazanan başlar */ return json(res, 200, { ok: true });
  }
  if (!seat) return json(res, 400, { error: 'Bu masada oyuncu değilsin.' });
  if (act === 'cheat' && process.env.TAVLA_TEST) { // yalnızca test: eli bitmek üzere kur
    const p = T.initialPos(); p.pts.fill(0); p.pts[1] = 1; p.pts[24] = -2; p.off.w = 14; p.off.b = 13; t.pos = p; if (b.score) t.score = b.score; broadcastTavla(); return json(res, 200, { ok: true });
  }
  if (act === 'roll' && t.phase === 'opening') {
    if (t.opening[seat]) return json(res, 400, { error: 'Zarını attın, rakibi bekle.' });
    const w0 = (t.readyAt || 0) - Date.now(); // pullar dizilirken basıldıysa dizilince kendiliğinden atılır
    if (w0 > 0) { setTimeout(() => { if (S.tavla[t.id] === t && t.phase === 'opening' && !t.opening[seat]) tOpenRoll(t, seat); }, w0); return json(res, 200, { ok: true, wait: w0 }); }
    tOpenRoll(t, seat); return json(res, 200, { ok: true });
  }
  if (t.turn !== seat) return json(res, 400, { error: 'Sıra sende değil.' });
  if (act === 'roll') {
    if (t.phase !== 'roll') return json(res, 400, { error: 'Şu an zar atılamaz.' });
    const w1 = (t.readyAt || 0) - Date.now(); // yeni elde pullar dizilirken basıldıysa: hata verme, dizilince at
    if (w1 > 0) { const rid = t.rollId; setTimeout(() => { if (S.tavla[t.id] === t && t.phase === 'roll' && t.turn === seat && t.rollId === rid) tRoll(t); }, w1); return json(res, 200, { ok: true, wait: w1 }); }
    tRoll(t); return json(res, 200, { ok: true });
  }
  if (act === 'move') {
    if (t.phase !== 'move') return json(res, 400, { error: 'Şu an hamle yapılamaz.' });
    const from = b.from === 'bar' ? 'bar' : parseInt(b.from, 10), to = b.to === 'off' ? 'off' : parseInt(b.to, 10);
    if (!tMove(t, from, to)) return json(res, 400, { error: 'Bu hamle kurala uygun değil.' });
    return json(res, 200, { ok: true });
  }
  if (act === 'resign') {
    if (!seat) return json(res, 400, { error: 'Bu masada oynamıyorsun.' });
    if (t.phase === 'waiting' || t.phase === 'matchover') return json(res, 400, { error: 'Şu an pes edilemez.' });
    const o = tOther(seat); clearTimeout(tTimers[t.id]);
    t.score[o] = Math.max(t.score[o], t.target); t.winner = o; t.dice = []; t.turnStart = null; t.phase = 'matchover';
    t.msg = `${t.players[seat].name} pes etti — ${t.players[o] ? t.players[o].name : 'rakip'} MAÇI KAZANDI! 🏆`;
    const W = t.players[o], L = t.players[seat];
    if (W && !W.bot) RK.win(W.name, 'tavla', (L && L.bot) || !L ? 10 : 20); if (L && !L.bot) RK.penalty(L.name, 10, 'tavla');
    broadcastTavla(); announce(`Tavla ${t.name}: ${t.msg}`, 'win', { table: t.id, game: 'tavla', who: W ? W.name : '' });
    return json(res, 200, { ok: true });
  }
  if (act === 'undo') {
    if (t.phase !== 'move' || !t.turnStart || !t.moved) return json(res, 400, { error: 'Geri alınacak hamle yok.' });
    t.pos = T.clone(t.turnStart.pos); t.dice = t.turnStart.dice.slice(); t.last = []; t.moved = false; t.msg = '';
    broadcastTavla(); return json(res, 200, { ok: true });
  }
  json(res, 400, { error: 'Bilinmeyen işlem' });
}
// Sıra süresi (yalnız iki kişilik masada): 45 sn'de oyuncu uyarılır (istemci), 60 sn'de sistem onun yerine oynar.
// Bilgisayara karşı oyunda süre yok: oyuncu istediği kadar düşünür.
const T_AUTO_MS = 60000;
setInterval(() => {
  const now = Date.now();
  // terk edilmiş masalar listede kalmasın: bilgisayarlı masa 10 dk, iki kişilik masa 30 dk hiç dokunulmazsa kapanır
  let gone = false;
  for (const [id, t] of Object.entries(S.tavla)) {
    const idle = now - (t.touched || (t.touched = now)), hasBot = (t.players.w && t.players.w.bot) || (t.players.b && t.players.b.bot);
    if (idle > (hasBot ? 10 : 30) * 60e3) { clearTimeout(tTimers[id]); delete S.tavla[id]; gone = true; continue; }
    if (!hasBot) { /* online masa: başında çevrimiçi kimse yoksa bekleyen masa 2 dk, başlamış oyun 15 dk sonra kapanır */
      if (ADM.masadaVar(id)) t.bosSince = 0; else if (!t.bosSince) t.bosSince = now;
      else if (now - t.bosSince > ((!t.players.w || !t.players.b || t.phase === 'waiting') ? 2 : 15) * 60e3) { clearTimeout(tTimers[id]); delete S.tavla[id]; gone = true; AL.add('tavla', '🧹 ' + t.name + ' kapandı (başında kimse yoktu)'); } }
  }
  if (gone) broadcastTavla();
  for (const t of Object.values(S.tavla)) {
    const c = t.turn, pl = c && t.players[c];
    const vsBot = (t.players.w && t.players.w.bot) || (t.players.b && t.players.b.bot);
    const live = pl && !pl.bot && !vsBot && (t.phase === 'roll' || t.phase === 'move');
    const k = live ? c + ':' + t.phase + ':' + t.rollId + ':' + (t.last || []).length : '';
    if (k !== t.autoKey) { t.autoKey = k; t.autoAt = Math.max(now, t.readyAt || 0); continue; }
    if (!live || t.autoBusy === k || now - t.autoAt < T_AUTO_MS) continue;
    t.autoBusy = k;
    if (t.phase === 'roll') { t.msg = `⏰ ${pl.name} oynamadı, sistem zar attı`; tRoll(t); continue; }
    const seq = T.botPlay(t.pos, c, t.dice); let i = 0;
    t.msg = `⏰ ${pl.name} oynamadı, sistem oynuyor`;
    const step = () => {
      if (S.tavla[t.id] !== t || t.phase !== 'move' || t.turn !== c) return;
      const m = seq[i++]; if (!m) return;
      tMove(t, m.from, m.to); t.autoBusy = t.autoKey = c + ':' + t.phase + ':' + t.rollId + ':' + (t.last || []).length;
      if (t.phase === 'move') setTimeout(step, 750);
    };
    step();
  }
}, 1000);
// Yeniden açılışta botlar ve bekleyen geçişler kaldığı yerden devam etsin
setTimeout(() => {
  for (const t of Object.values(S.tavla)) {
    if (t.phase === 'opening' || t.phase === 'nomove' || t.phase === 'done') { if (t.turn) tNext(t); else tStartGame(t); }
    else if (t.phase === 'over' && t.winner) tStartGame(t, t.winner);
    else tBot(t);
  }
}, 500);

// Render ücretsiz sürüm 15 dk istek gelmezse uyur: sunucu 9 dakikada bir kendi dış adresini çağırır, uyumaz
(function uyanikTut() {
  const url = process.env.RENDER_EXTERNAL_URL; if (!url) return;
  setInterval(() => { try { require('https').get(url + '/favicon.ico', (r) => r.resume()).on('error', () => {}); } catch (e) {} }, 9 * 60e3);
})();
function start() {
  server.once('error', err => {
    if (!CLOUD && err.code === 'EADDRINUSE' && PORT < 3020) { PORT++; start(); }
    else { console.log('Sunucu başlatılamadı:', err.message); waitExit(); }
  });
  server.listen(PORT, '0.0.0.0', () => {
    const urls = lanUrls();
    const line = '='.repeat(60);
    console.log(line);
    console.log('   *** AİLE OYUNLARI SUNUCUSU ÇALIŞIYOR ***');
    console.log(line);
    console.log('');
    console.log('  OYUNCULAR (aynı Wi-Fi ağındaki telefon/tablet/bilgisayar):');
    if (urls.length) urls.forEach(u => console.log('     ' + u));
    else console.log('     (Ağ bulunamadı! Wi-Fi bağlantını kontrol et.)');
    console.log('');
    console.log('  YÖNETİCİ: Oyuna ilk giren kişi yönetici olur.');
    console.log('  Bu bilgisayardaki ekran da her zaman yönetebilir:');
    console.log(`     http://localhost:${PORT}`);
    console.log('');
    console.log('  Bu pencereyi oyun bitene kadar KAPATMA.');
    console.log('  Windows "erişime izin ver" sorarsa "Özel ağlar"ı işaretleyip izin ver.');
    console.log('  Not: Bu pencerenin içine tıklarsan oyun donabilir; öyle olursa Enter tuşuna bas.');
    console.log(line);
    if (!CLOUD) openBrowser(`http://localhost:${PORT}/`);
  });
}
function openBrowser(u) {
  try {
    const { exec } = require('child_process');
    const cmd = process.platform === 'win32' ? `start "" "${u}"` : process.platform === 'darwin' ? `open "${u}"` : `xdg-open "${u}"`;
    exec(cmd, () => {});
  } catch (e) {}
}
function waitExit() {
  console.log('Kapatmak için Enter tuşuna bas.');
  process.stdin.resume(); process.stdin.on('data', () => process.exit(1));
}
process.on('uncaughtException', e => { console.log('Hata:', e && e.message); });
start();
