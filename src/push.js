/* Web bildirimi (Web Push): izin veren cihazlara, site kapalıyken de bildirim.
   Anahtarlar sunucuda bir kez üretilir ve Upstash'te saklanır; kimsenin elle girmesi gerekmez.
   2027 yılbaşı: 1 Ocak 00:00'da (Türkiye) izin veren herkese "Mutlu Yıllar 2027" bildirimi. */
const crypto = require('crypto');
module.exports = function (sUpc, sOk, SITE) {
  const VK = 'push-vapid', AB = 'push-abone', YY_BAYRAK = 'push-yy2027';
  const BAS = Date.parse('2027-01-01T00:00:00+03:00'), BIT = Date.parse('2027-01-03T00:00:00+03:00');
  const HOST = /^(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]*\.push\.apple\.com|[a-z0-9.-]*\.notify\.windows\.com)$/;
  let K = null, kP = null;
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  function anahtar() {
    if (K) return Promise.resolve(K); if (!sOk()) return Promise.resolve(null); if (kP) return kP;
    kP = sUpc(['GET', VK]).then((r) => {
      if (r && r.result) { K = JSON.parse(r.result); return K; }
      const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
      const jp = publicKey.export({ format: 'jwk' });
      const yeni = { pub: Buffer.concat([Buffer.from([4]), Buffer.from(jp.x, 'base64url'), Buffer.from(jp.y, 'base64url')]).toString('base64url'), jwk: privateKey.export({ format: 'jwk' }) };
      return sUpc(['SET', VK, JSON.stringify(yeni), 'NX']).then((s) => (s && s.result === 'OK') ? (K = yeni) : sUpc(['GET', VK]).then((r2) => (K = JSON.parse(r2.result))));
    }).catch(() => null).finally(() => { kP = null; });
    return kP;
  }
  function jwt(aud) {
    const h = b64({ typ: 'JWT', alg: 'ES256' }), pl = b64({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE });
    const imza = crypto.sign('sha256', Buffer.from(h + '.' + pl), { key: crypto.createPrivateKey({ key: K.jwk, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
    return h + '.' + pl + '.' + imza.toString('base64url');
  }
  const hkdf = (salt, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, salt, info, n));
  /* RFC 8291 (aes128gcm) şifreleme */
  function sifrele(keys, metin) {
    const ua = Buffer.from(keys.p256dh, 'base64url'), auth = Buffer.from(keys.auth, 'base64url');
    const e = crypto.createECDH('prime256v1'), as = e.generateKeys(), ortak = e.computeSecret(ua), salt = crypto.randomBytes(16);
    const ikm = hkdf(auth, ortak, Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32);
    const cek = hkdf(salt, ikm, Buffer.from('Content-Encoding: aes128gcm\0'), 16), nonce = hkdf(salt, ikm, Buffer.from('Content-Encoding: nonce\0'), 12);
    const c = crypto.createCipheriv('aes-128-gcm', cek, nonce), ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(metin), Buffer.from([2])])), c.final(), c.getAuthTag()]);
    const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
    return Buffer.concat([salt, rs, Buffer.from([as.length]), as, ct]);
  }
  function gonder(sub, veri) {
    const u = new URL(sub.endpoint), govde = sifrele(sub.keys, JSON.stringify(veri));
    return fetch(sub.endpoint, { method: 'POST', headers: { TTL: '172800', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: 'vapid t=' + jwt(u.protocol + '//' + u.host) + ',k=' + K.pub }, body: govde })
      .then((r) => r.status).catch(() => 0);
  }
  function gecerli(s) {
    try { const u = new URL(s.endpoint); return u.protocol === 'https:' && HOST.test(u.hostname) && s.keys && /^[A-Za-z0-9_-]{80,100}$/.test(s.keys.p256dh) && /^[A-Za-z0-9_-]{16,30}$/.test(s.keys.auth) && s.endpoint.length < 900; } catch (e) { return false; }
  }
  const kimlik = (ep) => crypto.createHash('sha1').update(ep).digest('hex');
  function herkese(veri) {
    return anahtar().then((k) => { if (!k) return { gonderilen: 0 }; return sUpc(['HGETALL', AB]).then((r) => {
      const a = (r && r.result) || [], L = []; for (let i = 0; i < a.length; i += 2) { try { L.push([a[i], JSON.parse(a[i + 1])]); } catch (e) {} }
      let ok = 0, sil = 0, i = 0;
      const isci = () => { if (i >= L.length) return Promise.resolve(); const [id, s] = L[i++]; return gonder(s, veri).then((st) => { if (st >= 200 && st < 300) ok++; else if (st === 404 || st === 410) { sil++; sUpc(['HDEL', AB, id]).catch(() => {}); } }).then(isci); };
      return Promise.all(Array.from({ length: Math.min(20, L.length) }, isci)).then(() => ({ toplam: L.length, gonderilen: ok, silinen: sil }));
    }); }).catch(() => ({ gonderilen: 0 }));
  }
  /* yılbaşı: 00:00'da gönder; sunucu o saatte uyuyor olmasın diye 31 Aralık akşamı kendini uyanık tutar */
  const YY = { baslik: '🎉 Mutlu Yıllar!', metin: 'Hoş geldin 2027! Aile Oyunları ailesi olarak sevdiklerinizle sağlıklı, mutlu bir yıl dileriz.', url: '/?yy=1', tag: 'yy2027', resim: '/img/pars_noelaile.webp' }; /* Android'de bildirim açılınca üç maskotlu yılbaşı resmi (iPhone yalnız uygulama simgesini gösterir) */
  let yyT = null, sonGonder = 0;
  function yyKontrol() {
    clearTimeout(yyT); const n = Date.now(); if (n >= BIT || !sOk()) return;
    if (n >= BAS) { sUpc(['SET', YY_BAYRAK, String(n), 'NX', 'EX', '1209600']).then((r) => { if (r && r.result === 'OK') herkese(YY).then((s) => console.log('[bildirim] yılbaşı', JSON.stringify(s))); }).catch(() => {}); return; }
    if (BAS - n < 6 * 3600e3) fetch(SITE + '/__surum', { cache: 'no-store' }).catch(() => {}); /* uyanık kal */
    yyT = setTimeout(yyKontrol, Math.min(BAS - n + 300, 8 * 60e3));
  }
  setTimeout(yyKontrol, 5000);
  /* tek seferlik duyuru: Kızak Rallisi herkese açıldı (bayrak sayesinde sunucu kaç kez açılsa da bir kez gider) */
  const RALLI_DUYURU = { baslik: '🏔️ Yeni: Kızak Rallisi', metin: "Pars Kızakta'da Kızak Rallisi açıldı! Köyden şehre, dağdan buzlu göle 2800 m yarış: marketin camını kır, ahırdan geç, çatılardan uç.", url: '/kizak', tag: 'ralli1' };
  setTimeout(() => { if (Date.now() > Date.parse('2027-01-03T00:00:00+03:00') || !sOk()) return; sUpc(['SET', 'ao:duyuru:ralli1', String(Date.now()), 'NX', 'EX', '2592000']).then((r) => { if (r && r.result === 'OK') herkese(RALLI_DUYURU).then((s) => console.log('[bildirim] ralli', JSON.stringify(s))); }).catch(() => {}); }, 60e3);
  const ADMIN = () => String(process.env.ADMIN_SIFRE || '').trim().replace(/^["']|["']$/g, '');
  const esit = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
  function govdeOku(req, cb) { let b = ''; req.on('data', (d) => { b += d; if (b.length > 3000) req.destroy(); }); req.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) {} cb(j || {}); }); }
  function yaz(res, kod, o) { res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); }
  /* yollar: GET /api/push/anahtar · POST /api/push/abone · POST /api/push/test (yönetici, yalnız kendi cihazına) */
  return function yol(req, res, p) {
    if (p === '/api/push/anahtar' && req.method === 'GET') { anahtar().then((k) => yaz(res, k ? 200 : 503, k ? { pub: k.pub } : { error: 'yok' })); return true; }
    if (p === '/api/push/abone' && req.method === 'POST') { govdeOku(req, (s) => { if (!gecerli(s) || !sOk()) return yaz(res, 400, { ok: false });
      const ad = String(s.ad || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 30), cz = String(s.cihaz || '').replace(/[<>\u0000-\u001f]/g, '').slice(0, 40);
      sUpc(['HSET', AB, kimlik(s.endpoint), JSON.stringify({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, t: Date.now(), ad, cihaz: cz })]).then(() => yaz(res, 200, { ok: true })).catch(() => yaz(res, 500, { ok: false })); }); return true; }
    const yetkili = (b) => { const w = ADMIN(); return w && esit(b.sifre || '', w); };
    /* yönetim panelinden: bildirim metni (başlık, metin, açılacak sayfa) */
    const mesaj = (b) => { const baslik = String(b.baslik || '').trim().slice(0, 60), metin = String(b.metin || '').trim().slice(0, 180), url = /^\/[a-z0-9\/?=&_-]*$/i.test(b.url || '') ? b.url : '/';
      return baslik || metin ? { baslik: baslik || 'Aile Oyunları', metin, url, tag: 'ao-' + Date.now() } : null; };
    if (p === '/api/push/test' && req.method === 'POST') { govdeOku(req, (b) => { if (!yetkili(b)) return yaz(res, 403, { ok: false, error: 'Şifre yanlış.' }); if (!gecerli(b.sub || {})) return yaz(res, 400, { ok: false, error: 'Bu cihazda bildirim izni yok.' });
      anahtar().then((k) => k ? gonder(b.sub, mesaj(b) || YY) : 0).then((st) => yaz(res, 200, { ok: st >= 200 && st < 300, durum: st })); }); return true; }
    if (p === '/api/push/sayi' && req.method === 'POST') { govdeOku(req, (b) => { if (!yetkili(b)) return yaz(res, 403, { ok: false }); sUpc(['HLEN', AB]).then((r) => yaz(res, 200, { ok: true, sayi: (r && Number(r.result)) || 0 })).catch(() => yaz(res, 200, { ok: true, sayi: 0 })); }); return true; }
    if (p === '/api/push/liste' && req.method === 'POST') { govdeOku(req, (b) => { if (!yetkili(b)) return yaz(res, 403, { ok: false }); sUpc(['HGETALL', AB]).then((r) => { const a = (r && r.result) || [], L = [];
      for (let i = 1; i < a.length; i += 2) { try { const x = JSON.parse(a[i]); L.push({ ad: x.ad || '', cihaz: x.cihaz || '', t: x.t || 0 }); } catch (e) {} } L.sort((p1, p2) => p2.t - p1.t); yaz(res, 200, { ok: true, liste: L }); }).catch(() => yaz(res, 200, { ok: true, liste: [] })); }); return true; }
    if (p === '/api/push/gonder' && req.method === 'POST') { govdeOku(req, (b) => { if (!yetkili(b)) return yaz(res, 403, { ok: false, error: 'Şifre yanlış.' }); const m = mesaj(b); if (!m) return yaz(res, 400, { ok: false, error: 'Başlık ya da metin yaz.' });
      const n = Date.now(); if (n - sonGonder < 60e3) return yaz(res, 429, { ok: false, error: 'Az önce gönderildi, 1 dakika bekle.' }); sonGonder = n;
      herkese(m).then((s) => { console.log('[bildirim] panel', JSON.stringify(s)); yaz(res, 200, Object.assign({ ok: true }, s)); }); }); return true; }
    return false;
  };
};
module.exports._test = { };
