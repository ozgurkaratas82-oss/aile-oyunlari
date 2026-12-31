// Şarj ölçer: telefonlar her oyunda dakikada bir ne kadar çizim yaptığını, kaç istek gönderdiğini
// ve (pil bilgisini veren telefonlarda: Android/Chrome) pilin ne kadar düştüğünü gönderir.
// Oyun başına günlük toplanır; son 7 gün bellekte ve (varsa) Upstash'te kalır.
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const can = UP && UPT && typeof fetch === 'function';
function up(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const KEY = 'aile-pil';
let D = {}; // { 'YYYY-MM-DD': { oyun: { sn, kare, cizim, istek, pilSn, pilDus, cihaz: { ad: sn } } } }
let kirli = false;
const gun = (t) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10);
const sayi = (v, ust) => { const n = Number(v); return isFinite(n) && n >= 0 ? Math.min(n, ust) : 0; };
const hazir = can ? up(['GET', KEY]).then((r) => { try { const d = JSON.parse((r && r.result) || '{}'); if (d && typeof d === 'object') D = Object.assign(d, D); } catch (e) {} }).catch(() => {}) : Promise.resolve();
function add(b) {
  const oyun = String(b.oyun || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'ana';
  const sn = sayi(b.sn, 120); if (sn < 5) return;
  const g = gun(Date.now()), G = D[g] || (D[g] = {}), o = G[oyun] || (G[oyun] = { sn: 0, kare: 0, cizim: 0, istek: 0, pilSn: 0, pilDus: 0, cihaz: {} }); for (const k of ['cpu', 'pix']) o[k] = o[k] || 0; o.fps = o.fps || {};
  o.sn += sn; o.kare += sayi(b.kare, sn * 130); o.cizim += sayi(b.cizim, sn * 50000); o.istek += sayi(b.istek, sn * 50); o.cpu += sayi(b.cpu, sn * 1000); o.pix += sayi(b.pix, sn * 2000);
  { const dk = sayi(b.dk, 600), kv = b.kare / sn, ad = dk <= 2 ? 'a' : dk <= 10 ? 'b' : 'c'; if (sn >= 30 && kv > 5) { const f = o.fps[ad] || (o.fps[ad] = { sn: 0, kare: 0 }); f.sn += sn; f.kare += sayi(b.kare, sn * 130); } } /* ısınma: oturumun başında (0–2 dk), ortasında (3–10 dk) ve uzun oynayınca (10+ dk) kare hızı */
  if (b.pil1 != null && b.pil2 != null && !b.sarj) { const dus = Number(b.pil1) - Number(b.pil2); if (isFinite(dus) && dus >= 0 && dus < 0.2) { o.pilSn += sn; o.pilDus += dus; } }
  const c = String(b.cihaz || 'Diğer').slice(0, 40); o.cihaz[c] = (o.cihaz[c] || 0) + sn;
  kirli = true;
}
function kaydet() { if (!kirli) return; kirli = false; const gs = Object.keys(D).sort(); while (gs.length > 7) delete D[gs.shift()]; if (can) up(['SET', KEY, JSON.stringify(D)]).catch(() => {}); }
setInterval(kaydet, 5 * 60e3).unref();
const OAD = { okey: 'Okey', kahvehane: 'Okey', tavla: 'Tavla', iskambil: 'Batak', batak: 'Batak', pisti: 'Pişti', yedili: 'Pis Yedili', tombala: 'Tombala', kizma: 'Kızma Birader', akide: 'Candy Burst', solitaire: 'Solitaire', bilardo: 'Bilardo', blok: 'Blok', kizak: 'Pars Kızakta', dama: 'Dama', mangala: 'Mangala', ana: 'Ana menü', yonetim: 'Yönetim paneli' };
/* oyun başına özet (son 7 gün): dakika, kare/sn, çizim/sn, istek/dk, ölçülebildiyse saatte pil yüzdesi ve tahmini şarj yükü */
function ozet() {
  const T = {};
  for (const G of Object.values(D)) for (const [oyun, o] of Object.entries(G)) { const t = T[oyun] || (T[oyun] = { sn: 0, kare: 0, cizim: 0, istek: 0, pilSn: 0, pilDus: 0, cpu: 0, pix: 0, fps: {}, cihaz: {} }); for (const k of ['sn', 'kare', 'cizim', 'istek', 'pilSn', 'pilDus', 'cpu', 'pix']) t[k] += o[k] || 0; for (const [a, f] of Object.entries(o.fps || {})) { const x = t.fps[a] || (t.fps[a] = { sn: 0, kare: 0 }); x.sn += f.sn; x.kare += f.kare; } for (const [c, s] of Object.entries(o.cihaz || {})) t.cihaz[c] = (t.cihaz[c] || 0) + s; }
  return Object.entries(T).map(([oyun, t]) => {
    const kps = t.kare / t.sn, cps = t.cizim / t.sn, ipd = t.istek / t.sn * 60;
    const cpuY = t.cpu / t.sn / 10, mpix = t.pix / t.sn; /* işlemci: saniyenin yüzde kaçı oyun koduyla geçti · ekran kartı: saniyede çizilen milyon piksel */
    const yuk = Math.round(kps * 0.6 + Math.sqrt(cps) * 0.4 + ipd * 0.5 + cpuY * 1.2 + mpix * 0.8);
    const fa = t.fps.a, fc = t.fps.c || t.fps.b, isinma = fa && fc && fa.sn > 60 && fc.sn > 120 ? Math.round((1 - (fc.kare / fc.sn) / (fa.kare / fa.sn)) * 100) : null; /* uzun oynayınca kare hızı ne kadar düştü: telefon ısınınca iPhone yavaşlatır */ /* tahmini şarj yükü: çizilen kare en büyük pay, sonra çizim sayısı ve ağ istekleri */
    return { oyun, ad: OAD[oyun] || oyun, dk: Math.round(t.sn / 60), kps: Math.round(kps * 10) / 10, cps: Math.round(cps), ipd: Math.round(ipd * 10) / 10, saatte: t.pilSn > 600 ? Math.round(t.pilDus / t.pilSn * 3600 * 1000) / 10 : null, pilDk: Math.round(t.pilSn / 60), yuk, cpu: Math.round(cpuY), mpix: Math.round(mpix * 10) / 10, isinma, cihaz: Object.entries(t.cihaz).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([c, s]) => c + ' ' + Math.round(s / 60) + ' dk') };
  }).filter((x) => x.dk >= 1).sort((a, b) => b.yuk - a.yuk);
}
let TEST = []; const TKEY = 'aile-pil-test';
const thazir = can ? up(['GET', TKEY]).then((r) => { try { const d = JSON.parse((r && r.result) || '[]'); if (Array.isArray(d)) TEST = d.concat(TEST).slice(-100); } catch (e) {} }).catch(() => {}) : Promise.resolve();
function testEkle(b) { const bas = Number(b.bas), bit = Number(b.bit), dk = Number(b.dk); if (!(bas > 0 && bas <= 100 && bit >= 0 && bit <= bas && dk >= 5 && dk <= 600)) return { ok: false, error: 'Değerler geçersiz (en az 5 dakika, bitiş yüzdesi başlangıçtan büyük olamaz).' };
  const oyun = String(b.oyun || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20); TEST.push({ t: Date.now(), oyun, ad: OAD[oyun] || oyun, bas, bit, dk: Math.round(dk), saatte: Math.round((bas - bit) / dk * 60 * 10) / 10, serin: !!b.serin, not: String(b.not || '').slice(0, 80) }); TEST = TEST.slice(-100);
  if (can) up(['SET', TKEY, JSON.stringify(TEST)]).catch(() => {}); return { ok: true }; }
function testler() { return TEST.slice().reverse(); }
module.exports = { add, ozet, hazir, testEkle, testler, thazir };
