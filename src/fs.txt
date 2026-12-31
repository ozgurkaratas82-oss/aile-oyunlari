window.AO_DERLEME = +'__AO_DERLEME__' || 0; /* bu telefondaki sürümün yayın zamanı */
/* Hata kaydı: oyunda çıkan hatalar, sunucunun "masa bulunamadı" gibi ret cevapları ve bağlantı kopmaları
   kısa bir kayıt olarak yöneticiye gider (sayfa başına en çok 8 kayıt; aynı hata bir kez). */
(function () {
  if (window.__aoHata) return; window.__aoHata = 1;
  var say = 0, gor = {};
  var oyun = (location.pathname.replace(/^\/+/, '').split(/[\/?#]/)[0] || 'ana');
  function cihaz() { var u = navigator.userAgent, m;
    if ((m = u.match(/iPhone OS (\d+)_(\d+)/))) return 'iPhone iOS ' + m[1] + '.' + m[2] + (navigator.standalone ? ' (uygulama)' : ' (Safari)');
    if ((m = u.match(/Android (\d+)/))) return 'Android ' + m[1] + (/wv\)/.test(u) ? ' (uygulama)' : ' (Chrome)');
    return /Mac/.test(u) ? 'Mac' : (/Windows/.test(u) ? 'Windows' : 'Diğer'); }
  function gonder(tur, mesaj, yer, not) {
    try {
      mesaj = String(mesaj || '').slice(0, 300); if (!mesaj) return;
      var k = tur + '|' + mesaj; if (gor[k] || say >= 8) return; gor[k] = 1; say++;
      var ad = ''; try { ad = localStorage.getItem('tb_name') || ''; } catch (e) {}
      var sv = ''; try { sv = window.AO_SURUM && AO_SURUM.surum ? String(AO_SURUM.surum()) : ''; } catch (e) {}
      var veri = JSON.stringify({ oyun: oyun, tur: tur, mesaj: mesaj, yer: String(yer || '').slice(0, 160), not: String(not || '').slice(0, 400), ad: ad, cihaz: cihaz(), ekran: innerWidth + 'x' + innerHeight, surum: sv });
      if (navigator.sendBeacon) navigator.sendBeacon('/api/hata', veri);
      else { var x = new XMLHttpRequest(); x.open('POST', '/api/hata'); x.send(veri); }
    } catch (e) {}
  }
  window.AO_HATA = gonder;
  /* 🔋 şarj ölçer: her oyunda dakikada bir, ekranın kaç kez çizildiği, çizim sayısı, ağ isteği ve (pil bilgisi veren telefonlarda) pil düşüşü gönderilir */
  try {
    var PL = { sn0: 0, kare: 0, cizim: 0, istek: 0, pil1: null, sarj: false, cpu: 0, pix: 0, acilis: performance.now() }, cizSay = 0, oncekiCiz = 0, pilO = null, karePix = 0;
    var say1 = function (P, ad) { if (!P || !P[ad] || P[ad].__aoP) return; var f = P[ad]; P[ad] = function () { cizSay++; try { var c = this.canvas; if (c) { var px = c.width * c.height; if (px > karePix) karePix = px; } } catch (e) {} return f.apply(this, arguments); }; P[ad].__aoP = 1; };
    /* işlemci: her karede oyun kodunun ne kadar sürdüğü (iPhone pil bilgisi vermediği için en iyi ölçü bu ve ekran kartının çizdiği piksel) */
    if (!window.requestAnimationFrame.__aoP) { var raf0 = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = function (cb) { return raf0(function (t) { var a = performance.now(); try { cb(t); } finally { if (document.visibilityState === 'visible') PL.cpu += performance.now() - a; } }); }; window.requestAnimationFrame.__aoP = 1; }
    ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'].forEach(function (k) { say1(window.WebGLRenderingContext && WebGLRenderingContext.prototype, k); say1(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, k); });
    ['drawImage', 'fill', 'stroke', 'fillText'].forEach(function (k) { say1(window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype, k); });
    if (navigator.getBattery) navigator.getBattery().then(function (b) { pilO = b; PL.pil1 = b.level; PL.sarj = b.charging; }).catch(function () {});
    if (window.fetch) { var fPil = window.fetch; window.fetch = function () { if (document.visibilityState === 'visible') PL.istek++; return fPil.apply(this, arguments); }; window.fetch.__aoH = fPil.__aoH; }
    var pilGonder = function () { var sn = PL.sn0 ? (performance.now() - PL.sn0) / 1000 : 0; if (sn >= 5) { try { var ad = ''; try { ad = localStorage.getItem('tb_name') || ''; } catch (e) {}
        var v = JSON.stringify({ oyun: oyun, sn: Math.round(sn), kare: PL.kare, cizim: PL.cizim, istek: PL.istek, cpu: Math.round(PL.cpu), pix: Math.round(PL.pix / 1e6), dk: Math.round((performance.now() - PL.acilis) / 60000), pil1: PL.pil1, pil2: pilO ? pilO.level : null, sarj: PL.sarj || (pilO ? pilO.charging : false), cihaz: cihaz(), ad: ad, serin: (localStorage.getItem('ao_serin') === '1') });
        if (navigator.sendBeacon) navigator.sendBeacon('/api/pil', v); } catch (e) {} }
      PL.sn0 = document.visibilityState === 'visible' ? performance.now() : 0; PL.kare = 0; PL.cizim = 0; PL.istek = 0; PL.cpu = 0; PL.pix = 0; PL.pil1 = pilO ? pilO.level : null; PL.sarj = pilO ? pilO.charging : false; };
    PL.sn0 = document.visibilityState === 'visible' ? performance.now() : 0;
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { PL.sn0 = performance.now(); PL.kare = 0; PL.cizim = 0; PL.istek = 0; PL.cpu = 0; PL.pix = 0; PL.acilis = performance.now(); PL.pil1 = pilO ? pilO.level : null; } else pilGonder(); });
    addEventListener('pagehide', pilGonder);
    setInterval(function () { if (document.visibilityState === 'visible' && PL.sn0 && performance.now() - PL.sn0 > 60000) pilGonder(); }, 5000);
    (function pk() { if (cizSay !== oncekiCiz) { PL.kare++; PL.cizim += cizSay - oncekiCiz; oncekiCiz = cizSay; PL.pix += karePix; karePix = 0; } raf0 ? raf0(pk) : requestAnimationFrame(pk); })();
  } catch (e) {}
  /* yavaşlık ölçümü: sayfa geç açılırsa ya da ekran donarsa hata kaydına düşer (nereden yavaşladığını sayıyla görmek için) */
  try {
    addEventListener('load', function () { setTimeout(function () { try { var n = performance.getEntriesByType && performance.getEntriesByType('navigation')[0]; var ms = n ? n.loadEventStart : 0; if (ms > 4000) gonder('yavas', 'Sayfa ' + (ms / 1000).toFixed(1) + ' sn\'de açıldı', '', 'sunucu ' + Math.round(n.responseStart) + ' ms · indirme ' + Math.round(n.responseEnd - n.responseStart) + ' ms · ' + Math.round((n.transferSize || 0) / 1024) + ' KB'); } catch (e) {} }, 0); });
    var sonK = 0, donSay = 0; document.addEventListener('visibilitychange', function () { sonK = 0; });
    (function kare(t) { if (document.visibilityState === 'visible') { if (sonK && t - sonK > 1500 && donSay < 3) { donSay++; gonder('yavas', 'Ekran ' + ((t - sonK) / 1000).toFixed(1) + ' sn dondu', '', ''); } sonK = t; } else sonK = 0; requestAnimationFrame(kare); })(0);
  } catch (e) {}
  /* 3D ekran (tavla, okey, bilardo) telefon belleği yetmeyince kaybolursa */
  window.addEventListener('webglcontextlost', function () { gonder('grafik', '3D ekran kayboldu (telefonun belleği yetmedi olabilir)', '', ''); }, true);
  /* oyun sayfası kendiliğinden kapanıp yeniden açıldı mı? (sekme kapanırken bu işaret silinir; silinmeden yeniden açıldıysa telefon ya da tarayıcı kapatmış demektir) */
  try { var ck = sessionStorage.getItem('ao_canli'); if (ck) { var o = JSON.parse(ck); var sn = Math.round((Date.now() - o.t) / 1000); if (sn < 1800 && o.o === oyun && !(sn < 3 && !o.v)) gonder('kapandi', 'Oyun sayfası kendiliğinden kapanıp yeniden açıldı (telefon belleği ya da arka planda kapatma)', '', 'önceki sayfa: ' + o.o + ' · ' + sn + ' sn önce · görünür kalma: ' + (o.v ? 'açıktı' : 'arka plandaydı')); } } catch (e) {}
  var gitti = false; /* sayfadan çıkılırken (pagehide sonrası gelen görünürlük olayı) işaret yeniden yazılmasın */
  function canli() { if (gitti) return; try { sessionStorage.setItem('ao_canli', JSON.stringify({ o: oyun, t: Date.now(), v: document.visibilityState === 'visible' ? 1 : 0 })); } catch (e) {} }
  canli(); setInterval(canli, 20000); document.addEventListener('visibilitychange', canli);
  window.addEventListener('pageshow', function () { gitti = false; canli(); }); window.addEventListener('pagehide', function () { gitti = true; try { sessionStorage.removeItem('ao_canli'); } catch (e) {} });
  window.addEventListener('error', function (e) {
    if (!e || !e.message) return; if (/Script error/i.test(e.message)) return;
    gonder('kod', e.message, (e.filename || '').split('/').pop() + ':' + (e.lineno || '') + ':' + (e.colno || ''), e.error && e.error.stack ? String(e.error.stack).split('\n').slice(1, 3).join(' | ') : '');
  });
  window.addEventListener('unhandledrejection', function (e) { var r = e && e.reason; if (!r) return; var m = String(r.message || r); if (/AbortError|NotAllowedError|play\(\)|Load failed|Failed to fetch|NetworkError/i.test(m)) return; gonder('soz', m, '', r.stack ? String(r.stack).split('\n').slice(0, 2).join(' | ') : ''); });
  /* sunucu ret cevapları: masa bulunamadı, sıra sende değil vb. */
  if (window.fetch && !window.fetch.__aoH) {
    var f0 = window.fetch;
    var f1 = function (u, o) {
      var url = typeof u === 'string' ? u : (u && u.url) || '';
      var t0 = Date.now();
      return f0.apply(this, arguments).then(function (r) {
        try { var gec = Date.now() - t0; if (gec > 4000 && /\/api\//.test(url) && !/\/api\/(hata|yonetim\/olay|call\/)/.test(url) && document.visibilityState === 'visible') gonder('yavas', 'Sunucu ' + (gec / 1000).toFixed(1) + ' sn geç cevap verdi', url.replace(/^https?:\/\/[^\/]+/, '').split('?')[0], ''); } catch (e) {}
        try { if (r && r.status >= 400 && /\/api\//.test(url) && !/\/api\/(hata|yonetim)/.test(url) && r.status !== 429 && r.status !== 403 /* isim/engel reddi: hata değil */ && !(r.status === 404 && /\/api\/call\//.test(url)) /* görüntülü arama odası kapanmış: normal, hata değil */) { r.clone().json().then(function (j) { gonder('sunucu', (j && j.error) || ('HTTP ' + r.status), url.replace(/^https?:\/\/[^\/]+/, '').split('?')[0], 'durum ' + r.status); }).catch(function () { gonder('sunucu', 'HTTP ' + r.status, url.replace(/^https?:\/\/[^\/]+/, '').split('?')[0]); }); } } catch (e) {}
        return r;
      });
    };
    f1.__aoH = 1; window.fetch = f1;
  }
})();

/* iPhone: uygulama bir oyun sayfasından ana ekrana eklendiyse bile simgeden her açılışta Aile Oyunları ana menüsü açılsın
   (iPhone, eklendiği sayfayı başlangıç sayfası yapar; Android manifest'teki ana sayfayı kullanır). Açılıştan sonraki geçişlere dokunulmaz. */
(function () {
  if (window !== window.top) return;
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var uyg = navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
  if (!ios || !uyg) return;
  try { if (sessionStorage.getItem('ao_acildi')) return; sessionStorage.setItem('ao_acildi', '1'); } catch (e) { return; }
  if (location.pathname !== '/') location.replace('/');
})();
/* Yeni alan adına geçiş: sunucuda SITE_URL girilince eski adreste açılan sayfa, telefondaki oyun bilgilerini (isim, rekorlar, Candy Burst bölümleri, kayıtlı oyunlar) yanına alıp yeni adrese geçer.
   Yeni adreste bilgiler bir kez yerine yazılır ve sayfa yenilenir. Adres girilmediyse hiçbir şey yapmaz. Yönetici şifresi taşınmaz. */
(function () {
  var YENI = '__AO_SITE__', ESKI_H = 'aile-oyunlari-vwp1' + '.onrender.com';
  if (!YENI || window !== window.top) return;
  try {
    var yh = new URL(YENI).host; if (yh === ESKI_H) return;
    if (location.host === ESKI_H) { var o = {}; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k !== 'ao_admin') o[k] = localStorage.getItem(k); }
      var pk = btoa(unescape(encodeURIComponent(JSON.stringify(o)))); location.replace(YENI + location.pathname + location.search + '#aotasi=' + pk); return; }
    if (location.host === yh && location.hash.indexOf('#aotasi=') === 0) { var v = JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(8)))));
      history.replaceState(null, '', location.pathname + location.search);
      if (!localStorage.getItem('ao_tasindi')) { Object.keys(v).forEach(function (k) { try { localStorage.setItem(k, v[k]); } catch (e) {} }); localStorage.setItem('ao_tasindi', '1'); location.reload(); } }
  } catch (e) {}
})();
/* iPhone'da davet linki Safari'de açılınca: Apple linkleri ana ekrandaki uygulamada açtırmıyor. Safari iz bırakır (aşağıdaki davet bölümü);
   kullanıcıya uygulamayı açmasını söyleriz, uygulama açılınca davet kendiliğinden sorulur. Çıkmazsa diye 4 haneli masa kodu da gösterilir. */
(function () {
  if (window !== window.top) return;
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var uyg = navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
  var yol = location.pathname + location.search + location.hash;
  if (!ios || uyg || !(/[?#&](masa|m)=/.test(yol) || location.pathname === '/tombala')) return;
  try { if (sessionStorage.getItem('ao_iosB') === yol) return; sessionStorage.setItem('ao_iosB', yol); } catch (e) {}
  var OY = { tavla:'Tavla', okey:'Okey', kahvehane:'Kahvehane Okey', kizak:'Pars Kızakta', iskambil:'Batak', batak:'Batak', pisti:'Pişti', yedili:'Pis Yedili', tombala:'Tombala', bilardo:'Bilardo', dama:'Dama', mangala:'Mangala', kizma:'Kızma Birader' };
  function kur() { var b = document.createElement('div');
    b.style.cssText = 'position:fixed;inset:0;z-index:99975;background:rgba(5,10,25,.72);display:flex;align-items:center;justify-content:center;padding:18px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif';
    b.innerHTML = '<div style="background:#fffaf0;color:#2a1e12;border-radius:22px;padding:20px 18px 16px;max-width:330px;width:100%;text-align:center;box-shadow:0 14px 40px rgba(0,0,0,.45)">' +
      '<div style="font-size:19px;font-weight:900;margin-bottom:4px">📨 ' + (OY[(location.pathname.split('/')[1] || '')] || 'Oyun') + ' masasına davet</div>' +
      '<div style="font-size:14px;line-height:1.45;color:#5a4632;margin-bottom:12px">iPhone linkleri Safari\'de açar. Bu masaya uygulamadan katılmak için:</div>' +
      '<div style="display:flex;align-items:center;gap:12px;text-align:left;background:#f3e9d6;border-radius:16px;padding:10px 12px;margin-bottom:8px"><span style="font-size:26px;font-weight:900;color:#c9822b">1</span><span style="font-size:14.5px;font-weight:700">Ana ekrana dön<br><span style="font-weight:600;color:#7a6650;font-size:13px">(ekranın altından yukarı kaydır)</span></span></div>' +
      '<div style="display:flex;align-items:center;gap:12px;text-align:left;background:#f3e9d6;border-radius:16px;padding:10px 12px;margin-bottom:10px"><span style="font-size:26px;font-weight:900;color:#c9822b">2</span><img src="/icon-180.png" alt="" style="width:46px;height:46px;border-radius:11px;box-shadow:0 2px 6px rgba(0,0,0,.3)"><span style="font-size:14.5px;font-weight:700">Aile Oyunları simgesine dokun<br><span style="font-weight:600;color:#7a6650;font-size:13px">aynı masaya katılmak için “Katıl” de</span></span></div>' +
      '<div class="kd" style="font-size:13px;color:#5a4632;margin-bottom:12px"></div>' +
      '<button class="ac" style="width:100%;border:0;border-radius:14px;padding:14px;margin-bottom:8px;font-size:17px;font-weight:900;font-family:inherit;background:linear-gradient(180deg,#ff7bb5,#ff4f9a);color:#fff;box-shadow:0 4px 0 #c93a78">📲 Bu masayı uygulamada aç</button>' +
      '<div class="ol" style="display:none;font-size:13px;color:#b04a1a;font-weight:700;margin-bottom:8px">Telefonun bu kısayola izin vermedi. Yukarıdaki iki adımı yapman yeterli.</div>' +
      '<button class="bu" style="width:100%;border:0;border-radius:14px;padding:12px;font-size:15px;font-weight:800;font-family:inherit;background:#e9dfcc;color:#3a2a18">Burada, Safari\'de oyna</button>' +
      '<a href="/kur" style="display:block;margin-top:10px;font-size:13.5px;font-weight:800;color:#c9822b;text-decoration:none">Aile Oyunları telefonunda yok mu? Ücretsiz kur →</a></div>';
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) { b.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    b.querySelector('.bu').onclick = function () { b.remove(); };
    /* iPhone'un ana ekran uygulamalarını açan webapp:// adresi; uygulama ana sayfada açılır ve Safari'nin bıraktığı izle davet penceresini gösterir */
    b.querySelector('.ac').onclick = function () { var bt = this; bt.textContent = '⏳ Açılıyor…'; var git = function () { try { location.href = 'webapp://' + location.host + '/'; } catch (e) {} };
      /* izi "doğrudan masaya git" olarak yenile: uygulama açılınca soru sormadan bu masaya gider */
      try { fetch('/api/davet/iz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ yol: yol, oto: true }) }).then(git, git); } catch (e) { git(); }
      setTimeout(function () { if (!document.hidden && b.parentNode) { bt.style.display = 'none'; b.querySelector('.ol').style.display = 'block'; } }, 1800); };
    document.body.appendChild(b);
    fetch('/api/davet/kod', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ yol: yol }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (r && r.kod && b.parentNode) b.querySelector('.kd').innerHTML = 'Pencere çıkmazsa uygulamada <b>Davet Et → 🔢 Davet kodum var</b>:<div style="font-size:26px;font-weight:900;letter-spacing:6px;color:#c9822b;margin-top:2px">' + r.kod + '</div>'; }).catch(function () {}); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', kur); else kur();
})();
/* Bütün oyunlarda: ekran kararıp açılınca (ekran koruyucu, kilit) telefonun durdurduğu ya da kesintiye uğrattığı sesleri ilk dokunuşta yeniden aç.
   Oyun bilerek durdurulduysa (⏸) dokunulmaz; ses kapalıysa oyunun kendi ayarı zaten çalmaz. */
(function () {
  if (window.__aoSesK) return; window.__aoSesK = 1; var L = [];
  ['AudioContext', 'webkitAudioContext'].forEach(function (n) { var A = window[n]; if (!A) return; var Y = function () { var c = new (Function.prototype.bind.apply(A, [null].concat(Array.prototype.slice.call(arguments))))(); L.push(c); return c; }; Y.prototype = A.prototype; window[n] = Y; });
  function ac() { try { if (window.AO_DUR && window.AO_DUR.durdu()) return; } catch (e) {} if (document.hidden) return;
    L = L.filter(function (c) { return c.state !== 'closed'; }); L.forEach(function (c) { if (c.state !== 'running') { try { var p = c.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) {} } }); }
  ['pointerdown', 'touchend', 'keydown'].forEach(function (n) { window.addEventListener(n, ac, true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) setTimeout(ac, 300); });
})();
/* Oyun sonu ekranı (bütün oyunlarda aynı): büyük kupa, kazananın adı, sıralama. Kendiliğinden kapanmaz. */
window.AO_SONUC = function (o) { // o: { kazanan, ben, sira: [{ ad, puan, ben }], alt }
  var d = document; if (!d.getElementById('aoSonCss')) { var st = d.createElement('style'); st.id = 'aoSonCss';
    st.textContent = '.aoSon{text-align:center;margin:0 0 10px}.aoSon .kp{font-size:46px;line-height:1;animation:aoKp 1.2s ease-in-out infinite}@keyframes aoKp{50%{transform:scale(1.12) rotate(-6deg)}}' +
      '.aoSon .kz{font-size:25px;font-weight:900;margin:4px 0 2px;color:#e8a925;letter-spacing:.5px;text-shadow:0 2px 0 rgba(0,0,0,.25)}.aoSon .al{font-size:12.5px;color:#a8977a;font-weight:700}' +
      '.aoSon ol{list-style:none;padding:0;margin:10px auto 0;max-width:320px;text-align:left}.aoSon li{display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;margin:3px 0;background:#fff7e3;font-weight:800;font-size:14.5px;color:#3a2410}' +
      '@media (max-height:560px){.aoSon{margin-bottom:6px}.aoSon .kp{font-size:30px}.aoSon .kz{font-size:20px;margin:2px 0 0}.aoSon ol{margin-top:6px}.aoSon li{padding:3px 9px;margin:2px 0;font-size:13px}}' +
      '.aoSon li.b{background:linear-gradient(90deg,#fff1b8,#f5d77a)}.aoSon li.me{outline:2px solid #2f9e5b}.aoSon li i{font-style:normal;width:24px;text-align:center}.aoSon li span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.aoSon li em{font-style:normal;font-weight:900}';
    (d.head || d.documentElement).appendChild(st); }
  var e = function (x) { return String(x == null ? '' : x).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); };
  var M = ['🥇', '🥈', '🥉', '4.'];
  return '<div class="aoSon"><div class="kp">🏆</div><div class="kz">' + (o.ben ? 'KAZANDIN!' : e(o.kazanan) + ' kazandı!') + '</div>' + (o.alt ? '<div class="al">' + e(o.alt) + '</div>' : '') +
    '<ol>' + (o.sira || []).map(function (x, i) { return '<li class="' + (i === 0 ? 'b' : '') + (x.ben ? ' me' : '') + '"><i>' + (M[i] || (i + 1) + '.') + '</i><span>' + e(x.ad) + (x.ben ? ' (sen)' : '') + '</span><em>' + e(x.puan) + '</em></li>'; }).join('') + '</ol></div>';
};
// Oyuncunun durumu (çevrimiçi listesi için): online masada / bilgisayara karşı / boşta
window.AO_DURUM = function () { try { var m = window.AO_MASA && window.AO_MASA(); if (!m || !m.masa) return ''; return m.bot ? 'bot' : 'online'; } catch (e) { return ''; } };
// Aile Oyunları — tam ekran ve ekran döndürme (tüm oyunlar)
(function () {
  var D = document, de = D.documentElement;
  var standalone = (window.matchMedia && (matchMedia('(display-mode: fullscreen)').matches || matchMedia('(display-mode: standalone)').matches)) || navigator.standalone;
  var ios = /iPhone|iPod/.test(navigator.userAgent);
  function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } }
  function isFS() { return !!(D.fullscreenElement || D.webkitFullscreenElement); }
  function canFS() { return !!(de.requestFullscreen || de.webkitRequestFullscreen); }
  var asked = false;
  function goFS() {
    if (standalone || isFS() || !canFS() || ss('ao_fs_off') === '1') return;
    asked = true;
    try { var p = (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () {}); } catch (e) {}
  }
  function unlock() { try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {} }
  // Tarayıcılar tam ekranı yalnızca bir dokunuştan sonra izin verir: ilk dokunuşta geç
  D.addEventListener('pointerup', function () { goFS(); unlock(); }, true);
  D.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') goFS(); }, true);
  // Kullanıcı tam ekrandan kendisi çıkarsa bu sekmede bir daha zorlama
  var leaving = false; window.addEventListener('pagehide', function () { leaving = true; });
  function onFsChange() { if (!isFS() && asked && !leaving) ss('ao_fs_off', '1'); relayout(); }
  D.addEventListener('fullscreenchange', onFsChange); D.addEventListener('webkitfullscreenchange', onFsChange);
  // Döndürünce: gerçek ekran yüksekliğini CSS'e ver, sayfalar yeniden ölçsün
  function setVH() { de.style.setProperty('--vh', (window.innerHeight * 0.01) + 'px'); de.classList.toggle('land', innerWidth > innerHeight); de.classList.toggle('port', innerWidth <= innerHeight); }
  function relayout() { setVH(); [60, 250, 600].forEach(function (ms) { setTimeout(function () { setVH(); try { window.dispatchEvent(new Event('resize')); } catch (e) {} }, ms); }); }
  window.addEventListener('orientationchange', relayout);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', relayout);
  window.addEventListener('resize', setVH);
  setVH();
  // iPhone Safari tam ekran desteklemez: ana ekrana eklenince tam ekran açılır (bir kez hatırlat)
  if (ios && !standalone && !ss('ao_ios_tip') && location.pathname === '/') {
    ss('ao_ios_tip', '1');
    window.addEventListener('load', function () {
      var t = D.createElement('div');
      t.style.cssText = 'position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:9999;max-width:92vw;background:#fff;color:#3b2a1d;border:1px solid #e7dac6;border-radius:14px;padding:10px 14px;font:600 14px -apple-system,Segoe UI,sans-serif;box-shadow:0 10px 24px rgba(0,0,0,.25);text-align:center';
      t.innerHTML = '📱 Tam ekran için: Safari\'de <b>Paylaş ⬆️</b> → <b>Ana Ekrana Ekle</b>.<br>Sonra oyunu ana ekrandaki simgeden açın. <span style="opacity:.6">(kapat ✕)</span>';
      t.onclick = function () { t.remove(); }; D.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.remove(); }, 12000);
    });
  }
})();

// Pil: oyundan çıkınca / ekran kilitlenince bütün ses motorları (AudioContext) durdurulur.
// Ses motoru açık kalırsa iPhone sayfayı arkada çalışır tutuyor (kilit ekranında çalar kutusu, pil tüketimi).
// Dönüşte ilk dokunuşta oyunların kendi kodu sesi yeniden açar.
(function () {
  var C = window.AudioContext || window.webkitAudioContext; if (!C || !window.Reflect || !Reflect.construct) return;
  var all = [];
  function W() { var c = Reflect.construct(C, arguments, W); all.push(c); return c; }
  W.prototype = C.prototype; try { Object.setPrototypeOf(W, C); } catch (e) {}
  window.AudioContext = W; if (window.webkitAudioContext) window.webkitAudioContext = W;
  window.__acAll = all;
  function inCall() { return !!document.getElementById('cvBar'); }
  function sleepAll() { if (inCall()) return; for (var i = all.length - 1; i >= 0; i--) { var c = all[i]; if (c.state === 'closed') { all.splice(i, 1); continue; } try { if (c.state !== 'suspended') { var p = c.suspend(); if (p && p.catch) p.catch(function () {}); } } catch (e) {} } }
  function wakeAll() { for (var i = 0; i < all.length; i++) { try { if (all[i].state !== 'running' && all[i].state !== 'closed') { var p = all[i].resume(); if (p && p.catch) p.catch(function () {}); } } catch (e) {} } }
  document.addEventListener('visibilitychange', function () { if (document.hidden) sleepAll(); else wakeAll(); }, true);
  ['pointerdown', 'touchend'].forEach(function (ev) { document.addEventListener(ev, wakeAll, true); });
  window.addEventListener('pagehide', sleepAll, true);
  window.addEventListener('blur', function () { setTimeout(function () { if (document.hidden) sleepAll(); }, 300); });
})();

// iPhone sessiz düğmesi açıkken de oyun sesleri (zar, taş, alkış, kahkaha) duyulsun
(function () {
  var D = document, done = false, el = null;
  var SIL = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  function setSession(t) { try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) {} }
  function inCall() { return !!(D.getElementById('cvBar')); }
  function kick() {
    if (!inCall()) { try { if (navigator.audioSession && navigator.audioSession.state && navigator.audioSession.state !== 'active') navigator.audioSession.type = 'auto'; } catch (e) {} setSession('playback'); } /* ses kanalı askıda kaldıysa (başka oyundan dönüş) yeniden etkinleştir */ /* iOS 17+: sessiz düğmeyi dinlemeyen ses kanalı */
    if (done) return; done = true;
    if (navigator.audioSession) return; /* iOS 17+: ses kanalı ayarı yeter; sürekli çalan sessiz ses dosyası gerekmez (pil yemesin) */
    try { el = new Audio(SIL); el.loop = true; el.volume = 0.01; el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', ''); var pr = el.play(); if (pr && pr.catch) pr.catch(function () { done = false; }); } catch (e) { done = false; } /* eski iOS: sessiz bir ses dosyası çalarken web sesleri de sessiz düğmeye takılmaz */
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { D.addEventListener(ev, kick, true); });
  D.addEventListener('visibilitychange', function () {
    if (D.hidden) { /* ekran kilitlenince / uygulamadan çıkınca: sessiz ses tamamen bırakılsın — kilit ekranında
         "Okey — Aile Oyunları" çalar kutusu kalmasın, oyun arkada açık görünmesin (pil). Dönüşte ilk dokunuşta yeniden kurulur. */
      if (!inCall()) { release(); setSession('auto'); }
      return; }
    if (!inCall()) setSession('playback'); /* başka oyundan / ekrandan dönünce ses kanalını hemen geri aç */
    if (el) { try { el.play().catch(function () {}); } catch (e) {} } });
  window.addEventListener('pageshow', function () { if (!inCall()) setSession('playback'); });
  function release() { if (el) { try { el.pause(); el.removeAttribute('src'); el.load(); } catch (e) {} } el = null; done = false;
    try { if (navigator.mediaSession) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) {} }
  window.addEventListener('pagehide', function () { release(); });
  try { /* görüntülü/sesli aramada mikrofon çalışsın */
    var md = navigator.mediaDevices; if (md && md.getUserMedia) { var g = md.getUserMedia.bind(md); md.getUserMedia = function (c) { setSession('play-and-record'); return g(c); }; }
  } catch (e) {}
})();

// Oyun menüleri teması (ana sayfa hariç)
(function () { try { var p = location.pathname; if (p === '/' || p === '') return;
  var st = document.createElement('style'); st.id = 'twTheme'; st.textContent = "\n/* === Ceviz + mavi-mor tema (ana menü hariç bütün oyun menüleri) === */\n:root{--tw-gold:#d9b46a;--tw-head:#fde9aa;--tw-ink:#f3e7d0;--tw-ink2:#d8c7a8;--tw-pri:linear-gradient(135deg,#4f8cff,#7b5cff);--tw-line:rgba(255,255,255,.12)}\n.tw-panel,.modal .sheet,#vLobby .panel,#vJoin .panel,.sheet#sheet,.sheet#invSheet{background-color:#3b2210!important;background-image:repeating-linear-gradient(95deg,rgba(255,255,255,.025) 0 2px,transparent 2px 9px),linear-gradient(#55311a,#2d1909)!important;\n border:3px solid #c9a15a!important;box-shadow:0 0 0 2px #5a3416,0 22px 50px rgba(0,0,0,.65),inset 0 0 40px rgba(0,0,0,.45)!important;color:var(--tw-ink)!important}\n.modal .sheet h2,#vLobby .panel h2,#vJoin .panel h2,.sheet#sheet h3,.sheet#invSheet h3{color:var(--tw-head)!important;text-shadow:0 2px 0 rgba(0,0,0,.45)}\n.modal .sheet .sub,#vLobby .muted,#vJoin .muted,.sheet#sheet .muted,.sheet#invSheet .muted{color:var(--tw-ink2)!important}\n#vLobby .panel h2{color:var(--tw-gold)!important}\n/* tuşlar */\n.modal .mbtn{background:rgba(0,0,0,.28)!important;border:1px solid var(--tw-line)!important;color:var(--tw-ink)!important;box-shadow:0 3px 0 rgba(0,0,0,.35)!important}\n.modal .mbtn small{color:var(--tw-ink2)!important}\n.modal .mbtn.cont,.modal .sheet .ok,.modal .sheet .abtn{background:var(--tw-pri)!important;border-color:transparent!important;color:#fff!important;box-shadow:0 6px 16px rgba(79,140,255,.35)!important;text-shadow:none!important}\n.modal .mbtn.cont small{color:rgba(255,255,255,.85)!important}\n.modal .mback,.mhome{background:rgba(255,255,255,.08)!important;color:#f1e6d2!important;border:1px solid var(--tw-line)!important;box-shadow:none!important}\n.mseg{background:rgba(0,0,0,.35)!important;box-shadow:inset 0 1px 3px rgba(0,0,0,.6)}\n.mseg button{color:#e9dcc6!important}\n.mseg button.on{background:var(--tw-pri)!important;color:#fff!important;box-shadow:0 6px 16px rgba(79,140,255,.35)!important}\n.mstep{color:var(--tw-gold)!important;text-transform:uppercase;letter-spacing:.8px}\n.mstep span{background:var(--tw-gold)!important;color:#3a200a!important}\n.mgrid .mtitle{color:var(--tw-head)!important}\n.mgrid .ib{outline:2px solid #c9a15a;box-shadow:0 6px 14px rgba(0,0,0,.6)!important;border-radius:12px!important}\n.mgrid .ib:active{outline-color:#7b9cff}\n/* tablolar (puan tablosu) */\n.modal .sheet th{color:var(--tw-gold)!important}\n.modal .sheet td,.modal .sheet th{border-bottom-color:rgba(255,255,255,.1)!important;color:var(--tw-ink)}\n.modal .sheet tr.win td{background:rgba(253,233,170,.14)!important;color:#fff!important}\n/* Tavla giriş */\n#vLobby .inp,#vJoin .inp{background:rgba(0,0,0,.3)!important;border:1px solid rgba(255,255,255,.18)!important;color:#fff!important}\n#vLobby .btn,#vJoin .btn,.sheet#sheet .btn,.sheet#invSheet .btn{background:rgba(0,0,0,.28)!important;border:1px solid var(--tw-line)!important;color:var(--tw-ink)!important;box-shadow:0 3px 0 rgba(0,0,0,.35)!important;text-shadow:none!important}\n#vLobby .btn.gold,#vJoin .btn.gold,.sheet#sheet .btn.gold,.sheet#invSheet .btn.gold{background:var(--tw-pri)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 6px 16px rgba(79,140,255,.35)!important}\n#vLobby .seg button{background:rgba(0,0,0,.28)!important;color:var(--tw-ink)!important;border-color:var(--tw-line)!important}\n#vLobby .seg button.on{background:var(--tw-pri)!important;color:#fff!important}\n#vJoin .stone{filter:drop-shadow(0 4px 8px rgba(0,0,0,.4))}\n#vLobby .panel [style*=\"color:#6b3d1c\"],#vLobby .panel b,#vLobby .panel strong{color:var(--tw-head)!important}\n#vLobby .panel a{color:#9fc2ff!important}\n";
  (document.head || document.documentElement).appendChild(st); } catch (e) {} })();

// Beceri puanı yedeği (her oyun ayrı: okey, tavla, …): telefondaki yedek hiçbir zaman küçük değerle ezilmez
window.AO_RANK = (function () {
  var F = ['pts', 'win', 'lose'];
  function get() { try { return JSON.parse(localStorage.getItem('ao_rank') || 'null'); } catch (e) { return null; } }
  function same(a, b) { return String(a || '').toLocaleLowerCase('tr') === String(b || '').toLocaleLowerCase('tr'); }
  function merge(a, b) { /* oyun oyun, her alan için büyük olan */
    if (!a) return b; if (!b) return a; var o = JSON.parse(JSON.stringify(b)); o.g = o.g || {};
    var ga = a.g || {}; Object.keys(ga).forEach(function (g) { var x = ga[g] || {}, y = o.g[g] || (o.g[g] = {}); F.forEach(function (f) { if ((x[f] || 0) > (y[f] || 0)) y[f] = x[f]; }); });
    if (!a.g && (a.pts || 0) > (o.pts || 0)) { o.pts = a.pts; } return o; }
  function save(nm, rec) { if (!nm || !rec) return; var c = get(); var newer = c && c.rec && (+rec.v || 0) > (+c.rec.v || 0); /* yönetici puanı düzelttiyse sunucudaki geçerli */ var m = c && same(c.name, nm) && !newer ? merge(c.rec, rec) : rec; try { localStorage.setItem('ao_rank', JSON.stringify({ name: nm, rec: m })); } catch (e) {} }
  function restore(nm) { var c = get(); if (!c || !c.rec || !same(c.name, nm)) return Promise.resolve(); return fetch('/api/rank/restore', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nm, rec: c.rec }) }).catch(function () {}); }
  /* oyunun içinde o oyunun unvanı ve puanı (ör. "⭐ Kalfa · 160") */
  function chip(game, el) { var nm = ''; try { nm = localStorage.getItem('tb_name') || ''; } catch (e) {} if (!nm || !el) return;
    restore(nm).then(function () { return fetch('/api/rank?game=' + game + '&name=' + encodeURIComponent(nm)); }).then(function (r) { return r.json(); })
      .then(function (r) { if (!r || !r.me) return; if (r.rec) save(nm, r.rec); el.textContent = r.me.icon + ' ' + r.me.name + ' · ' + r.me.pts; el.title = r.me.next ? r.me.nextName + ' için ' + (r.me.next - r.me.pts) + ' puan' : ''; el.style.display = ''; }).catch(function () {}); }
  return { get: get, save: save, restore: restore, chip: chip };
})();
// Yönetici "elini görebilir miyim?" diye sorunca oyuncuya oyundan çıkmadan sorulur; izin verirse üstte küçük bir şerit kalır, istediği an kapatabilir.
window.AO_IZIN = (function () {
  var cur = null, ans = null;
  function css() { if (document.getElementById('aoIzinCss')) return; var s = document.createElement('style'); s.id = 'aoIzinCss';
    s.textContent = '#aoIzinM{position:fixed;inset:0;z-index:99990;background:rgba(5,10,20,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}' +
      '#aoIzinM .b{max-width:340px;width:100%;background:#fffdf8;color:#3b2a1d;border:3px solid #c99a3e;border-radius:18px;padding:16px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.5)}' +
      '#aoIzinM h3{margin:0 0 6px;font-size:19px;color:#7b4421}#aoIzinM p{margin:0 0 12px;font-size:14px;line-height:1.4}' +
      '#aoIzinM button{border:0;border-radius:12px;padding:11px 16px;font-weight:900;font-size:16px;margin:4px;cursor:pointer}#aoIzinM .y{background:#1f9d55;color:#fff}#aoIzinM .n{background:#e9dfcc;color:#5a3a1a}' +
      '#aoIzinP{position:fixed;z-index:99980;left:50%;transform:translateX(-50%);top:calc(4px + var(--sa_top,env(safe-area-inset-top,0px)));background:rgba(200,16,46,.92);color:#fff;font:800 12.5px -apple-system,Segoe UI,Roboto,Arial,sans-serif;border-radius:14px;padding:5px 6px 5px 10px;display:flex;gap:8px;align-items:center;white-space:nowrap}' +
      '#aoIzinP button{border:0;background:#fff;color:#c8102e;border-radius:10px;padding:3px 8px;font-weight:900;cursor:pointer}';
    document.head.appendChild(s); }
  function rm(id) { var e = document.getElementById(id); if (e) e.remove(); }
  // durum: null | 'asked' | 'yes' ; cevap: function('yes'|'no')
  function show(durum, cevap) { ans = cevap; if (durum === cur) return; cur = durum; css(); rm('aoIzinM'); rm('aoIzinP');
    if (durum === 'asked') { var m = document.createElement('div'); m.id = 'aoIzinM';
      m.innerHTML = '<div class="b"><h3>👁 Yönetici elini görmek istiyor</h3><p>İzin verirsen yönetici elindeki kartları/taşları görebilir. Oyundan çıkmana gerek yok, istediğin an izni kapatabilirsin.</p><button class="y">İzin ver</button><button class="n">Verme</button></div>';
      m.querySelector('.y').onclick = function () { rm('aoIzinM'); if (ans) ans('yes'); }; m.querySelector('.n').onclick = function () { rm('aoIzinM'); cur = null; if (ans) ans('no'); };
      document.body.appendChild(m); }
    else if (durum === 'yes') { var p = document.createElement('div'); p.id = 'aoIzinP'; p.innerHTML = '👁 Yönetici elini görebiliyor <button>Kapat</button>';
      p.querySelector('button').onclick = function () { rm('aoIzinP'); cur = null; if (ans) ans('no'); }; document.body.appendChild(p); } }
  return { show: show };
})();
// İsim sahiplenme: bu cihaz bu ismin sahibi mi? Değilse kod ile bağla ya da başka isim seç.
window.AO_ISIM = (function () {
  var LS = { g: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } } };
  var rawSet = null; try { rawSet = Storage.prototype.setItem; } catch (e) {}
  function setRaw(k, v) { try { rawSet.call(localStorage, k, v); } catch (e) {} }
  function ids() { var p = LS.g('ao_pid'); if (!p) { p = Math.random().toString(36).slice(2, 12); setRaw('ao_pid', p); }
    var u = LS.g('ao_uid'); if (!u) { u = Math.random().toString(36).slice(2) + Date.now().toString(36); setRaw('ao_uid', u); } return [p, u]; }
  function api(path, body) { body.ids = ids(); return fetch('/api/isim/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function () { return null; }); }
  var busy = false, lastChecked = '';
  function check(name) { name = String(name || '').trim(); if (!name || name === lastChecked || busy) return; busy = true;
    api('al', { ad: name, uyg: uyg() }).then(function (r) { busy = false; if (!r) return; if (r.ok) { lastChecked = name; rm(); return; } if (r.error === 'alinmis' || r.error === 'aktif') modal(r.ad || name, r.error === 'aktif'); }); }
  /* telefona kurulu uygulamadan mı açıldı (ana ekran simgesi)? */
  function uyg() { try { return navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; } }
  function rm() { var e = document.getElementById('aoIsimM'); if (e) e.remove(); }
  function modal(name, aktifMi) { rm(); var m = document.createElement('div'); m.id = 'aoIsimM';
    m.style.cssText = 'position:fixed;inset:0;z-index:99995;background:rgba(5,10,20,.7);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif';
    var esc = function (s) { return String(s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); };
    m.innerHTML = '<div style="max-width:360px;width:100%;box-sizing:border-box;max-height:calc(100% - 8px);overflow:auto;background:#fffdf8;color:#3b2a1d;border:3px solid #c99a3e;border-radius:18px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.5)">' +
      '<h3 style="margin:0 0 6px;color:#7b4421;font-size:19px;text-align:center">“' + esc(name) + '” ismi ' + (aktifMi ? 'şu anda kullanımda' : 'başka bir oyuncuya ait') + '</h3>' +
      '<p style="margin:0 0 10px;font-size:13.5px;line-height:1.4;text-align:center">' + (aktifMi ? 'Bu isimle şu anda başka biri oyunda. Aynı anda iki kişi aynı isimle oynayamaz.' : 'Bu isim puanı olan bir oyuncuya ait, başkası kullanamaz.') + '</p>' +
      '<div style="background:#f6ecd6;border-radius:12px;padding:10px;margin-bottom:8px"><b>Bu isim senin mi?</b><div style="font-size:12.5px;margin:3px 0 6px">Diğer cihazında ana menüde unvanına dokun, orada 4 haneli kod yazar.</div>' +
      '<div style="display:flex;gap:6px"><input id="aoIsimK" inputmode="numeric" maxlength="4" placeholder="Kod" style="flex:1;min-width:0;width:0;box-sizing:border-box;font-size:18px;padding:8px;border-radius:10px;border:2px solid #d9b56a;text-align:center;letter-spacing:4px"><button id="aoIsimB" style="flex:none;border:0;border-radius:10px;padding:8px 14px;font-weight:900;background:#1f9d55;color:#fff">Bağla</button></div></div>' +
      '<div style="background:#eef6ff;border-radius:12px;padding:10px"><b>Ya da farklı bir isim seç</b><div style="display:flex;gap:6px;margin-top:6px"><input id="aoIsimN" maxlength="20" placeholder="Örn. ' + esc(name) + ' K." style="flex:1;min-width:0;width:0;box-sizing:border-box;font-size:16px;padding:8px;border-radius:10px;border:2px solid #9cc3ea"><button id="aoIsimS" style="flex:none;border:0;border-radius:10px;padding:8px 14px;font-weight:900;background:#2b6cb0;color:#fff">Kaydet</button></div></div>' +
      '<div id="aoIsimG" style="background:#fff;border:1px solid #e2d3b0;border-radius:12px;padding:10px;margin-top:8px"><b>Bu isim senin mi?</b><div style="font-size:12.5px;margin:3px 0 6px">Google hesabınla bağladıysan buradan giriş yap, ismin ve puanın gelsin.</div><div id="aoIsimGB"></div></div>' +
      '<div id="aoIsimKod" style="display:none;background:#eef8ef;border-radius:12px;padding:10px;margin-top:8px;font-size:13.5px;line-height:1.4"></div>' +
      '<div id="aoIsimE" style="color:#c8102e;font-weight:800;font-size:13.5px;text-align:center;margin-top:8px;min-height:18px"></div></div>';
    document.body.appendChild(m);
    /* davet linkiyle gelindiyse: telefonunda uygulama yüklüyse kodla oradan kendi ismiyle katılsın */
    if (window.AO_DAVET) AO_DAVET.linkKodu(function (k) { var e = document.getElementById('aoIsimKod'); if (!k || !e) return; e.innerHTML = '📲 <b>Aile Oyunları telefonunda yüklüyse simgeden aç</b>: davet orada seni bekliyor, kendi isminle masaya oturursun.<div style="margin-top:4px;font-size:12.5px;opacity:.85">Sormazsa ana menüde Davet Et → 🔢 Davet kodum var → <b style="font-size:17px;letter-spacing:2px">' + k + '</b></div>'; e.style.display = 'block';
      /* iPhone: tek dokunuşla uygulamayı aç; uygulama açılınca soru sormadan bu masaya gider */
      var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (ios && !navigator.standalone) { var b = document.createElement('button'); b.textContent = '📲 Bu masayı uygulamada aç'; b.style.cssText = 'display:block;width:100%;margin-top:10px;border:0;border-radius:12px;padding:12px;font-size:16px;font-weight:900;font-family:inherit;background:linear-gradient(180deg,#ff7bb5,#ff4f9a);color:#fff;box-shadow:0 3px 0 #c93a78';
        b.onclick = function () { var yol = location.pathname + location.search + location.hash, git = function () { try { location.href = 'webapp://' + location.host + '/'; } catch (x) {} }; b.textContent = '⏳ Açılıyor…';
          try { fetch('/api/davet/iz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ yol: yol, oto: true }) }).then(git, git); } catch (x) { git(); }
          setTimeout(function () { if (!document.hidden) { b.textContent = 'Telefon izin vermedi: ana ekrandaki Aile Oyunları simgesine dokun'; b.style.fontSize = '13px'; b.style.background = '#e9dfcc'; b.style.color = '#3a2a18'; b.style.boxShadow = 'none'; } }, 1800); };
        e.appendChild(b); } });
    googleButon(document.getElementById('aoIsimGB')); (function () { var g = document.getElementById('aoIsimGB'); setTimeout(function () { if (g && g.style.display === 'none') document.getElementById('aoIsimG').style.display = 'none'; }, 2500); })();
    var err = function (t) { document.getElementById('aoIsimE').textContent = t; };
    document.getElementById('aoIsimB').onclick = function () { var k = document.getElementById('aoIsimK').value.trim(); if (!/^\d{4}$/.test(k)) return err('4 haneli kodu yaz.');
      api('bagla', { ad: name, kod: k }).then(function (r) { if (r && r.ok) { lastChecked = name; rm(); location.reload(); } else err((r && r.error) || 'Bağlantı hatası.'); }); };
    document.getElementById('aoIsimS').onclick = function () { var n = document.getElementById('aoIsimN').value.trim().slice(0, 20); if (!n) return err('Bir isim yaz.');
      api('al', { ad: n, uyg: uyg() }).then(function (r) { if (r && r.ok) { setRaw('tb_name', n); lastChecked = n; rm(); location.reload(); } else err(r && (r.error === 'alinmis' || r.error === 'aktif') ? '“' + n + '” de şu anda başkasında, başka bir isim dene.' : ((r && r.error) || 'Bağlantı hatası.')); }); };
  }
  // isim herhangi bir sayfada değişince kontrol et
  var t = null;
  try { Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === localStorage && k === 'tb_name') { clearTimeout(t); t = setTimeout(function () { check(v); }, 900); } }; } catch (e) {}
  function start() { ids(); check(LS.g('tb_name')); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  /* Google ile giriş: düğme yalnız kişi isterse görünür (kendiliğinden açılan pencere yok) */
  function googleButon(el, bitti, adAl, tek, herZaman) { if (!el) return; fetch('/api/google/ayar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: LS.g('tb_name') || '', ids: ids() }) }).then(function (r) { return r.json(); }).then(function (a) {
      if (!a || !a.id) { el.style.display = 'none'; return; }
      if (a.bagli && !herZaman) { el.innerHTML = '<div style="font-weight:800;color:#2f8f4e">✅ Google hesabınla bağlı. Hangi telefondan girersen gir ismin ve puanın seninle gelir.</div>'; return; }
      var yukle = function (cb) { if (window.google && google.accounts && google.accounts.id) return cb(); var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = cb; s.onerror = function () { el.style.display = 'none'; }; document.head.appendChild(s); };
      yukle(function () { try {
        var kutu = document.createElement('div'); el.innerHTML = ''; el.appendChild(kutu); var msg = document.createElement('div'); msg.className = 'gMsg'; msg.style.cssText = 'font-weight:800;font-size:13px;margin-top:6px;min-height:16px;text-align:center'; el.appendChild(msg);
        var gonder = function (veri, profil) { msg.style.color = '#5a6b7d'; msg.textContent = '⏳ Giriş yapılıyor…';
          if (profil) setRaw('ao_gprofil', JSON.stringify(profil)); /* hesap kartı için yalnız bu telefonda tutulur, sunucuya gönderilmez */
          veri.ad = (adAl && String(adAl() || '').trim()) || LS.g('tb_name') || '';
          api('google', veri).then(function (r) {
            if (r && r.ok) { setRaw('tb_name', r.ad); setRaw('ao_named', '1'); lastChecked = r.ad; rm(); msg.style.color = '#2f8f4e'; msg.textContent = r.geri ? '✅ Hoş geldin ' + r.ad + '! İsmin ve puanın geldi.' : '✅ Google hesabınla bağlandı.'; setTimeout(function () { if (bitti) bitti(r); else location.reload(); }, 900); }
            else { msg.style.color = '#c8102e'; msg.textContent = (r && r.error) || 'Giriş yapılamadı.'; } }); };
        /* Google'ın alttan açılan hesap kartı (telefon izin verirse) */
        google.accounts.id.initialize({ client_id: a.id, auto_select: false, cancel_on_tap_outside: true, context: 'signin', callback: function (c) {
          var pr = null; try { var pl = JSON.parse(decodeURIComponent(escape(atob(String(c.credential).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))); pr = { ad: pl.name || '', ep: pl.email || '', foto: pl.picture || '' }; } catch (e) {}
          gonder({ credential: c && c.credential }, pr); } });
        /* bizim düğmemiz: gri yuvarlak, renkli G simgesi; dokununca Google'ın "Hesap seçin" listesi açılır */
        var b = document.createElement('button'); b.type = 'button';
        b.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:10px;width:100%;max-width:320px;border:0;border-radius:999px;background:#e9eef6;color:#1f1f1f;padding:13px 18px;font:700 16px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 1px 2px rgba(0,0,0,.12);cursor:pointer';
        b.innerHTML = '<svg width="22" height="22" viewBox="0 0 48 48" style="flex:none"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg><span>Google ile devam et</span>'; kutu.appendChild(b);
        var tc = google.accounts.oauth2.initTokenClient({ client_id: a.id, scope: 'openid email profile', prompt: 'select_account', callback: function (t) {
          if (!t || !t.access_token) { msg.style.color = '#c8102e'; msg.textContent = 'Giriş iptal edildi.'; return; }
          fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + t.access_token } }).then(function (r) { return r.json(); }).catch(function () { return null; }).then(function (u) {
            gonder({ access_token: t.access_token }, u ? { ad: u.name || '', ep: u.email || '', foto: u.picture || '' } : null); }); } });
        b.onclick = function () { msg.textContent = ''; try { tc.requestAccessToken(); } catch (e) { msg.style.color = '#c8102e'; msg.textContent = 'Google açılamadı, tekrar dene.'; } };
        if (tek) try { google.accounts.id.prompt(); } catch (e) {}
      } catch (e) { el.style.display = 'none'; } }); }).catch(function () { el.style.display = 'none'; }); }
  function cikisYap() { var n = LS.g('tb_name') || ''; return api('cikis', { ad: n }).then(function (r) { if (r && r.error) return r;
      ['tb_name', 'ao_gprofil', 'ao_named', 'ao_rank'].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} }); try { sessionStorage.removeItem('ao_named'); sessionStorage.removeItem('ao_gsor'); } catch (e) {}
      try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch (e) {} lastChecked = ''; return { ok: true }; }); }
  return { cikis: cikisYap, googleButon: googleButon, bagla: function (kd) { var n = LS.g('tb_name'); return api('bagla', { ad: n, kod: kd }).then(function (r) { if (r && r.ok) lastChecked = n; return r; }); }, check: check, kod: function () { var n = LS.g('tb_name'); if (!n) return Promise.resolve(null); return api('kod', { ad: n }).then(function (r) { try { window.AO_ISIM.korumali = !!(r && r.korumali); } catch (e) {} return r && r.ok ? r.kod : null; }); }, ids: ids };
})();
// Bu oyunlar telefonda yalnız dik oynanır: yan çevrilince ekran dönmez, oyun dik kalır (rot.js yapar; sayfada yoksa eklenir)
(function () { if (window.__rotInit || window !== window.top || !/^\/(iskambil|batak|pisti|yedili|solitaire|akide|blok|tavla)(\/|$)/.test(location.pathname)) return;
  var sc = document.createElement('script'); sc.src = '/rot.js'; (document.head || document.documentElement).appendChild(sc); })();
// Yönetici bu cihazda giriş yaptıysa: oyundayken sol kenarda 🛠️ düğmesi (panel oyunun üstünde açılır, oyun sürer) + yeni olay bildirimleri.
(function () {
  var pw = null; try { pw = localStorage.getItem('ao_admin'); } catch (e) {}
  if (/^\/yonetim/.test(location.pathname) || window !== window.top) return;
  // Yönetici girişi de aynı ekranda: ayrı sayfaya gitmeden şifre sorulur, panel oyunun/menünün üstünde açılır.
  window.AO_ADMIN = { aktif: function () { return !!pw; }, ac: function () { if (pw) open(); else login(); } };
  function login() { if (document.getElementById('aoAdmL')) return; var m = document.createElement('div'); m.id = 'aoAdmL';
    m.style.cssText = 'position:fixed;inset:0;z-index:99996;background:rgba(5,10,20,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif';
    m.innerHTML = '<div style="max-width:330px;width:100%;background:#fffdf8;color:#3b2a1d;border:3px solid #c99a3e;border-radius:18px;padding:16px;text-align:center"><h3 style="margin:0 0 6px;color:#7b4421">🛠️ Yönetici girişi</h3><div style="font-size:13px;margin-bottom:8px">Şifreyi bir kez gir; bu cihaz hatırlanır. Panel bu ekranın üstünde açılır.</div><input id="aoAdmP" type="password" placeholder="Yönetici şifresi" style="width:100%;font-size:17px;padding:10px;border-radius:12px;border:2px solid #d9b56a;box-sizing:border-box"><div id="aoAdmE" style="color:#c8102e;font-weight:800;min-height:18px;margin:6px 0;font-size:13px"></div><button id="aoAdmG" style="border:0;border-radius:12px;padding:11px 18px;font-weight:900;font-size:16px;background:#1f9d55;color:#fff">Giriş</button> <button id="aoAdmX" style="border:0;border-radius:12px;padding:11px 18px;font-weight:900;font-size:16px;background:#e9dfcc;color:#5a3a1a">Vazgeç</button></div>';
    document.body.appendChild(m); var inp = document.getElementById('aoAdmP'); inp.focus();
    document.getElementById('aoAdmX').onclick = function () { m.remove(); };
    var go = function () { var v = inp.value.trim(); if (!v) return; document.getElementById('aoAdmG').disabled = true;
      fetch('/api/yonetim/olay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sifre: v, son: 0 }) }).then(function (r) { return r.json(); }).then(function (r) {
        document.getElementById('aoAdmG').disabled = false;
        if (r && r.ok) { pw = v; try { localStorage.setItem('ao_admin', v); } catch (e) {} m.remove(); son = r.son || 0; first = false; unread = 0; if (!btn) start(); open(); }
        else document.getElementById('aoAdmE').textContent = (r && r.error) || 'Giriş yapılamadı.'; }).catch(function () { document.getElementById('aoAdmG').disabled = false; document.getElementById('aoAdmE').textContent = 'Bağlantı hatası.'; }); };
    document.getElementById('aoAdmG').onclick = go; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); }); }
  if (!pw) return;
  var son = 0, unread = 0, first = true, btn, badge, timer = null, yanlis = 0;
  function css() { var s = document.createElement('style');
    s.textContent = '#aoAdmB{position:fixed;z-index:99970;left:calc(2px + env(safe-area-inset-left,0px));top:22%;width:40px;height:40px;touch-action:none;opacity:.88;border-radius:50%;border:2px solid #f2bf4a;background:rgba(30,20,8,.82);color:#fff;font-size:20px;cursor:pointer;padding:0;box-shadow:0 4px 12px rgba(0,0,0,.4)}' +
      '#aoAdmB i{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;border-radius:9px;background:#c8102e;color:#fff;font:800 11px/18px Arial;font-style:normal;text-align:center;padding:0 4px;display:none}' +
      '#aoAdmT{position:fixed;z-index:99975;left:50%;transform:translateX(-50%);top:calc(48px + var(--sa_top,env(safe-area-inset-top,0px)));display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}' +
      '#aoAdmT div{background:#fff3c9;color:#4f3305;border:2px solid #e2a93b;border-radius:12px;padding:7px 12px;font:700 13px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.3);max-width:88vw;pointer-events:auto;cursor:pointer;transition:opacity .4s}' +
      '#aoAdmO{position:fixed;z-index:99985;right:0;top:0;bottom:0;width:min(430px,44vw);display:flex;flex-direction:column;background:#f4efe6;box-shadow:-8px 0 24px rgba(0,0,0,.35);border-left:3px solid #c99a3e;transition:transform .25s ease;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}' +
      '@media (orientation:portrait){#aoAdmO{left:0;right:0;width:auto;bottom:auto;height:44vh;border-left:0;border-bottom:3px solid #c99a3e;box-shadow:0 8px 24px rgba(0,0,0,.35)}}' +
      '#aoAdmO.full{left:0;right:0;width:auto;height:auto;bottom:0}' +
      '#aoAdmO .hd{display:flex;gap:6px;align-items:center;padding:6px 8px;background:#2e2418;color:#fff;font:800 13px -apple-system,Segoe UI,Roboto,Arial,sans-serif}#aoAdmO .hd span{flex:1}#aoAdmO .hd button{border:0;border-radius:9px;padding:6px 10px;font-weight:900;background:#f2bf4a;color:#4f3305;cursor:pointer}' +
      '#aoAdmO iframe{flex:1;width:100%;border:0;background:#f4efe6}' +
      '#aoAdmDil{position:fixed;z-index:99986;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 10px);min-width:52px;height:15px;padding:0 6px;box-sizing:border-box;border-radius:0 0 10px 10px;background:rgba(242,191,74,.32);border:1px solid rgba(242,191,74,.5);border-top:0;display:none;align-items:center;justify-content:center;gap:6px;touch-action:none;cursor:pointer;font:900 10px -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#fff;box-shadow:0 2px 5px rgba(0,0,0,.15);transition:background .3s}#aoAdmDil::after{content:"";position:absolute;left:-10px;right:-10px;top:-6px;bottom:-14px}' +
      '#aoAdmDil::before{content:"";width:22px;height:3px;border-radius:2px;background:rgba(80,50,5,.4)}#aoAdmDil.yeni{background:rgba(200,16,46,.8);border-color:#ff9a9a}#aoAdmDil.yeni::before{background:rgba(255,255,255,.85)}#aoAdmDil b:empty{display:none}#aoAdmDil.cek{background:rgba(242,191,74,.95);color:#3b2a1d;height:22px;padding:0 10px;font-size:12px}#aoAdmDil.cek::before{display:none}' +
      '@media (orientation:portrait){html.ao-iosapp #aoAdmDil{top:calc(env(safe-area-inset-top,0px) + 56px)}}' +
      '#aoAdmO .hd span small{font-weight:700;font-size:11px;opacity:.7;margin-left:6px;white-space:nowrap}#aoAdmO .hd span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#aoAdmO .tut{display:none}@media (orientation:portrait){#aoAdmO{flex-direction:column-reverse}#aoAdmO .hd{position:relative;padding-top:16px;touch-action:none}#aoAdmO .tut{display:block;position:absolute;left:50%;top:4px;transform:translateX(-50%);width:44px;height:5px;border-radius:3px;background:#f2bf4a;opacity:.8}#aoAdmO .hd span small{font-weight:700;opacity:.7;margin-left:6px}}' +
      '@media (orientation:portrait){html.ao-iosapp #aoAdmO{padding-top:calc(env(safe-area-inset-top,0px) + 56px);height:54vh}html.ao-iosapp #aoAdmO.full{height:auto}html.ao-iosapp #aoAdmTab{top:calc(env(safe-area-inset-top,0px) + 56px)}}' +
      '#aoAdmO.mini{transform:translateX(calc(100% - 0px));pointer-events:none}@media (orientation:portrait){#aoAdmO.mini{transform:translateY(-100%)}}' +
      '#aoAdmTab{position:fixed;z-index:99986;right:0;top:40%;background:#2e2418;color:#fff;border:2px solid #f2bf4a;border-right:0;border-radius:12px 0 0 12px;padding:8px 6px;font:800 12px Arial;cursor:pointer;writing-mode:vertical-rl;display:none}@media (orientation:portrait){#aoAdmTab{top:0;right:auto;left:50%;transform:translateX(-50%);writing-mode:horizontal-tb;border:2px solid #f2bf4a;border-top:0;border-radius:0 0 12px 12px;padding:4px 12px}}';
    document.head.appendChild(s); }
  function setBadge() { badge.textContent = unread > 9 ? '9+' : unread; badge.style.display = unread ? 'block' : 'none'; menuRozet(); if (dil) { dil.classList.toggle('yeni', !!unread); dil.querySelector('b').textContent = unread ? (unread > 9 ? '9+' : unread) : ''; } }
  function lojik(dx, dy) { return { x: dx, y: dy }; } /* Okey'in döndürülmüş ekranında dokunma koordinatları zaten sayfanın yönüne çevrilmiş gelir (rot.js) */
  function yanMi() { var h = document.body; return h.offsetWidth > h.offsetHeight; } /* sayfanın kendi yönü: yan mı dik mi */
  // Yöneticinin ekranında üstte hafif sarı dil: aşağı çekince (ya da dokununca) panel açılır; yeni bildirim gelince kırmızı olur.
  var dil = null;
  function dilGuncelle() { if (!dil) return; var o = document.getElementById('aoAdmO'); dil.style.display = o && !o.classList.contains('mini') ? 'none' : 'flex'; }
  function dilKur() { dil = document.createElement('div'); dil.id = 'aoAdmDil'; dil.title = 'Aşağı çek: yönetici paneli · yana çek: yerini değiştir'; dil.innerHTML = '<b></b>'; document.body.appendChild(dil);
    var y0 = null, x0 = 0, dy = 0, dx = 0, yon = '', L0 = 50;
    function anahtar() { return 'ao_dil_x_' + (yanMi() ? 'yan' : 'dik'); } /* dik ve yan için yer ayrı hatırlanır */
    function yerKoy() { var v = null; try { v = parseFloat(localStorage.getItem(anahtar())); } catch (e) {} dil.style.left = (v >= 8 && v <= 92 ? v : 50) + '%'; }
    yerKoy(); addEventListener('resize', function () { setTimeout(yerKoy, 120); });
    function ac(tam) { var x = document.getElementById('aoAdmO'); if (x && x.classList.contains('mini')) { x.classList.remove('mini'); x.dataset.manual = '1'; unread = 0; setBadge(); dilGuncelle(); } else { open(); x = document.getElementById('aoAdmO'); if (x) x.dataset.manual = '1'; } if (x) x.classList.toggle('full', !!tam); } /* biraz çek: yarım · sonuna kadar çek: tam ekran */
    var TAM = 130; /* dil ile bilerek açılan panel sıra sende olsa da açık kalır */
    /* aşağı çek: panel açılır · sağa-sola çek: dilin yeri değişir · dokun: açılır */
    dil.addEventListener('pointerdown', function (e) { y0 = e.clientY; x0 = e.clientX; dy = 0; dx = 0; yon = ''; L0 = parseFloat(dil.style.left) || 50; dil.style.transition = 'none'; try { dil.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
    dil.addEventListener('pointermove', function (e) { if (y0 === null) return; var v = lojik(e.clientX - x0, e.clientY - y0); dx = v.x; dy = v.y;
      if (!yon && Math.abs(dx) + Math.abs(dy) > 8) yon = Math.abs(dx) > Math.abs(dy) ? 'yan' : 'asagi';
      if (yon === 'asagi') { var d = Math.max(0, Math.min(170, dy)); dil.style.transform = 'translateX(-50%) translateY(' + d + 'px)'; dil.querySelector('b').textContent = d > TAM ? 'tam ekran' : d > 30 ? 'yarım' : ''; dil.classList.toggle('cek', d > 30); }
      else if (yon === 'yan') { var W = document.body.offsetWidth || innerWidth; dil.style.left = Math.max(8, Math.min(92, L0 + dx / W * 100)) + '%'; } });
    function bit() { if (y0 === null) return; y0 = null; dil.style.transition = ''; dil.style.transform = ''; dil.classList.remove('cek'); setBadge();
      if (yon === 'yan') { try { localStorage.setItem(anahtar(), parseFloat(dil.style.left)); } catch (x) {} return; }
      if (yon === 'asagi' && dy > TAM) ac(true); else if (!yon || dy > 30) ac(false); }
    dil.addEventListener('pointerup', bit); dil.addEventListener('pointercancel', function () { y0 = null; dil.style.transition = ''; dil.style.transform = ''; dil.classList.remove('cek'); setBadge(); });
    dilGuncelle(); }
  function toast(t) { var box = document.getElementById('aoAdmT'); if (!box) { box = document.createElement('div'); box.id = 'aoAdmT'; document.documentElement.appendChild(box); }
    var d = document.createElement('div'); d.className = 'zarfM'; d.innerHTML = '<span class="zi">✉️</span><span></span>'; d.lastChild.textContent = t; d.onclick = function () { open('bil'); }; box.appendChild(d); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { d.style.opacity = '0'; setTimeout(function () { d.remove(); }, 450); }, 5000); }
  // Panel yan çekmecede açılır: oyun görünür ve oynanabilir kalır. Sıra sana gelince çekmece küçülür, sıra geçince yeniden büyür (uyarı yok).
  var userClosed = false, miniT = null;
  function open(sek) { menuKapat(); try { if (window.CALL && CALL.panel) CALL.panel(false); } catch (e) {} /* görüşme paneli açıksa kapanır, ikisi üst üste binmez */ if (sek) try { sessionStorage.setItem('yon_sek', sek); } catch (e) {} unread = 0; setBadge(); userClosed = false; var o = document.getElementById('aoAdmO'); if (o) { o.classList.remove('mini'); o.dataset.manual = '1'; dilGuncelle(); if (sek) try { o.querySelector('iframe').contentWindow.location.reload(); } catch (e) {} return; }
    o = document.createElement('div'); o.id = 'aoAdmO'; o.innerHTML = '<div class="hd"><i class="tut"></i><span>🛠️ Yönetici paneli</span><button class="fx" title="Tam ekran / küçük">⤢</button><button class="x">✕ Kapat</button></div><iframe src="/yonetim?embed=1"></iframe>';
    function kapat() { userClosed = true; o.remove(); oyunSigdir(); var t = document.getElementById('aoAdmTab'); if (t) t.style.display = 'none'; clearInterval(miniT); dilGuncelle(); }
    o.querySelector('.x').onclick = kapat;
    (function () { /* başlıktan tutup kaydırınca panel kapanır, oyuna dönülür: dikte yukarı; yanda yukarı ya da sağa */
      var hd = o.querySelector('.hd'), y0 = null, x0 = 0, dy = 0, dx = 0, yon = '';
      var dik = function () { return window.matchMedia && matchMedia('(orientation:portrait)').matches; };
      var ip = o.querySelector('.ip'); if (ip && !dik()) ip.textContent = '↑ ya da → kaydır: kapat';
      hd.style.touchAction = 'none';
      hd.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; y0 = e.clientY; x0 = e.clientX; dy = 0; dx = 0; yon = ''; o.style.transition = 'none'; try { hd.setPointerCapture(e.pointerId); } catch (x) {} });
      hd.addEventListener('pointermove', function (e) { if (y0 === null) return; var v = lojik(e.clientX - x0, e.clientY - y0);
        if (!yon && Math.abs(v.x) + Math.abs(v.y) > 8) yon = (!dik() && v.x > Math.abs(v.y)) ? 'sag' : 'yukari';
        if (yon === 'yukari') { dy = Math.min(0, v.y); o.style.transform = 'translateY(' + dy + 'px)'; }
        else if (yon === 'sag') { dx = Math.max(0, v.x); o.style.transform = 'translateX(' + dx + 'px)'; } });
      function bit() { if (y0 === null) return; y0 = null; o.style.transition = '';
        if (yon === 'yukari' && dy < -50) { o.style.transform = 'translateY(-110%)'; setTimeout(kapat, 220); }
        else if (yon === 'sag' && dx > 60) { o.style.transform = 'translateX(110%)'; setTimeout(kapat, 220); }
        else o.style.transform = ''; }
      hd.addEventListener('pointerup', bit); hd.addEventListener('pointercancel', bit);
    })();
    o.querySelector('.fx').onclick = function () { o.classList.toggle('full'); };
    o.dataset.manual = '1'; /* kendin açtıysan sıra sende olsa da açık kalır; sıra geçip yeniden sana gelince küçülür */
    if (anaMenu()) o.classList.add('full'); else o.classList.add('sag'); /* ana menüde tam ekran; oyunda sağdan açılır, oyun solda sürer */
    o.querySelector('.fx').style.display = 'none';
    document.documentElement.appendChild(o); oyunSigdir();
    var tab = { style: {} }; dilGuncelle(); /* küçülen paneli geri açmak için artık üstteki sarı dil kullanılır */
    clearInterval(miniT); miniT = setInterval(function () { var x = document.getElementById('aoAdmO'); if (!x) return clearInterval(miniT);
      var sira = false; try { sira = !!(window.AO_SIRA && window.AO_SIRA()); } catch (e) {}
      if (sira && !x.dataset.manual) { if (!x.classList.contains('mini')) { x.classList.add('mini'); dilGuncelle(); } }
      else if (!sira) { x.dataset.manual = ''; if (x.classList.contains('mini')) { x.classList.remove('mini'); dilGuncelle(); } } }, 400); }
  function poll() { clearTimeout(timer); if (document.hidden) return;
    fetch('/api/yonetim/olay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sifre: pw, son: son }) }).then(function (r) { return r.json().then(function (j) { j.__s = r.status; return j; }); })
      .then(function (r) { if (r.__s === 403) { yanlis = (yanlis || 0) + 1; if (yanlis >= 3) { try { localStorage.removeItem('ao_admin'); } catch (e) {} if (btn) btn.remove(); return; } } else yanlis = 0; /* yönetici girişi kolay düşmesin: yalnız şifre 3 kez üst üste yanlış çıkarsa (şifre değiştirildiyse) silinir; yayın/yeniden başlama sırasındaki hatalar silmez */
        if (!r.ok) { timer = setTimeout(poll, 15000); return; }
        if (r.ok) { var ev = r.olaylar || []; if (!first) { var ben = ''; try { ben = localStorage.getItem('tb_name') || ''; } catch (x) {} ev = ev.filter(function (e) { return !ben || String(e.metin).replace(/^\S+\s/, '').indexOf(ben + ' ') !== 0; }); /* kendi açtığın masanın haberi sana gösterilmez */ ev.forEach(function (e) { toast(e.metin); }); unread += ev.length; setBadge(); } son = r.son; first = false; btn.title = 'Yönetici paneli · açık masa: ' + r.masa; }
        timer = setTimeout(poll, 8000); }).catch(function () { timer = setTimeout(poll, 15000); }); }
  function drag() { // düğme oyunun bir yerini kapatırsa parmakla sürüklenip başka yere konabilir; yeri hatırlanır
    var pos = null; try { pos = JSON.parse(localStorage.getItem('ao_admbtn') || 'null'); } catch (e) {}
    function place(x, y) { x = Math.max(2, Math.min(innerWidth - 42, x)); y = Math.max(2, Math.min(innerHeight - 42, y)); btn.style.left = x + 'px'; btn.style.top = y + 'px'; btn.style.transform = 'none'; return { x: x / innerWidth, y: y / innerHeight }; }
    if (pos) place(pos.x * innerWidth, pos.y * innerHeight);
    var sx = 0, sy = 0, ox = 0, oy = 0, moved = false, down = false;
    btn.addEventListener('pointerdown', function (e) { down = true; moved = false; sx = e.clientX; sy = e.clientY; var r = btn.getBoundingClientRect(); ox = r.left; oy = r.top; try { btn.setPointerCapture(e.pointerId); } catch (x) {} });
    btn.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return; moved = true; pos = place(ox + dx, oy + dy); e.preventDefault(); });
    btn.addEventListener('pointerup', function () { down = false; if (moved) { try { localStorage.setItem('ao_admbtn', JSON.stringify(pos)); } catch (x) {} } });
    btn.addEventListener('click', function (e) { if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; } }, true);
    addEventListener('resize', function () { if (pos) place(pos.x * innerWidth, pos.y * innerHeight); }); }
  /* 🛠️ düğmesi ve üstteki dil artık görünmez: yönetim paneli ana menüde kendi harfine (yuvarlak simge) 1,5 sn basılı tutunca açılır */
  function gizliGiris() { var st = document.createElement('style'); st.textContent = '#aoAdmB,#aoAdmDil{display:none!important}#avatar.aoYeni{box-shadow:0 0 0 3px #e2463a,0 0 12px #e2463a}'; document.head.appendChild(st);
    return; /* panel artık ☰ Menü düğmesinden açılır */
    var av = document.getElementById('avatar'); if (!av) return; var t = null, bas = function (e) { clearTimeout(t); t = setTimeout(function () { t = null; try { navigator.vibrate && navigator.vibrate(30); } catch (x) {} open(); }, 1500); }, birak = function () { clearTimeout(t); t = null; };
    av.addEventListener('pointerdown', bas); ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { av.addEventListener(ev, birak); }); av.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    av.style.webkitUserSelect = 'none'; av.style.webkitTouchCallout = 'none';
    try { new MutationObserver(function () { av.classList.toggle('aoYeni', !!(badge && badge.textContent && badge.textContent !== '0' && getComputedStyle(badge).display !== 'none')); }).observe(badge, { childList: true, characterData: true, subtree: true, attributes: true }); } catch (x) {} }
  window.AO_YON = { ac: function () { open(); } };
  /* ☰ Menü düğmesi (yalnız yönetici cihazında): sağ kenarda; yeni bildirim gelince üstünde ✉️ sayısı çıkar ve düğme kırmızı yanıp söner.
     Dokununca menü açılır: Yönetici paneli · Bildirimler. Düğme yukarı-aşağı sürüklenip başka yere konabilir (yeri hatırlanır). */
  var menu = null, menuK = null;
  function anaMenu() { return location.pathname === '/' || location.pathname === ''; }
  /* oyunda panel sağdan açıkken oyunun tamamı soldaki boş alana sığacak şekilde küçülür; oyun oynanmaya devam eder. Panel kapanınca ya da kenara kayınca eski boyuna döner */
  var sigT = null;
  function oyunSigdir() { var o = document.getElementById('aoAdmO'), ac = !!(o && o.classList.contains('sag') && !o.classList.contains('mini')), H = document.documentElement, B = document.body;
    /* dik telefonda panel alttan yarım ekran açılır, oyun üst yarıya ortalanıp sığar; yatayda panel sağdan dar açılır, oyun sola sığar */
    var vw = H.clientWidth, vh = H.clientHeight, dik = vh > vw; if (o) o.classList.toggle('alt', ac && dik);
    if (!ac || H.classList.contains('frot')) { if (H.classList.contains('aoSig')) { H.classList.remove('aoSig'); SIG = 1; OX = 0; B.style.transform = ''; B.style.width = ''; B.style.height = ''; try { dispatchEvent(new Event('resize')); } catch (e) {} } return; }
    var pr = gbr.call(o), k = dik ? Math.max(.3, (vh - pr.height) / vh) : Math.max(.3, (vw - pr.width) / vw);
    SIG = +k.toFixed(3); OX = dik ? Math.round((vw - vw * SIG) / 2) : 0; H.classList.add('aoSig'); B.style.width = innerWidth + 'px'; B.style.height = innerHeight + 'px'; B.style.transform = 'translateX(' + OX + 'px) scale(' + SIG + ')'; }
  /* küçültülmüş oyunda dokunma yerleri oyunun kendi ölçüsüne çevrilir: hem dokunma koordinatları hem öğe konumları küçültmeden önceki ölçüde verilir, oyunlar fark etmez */
  var SIG = 1, OX = 0, gbr = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () { var r = gbr.call(this); if (SIG === 1 || !document.body || !document.body.contains(this)) return r; var k = SIG, x = (r.x - OX) / k; try { return new DOMRect(x, r.y / k, r.width / k, r.height / k); } catch (e) { return { x: x, y: r.y / k, left: x, top: r.top / k, right: x + r.width / k, bottom: r.bottom / k, width: r.width / k, height: r.height / k }; } };
  ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'mousedown', 'mousemove', 'mouseup', 'dblclick', 'contextmenu'].forEach(function (t) { addEventListener(t, function (e) { if (SIG === 1 || !document.body.contains(e.target)) return; var k = SIG;
    try { var cx = (e.clientX - OX) / k, cy = e.clientY / k; Object.defineProperties(e, { clientX: { value: cx }, clientY: { value: cy }, x: { value: cx }, y: { value: cy }, pageX: { value: cx }, pageY: { value: cy }, offsetX: { value: e.offsetX }, offsetY: { value: e.offsetY } }); } catch (x) {} }, true); });
  setInterval(function () { var o = document.getElementById('aoAdmO'); var ac = !!(o && o.classList.contains('sag') && !o.classList.contains('mini')); if (ac !== document.documentElement.classList.contains('aoSig')) oyunSigdir(); }, 500); /* sıra gelince panel kayar, oyun büyür */
  addEventListener('resize', function () { clearTimeout(sigT); sigT = setTimeout(function () { if (document.documentElement.classList.contains('aoSig')) oyunSigdir(); }, 150); });
  function menuRozet() { if (!menu) return; var z = menu.querySelector('.zarf'); z.style.display = unread ? 'flex' : 'none'; z.lastChild.textContent = unread > 9 ? '9+' : unread; menu.classList.toggle('yeni', !!unread);
    if (menuK) { var b = menuK.querySelector('.bs'); if (b) b.textContent = unread ? unread : ''; } }
  function menuKapat() { if (menuK) { menuK.remove(); menuK = null; } if (menu) menu.classList.remove('ac'); }
  function menuAc() { if (menuK) return menuKapat(); menuK = document.createElement('div'); menuK.id = 'aoMenuK';
    menu.classList.add('ac'); menuK.innerHTML = '<button class="i" data-k="ana">🛠️ <span>Yönetim paneli</span></button><button class="i" data-k="bil">📩 <span>Mesajlar</span><b class="bs"></b></button><button class="i" data-k="hata">🐞 <span>Hatalar</span></button><button class="i kp" data-k="x">✕ <span>Kapat</span></button>';
    var r = menu.getBoundingClientRect(); menuK.style.top = Math.max(8, Math.min(innerHeight - 230, r.top)) + 'px';
    menuK.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; var k = b.dataset.k; if (k === 'x') return menuKapat(); open(k); };
    document.documentElement.appendChild(menuK); menuRozet(); setTimeout(function () { document.addEventListener('pointerdown', function d(e) { if (menuK && !menuK.contains(e.target) && !menu.contains(e.target)) { menuKapat(); } if (!menuK) document.removeEventListener('pointerdown', d); }); }, 0); }
  function menuKur() { var st = document.createElement('style');
    st.textContent = '#aoMenu{position:fixed;z-index:99972;right:0;top:30%;width:30px;height:58px;border-radius:14px 0 0 14px;border:1px solid rgba(255,214,120,.45);border-right:0;background:rgba(14,14,24,.6);-webkit-backdrop-filter:blur(12px) saturate(1.4);backdrop-filter:blur(12px) saturate(1.4);color:#ffe3a0;display:flex;align-items:center;justify-content:center;padding:0 0 0 2px;box-shadow:-3px 4px 16px rgba(0,0,0,.35),inset 1px 1px 0 rgba(255,255,255,.08);touch-action:none;cursor:pointer;opacity:.82;transition:opacity .2s,width .2s,background .2s}' +
      '#aoMenu:active,#aoMenu.ac{opacity:1;width:36px;background:rgba(14,14,24,.82)}#aoMenu svg{width:18px;height:18px;display:block}' +
      '#aoMenu.yeni{opacity:1}#aoMenu.yeni::before{content:"";position:absolute;left:-4px;top:-4px;width:10px;height:10px;border-radius:50%;background:#ef4444;box-shadow:0 0 0 0 rgba(239,68,68,.6);animation:aoNab 1.6s ease-out infinite}@keyframes aoNab{to{box-shadow:0 0 0 9px rgba(239,68,68,0)}}' +
      '#aoMenu .zarf{position:absolute;top:-9px;left:-12px;display:none;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#ef4444;color:#fff;font:700 11px/20px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.35)}#aoMenu .zarf i{display:none}' +
      '#aoMenuK{position:fixed;z-index:99973;right:calc(42px + env(safe-area-inset-right,0px));width:220px;padding:6px;background:rgba(255,255,255,.97);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid #e5e7eb;border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.35);overflow:hidden;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;animation:aoMk .16s ease-out}@keyframes aoMk{from{opacity:0;transform:translateX(8px) scale(.97)}}' +
      '#aoMenuK .i{display:flex;align-items:center;gap:12px;width:100%;border:0;border-radius:10px;background:none;padding:11px 10px;font-size:15px;font-weight:600;color:#111827;text-align:left;cursor:pointer}#aoMenuK .i:active{background:#f3f4f6}#aoMenuK .i span{flex:1}#aoMenuK .kp{color:#6b7280;font-weight:500;border-top:1px solid #f0f1f3;border-radius:0 0 10px 10px;margin-top:4px}' +
      '#aoMenuK .bs{background:#ef4444;color:#fff;border-radius:10px;padding:0 7px;font-size:12px;line-height:20px;font-weight:700}#aoMenuK .bs:empty{display:none}' +
      '#aoAdmT .zarfM{display:flex;gap:8px;align-items:center;background:#fffdf8;border:2px solid #c99a3e}#aoAdmT .zarfM .zi{font-size:20px}' +
      '#aoAdmO.sag{left:auto!important;right:0!important;top:0!important;bottom:0!important;height:auto!important;width:min(430px,78vw)!important;border-bottom:0!important;border-left:3px solid #c99a3e!important;box-shadow:-8px 0 24px rgba(0,0,0,.35)!important;flex-direction:column!important}' +
      'html.aoSig{background:#1d160d;overflow:hidden}html.aoSig body{transform-origin:0 0;overflow:hidden;position:relative}' +
      '#aoAdmO.sag{width:min(360px,36vw)!important}#aoAdmO.sag.mini{transform:translateX(100%)!important}' +
      '#aoAdmO.sag.alt{top:auto!important;left:0!important;width:auto!important;height:52%!important;border-left:0!important;border-top:3px solid #c99a3e!important;border-radius:16px 16px 0 0!important;box-shadow:0 -8px 24px rgba(0,0,0,.35)!important}#aoAdmO.sag.alt.mini{transform:translateY(100%)!important}html.ao-iosapp #aoAdmO.sag.alt{padding-top:8px!important;padding-bottom:env(safe-area-inset-bottom,0px)!important}'+
      '#aoAdmO.sag .hd{padding-top:6px!important}' +
      'html.ao-iosapp #aoAdmO.sag{padding-top:calc(env(safe-area-inset-top,0px) + 8px)!important}';
    document.head.appendChild(st);
    menu = document.createElement('button'); menu.id = 'aoMenu'; menu.setAttribute('aria-label', 'Menü'); menu.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg><span class="zarf"><i>✉️</i><b></b></span>'; document.documentElement.appendChild(menu);
    var key = 'ao_menu_y', y = null; try { y = parseFloat(localStorage.getItem(key)); } catch (e) {} if (y >= 6 && y <= 90) menu.style.top = y + '%';
    var y0 = null, t0 = 0, moved = false;
    menu.addEventListener('pointerdown', function (e) { y0 = e.clientY; t0 = menu.getBoundingClientRect().top; moved = false; try { menu.setPointerCapture(e.pointerId); } catch (x) {} });
    menu.addEventListener('pointermove', function (e) { if (y0 === null) return; var dy = e.clientY - y0; if (!moved && Math.abs(dy) < 8) return; moved = true; menuKapat(); var p = Math.max(6, Math.min(90, (t0 + dy) / innerHeight * 100)); menu.style.top = p + '%'; });
    menu.addEventListener('pointerup', function () { if (y0 === null) return; y0 = null; if (moved) { try { localStorage.setItem(key, parseFloat(menu.style.top)); } catch (x) {} return; } if (anaMenu()) open(); else menuAc(); });
    menu.addEventListener('pointercancel', function () { y0 = null; });
    menuRozet(); }
  function start() { css(); menuKur(); btn = document.createElement('button'); btn.id = 'aoAdmB'; btn.textContent = '🛠️'; btn.title = 'Yönetici paneli (sürükleyerek yerini değiştirebilirsin)'; badge = document.createElement('i'); btn.appendChild(badge); btn.onclick = open; document.body.appendChild(btn); drag(); poll(); gizliGiris();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); else clearTimeout(timer); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
// Oyuncu → Yönetici: 📩 Bildir (İstek / Şikâyet / Sorun), yöneticinin cevapları, duyurular ve engel ekranı. 30 sn'de bir sessizce sorar (ekran açıkken).
(function () {
  if (/^\/yonetim/.test(location.pathname) || window !== window.top) return;
  var LS = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  var isAdmin = !!LS('ao_admin');
  var ids = function () { try { return window.AO_ISIM ? AO_ISIM.ids() : [LS('ao_pid'), LS('ao_uid')]; } catch (e) { return []; } };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); };
  var post = function (p, b) { b.ad = LS('tb_name') || ''; b.ids = ids(); return fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).catch(function () { return { error: 'Bağlantı sorunu, tekrar dene.' }; }); };
  var unread = 0, btn, badge, timer = null;
  function css() { var s = document.createElement('style');
    s.textContent = '#aoBdB{position:fixed;z-index:99960;right:calc(2px + env(safe-area-inset-right,0px));top:24%;width:38px;height:38px;border-radius:50%;border:2px solid #fff;background:rgba(43,108,176,.88);color:#fff;font-size:18px;cursor:pointer;padding:0;touch-action:none;box-shadow:0 4px 12px rgba(0,0,0,.35)}' +
      '#aoBdB i{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;border-radius:9px;background:#c8102e;color:#fff;font:800 11px/18px Arial;font-style:normal;text-align:center;padding:0 4px;display:none}' +
      '#aoBdM{position:fixed;inset:0;z-index:99992;background:rgba(5,10,20,.55);display:flex;align-items:center;justify-content:center;padding:12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}' +
      '#aoBdM .b{width:100%;max-width:400px;max-height:92vh;overflow:auto;background:#fffdf8;color:#3b2a1d;border:3px solid #c99a3e;border-radius:18px;padding:14px}' +
      '#aoBdM h3{margin:0 0 8px;color:#7b4421;font-size:19px;text-align:center}#aoBdM .t{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:8px}' +
      '#aoBdM .t button{border:2px solid #e2d3b4;background:#fbf6ec;border-radius:12px;padding:9px 4px;font-weight:900;font-size:14px;cursor:pointer;color:#3b2a1d}#aoBdM .t button.on{border-color:#2b6cb0;background:#e6f0fb}' +
      '#aoBdM .t button.on.s{border-color:#c8102e;background:#fde8eb}#aoBdM textarea{width:100%;box-sizing:border-box;min-height:80px;font-size:15px;padding:8px;border-radius:10px;border:2px solid #d9b56a;font-family:inherit}' +
      '#aoBdM .who{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}#aoBdM .who button{border:2px solid #e2d3b4;background:#fff;border-radius:20px;padding:6px 11px;font-weight:800;cursor:pointer}#aoBdM .who button.on{border-color:#c8102e;background:#fde8eb;color:#a10d25}' +
      '#aoBdM .go{width:100%;border:0;border-radius:12px;padding:12px;font-weight:900;font-size:16px;background:#2b6cb0;color:#fff;margin-top:8px;cursor:pointer}#aoBdM .cl{width:100%;border:0;border-radius:12px;padding:10px;font-weight:800;background:#e9dfcc;color:#5a3a1a;margin-top:6px;cursor:pointer}' +
      '#aoBdM .ms{border-top:1px dashed #e2d3b4;margin-top:10px;padding-top:8px;font-size:13px}#aoBdM .m{background:#fbf6ec;border-radius:10px;padding:7px 9px;margin-top:6px}#aoBdM .m .c{background:#e6f6ec;border-radius:8px;padding:6px 8px;margin-top:5px;color:#13582f;font-weight:700}' +
      '#aoBdE{color:#c8102e;font-weight:800;min-height:16px;font-size:13px;margin-top:6px;text-align:center}' +
      '#aoDuy{position:fixed;z-index:99950;left:50%;transform:translateX(-50%);top:calc(4px + env(safe-area-inset-top,0px));max-width:94vw;background:#2b6cb0;color:#fff;border-radius:14px;padding:7px 8px 7px 12px;font:800 13.5px -apple-system,Segoe UI,Roboto,Arial,sans-serif;display:flex;gap:8px;align-items:center;box-shadow:0 6px 18px rgba(0,0,0,.35)}#aoDuy.bk{background:#d97706}#aoDuy button{border:0;background:rgba(255,255,255,.25);color:#fff;border-radius:9px;padding:3px 8px;font-weight:900;cursor:pointer}' +
      '#aoCvT{position:fixed;z-index:99955;left:50%;transform:translateX(-50%);bottom:calc(14px + env(safe-area-inset-bottom,0px));max-width:92vw;background:#13582f;color:#fff;border-radius:14px;padding:10px 14px;font:700 14px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.4);cursor:pointer}' +
      '#aoEngel{position:fixed;inset:0;z-index:99999;background:#1b1410;color:#fff;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;font:700 17px -apple-system,Segoe UI,Roboto,Arial,sans-serif;line-height:1.5}';
    document.head.appendChild(s); }
  var TUR = { istek: '🙋 İstek', sikayet: '🚩 Şikâyet', sorun: '🐞 Sorun bildir' }, DUR = { yeni: '⏳ Gönderildi', okundu: '👀 Okundu', cevap: '✅ Cevaplandı' };
  /* ekran görüntüsü: sayfadaki en büyük çizim alanından (3D masa, Candy tahtası) küçük bir JPEG; 3D ekranda çizim karesi içinde alınır */
  function ekranAl() { return new Promise(function (bitir) {
    var cv = null, en = 0; [].slice.call(document.querySelectorAll('canvas')).forEach(function (c) { var r = c.getBoundingClientRect(), a = r.width * r.height; if (a > en && r.width > 80 && c.width > 0) { en = a; cv = c; } });
    if (!cv) return bitir(''); var dene = 0;
    function al() { try {
      var W = 520, H = Math.round(W * cv.height / cv.width); if (H > 520) { H = 520; W = Math.round(H * cv.width / cv.height); }
      var k = document.createElement('canvas'); k.width = W; k.height = H; var x = k.getContext('2d'); x.fillStyle = '#222'; x.fillRect(0, 0, W, H); x.drawImage(cv, 0, 0, W, H);
      var d = x.getImageData(0, 0, W, H).data, dolu = 0; for (var i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 120 && !(d[i] === 34 && d[i + 1] === 34)) dolu++;
      if (dolu < 20 && ++dene < 6) return requestAnimationFrame(al); /* 3D ekran boş geldiyse bir sonraki karede yeniden dene */
      var u = k.toDataURL('image/jpeg', 0.6); bitir(u.length < 95000 ? u : k.toDataURL('image/jpeg', 0.4));
    } catch (e) { bitir(''); } }
    requestAnimationFrame(al); setTimeout(function () { bitir(''); }, 3000); }); }
  function form(tur0, kisi0) { if (document.getElementById('aoBdM')) return; unread = 0; setBadge();
    var resimP = ekranAl(), resim = '', ekle = true; resimP.then(function (u) { resim = u || ''; var im = document.getElementById('aoBdR'); if (im) { if (resim) { im.src = resim; im.parentNode.style.display = 'flex'; } } });
    var durum = ''; try { durum = window.AO_DURUM ? String(window.AO_DURUM() || '') : ''; } catch (e) {}
    var masa = {}; try { masa = (window.AO_MASA && window.AO_MASA()) || {}; } catch (e) {} var kisiler = masa.kisiler || [];
    var m = document.createElement('div'); m.id = 'aoBdM'; var tur = tur0 || 'istek', kim = kisi0 || '';
    function render() {
      var h = '<div class="b"><h3>📩 Yöneticiye Bildir</h3><div class="t">' + ['istek', 'sikayet', 'sorun'].map(function (k) { return '<button data-t="' + k + '" class="' + (k === tur ? 'on' : '') + (k === 'sikayet' ? ' s' : '') + '">' + TUR[k] + '</button>'; }).join('') + '</div>';
      if (tur === 'sikayet') { h += '<div style="font-weight:800;font-size:14px">Kimi şikâyet ediyorsun?</div><div class="who">' + kisiler.map(function (n) { return '<button data-k="' + esc(n) + '" class="' + (n === kim ? 'on' : '') + '">' + esc(n) + '</button>'; }).join('') + '</div>' +
          '<input id="aoBdK" placeholder="' + (kisiler.length ? 'Listede yoksa adını yaz' : 'Kişinin adını yaz') + '" value="' + (kisiler.indexOf(kim) < 0 ? esc(kim) : '') + '" style="width:100%;box-sizing:border-box;font-size:15px;padding:8px;border-radius:10px;border:2px solid #d9b56a;margin-bottom:6px">'; }
      h += '<textarea id="aoBdT" maxlength="500" placeholder="' + (tur === 'sikayet' ? 'Ne oldu? (rahatsız etme, hakaret, sarkıntılık…)' : tur === 'sorun' ? 'Oyunda ne ters gitti?' : 'İsteğini yaz') + '"></textarea>' + ejBar('#aoBdT') +
        '<div style="font-size:12px;color:#7d6655;margin-top:4px">' + esc(masa.oyun || 'Ana menü') + ' · saat ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) + ' bilgisi kendiliğinden eklenir. Sadece yönetici görür.</div>' +
        '<label style="display:' + (resim ? 'flex' : 'none') + ';align-items:center;gap:8px;margin-top:6px;font-size:13px;font-weight:700;color:#5a4636"><input type="checkbox" id="aoBdC"' + (ekle ? ' checked' : '') + ' style="width:18px;height:18px"><img id="aoBdR" src="' + resim + '" style="height:44px;border-radius:6px;border:1px solid #d9b56a">📷 Oyun ekranı eklensin</label>' +
        '<div id="aoBdE"></div><button class="go">Gönder</button><button class="cl">Kapat</button><div class="ms" id="aoBdL">Mesajların yükleniyor…</div></div>';
      var keep = (m.querySelector('#aoBdT') || {}).value || ''; var ck0 = m.querySelector('#aoBdC'); if (ck0) ekle = ck0.checked; m.innerHTML = h; m.querySelector('#aoBdT').value = keep;
      var ck = m.querySelector('#aoBdC'); if (ck) ck.onchange = function () { ekle = ck.checked; };
      [].slice.call(m.querySelectorAll('[data-t]')).forEach(function (x) { x.onclick = function () { tur = x.dataset.t; render(); }; });
      [].slice.call(m.querySelectorAll('[data-k]')).forEach(function (x) { x.onclick = function () { kim = x.dataset.k; render(); }; });
      m.querySelector('.cl').onclick = function () { m.remove(); };
      m.querySelector('.go').onclick = function () { var g = this; var kk = tur === 'sikayet' ? ((document.getElementById('aoBdK') || {}).value || '').trim() || kim : '';
        g.disabled = true; post('/api/bildir', { tur: tur, hakkinda: kk, metin: document.getElementById('aoBdT').value, oyun: masa.oyun || 'Ana menü', masa: masa.masa || '', resim: ekle && resim ? resim : '', durum: durum }).then(function (r) { g.disabled = false;
          if (r && r.ok) { document.getElementById('aoBdT').value = ''; var e = document.getElementById('aoBdE'); e.style.color = '#13733d'; e.textContent = '✅ Gönderildi. Yönetici görünce cevap burada ve ekranında çıkar.'; liste(); }
          else { var e2 = document.getElementById('aoBdE'); e2.style.color = '#c8102e'; e2.textContent = (r && r.error) || 'Gönderilemedi.'; } }); };
      ejBagla(m); liste(); }
    function liste() { post('/api/mesajlarim', {}).then(function (r) { var el = document.getElementById('aoBdL'); if (!el) return; var L = (r && r.liste) || [];
      el.innerHTML = '<b>Mesajların</b>' + (L.length ? '' : '<div style="color:#7d6655;margin-top:4px">Henüz mesaj yok.</div>') + L.map(function (x) {
        return '<div class="m"><div><b>' + (x.tur === 'yonetici' ? '🛠️ Yöneticiden' : TUR[x.tur]) + '</b>' + (x.hakkinda ? ' · ' + esc(x.hakkinda) : '') + ' <span style="float:right;color:#7d6655">' + (x.tur === 'yonetici' ? '' : DUR[x.durum]) + '</span></div>' + (x.metin ? '<div>' + esc(x.metin) + '</div>' : '') + ((x.kon && x.kon.length) ? x.kon.map(function (k) { return k.k === 'y' ? '<div class="c">💬 Yönetici: ' + esc(k.metin) + '</div>' : '<div class="c" style="background:#fff3d6">🗨️ Sen: ' + esc(k.metin) + '</div>'; }).join('') : (x.cevap ? '<div class="c">💬 ' + esc(x.cevap) + '</div>' : ''))
          + (x.cevap ? ejBar('#aoCv' + x.id) + '<div style="display:flex;gap:6px"><input id="aoCv' + x.id + '" data-cid="' + x.id + '" maxlength="300" placeholder="Yöneticiye cevap yaz…" style="flex:1;min-width:0;width:0;box-sizing:border-box;font-size:15px;padding:7px;border-radius:9px;border:2px solid #d9b56a"><button data-cg="' + x.id + '" style="flex:none;border:0;border-radius:9px;padding:7px 12px;font-weight:900;background:#1f9d55;color:#fff">Gönder</button></div>' : '') + '</div>'; }).join('');
        ejBagla(el);
        [].slice.call(el.querySelectorAll('[data-cg]')).forEach(function (g) { g.onclick = function () { var i = el.querySelector('[data-cid="' + g.dataset.cg + '"]'), t = (i.value || '').trim(); if (!t) return; g.disabled = true;
          post('/api/bildir/cevap', { id: +g.dataset.cg, metin: t }).then(function (r) { g.disabled = false; if (r && r.ok) liste(); else { i.value = t; var e3 = document.getElementById('aoBdE'); if (e3) { e3.style.color = '#c8102e'; e3.textContent = (r && r.error) || 'Gönderilemedi.'; } } }); }; }); }); }
    render(); m.onclick = function (e) { if (e.target === m) m.remove(); }; document.body.appendChild(m); }
  function setBadge() { if (!badge) return; badge.textContent = unread; badge.style.display = unread ? 'block' : 'none'; }
  function duyuru(d) { var el = document.getElementById('aoDuy'); if (!d || LS('ao_duy_kapat') === String(d.id)) { if (el) el.remove(); return; }
    if (el && el.dataset.id === String(d.id)) return; if (el) el.remove(); el = document.createElement('div'); el.id = 'aoDuy'; el.dataset.id = d.id; if (d.bakim) el.className = 'bk';
    el.innerHTML = '<span>' + (d.bakim ? '🛠️ ' : '📢 ') + esc(d.metin) + '</span><button>✕</button>'; el.querySelector('button').onclick = function () { LS('ao_duy_kapat', String(d.id)); el.remove(); }; document.body.appendChild(el); }
  var EJ = ['👍', '😊', '😂', '❤️', '🙏', '👋', '🎉', '👏', '😉', '😮', '😢', '🔥'];
  function ejBar(sec) { return '<div class="ej" data-ej="' + sec + '" style="display:flex;flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none;gap:4px;margin:6px 0 4px;padding-bottom:2px">' + EJ.map(function (e) { return '<button type="button" style="border:0;background:#f3ead8;border-radius:8px;font-size:19px;line-height:1;padding:5px 6px;cursor:pointer;flex:none">' + e + '</button>'; }).join('') + '</div>'; }
  function ejBagla(kok) { [].slice.call(kok.querySelectorAll('[data-ej]')).forEach(function (bar) { var hedef = kok.querySelector(bar.dataset.ej); if (!hedef) return;
    [].slice.call(bar.querySelectorAll('button')).forEach(function (b) { b.onmousedown = function (e) { e.preventDefault(); }; b.onclick = function () { var v = hedef.value, a = hedef.selectionStart == null ? v.length : hedef.selectionStart, z = hedef.selectionEnd == null ? v.length : hedef.selectionEnd;
      var yeni = v.slice(0, a) + b.textContent + v.slice(z); if (yeni.length > (+hedef.maxLength > 0 ? +hedef.maxLength : 500)) return; hedef.value = yeni; var p = a + b.textContent.length; try { hedef.setSelectionRange(p, p); } catch (x) {} }; }); }); }
  function cevapGoster(c) { var t = document.getElementById('aoCvT'); if (t) t.remove(); t = document.createElement('div'); t.id = 'aoCvT'; t.textContent = '💬 Yönetici: ' + c.cevap; t.onclick = function () { t.remove(); form(); }; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.remove(); }, 9000); }
  function engel(msg) { if (document.getElementById('aoEngel')) return; var e = document.createElement('div'); e.id = 'aoEngel'; e.innerHTML = '<div>⛔<br>' + esc(msg) + '</div>'; document.body.appendChild(e); }
  /* yönetici hediyesi: oyun window.AO_HEDIYE = { oyun: 'kizak', ver: function (h) { ...; return true; } } tanımlar; oyun sırasında beklenir */
  var sonHed = [];
  function hedTara() { var H = window.AO_HEDIYE; if (!H || !sonHed.length) return; if (window.AO_OYUNDA && AO_OYUNDA()) return;
    sonHed.forEach(function (h) { if (LS('ao_hed_' + h.id) || h.oyunlar.indexOf(H.oyun) < 0) return; var ne = H.ver(h); if (!ne) return; LS('ao_hed_' + h.id, '1'); hedGoster(h, ne); }); }
  window.AO_HED_TARA = hedTara;
  /* kişiye özel hediye geldi ama hediyenin oyunu açık değil: bir kez haber ver, dokununca oyuna götür */
  function hedHaber() { if (window.AO_HEDIYE) return; sonHed.forEach(function (h) { if (!h.kisi || LS('ao_hed_' + h.id) || LS('ao_hedb_' + h.id)) return; LS('ao_hedb_' + h.id, '1');
    var git = h.oyunlar[0] === 'akide' ? '/akide' : '/kizak', ad = h.oyunlar.length > 1 ? 'Pars Kızakta ve Candy Burst' : h.oyunlar[0] === 'akide' ? 'Candy Burst' : 'Pars Kızakta';
    var t = document.getElementById('aoCvT'); if (t) t.remove(); t = document.createElement('div'); t.id = 'aoCvT'; t.textContent = '🎁 Yönetici sana hediye gönderdi! ' + ad + '\'yı aç, hediyeni al.'; t.onclick = function () { location.href = git; }; document.body.appendChild(t); setTimeout(function () { if (t.parentNode) t.remove(); }, 12000); }); }
  function hedGoster(h, ne) { var m = document.createElement('div'); m.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(10,24,48,.55);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,Segoe UI,Roboto,Arial';
    m.innerHTML = '<div style="background:linear-gradient(180deg,#fffaf0,#fff);border-radius:24px;max-width:360px;width:100%;padding:18px 18px 14px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.35);border:3px solid #ffd36a"><div style="font-size:52px;line-height:1;animation:aoHz 1s ease-in-out infinite alternate">🎁</div><div style="font-weight:900;font-size:19px;color:#a05a00;margin:6px 0 2px">' + (h.kisi ? 'Yönetici sana hediye gönderdi!' : 'Bugüne özel yönetici hediyesi!') + '</div><div style="font-size:16px;font-weight:800;color:#2a4a66;margin:6px 0">' + esc(ne) + '</div>' + (h.mesaj ? '<div style="font-size:14px;color:#6a5a40;margin-bottom:6px">' + esc(h.mesaj) + '</div>' : '') + '<button style="border:0;border-radius:14px;padding:11px 22px;font-weight:900;font-size:16px;color:#fff;background:linear-gradient(180deg,#5ee08a,#1fae55);box-shadow:0 4px 0 #137a3a;margin-top:6px">Teşekkürler 💛</button></div><style>@keyframes aoHz{to{transform:scale(1.12) rotate(-6deg)}}</style>';
    m.querySelector('button').onclick = function () { m.remove(); }; document.body.appendChild(m); }
  /* yönetim günlüğü için: hangi cihaz, uygulamadan mı tarayıcıdan mı */
  function ortam() { var u = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
      uyg = navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)) || /; wv\)/.test(u);
    if (ios) return (/iPad/.test(u) || !/iPhone|iPod/.test(u) ? 'iPad' : 'iPhone') + (uyg ? ' · Uygulama' : /CriOS/.test(u) ? ' · Chrome' : ' · Safari');
    if (/Android/.test(u)) return 'Android' + (uyg ? ' · Uygulama' : /SamsungBrowser/.test(u) ? ' · Samsung' : ' · Chrome');
    return 'Bilgisayar' + (uyg ? ' · Uygulama' : ''); }
  function nabiz() { clearTimeout(timer); if (document.hidden) return; if (!LS('tb_name')) { timer = setTimeout(nabiz, 30000); return; }
    if (!LS('ao_soncevap')) LS('ao_soncevap', String(Date.now() - 5000)); // ilk açılış: bundan sonra gelen cevaplar gösterilir
    post('/api/nabiz', { yer: location.pathname, cz: ortam(), durum: window.AO_DURUM ? AO_DURUM() : '', sonCevap: +LS('ao_soncevap') || 0, ys: LS('ao_admin') || undefined }).then(function (r) { if (r && r.ok) {
      duyuru(r.duyuru); sonHed = r.hediye || []; hedTara(); hedHaber(); if (r.engel) engel(r.engel); else { var e = document.getElementById('aoEngel'); if (e) e.remove(); }
      var L = r.cevaplar || []; if (L.length) { var mx = Math.max.apply(null, L.map(function (x) { return x.ct; })); cevapGoster(L[0]); unread += L.length; setBadge(); LS('ao_soncevap', String(mx)); } }
      timer = setTimeout(nabiz, 30000); }); }
  function drag() { var pos = null; try { pos = JSON.parse(LS('ao_bdbtn') || 'null'); } catch (e) {}
    function place(x, y) { x = Math.max(2, Math.min(innerWidth - 40, x)); y = Math.max(2, Math.min(innerHeight - 40, y)); btn.style.left = x + 'px'; btn.style.top = y + 'px'; btn.style.right = 'auto'; return { x: x / innerWidth, y: y / innerHeight }; }
    if (pos) place(pos.x * innerWidth, pos.y * innerHeight);
    var sx, sy, ox, oy, moved = false, down = false;
    btn.addEventListener('pointerdown', function (e) { down = true; moved = false; sx = e.clientX; sy = e.clientY; var r = btn.getBoundingClientRect(); ox = r.left; oy = r.top; try { btn.setPointerCapture(e.pointerId); } catch (x) {} });
    btn.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - sx, dy = e.clientY - sy; if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return; moved = true; pos = place(ox + dx, oy + dy); });
    btn.addEventListener('pointerup', function () { down = false; if (moved) LS('ao_bdbtn', JSON.stringify(pos)); });
    btn.addEventListener('click', function (e) { if (moved) { e.stopImmediatePropagation(); e.preventDefault(); moved = false; } }, true); }
  function start() { css();
    if (!isAdmin) { btn = document.createElement('button'); btn.id = 'aoBdB'; btn.textContent = '📩'; btn.title = 'Yöneticiye bildir: istek, şikâyet, sorun (sürükleyerek yerini değiştirebilirsin)'; badge = document.createElement('i'); btn.appendChild(badge); btn.onclick = function () { form(); }; document.body.appendChild(btn); drag(); }
    nabiz(); document.addEventListener('visibilitychange', function () { if (!document.hidden) nabiz(); else clearTimeout(timer); }); }
  window.AO_BILDIR = { ac: form };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// Bütün oyunlarda aynı "çıkılsın mı?" penceresi (telefonun küçük onay kutusu yerine)
window.AO_SOR = function (baslik, alt, cb, evet, ikon) {
  var o = document.getElementById('aoSorM'); if (o) o.remove();
  var m = document.createElement('div'); m.id = 'aoSorM';
  m.style.cssText = 'position:fixed;inset:0;z-index:99995;background:rgba(5,10,20,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif';
  var esc = function (t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var btn = 'flex:1;padding:12px;font-size:16px;font-weight:900;border:0;border-radius:14px;cursor:pointer;box-shadow:0 4px 0 rgba(0,0,0,.25)';
  m.innerHTML = '<div style="background:#fffdf8;border:3px solid #c99a3e;border-radius:18px;padding:18px 16px;max-width:320px;width:100%;text-align:center;color:#3b2a1d"><div style="font-size:30px">' + (ikon || '🚪') + '</div><b style="font-size:18px">' + esc(baslik) + '</b>' + (alt ? '<div style="font-size:13px;color:#8a5a20;margin-top:6px;line-height:1.35">' + esc(alt) + '</div>' : '') +
    '<div style="display:flex;gap:10px;margin-top:14px"><button id="aoSorE" style="' + btn + ';background:#e2463a;color:#fff">' + esc(evet || 'Çık') + '</button><button id="aoSorH" style="' + btn + ';background:linear-gradient(180deg,#ffe08a,#f2bf4a);color:#3b2a1d">Devam Et</button></div></div>';
  ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) { m.addEventListener(ev, function (e) { e.stopPropagation(); }); });
  m.onclick = function (e) { if (e.target === m) m.remove(); };
  (document.body || document.documentElement).appendChild(m);
  document.getElementById('aoSorH').onclick = function (e) { e.stopPropagation(); m.remove(); };
  document.getElementById('aoSorE').onclick = function (e) { e.stopPropagation(); m.remove(); try { cb && cb(); } catch (x) { console.error(x); } };
};

// ===== İnternetsiz oyun, telefonda saklama ve güncelleme =====
// Puan kuyruğu: internetsiz (telefonda) kazanılan puanlar burada bekler, internet gelince sunucuya gider.
window.AO_PUAN = (function () {
  var K = 'ao_puan_kuyruk', busy = false;
  var of = window.__aoFetch || window.fetch.bind(window);
  function get() { try { return JSON.parse(localStorage.getItem(K) || '[]'); } catch (e) { return []; } }
  function set(a) { try { localStorage.setItem(K, JSON.stringify(a.slice(-300))); } catch (e) {} }
  function gonder() {
    var a = get(); if (!a.length || busy || navigator.onLine === false) return; busy = true;
    var nm = a[0].name, items = a.filter(function (x) { return x.name === nm; });
    var dev = ''; try { dev = localStorage.getItem('ao_pid') || ''; } catch (e) {}
    of('/api/rank/yerel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nm, dev: dev, items: items }) })
      .then(function (r) { return r.json(); }).then(function (r) { busy = false; if (!r || !r.alindi) return; var al = {}; r.alindi.forEach(function (i) { al[i] = 1; }); var kalan = get().filter(function (x) { return !al[x.id]; }); set(kalan); if (kalan.length && kalan.length < a.length) setTimeout(gonder, 300); })
      .catch(function () { busy = false; });
  }
  function ekle(x) { if (!x || !x.name) return; var a = get(); x.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); x.t = Date.now(); a.push(x); set(a); setTimeout(gonder, 200); }
  window.addEventListener('online', function () { setTimeout(gonder, 1500); });
  setTimeout(gonder, 2500); setInterval(gonder, 60000);
  return { ekle: ekle, gonder: gonder, bekleyen: function () { return get().length; } };
})();
(function () {
  var D = document, path = location.pathname, home = path === '/' || path === '';
  if (/^\/yonetim/.test(path) || window !== window.top) return;
  function css() { if (D.getElementById('aoNetCss')) return; var s = D.createElement('style'); s.id = 'aoNetCss';
    s.textContent = '#aoNet{position:fixed;z-index:99970;left:50%;transform:translateX(-50%);top:calc(4px + var(--sa_top,env(safe-area-inset-top,0px)));background:rgba(30,35,50,.92);color:#fff;font:800 12.5px -apple-system,Segoe UI,Roboto,Arial,sans-serif;border-radius:14px;padding:5px 12px;white-space:nowrap;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.35)}' +
      '.ao-off{filter:grayscale(1) brightness(.85)!important;opacity:.45!important}' +
      '#aoYeni{position:fixed;z-index:99971;left:50%;transform:translateX(-50%);bottom:calc(12px + env(safe-area-inset-bottom,0px));background:linear-gradient(135deg,#1f9d55,#178a48);color:#fff;font:900 15px -apple-system,Segoe UI,Roboto,Arial,sans-serif;border:2px solid #fff;border-radius:16px;padding:9px 16px;box-shadow:0 8px 22px rgba(0,0,0,.4);cursor:pointer;white-space:nowrap}' +
      '#aoGunM{position:fixed;inset:0;z-index:99996;background:rgba(5,10,20,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}#aoGunM .b{max-width:340px;width:100%;background:#fffdf8;color:#3b2a1d;border:3px solid #c99a3e;border-radius:18px;padding:16px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.5)}#aoGunM h3{margin:0 0 6px;font-size:19px;color:#7b4421}#aoGunM p{margin:0 0 12px;font-size:14px;line-height:1.4}#aoGunM button{border:0;border-radius:12px;padding:11px 16px;font-weight:900;font-size:16px;margin:4px;cursor:pointer}#aoGunM .y{background:#1f9d55;color:#fff}#aoGunM .n{background:#e9dfcc;color:#5a3a1a}' +
      '#aoNetT{position:fixed;z-index:99972;left:50%;transform:translateX(-50%);bottom:calc(70px + env(safe-area-inset-bottom,0px));background:#fff;color:#3b2a1d;border:2px solid #c99a3e;border-radius:14px;padding:9px 14px;font:800 14px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 10px 24px rgba(0,0,0,.35);max-width:90vw;text-align:center}';
    (D.head || D.documentElement).appendChild(s); }

  // --- telefonda saklama + güncelleme ---
  var REG = null, V = '';
  var SW = 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost');
  function yenile() { // bekleyen yeni sürüme geç ve sayfayı yeniden aç
    var git = false; function rl() { if (git) return; git = true; location.reload(); }
    if (!REG) return rl();
    navigator.serviceWorker.addEventListener('controllerchange', rl);
    function gec(w) { try { w.postMessage('GEC'); } catch (e) { rl(); } }
    if (REG.waiting) return gec(REG.waiting);
    var t = setTimeout(rl, 25000); // yeni sürüm hâlâ iniyorsa bekle; olmazsa yine de yenile
    REG.update().catch(function () {}).then(function () {
      var w = REG.waiting || REG.installing; if (!w) { clearTimeout(t); return rl(); }
      if (w.state === 'installed') { clearTimeout(t); return gec(w); }
      w.addEventListener('statechange', function () { if (w.state === 'installed') { clearTimeout(t); gec(w); } else if (w.state === 'redundant') { clearTimeout(t); rl(); } });
    });
  }
  function yeniBand() { // yeni sürüm telefona indi: her ekranda ortada sorulur (oyun içinde de)
    if (!REG || !REG.waiting || !navigator.serviceWorker.controller) return;
    var son = 0; try { son = +sessionStorage.getItem('ao_gun_sonra') || 0; } catch (e) {}
    if (Date.now() - son < 10 * 60e3) return; /* "Sonra" dediyse 10 dk sormaz */
    otoGuncelle();
  }
  /* yönetici yeni sürüm yayınlayınca herkes kendiliğinden güncellenir: menüdeyken hemen, oyundayken masadan çıkınca */
  var otoT = null;
  function otoGuncelle(zorla) { var onceki = 0; try { onceki = +sessionStorage.getItem('ao_oto') || 0; } catch (e) {}
    clearTimeout(otoT);
    var oyunda = false; try { var mm = window.AO_MASA && AO_MASA(); oyunda = !!(mm && mm.masa); } catch (e) {}
    if (!oyunda) try { oyunda = !!(window.AO_OYUNDA && AO_OYUNDA()); } catch (e) {} /* tek kişilik oyunlar (Candy Burst vb.) el sürerken kendini bildirir */
    if (!oyunda && /^\/(okey|kahvehane)/.test(location.pathname)) { var sm = D.getElementById('startMenu'); oyunda = !!(sm && sm.classList.contains('hidden')); } /* bilgisayara karşı Okey: oyun sürerken yenilenmesin */
    if (oyunda) { var bitti = D.querySelectorAll('.aoSon, #endCard .ecS'); for (var i = 0; i < bitti.length; i++) if (bitti[i].offsetParent !== null) { oyunda = false; break; } } /* oyun bitti ekranı: güncellenebilir */
    var yaziyor = D.activeElement && /INPUT|TEXTAREA/.test(D.activeElement.tagName);
    if (!zorla && (oyunda || yaziyor || D.hidden)) { otoT = setTimeout(otoGuncelle, 3000); return; } /* oyun sürerken hiçbir şey çıkmaz; bitince ya da menüye dönünce güncellenir */
    if (Date.now() - onceki < 90e3) return guncelleSor(true); /* az önce denendi ve olmadı: eski usul sor (oyun dışındayken) */
    try { sessionStorage.setItem('ao_oto', Date.now()); } catch (e) {} yenile(); }
  function guncelleSor(hazir, bekle) { if (D.getElementById('aoGunM')) return; css();
    var oyunda = false; try { var mm = window.AO_MASA && AO_MASA(); oyunda = !!(mm && mm.masa); } catch (e) {}
    var m = D.createElement('div'); m.id = 'aoGunM';
    m.innerHTML = '<div class="b"><h3>🆕 Yeni sürüm var</h3><p>' + (hazir ? 'Oyunun yeni sürümü hazır. Güncelle\'ye dokun, birkaç saniye sürer.' : 'Online oynamak için önce oyunu güncelle. Herkes aynı sürümle oynasın diye gerekiyor. Birkaç saniye sürer.') +
      (oyunda ? '<br><b>Oyunun kaldığı yerden devam eder.</b>' : '') + '</p><button class="y">Güncelle</button></div>';
    m.querySelector('.y').onclick = function () { m.querySelector('.y').textContent = '⏳ Güncelleniyor…'; yenile(); };
    D.body.appendChild(m); }
  // her istek telefondaki sürümü söyler; sunucu "yeni sürüm var" derse güncelleme sorulur
  (function () { var of = window.fetch.bind(window); window.__aoFetch = window.__aoFetch || of;
    window.fetch = function (u, o) {
      if (V && typeof u === 'string' && u.indexOf('/api/') === 0 && o && String(o.method || '').toUpperCase() === 'POST') { o = Object.assign({}, o); var h = new Headers(o.headers || {}); h.set('X-AO-V', V); o.headers = h; }
      var p = of(u, o); p.then(function (r) { if (r.status === 409) r.clone().json().then(function (j) { if (j && j.guncelle) otoGuncelle(true); }).catch(function () {}); }).catch(function () {});
      return p;
    }; })();
  if (SW) {
    navigator.serviceWorker.addEventListener('message', function (e) { if (e.data === 'YENI_SURUM') { try { e.source && e.source.postMessage('ACK'); } catch (x) {} otoGuncelle(); } });
    navigator.serviceWorker.register('/sw.js').then(function (r) {
      REG = r; yeniBand();
      setInterval(function () { if (!D.hidden && navigator.onLine !== false) r.update().catch(function () {}); }, 5 * 60e3); /* açık kalan ekranlar da yeni sürümü 5 dk içinde fark eder */
      D.addEventListener('visibilitychange', function () { if (!D.hidden) { r.update().catch(function () {}); yeniBand(); } });
      r.addEventListener('updatefound', function () { var w = r.installing; if (w) w.addEventListener('statechange', function () { if (w.state === 'installed') yeniBand(); }); });
    }).catch(function () {});
    if (navigator.serviceWorker.controller) (window.__aoFetch || fetch)('/__surum').then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) { if (/^[0-9a-f]{12}$/.test(t)) V = t; }).catch(function () {});
    if (home && navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(function (p) { if (!p) navigator.storage.persist().catch(function () {}); }).catch(function () {});
  }
  window.AO_SURUM = { yenile: yenile, sor: guncelleSor, surum: function () { return V; } };

  // --- internetsiz: göstergesi ve online düğmeleri ---
  var ONLINE_SEL = '#inviteTop,#newFamily,#invTavla,#netBtn,#smNetBtn,#invBtn,.mseg button[data-s="n"],a[href="/tombala"],a[href^="/tombala"],#aoBdB,#aoAdmB,[data-online]';
  var tT = null;
  function tost(t) { css(); var e = D.getElementById('aoNetT'); if (!e) { e = D.createElement('div'); e.id = 'aoNetT'; D.body.appendChild(e); } e.textContent = t; e.style.display = ''; clearTimeout(tT); tT = setTimeout(function () { e.style.display = 'none'; }, 2600); }
  function off() { return navigator.onLine === false; }
  function boya() {
    var o = off(); css();
    Array.prototype.forEach.call(D.querySelectorAll(ONLINE_SEL), function (el) { el.classList.toggle('ao-off', o); });
    var b = D.getElementById('aoNet');
    if (o && !b) { b = D.createElement('div'); b.id = 'aoNet'; b.textContent = '📴 İnternetsiz oynuyorsun'; D.body.appendChild(b); }
    var st = home && D.getElementById('online'); if (st && o) st.textContent = '● internetsiz: bilgisayara karşı oyunlar açık';
    else if (!o && b) b.remove();
  }
  D.addEventListener('click', function (e) {
    if (!off()) return; var el = e.target.closest && e.target.closest(ONLINE_SEL); if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    tost(el.matches('a[href^="/tombala"]') ? '📴 Tombala için internet gerekli' : '📴 Bunun için internet gerekli. Bilgisayara karşı oynayabilirsin.');
  }, true);
  var bq = false; function basla() { boya(); try { new MutationObserver(function () { if (!off() || bq) return; bq = true; setTimeout(function () { bq = false; boya(); }, 250); }).observe(D.body, { childList: true, subtree: true }); } catch (e) {} }
  window.addEventListener('online', function () { boya(); try { if (window.AO_ISIM) AO_ISIM.check(localStorage.getItem('tb_name')); } catch (e) {} });
  window.addEventListener('offline', boya);
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', basla); else basla();
})();
// iPhone ana ekran uygulaması: saatin altındaki şerit bulanık ve dokunuşları iPhone alıyor.
// Yalnız yönetici paneli bu şeridin altından başlar (oyun sayfalarının yerleşimi değişmez).
(function () {
  if (window !== window.top) return;
  var ios = /iPhone|iPod/.test(navigator.userAgent);
  var sa = navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
  if (ios && sa) document.documentElement.classList.add('ao-iosapp');
})();
// Açılır pencereler her telefonda tam sığsın: saatin ve alttaki çizginin altına girmesin, uzunsa içi kaydırılsın.
// iPhone'da "vh" görünen alandan büyük hesaplanıyor; bu yüzden görünen yükseklik (--ao-h) burada ölçülür.
(function () {
  if (window !== window.top) return;
  var D = document;
  function olc() { var h = D.documentElement.classList.contains('frot') && D.body ? D.body.offsetHeight : (window.visualViewport ? Math.round(visualViewport.height) : innerHeight);
    if (h > 100) D.documentElement.style.setProperty('--ao-h', h + 'px'); }
  var ST = 'var(--sa_top,env(safe-area-inset-top,0px))', SB = 'var(--sa_bottom,env(safe-area-inset-bottom,0px))';
  var KAP = '.modal,#temaPick,#aoIzinM,#aoBdM,#aoGunM,#aoIsimM,#aoDvM,#aoDvG';
  var KUTU = '.modal>.sheet,.modal>.box,.modal>.card,.modal>div:only-child,#temaPick .box,#aoIzinM .b,#aoBdM .b,#aoGunM .b,#aoIsimM>div,#aoDvM .b,#aoDvG .b';
  var s = D.createElement('style'); s.id = 'aoSigdir';
  s.textContent = KAP.split(',').map(function (k) { return k + '{padding-top:calc(' + ST + ' + 10px)!important;padding-bottom:calc(' + SB + ' + 10px)!important;box-sizing:border-box!important}'; }).join('') +
    KUTU.split(',').join(',') + '{max-height:calc(var(--ao-h,100dvh) - ' + ST + ' - ' + SB + ' - 20px)!important;overflow-y:auto!important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;box-sizing:border-box}';
  function kur() { (D.head || D.documentElement).appendChild(s); olc(); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', kur); else kur();
  addEventListener('resize', function () { setTimeout(olc, 60); }); addEventListener('orientationchange', function () { setTimeout(olc, 300); });
  if (window.visualViewport) visualViewport.addEventListener('resize', olc);
})();
// ===== Oyun içinden davet: çevrimiçi olana tek dokunuşla çağrı; çağrılan "Katıl" deyince kendi ismiyle masaya oturur =====
window.AO_DAVET = (function () {
  if (window !== window.top) return null;
  var D = document, home = location.pathname === '/' || location.pathname === '';
  function LS(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ids() { try { return window.AO_ISIM ? AO_ISIM.ids() : [LS('ao_pid'), LS('ao_uid')]; } catch (e) { return []; } }
  window.__aoPost = function (p, b) { return post(p, b); };
  function post(p, b) { b = b || {}; b.ad = LS('tb_name') || ''; b.ids = ids(); return (window.__aoFetch || fetch)(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function (r) { return r.json(); }).catch(function () { return { error: 'Bağlantı sorunu.' }; }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }
  function css() { if (D.getElementById('aoDvCss')) return; var s = D.createElement('style'); s.id = 'aoDvCss';
    s.textContent = '#aoDvM,#aoDvG{position:fixed;inset:0;z-index:99993;background:rgba(5,10,20,.6);display:flex;align-items:center;justify-content:center;padding:12px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}' +
      '#aoDvM .b,#aoDvG .b{width:100%;max-width:420px;background:#fffaf0;color:#3a2410;border:3px solid #c99a3e;border-radius:20px;padding:14px;box-shadow:0 20px 50px rgba(0,0,0,.5);box-sizing:border-box}' +
      '#aoDvM h3,#aoDvG h3{margin:0 0 8px;text-align:center;font-size:18px;color:#7b4421}#aoDvM .on{background:#eef8ef;border-radius:14px;padding:8px 10px;margin-bottom:8px}' +
      '#aoDvM .r{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px dashed #cfe3d0}#aoDvM .r:last-child{border-bottom:0}#aoDvM .r .n{flex:1;min-width:0;font-weight:800;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#aoDvM .r .n small{font-weight:600;color:#6b7d6c;font-size:12px}' +
      '#aoDvM .r button{flex:none;border:0;border-radius:11px;padding:8px 12px;font-weight:900;font-size:14px;background:#1f9d55;color:#fff;cursor:pointer}#aoDvM .r button.ok{background:#e4efe5;color:#1f7a43}' +
      '#aoDvM .k{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin:6px 0;padding:12px;border-radius:14px;font:inherit;font-weight:800;font-size:16px;text-decoration:none;border:0;cursor:pointer;box-sizing:border-box;background:#e9e2d4;color:#3a2410}#aoDvM .k.wa{background:#25d366;color:#fff}#aoDvM .k.x{background:none;color:#8a5a2a;font-size:15px}' +
      '#aoDvG .b{text-align:center}#aoDvG p{margin:4px 0 12px;font-size:15px}#aoDvG button{border:0;border-radius:13px;padding:12px 18px;font-weight:900;font-size:17px;margin:4px;cursor:pointer}#aoDvG .y{background:#1f9d55;color:#fff}#aoDvG .n{background:#e9dfcc;color:#5a3a1a}' +
      '#aoDvM .b{max-height:calc(100vh - 24px);overflow:auto}#aoDvM .on .bos{font-size:13px;color:#6b7d6c;text-align:center;padding:6px}#aoDvM .on .hd{font-weight:900;font-size:14px;margin-bottom:2px}#aoDvM .r{cursor:pointer}' +
      '#aoDvM .ks{display:flex;gap:6px}#aoDvM .ks .k{margin:4px 0;padding:10px 4px;font-size:13.5px;flex-direction:column;gap:2px}#aoDvM .ks .k span{font-size:22px}#aoDvM .alt2{font-size:12.5px;text-align:center;opacity:.75;margin:8px 0 0}' +
      '#aoDvG .b{max-width:360px;padding:18px 16px}#aoDvG .ik{font-size:54px;line-height:1;margin:2px 0 4px;animation:aoDvZ 1s ease-in-out infinite}@keyframes aoDvZ{50%{transform:rotate(-10deg) scale(1.08)}}' +
      '#aoDvG .kim{font-size:22px;font-weight:900;color:#1f7a43}#aoDvG .y{display:block;width:100%;font-size:20px;padding:15px;margin:6px 0 4px;box-shadow:0 4px 0 #136b39}#aoDvG .n{display:block;width:100%;font-size:15px;padding:10px}' +
      '#aoDvT{position:fixed;z-index:99994;left:50%;transform:translateX(-50%);top:calc(var(--sa_top,env(safe-area-inset-top,0px)) + 12px);background:#fff;color:#3a2410;border:2px solid #c99a3e;border-radius:14px;padding:9px 14px;font:800 15px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 10px 24px rgba(0,0,0,.35);max-width:90vw;text-align:center}';
    (D.head || D.documentElement).appendChild(s); }
  var tT = null; function tost(t) { css(); var e = D.getElementById('aoDvT'); if (!e) { e = D.createElement('div'); e.id = 'aoDvT'; D.body.appendChild(e); } e.textContent = t; e.style.display = ''; clearTimeout(tT); tT = setTimeout(function () { e.style.display = 'none'; }, 3500); }
  function yolOf(link) { try { var u = new URL(link, location.href); return u.pathname + u.search + u.hash; } catch (e) { return ''; } }
  // Davet penceresi: üstte çevrimiçi olanlar (tek dokunuşla çağır), altta WhatsApp / SMS / link
  function sheet(baslik, txt, link, oyun, kodVar) {
    css(); var o = D.getElementById('aoDvM'); if (o) o.remove();
    var d = D.createElement('div'); d.id = 'aoDvM'; var e = encodeURIComponent(txt), yol = yolOf(link);
    d.innerHTML = '<div class="b"><h3>' + esc(baslik) + '</h3>' +
      '<div class="kd" style="display:none;text-align:center;background:#fff3d6;border-radius:12px;padding:6px 8px;margin-bottom:6px;font-size:13.5px"></div>' +
      '<div class="on"><div class="hd">🟢 Şu an çevrimiçi — dokun, çağır</div><div class="ol"><div class="bos">Yükleniyor…</div></div></div>' +
      '<div class="alt2">Uygulaması açık olmayanlara gönder:</div><div class="ks"><a class="k wa" href="https://wa.me/?text=' + e + '"><span>💬</span>WhatsApp</a><a class="k" href="sms:?&body=' + e + '"><span>✉️</span>SMS</a>' +
      '<button class="k" data-a="copy"><span>🔗</span>Kopyala</button></div>' + (kodVar ? '<button class="k" data-a="kod" style="margin-top:8px">🔢 Bana davet kodu geldi</button>' : '') + '<button class="k x" data-a="close">Kapat</button></div>';
    D.body.appendChild(d);
    post('/api/cevrimici', {}).then(function (r) { if (!D.body.contains(d)) return; var L = ((r && r.liste) || []).filter(function (x) { return x.ad !== LS('tb_name'); }), ol = d.querySelector('.ol');
      ol.innerHTML = L.length ? L.map(function (x) { return '<div class="r" data-r="' + esc(x.ad) + '"><span class="n">' + esc(x.ad) + '<small> · ' + (x.durum === 'bot' ? '🤖 bilgisayara karşı' : esc(x.yer || '')) + '</small></span><button data-a="cagir" data-ad="' + esc(x.ad) + '">📨 Çağır</button></div>'; }).join('')
        : '<div class="bos">Şu an çevrimiçi kimse yok. Aşağıdan WhatsApp ile gönderebilirsin.</div>'; });
    d.onclick = function (ev) { if (ev.target === d) return d.remove(); var sr = ev.target.closest('.r[data-r]'); if (sr && !ev.target.closest('button')) { var bb = sr.querySelector('button[data-a="cagir"]'); if (bb && !bb.disabled) bb.click(); return; } var a = ev.target.closest('[data-a]'); if (!a) return;
      if (a.dataset.a === 'close') d.remove();
      if (a.dataset.a === 'kod') { d.remove(); kodSor(); }
      if (a.dataset.a === 'copy') { try { navigator.clipboard.writeText(link).then(function () { a.textContent = '✅ Kopyalandı'; }); } catch (x) {} }
      if (a.dataset.a === 'cagir') { a.disabled = true; a.textContent = '⏳'; post('/api/davet', { kime: a.dataset.ad, yol: yol, oyun: oyun || '' }).then(function (r) { if (r && r.ok) { a.textContent = '✅ Çağrıldı'; a.className = 'ok'; } else { a.disabled = false; a.textContent = '📨 Çağır'; tost((r && r.error) || 'Gönderilemedi.'); } }); } };
    /* masa kodu: pencerede görünür ve WhatsApp/SMS mesajına yazılır (uygulaması yüklü olan kodla kendi ismiyle katılır) */
    if (yol) (window.__aoFetch || fetch)('/api/davet/kod', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ yol: yol }) }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || !r.kod || !D.body.contains(d)) return; var kd = d.querySelector('.kd'); kd.innerHTML = '🔢 Masa kodu: <b style="font-size:20px;letter-spacing:3px">' + r.kod + '</b><div style="font-size:12px;opacity:.8">Uygulaması yüklü olan ana menüde Davet Et → 🔢 Davet kodum var’a yazar</div>'; kd.style.display = 'block';
      var t2 = encodeURIComponent(txt + '\n\n📲 Aile Oyunları telefonunda yüklüyse: ana menüde Davet Et → 🔢 Davet kodum var → ' + r.kod);
      var wa = d.querySelector('.k.wa'), sm = d.querySelector('a.k:not(.wa)'); if (wa) wa.href = 'https://wa.me/?text=' + t2; if (sm) sm.href = 'sms:?&body=' + t2; }).catch(function () {});
  }
  // Gelen çağrı: "Katıl" deyince masaya kendi ismiyle gider
  var acik = {};
  /* davetteki masaya git: aynı oyun sayfasındaysak (ör. /tavla#masa=...) yalnız # değişir, sayfa yenilenmez; o yüzden yeniden yükle */
  function masayaGit(yol) { if (!yol) return; var a = D.createElement('a'); a.href = yol; var ayni = a.pathname === location.pathname && a.search === location.search; location.href = yol; if (ayni) setTimeout(function () { location.reload(); }, 50); }
  function geldi(dv) { if (acik[dv.id] || D.getElementById('aoDvG')) return; acik[dv.id] = 1; css();
    try { if (navigator.vibrate) navigator.vibrate([120, 80, 120]); } catch (e) {}
    var g = D.createElement('div'); g.id = 'aoDvG';
    var oy = String(dv.oyun || 'oyun'), ik = /okey/i.test(oy) ? '🀄' : /tavla/i.test(oy) ? '🎲' : /batak|pişti|pisti|yedili|iskambil/i.test(oy) ? '🃏' : /tombala/i.test(oy) ? '🎱' : /bilardo/i.test(oy) ? '🎱' : '🎮';
    g.innerHTML = '<div class="b"><div class="ik">' + ik + '</div><div class="kim">' + esc(dv.from) + '</div><p>seni <b>' + esc(oy) + '</b> ' + (/masa=|[?&]m=/.test(dv.yol || '') ? 'masasına' : 'oynamaya') + ' çağırıyor</p><button class="y">✅ Katıl</button><button class="n">✖ Şimdi değil</button></div>';
    g.querySelector('.y').onclick = function () { this.textContent = '⏳ Masaya gidiyor…'; var git = function () { if (git.ok) return; git.ok = 1; masayaGit(dv.yol); }; post('/api/davet/yanit', { id: dv.id, kabul: true }).then(git, git); setTimeout(git, 3000); };
    g.querySelector('.n').onclick = function () { post('/api/davet/yanit', { id: dv.id, kabul: false }); g.remove(); };
    D.body.appendChild(g); }
  var tm = null;
  function dinle() { clearTimeout(tm); tm = setTimeout(dinle, 5000); if (D.hidden || !LS('tb_name') || navigator.onLine === false) return;
    post('/api/davetim', { yer: location.pathname, durum: window.AO_DURUM ? AO_DURUM() : '', masa: (function () { try { var m = window.AO_MASA && AO_MASA(); return m && m.masa || ''; } catch (e) { return ''; } })(), link: (function () { try { var m = window.AO_MASA && AO_MASA(); return m && m.masa && !m.bot && m.link ? yolOf(m.link) : ''; } catch (e) { return ''; } })(), ikSon: window.__aoIkSon || 0 }).then(function (r) { if (!r || !r.ok) return; if (r.ikramlar && window.AO_IKRAM) AO_IKRAM.geldi(r.ikramlar); (r.davetler || []).slice(-1).forEach(geldi);
      (r.yanitlar || []).forEach(function (y) { tost(y.kabul ? '✅ ' + y.ad + ' geliyor!' : '🙁 ' + y.ad + ' şimdi gelemiyor.'); }); }); }
  D.addEventListener('visibilitychange', function () { if (!D.hidden) dinle(); });
  setTimeout(dinle, 1500);
  // Kodla katıl (WhatsApp linki Safari'de açılınca verilen kod, uygulamada girilir)
  function kodSor() { css(); var o = D.getElementById('aoDvG'); if (o) o.remove(); var g = D.createElement('div'); g.id = 'aoDvG';
    g.innerHTML = '<div class="b"><h3>🔢 Davet kodum var</h3><p>Davet linkini açınca görünen 4 haneli kodu yaz.</p><input inputmode="numeric" maxlength="4" style="width:100%;box-sizing:border-box;font-size:24px;text-align:center;letter-spacing:8px;padding:10px;border-radius:12px;border:2px solid #d9b56a;margin-bottom:8px"><div class="e" style="color:#c8102e;font-weight:800;min-height:18px"></div><button class="y">Katıl</button><button class="n">Kapat</button></div>';
    var i = g.querySelector('input'); g.querySelector('.n').onclick = function () { g.remove(); };
    g.querySelector('.y').onclick = function () { var k = i.value.trim(); if (!/^\d{4}$/.test(k)) { g.querySelector('.e').textContent = '4 haneli kodu yaz.'; return; }
      post('/api/davet/kodcoz', { kod: k }).then(function (r) { if (r && r.ok) masayaGit(r.yol); else g.querySelector('.e').textContent = (r && r.error) || 'Olmadı.'; }); };
    D.body.appendChild(g); setTimeout(function () { try { i.focus(); } catch (e) {} }, 100); }
  /* Kodla katıl: ana menüde Davet Et penceresinin içinde (🔢 Davet kodum var) */
  // Masa linkiyle gelindiyse (ör. WhatsApp → Safari): isim sorununda uygulamada açmak için kod
  function linkKodu(cb) { var y = location.pathname + location.search + location.hash; if (!/[?#&](masa|m)=/.test(y) && location.pathname !== '/tombala') return cb(null);
    (window.__aoFetch || fetch)('/api/davet/kod', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ yol: y }) }).then(function (r) { return r.json(); }).then(function (r) { cb(r && r.kod); }).catch(function () { cb(null); }); }
  // iPhone: WhatsApp linki Safari'de açılır. Safari iz bırakır; aynı telefonda uygulama açılınca davet kendiliğinden sorulur.
  var uyg = !!(navigator.standalone || (window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches)));
  var buYol = location.pathname + location.search + location.hash;
  if (!uyg && (/[?#&](masa|m)=/.test(buYol) || location.pathname === '/tombala')) (window.__aoFetch || fetch)('/api/davet/iz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ yol: buYol }) }).catch(function () {});
  var OYUN = { tavla: 'Tavla', okey: 'Okey', kahvehane: 'Kahvehane Okey', kizak: 'Pars Kızakta', iskambil: 'Batak', batak: 'Batak', pisti: 'Pişti', yedili: 'Pis Yedili', tombala: 'Tombala', bilardo: 'Bilardo', blok: 'Blok Patlat', dama: 'Dama', mangala: 'Mangala', kizma: 'Kızma Birader', solitaire: 'Solitaire', akide: 'Candy Burst' };
  function izBak() { if (!uyg || D.hidden || D.getElementById('aoDvG')) return;
    (window.__aoFetch || fetch)('/api/davet/izim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || !r.yol || D.getElementById('aoDvG')) return; var yol = r.yol, simdi = location.pathname + location.search + location.hash; if (simdi === yol) { izSil(); return; }
      if (r.oto) { izSil().then(function () { masayaGit(yol); }); return; }
      css(); var oy = OYUN[(yol.split(/[/?#]/)[1] || '')] || 'oyun'; var g = D.createElement('div'); g.id = 'aoDvG';
      g.innerHTML = '<div class="b"><h3>📨 Davet</h3><p>Az önce açtığın davet: <b>' + oy + '</b> masası.</p><button class="y">✅ Katıl</button><button class="n">Hayır</button></div>';
      g.querySelector('.y').onclick = function () { this.textContent = '⏳ Masaya gidiyor…'; izSil().then(function () { masayaGit(yol); }); };
      g.querySelector('.n').onclick = function () { izSil(); g.remove(); }; D.body.appendChild(g); }).catch(function () {}); }
  function izSil() { return (window.__aoFetch || fetch)('/api/davet/izim', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sil: true }) }).catch(function () {}); }
  if (uyg) { setTimeout(izBak, 1200); D.addEventListener('visibilitychange', function () { if (!D.hidden) setTimeout(izBak, 600); }); }
  // Online masaya girince sağda "🟢 Çevrimiçi" penceresi: boştakiler ve bilgisayara karşı oynayanlar (online masada olanlar hariç)
  var P = null, pMasa = '', pAcik = false, pT = 0, pSira = false, pIlk = false;
  function pKur() { css(); if (P) return; P = D.createElement('div'); P.id = 'aoOnP';
    if (!D.getElementById('aoOnCss')) { var st = D.createElement('style'); st.id = 'aoOnCss'; st.textContent =
      /* Çevrimiçi: altta ortada küçük hap (baş harfler + sayı); dokununca üstünde kart açılır */
      '#aoOnP{position:fixed;z-index:99940;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;display:flex;flex-direction:column;align-items:center}#aoOnP.acik{z-index:99962}' +
      '#aoOnP .tab{display:flex;align-items:center;gap:8px;background:rgba(18,30,20,.92);border:1.5px solid #4ade80;border-radius:30px;padding:5px 14px 5px 6px;color:#dcfce7;font-weight:900;font-size:13.5px;cursor:pointer;box-shadow:0 8px 22px rgba(0,0,0,.45);white-space:nowrap}' +
      '#aoOnP .stk{display:flex}#aoOnP .stk .av{width:26px;height:26px;font-size:11px;margin-left:-7px;border:2px solid #142016}#aoOnP .stk .av:first-child{margin-left:0}#aoOnP .stk .av i{display:none}' +
      '#aoOnP .av{width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;color:#fff;font-size:15px;position:relative;flex:none;box-shadow:0 2px 5px rgba(0,0,0,.3)}#aoOnP .av i{position:absolute;right:-1px;bottom:-1px;width:11px;height:11px;border-radius:50%;background:#22c55e;border:2px solid #fff}#aoOnP .av i.mv{background:#3b82f6}' +
      '#aoOnP .pn{display:none;order:-1;margin-bottom:8px;width:min(400px,92vw);max-height:min(60vh,360px);overflow:auto;background:linear-gradient(180deg,#fffdf6,#f5ecd9);color:#3a2410;border:2px solid #c99a3e;border-radius:20px;box-shadow:0 16px 36px rgba(0,0,0,.45);padding:10px 14px 8px;box-sizing:border-box}' +
      '#aoOnP.acik .pn{display:block}#aoOnP .hd{display:flex;align-items:center;justify-content:space-between;font-weight:900;font-size:15px;margin-bottom:2px}#aoOnP .hd button{border:0;background:#eadfc6;border-radius:10px;font-weight:900;padding:4px 11px;cursor:pointer;color:#3a2410}' +
      '#aoOnP .r{display:flex;align-items:center;gap:10px;padding:7px 2px;border-top:1px solid #eadfc6}#aoOnP .l .r:first-child{border-top:0}' +
      '#aoOnP .n{flex:1;min-width:0;font-weight:800;font-size:15px;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#2d1d0d}#aoOnP .n small{display:block;font-weight:700;font-size:11.5px;color:#7a6a50;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
      '#aoOnP .r button{flex:none;border:0;border-radius:11px;padding:8px 11px;font-weight:900;font-size:13px;color:#fff;background:linear-gradient(180deg,#34c46e,#1f9d55);box-shadow:0 3px 0 #146c3b;cursor:pointer}#aoOnP .r button.git{background:linear-gradient(180deg,#5b8def,#2f5fd0);box-shadow:0 3px 0 #1e3f91}#aoOnP .r button.ok{background:#e6f4ea;color:#1f7a43;box-shadow:none}' +
      '#aoOnP .bos{font-size:12.5px;color:#7a6a50;padding:6px 0}html.frot #aoOnP .pn{max-height:calc(100vw - 120px)}' +
      /* masadayken (oyun sürerken) alttaki ıstakayı/taşları kapatmasın: sol kenarda ortada durur, kart sağına açılır */
      '#aoOnP.masa{left:calc(6px + env(safe-area-inset-left,0px));bottom:auto;top:50%;transform:translateY(-50%);flex-direction:row;align-items:center}#aoOnP.masa .tab{flex-direction:column;padding:6px 5px;border-radius:18px;gap:4px;font-size:11px}#aoOnP.masa .stk{flex-direction:column}#aoOnP.masa .stk .av{margin:-6px 0 0}#aoOnP.masa .stk .av:first-child{margin:0}#aoOnP.masa .tab .ok{display:none}#aoOnP.masa .pn{order:2;margin:0 0 0 8px;width:min(360px,70vw)}#aoOnP.masa.sag{flex-direction:row-reverse}#aoOnP.masa.sag .pn{margin:0 8px 0 0}#aoOnP:not(.masa).ust{flex-direction:column-reverse}#aoOnP .tab{touch-action:none;cursor:grab}';
      (D.head || D.documentElement).appendChild(st); }
    P.innerHTML = '<div class="tab"><span class="stk"></span><span class="sy">Çevrimiçi</span><span class="ok"> ▴</span></div><div class="pn"><div class="hd"><span>🟢 Çevrimiçi</span><button>Kapat ▾</button></div><div class="l"><div class="bos">Yükleniyor…</div></div></div>';
    /* Çevrimiçi hapı parmakla istenen yere taşınır (oyun alanını kapatmasın); yeri her oyun sayfası için hatırlanır, dokununca açılır */
    var tb = P.querySelector('.tab'), sk = 'ao_onp' + location.pathname, sur = null;
    var yerKoy = function (x, y) { var r = P.getBoundingClientRect(), w = r.width || 60, h = r.height || 60; x = Math.max(4, Math.min(innerWidth - w - 4, x)); y = Math.max(4, Math.min(innerHeight - h - 4, y)); P.style.left = x + 'px'; P.style.top = y + 'px'; P.style.bottom = 'auto'; P.style.right = 'auto'; P.style.transform = 'none'; return [x, y]; };
    P.yerYukle = function () { try { var k = JSON.parse(LS(sk) || 'null'); if (k && innerWidth > 0) yerKoy(k[0] * innerWidth, k[1] * innerHeight); } catch (e) {} };
    tb.addEventListener('pointerdown', function (e) { var r = P.getBoundingClientRect(); sur = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, oyn: false }; try { tb.setPointerCapture(e.pointerId); } catch (x) {} });
    tb.addEventListener('pointermove', function (e) { if (!sur) return; if (!sur.oyn && Math.abs(e.clientX - sur.x) + Math.abs(e.clientY - sur.y) < 8) return; sur.oyn = true; if (pAcik) pAc(false); e.preventDefault(); yerKoy(e.clientX - sur.dx, e.clientY - sur.dy); });
    tb.addEventListener('pointerup', function () { if (!sur) return; var oyn = sur.oyn; sur = null; if (oyn) { var r = P.getBoundingClientRect(); try { localStorage.setItem(sk, JSON.stringify([r.left / innerWidth, r.top / innerHeight])); } catch (x) {} tb.__surukle = Date.now(); } });
    tb.addEventListener('pointercancel', function () { sur = null; });
    tb.style.touchAction = 'none'; addEventListener('resize', function () { if (P && P.yerYukle) P.yerYukle(); });
    tb.onclick = function () { if (tb.__surukle && Date.now() - tb.__surukle < 400) return; pAc(!pAcik); }; P.querySelector('.hd button').onclick = function () { pAc(false); };
    P.addEventListener('click', function (ev) { var g = ev.target.closest('button[data-git]'); if (g) { var mm = null; try { mm = window.AO_MASA && AO_MASA(); } catch (e) {} if (mm && mm.masa && !mm.bot && !confirm('Şu anki masandan kalkıp ' + g.dataset.kim + '\u2019ın masasına gidilsin mi?')) return; masayaGit(g.dataset.git); return; }
      var a = ev.target.closest('button[data-ad]'); if (!a) { var sr = ev.target.closest('.r'); if (sr) a = sr.querySelector('button[data-ad]'); } if (!a || a.disabled) return; var m = window.AO_MASA && AO_MASA(); if (!m || !m.link) return;
      a.disabled = true; a.textContent = '⏳'; post('/api/davet', { kime: a.dataset.ad, yol: yolOf(m.link), oyun: m.oyun || '' }).then(function (r) { if (r && r.ok) { a.textContent = '✅ Çağrıldı'; a.className = 'ok'; } else { a.disabled = false; a.textContent = '📨 Davet'; tost((r && r.error) || 'Gönderilemedi.'); } }); });
    D.body.appendChild(P); P.yerYukle(); }
  function pAc(ac) { pAcik = ac; if (P && ac && P.style.top) { var r0 = P.getBoundingClientRect(); P.classList.toggle('sag', r0.left + r0.width / 2 > innerWidth / 2); P.classList.toggle('ust', r0.top + r0.height / 2 < innerHeight / 2); } if (P) P.classList.toggle('acik', ac); if (ac && P && P.style.top) setTimeout(function () { var r1 = P.getBoundingClientRect(), dx = 0, dy = 0; if (r1.right > innerWidth - 4) dx = innerWidth - 4 - r1.right; if (r1.left < 4) dx = 4 - r1.left; if (r1.bottom > innerHeight - 4) dy = innerHeight - 4 - r1.bottom; if (r1.top < 4) dy = 4 - r1.top; if (dx || dy) { P.style.left = (parseFloat(P.style.left) + dx) + 'px'; P.style.top = (parseFloat(P.style.top) + dy) + 'px'; } }, 30); if (ac) { pT = Date.now(); pYukle(); } }
  window.AO_ONP = { el: function () { return P; }, ac: function (a) { pAc(a); }, yukle: function () { pYukle(); } }; /* görüşme paneli Çevrimiçi listesini kendi içinde gösterir */
  function pYukle() { if (!P) return; post('/api/cevrimici', {}).then(function (r) { if (!P) return; var L = (r && r.liste) || [], l = P.querySelector('.l');
      var RNK = ['#db2777', '#2563eb', '#d97706', '#059669', '#7c3aed', '#dc2626', '#0891b2', '#65a30d'], renk = function (ad) { var h = 0; for (var q = 0; q < ad.length; q++) h = (h * 31 + ad.charCodeAt(q)) >>> 0; return RNK[h % RNK.length]; };
      var avt = function (x) { var hf = (x.ad || '?').trim().charAt(0).toLocaleUpperCase('tr'); return '<span class="av" style="background:' + renk(x.ad || '') + '">' + esc(hf) + '<i' + (x.durum === 'online' ? ' class="mv"' : '') + '></i></span>'; };
      var bos = L.filter(function (x) { return x.durum !== 'online'; });
      P.querySelector('.stk').innerHTML = L.slice(0, 4).map(avt).join(''); P.querySelector('.sy').textContent = L.length ? L.length + ' çevrimiçi' : 'Çevrimiçi'; try { window.dispatchEvent(new CustomEvent('aoOnSay', { detail: L.length })); } catch (e) {} /* görüşme düğmesinde çevrimiçi sayısı */
      if (pIlk) { pIlk = false; if (bos.length && !pAcik) { pAcik = true; P.classList.add('acik'); } }
      var eski = {}; [].slice.call(l.querySelectorAll('button.ok')).forEach(function (b) { eski[b.dataset.ad] = 1; });
      l.innerHTML = L.length ? L.map(function (x) { var on = x.durum === 'online';
          var alt = on ? '🎮 Online masada · ' + esc(x.yer) : (x.durum === 'bot' ? '🤖 Bilgisayara karşı · ' + esc(x.yer) : esc(x.yer));
          var btn = on ? (x.link ? '<button class="git" data-git="' + esc(x.link) + '" data-kim="' + esc(x.ad) + '">🎮 Masasına git</button>' : '') : (eski[x.ad] ? '<button class="ok" data-ad="' + esc(x.ad) + '" disabled>✅ Çağrıldı</button>' : '<button data-ad="' + esc(x.ad) + '">📨 Davet</button>');
          return '<div class="r">' + avt(x) + '<span class="n">' + esc(x.ad) + '<small>' + alt + '</small></span>' + btn + '</div>'; }).join('')
        : '<div class="bos">Şu an davet edilebilecek kimse yok. Davet et düğmesiyle WhatsApp\'tan gönderebilirsin.</div>'; }); }
  function pBak() { var m = null; try { m = window.AO_MASA && AO_MASA(); } catch (e) {}
    var on = !!(m && m.link && navigator.onLine !== false && ((m.masa && !m.bot) || m.lobi)); /* online masa ya da oyunun online giriş ekranı */
    if (!on) { if (P) { P.remove(); P = null; } pMasa = ''; return; }
    pKur(); P.classList.toggle('masa', !!(m.masa && !m.lobi)); var anah = m.masa || ('lobi:' + m.oyun); if (pMasa !== anah) { pMasa = anah; pSira = false; pIlk = !m.kapali; pAc(false); pT = Date.now(); pYukle(); } /* yeni online masa: çağrılabilecek biri varsa pencere kendiliğinden açılır, yoksa küçük sekme kalır */
    var sira = false; try { sira = !!(window.AO_SIRA && AO_SIRA()); } catch (e) {} if (sira && !pSira && pAcik) pAc(false); pSira = pSira || sira; /* oyun başlayıp sıra gelince kendini toplar */
    if (Date.now() - pT > (pAcik ? 6000 : 15000)) { pT = Date.now(); pYukle(); } }
  setInterval(function () { if (!D.hidden) pBak(); }, 1000);
  return { sheet: sheet, kodSor: kodSor, linkKodu: linkKodu };
})();

/* ===== yöneticinin seçtiği tema: oyunların menü/lobi ekranlarına da uygulanır (masalara dokunmaz); sunucudan gelir, güncelleme gerekmez ===== */
(function () {
  if (window.__AO_TEMA_FS) return; window.__AO_TEMA_FS = 1;
  var p = location.pathname; if (p === '/' || p === '/home' || p === '/home.html' || /yonetim|preview/.test(p) || window !== window.top) return;
  var BG = { yilbasi: 'radial-gradient(80% 50% at 50% 0%,#1f3d7a,#0b1636 60%,#050a1c)', kahve: 'radial-gradient(70% 55% at 50% 40%,#1f7a4a,#0f4a2c 60%,#082616)', vitrin: 'linear-gradient(180deg,#1a1033,#2b1450 45%,#12091f)',
    nese: 'linear-gradient(160deg,#4f8ff7,#a55eea 50%,#ff9f43)', kardan: 'radial-gradient(90% 60% at 50% 0%,#2f5bff,#1534c4 45%,#0a1a8a 80%,#071266)', okyanus: 'linear-gradient(180deg,#0a4d68,#088395 55%,#05bfdb)', gunbatimi: 'linear-gradient(180deg,#2d1b4e,#8e3b62 45%,#f08a4b 85%,#ffc36b)', yeniyil: 'radial-gradient(90% 55% at 50% 0%,#4a3488,#1a1142 50%,#07051a 85%)' };
  var t = 'sik'; try { t = localStorage.getItem('ao_tema') || 'sik'; } catch (e) {}
  var azHareket = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var st = document.createElement('style'), bg = document.createElement('div'); bg.id = 'aoTemaBg';
  st.textContent = 'html.aot body{background:none!important}html.aot #scrBatak,html.aot #scrPisti,html.aot #scrTop{background:transparent!important}' +
    '#aoTemaBg{position:fixed;top:-120px;bottom:-160px;left:0;right:0;z-index:-1;pointer-events:none;display:none}html.aot #aoTemaBg{display:block}' +
    '#aoKar{position:fixed;inset:0;pointer-events:none;z-index:60;display:none}html.aok #aoKar{display:block}';
  var c = null, x, F = [], W = 0, H = 0, last = 0, kr = null, raf = 0;
  function boy() { if (!c) return; var d = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); }
  function karKur() { karSil(); return; /* kar yağışı yalnız ana menüde; oyunlarda hiç yağmaz */ if (!(t === 'yilbasi' || t === 'kardan') || azHareket) return;
    c = document.createElement('canvas'); c.id = 'aoKar'; document.body.appendChild(c); x = c.getContext('2d'); boy(); addEventListener('resize', boy);
    if (!kr) { kr = document.createElement('canvas'); kr.width = kr.height = 32; var k = kr.getContext('2d'); k.translate(16, 16); k.strokeStyle = '#fff'; k.lineWidth = 2; k.lineCap = 'round';
      for (var a = 0; a < 6; a++) { k.beginPath(); k.moveTo(0, 0); k.lineTo(0, -13); k.moveTo(0, -8); k.lineTo(-4, -12); k.moveTo(0, -8); k.lineTo(4, -12); k.stroke(); k.rotate(Math.PI / 3); } }
    F = []; var n = Math.min(t === 'kardan' ? 150 : 120, Math.round(W * H / (t === 'kardan' ? 6000 : 7500)));
    for (var i = 0; i < n; i++) { var z = Math.random(); F.push({ x: Math.random() * W, y: Math.random() * H, r: .8 + z * 2.6, v: .5 + z * 1.5, s: Math.random() * 6.28, k: Math.random() < .22, a: Math.random() * 6.28, o: .55 + z * .45 }); }
    raf = requestAnimationFrame(ad); }
  function karSil() { if (!c) return; cancelAnimationFrame(raf); removeEventListener('resize', boy); c.remove(); c = null; }
  function ad(tm) { raf = requestAnimationFrame(ad); if (document.hidden || !document.documentElement.classList.contains('aok') || tm - last < 33) return; last = tm; x.clearRect(0, 0, W, H); x.fillStyle = '#fff';
    F.forEach(function (f) { f.y += f.v; f.s += .025; f.x += Math.sin(f.s) * .5 + .15; if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; } if (f.x > W + 8) f.x = -8; x.globalAlpha = f.o;
      if (f.k) { f.a += .01; var z = f.r * 4.2; x.save(); x.translate(f.x, f.y); x.rotate(f.a); x.drawImage(kr, -z / 2, -z / 2, z, z); x.restore(); } else { x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill(); } });
    x.globalAlpha = 1; }
  /* tam ekran: telefonun alt çubuğu ve kenar boşlukları da tema renginde olsun, altta beyaz şerit kalmasın */
  function zemin() { var h = document.documentElement, renk = '';
    if (BG[t]) { var m = BG[t].match(/#[0-9a-f]{6}/gi); renk = m ? m[m.length - 1] : ''; }
    else if (document.body) { var cs = getComputedStyle(document.body); renk = cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : ''; if (!renk) { var m2 = (cs.backgroundImage || '').match(/rgba?\([^)]*\)|#[0-9a-f]{6}/gi); renk = m2 ? m2[m2.length - 1] : ''; } }
    h.style.backgroundColor = renk || ''; }
  function uygula(yeni) { t = BG[yeni] ? yeni : 'sik'; try { localStorage.setItem('ao_tema', t); } catch (e) {} bg.style.background = BG[t] || 'none'; karKur(); bak(); zemin(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { zemin(); }); else setTimeout(zemin, 0); addEventListener('load', function () { zemin(); });
  function bak() { var m = null; try { m = window.AO_MASA && AO_MASA(); } catch (e) {} var oyunda = !!(m && m.masa), h = document.documentElement.classList;
    if (!oyunda && /^\/(okey|kahvehane)/.test(p)) { var sm = document.getElementById('startMenu'); oyunda = !!(sm && sm.classList.contains('hidden')); }
    h.toggle('aot', !!BG[t] && !oyunda && !/^\/(okey|kahvehane)/.test(p)); h.toggle('aok', !!c && !oyunda); }
  function cek() { (window.__aoFetch || fetch)('/api/tema', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (j && j.tema && j.tema !== t) uygula(j.tema); }).catch(function () {}); }
  function bas() { document.head.appendChild(st); document.body.appendChild(bg); uygula(t); cek(); setInterval(bak, 800); setInterval(function () { if (!document.hidden) cek(); }, 60e3);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) cek(); }); }
  if (document.body) bas(); else document.addEventListener('DOMContentLoaded', bas);
})();

/* ===== İkram: Çaycı Hüseyin (masalarda ☕). Şarj dostu: ayrı bağlantı yok, ikramlar 5 sn'lik davet kontrolüyle gelir; animasyon yalnız ikram anında birkaç saniye oynar ===== */
(function () {
  if (window.AO_IKRAM || window !== window.top) return;
  var D = document, p = location.pathname;
  if (!/^\/(okey|tavla|batak|iskambil|pisti|yedili|bilardo)/.test(p)) return;
  function LS(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }
  var AD = { cay: 'Çay', oralet: 'Oralet' }, RENK = { cay: ['#b8321a', '#5e0f04'], oralet: ['#ff9a1a', '#b65300'] }, nB = 0;
  function bardak(tur, buhar) { var id = 'ik' + (nB++), r = RENK[tur] || RENK.cay;
    var DIS = 'M27 18 C27 22 29 30 33 40 C37 50 40 58 40 66 C40 76 31 84 31 98 C31 112 40 120 50 120 C60 120 69 112 69 98 C69 84 60 76 60 66 C60 58 63 50 67 40 C71 30 73 22 73 18 Z';
    var IC = 'M30 26 C31 32 33 38 36 44 C39 52 42 59 42 66 C42 77 34 85 34 98 C34 109 41 115 50 115 C59 115 66 109 66 98 C66 85 58 77 58 66 C58 59 61 52 64 44 C67 38 69 32 70 26 Z';
    return '<svg viewBox="0 -14 100 160"><defs><clipPath id="c' + id + '"><path d="' + IC + '"/></clipPath><linearGradient id="t' + id + '" x1="0" x2="1"><stop offset="0" stop-color="' + r[1] + '"/><stop offset=".3" stop-color="' + r[0] + '"/><stop offset=".5" stop-color="' + r[0] + '" stop-opacity=".85"/><stop offset=".75" stop-color="' + r[0] + '"/><stop offset="1" stop-color="' + r[1] + '"/></linearGradient></defs>' +
      (buhar ? '<g class="ikBh"><path d="M42 12 c-5 -6 4 -10 -1 -17"/><path d="M50 10 c-5 -6 4 -10 -1 -17"/><path d="M58 12 c-5 -6 4 -10 -1 -17"/></g>' : '') +
      '<ellipse cx="50" cy="128" rx="40" ry="9" fill="#9a0f22"/><ellipse cx="50" cy="126" rx="40" ry="9" fill="#f6f2ea"/><ellipse cx="50" cy="126" rx="34" ry="6.8" fill="none" stroke="#c8102e" stroke-width="1.8"/><ellipse cx="50" cy="126" rx="31" ry="6" fill="none" stroke="#d4a72c" stroke-width="1"/>' +
      '<path d="M70 124 L91 118" stroke="#c9d0d6" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="68" cy="124.6" rx="4.2" ry="2.4" fill="#dfe5ea" transform="rotate(-15 68 124.6)"/>' +
      '<path d="' + DIS + '" fill="rgba(220,235,245,.18)" stroke="rgba(255,255,255,.9)" stroke-width="1.2"/><g clip-path="url(#c' + id + ')"><rect x="20" y="32" width="60" height="90" fill="url(#t' + id + ')"/><ellipse cx="50" cy="32" rx="16" ry="2.2" fill="#fff" opacity=".22"/></g>' +
      '<path d="M38 113 C42 119 58 119 62 113 C60 120 40 120 38 113Z" fill="rgba(255,255,255,.55)"/><path d="M32 24 C34 33 37 42 40 50" stroke="#fff" stroke-width="2.6" fill="none" opacity=".75" stroke-linecap="round"/><path d="M37 88 C35 96 36 104 39 109" stroke="#fff" stroke-width="2.4" fill="none" opacity=".6" stroke-linecap="round"/>' +
      '<ellipse cx="50" cy="18" rx="23" ry="3" fill="none" stroke="#f0cf6a" stroke-width="2"/></svg>'; }
  function mini(tur) { var r = RENK[tur] || RENK.cay; return '<path d="M27 18 C27 30 40 52 40 66 C40 76 31 84 31 98 C31 112 40 120 50 120 C60 120 69 112 69 98 C69 84 60 76 60 66 C60 52 73 30 73 18Z" fill="' + r[0] + '" stroke="#fff" stroke-width="4"/><ellipse cx="50" cy="18" rx="23" ry="4" fill="none" stroke="#f0cf6a" stroke-width="5"/>'; }
  function huseyin(tur) { return '<svg viewBox="0 0 150 240"><g class="gv"><g><path d="M22 34 C22 18 46 18 46 34" stroke="#c9a640" stroke-width="3" fill="none"/><path d="M34 22 L14 70 M34 22 L54 70 M34 22 L34 66" stroke="#c9a640" stroke-width="1.8"/><ellipse cx="34" cy="72" rx="26" ry="6" fill="#b88a2a"/><ellipse cx="34" cy="70" rx="26" ry="6" fill="#e5c25b"/>' +
      '<g transform="translate(14,44) scale(.2)">' + mini(tur) + '</g><g transform="translate(27,42) scale(.2)">' + mini(tur) + '</g><g transform="translate(40,44) scale(.2)">' + mini(tur) + '</g></g>' +
      '<path d="M48 108 C40 90 36 70 34 40" stroke="#f3f0ea" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="34" cy="38" r="7" fill="#e8b48a"/>' +
      '<path d="M50 96 C50 88 100 88 100 96 L104 170 L46 170Z" fill="#f3f0ea"/><path d="M50 96 L64 96 L75 150 L86 96 L100 96 L104 170 L46 170Z" fill="#2b2b33"/><circle cx="75" cy="128" r="2" fill="#d4a72c"/><circle cx="75" cy="142" r="2" fill="#d4a72c"/><path d="M66 96 L75 112 L84 96" fill="#f3f0ea"/><path d="M71 98 L75 106 L79 98Z" fill="#9a0f22"/>' +
      '<path d="M101 104 C112 122 114 140 110 156" stroke="#f3f0ea" stroke-width="13" stroke-linecap="round" fill="none"/><circle cx="110" cy="158" r="7" fill="#e8b48a"/><path d="M104 160 L116 162 L113 176 L106 174Z" fill="#fff" stroke="#ddd"/>' +
      '<rect x="68" y="80" width="14" height="12" fill="#e8b48a"/><ellipse cx="75" cy="62" rx="22" ry="25" fill="#f0c29a"/><path d="M53 58 C52 36 98 34 97 58 C94 46 86 42 75 42 C64 42 56 46 53 58Z" fill="#2a1a12"/><ellipse cx="53" cy="64" rx="3.5" ry="6" fill="#e8b48a"/><ellipse cx="97" cy="64" rx="3.5" ry="6" fill="#e8b48a"/>' +
      '<path d="M62 54 L70 52 M80 52 L88 54" stroke="#2a1a12" stroke-width="3" stroke-linecap="round"/><circle cx="66" cy="60" r="2.6" fill="#2a1a12"/><circle cx="84" cy="60" r="2.6" fill="#2a1a12"/><path d="M75 60 C73 66 72 70 76 71" stroke="#c48a63" stroke-width="2" fill="none"/>' +
      '<path d="M75 73 C68 70 60 72 56 78 C62 77 66 78 70 77 C72 76 74 75 75 75 C76 75 78 76 80 77 C84 78 88 77 94 78 C90 72 82 70 75 73Z" fill="#2a1a12"/><path d="M68 80 C72 84 78 84 82 80" stroke="#8a3a2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="62" cy="68" rx="4" ry="2.4" fill="#ff9a8a" opacity=".5"/><ellipse cx="88" cy="68" rx="4" ry="2.4" fill="#ff9a8a" opacity=".5"/></g>' +
      '<g class="ba1"><path d="M62 168 L58 222" stroke="#3a3a44" stroke-width="14" stroke-linecap="round"/><ellipse cx="55" cy="226" rx="11" ry="5" fill="#1a1a1a"/></g><g class="ba2"><path d="M88 168 L92 222" stroke="#3a3a44" stroke-width="14" stroke-linecap="round"/><ellipse cx="95" cy="226" rx="11" ry="5" fill="#1a1a1a"/></g></svg>'; }
  var cssOk = false;
  function css() { if (cssOk) return; cssOk = true; var st = D.createElement('style');
    st.textContent = '#ikBtn{touch-action:none;user-select:none;-webkit-user-select:none;position:fixed;left:calc(8px + var(--sa_left,env(safe-area-inset-left,0px)));top:calc(96px + var(--sa_top,env(safe-area-inset-top,0px)));z-index:99930;width:42px;height:42px;border-radius:50%;border:0;padding:0;background:linear-gradient(180deg,#ffe08a,#e2a93b);font-size:21px;box-shadow:0 3px 0 #8a5a12,0 6px 12px #0007;cursor:pointer;opacity:.9;display:none}' +
      'html.ikVar #ikBtn{display:block}html.frot #ikBtn{left:calc(8px + env(safe-area-inset-top,0px));top:calc(96px + env(safe-area-inset-right,0px))}@media (orientation:portrait){html.ikTavla #ikBtn{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 96px)}html.ikTavla #ikMenu{top:auto;bottom:calc(env(safe-area-inset-bottom,0px) + 80px)}}#ikBtn:active{transform:translateY(2px)}' +
      '#ikMenu{position:fixed;left:56px;top:calc(env(safe-area-inset-top,0px) + 80px);z-index:99975;background:#fffaf0;color:#3a2410;border-radius:18px;padding:8px;width:220px;box-shadow:0 14px 30px #000a;font-family:system-ui,-apple-system,sans-serif}' +
      '#ikMenu .ic{display:grid;grid-template-columns:1fr 1fr;gap:6px}#ikMenu button{border:0;background:#f3ead8;border-radius:12px;padding:5px;font:800 13px system-ui;color:#3a2410;cursor:pointer}#ikMenu button.on{background:#2f9e5b;color:#fff}' +
      '#ikMenu .ic svg{width:100%;height:58px;display:block}#ikMenu .km{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}#ikMenu .km button{flex:1 1 45%;font-size:12px;padding:7px 4px}#ikMenu h4{margin:2px 0 6px;font-size:13px;text-align:center}' +
      '#ikSah{position:fixed;inset:0;z-index:99950;pointer-events:none;overflow:hidden}' +
      '#ikSah .hu{position:absolute;bottom:24%;width:110px;height:176px;transition:left 1.5s linear}#ikSah .hu svg{width:100%;height:100%;overflow:visible}' +
      '#ikSah .hu.yur .gv{animation:ikYur .4s ease-in-out infinite}#ikSah .hu.yur .ba1{animation:ikBa .4s ease-in-out infinite alternate;transform-origin:62px 170px}#ikSah .hu.yur .ba2{animation:ikBa .4s ease-in-out infinite alternate-reverse;transform-origin:88px 170px}' +
      '@keyframes ikYur{50%{transform:translateY(-5px)}}@keyframes ikBa{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}' +
      '#ikSah .bl{position:absolute;left:62%;top:-10px;background:#fffaf0;color:#3a2410;font:900 17px system-ui;padding:8px 12px;border-radius:16px;white-space:nowrap;box-shadow:0 8px 18px #0008;opacity:0;transform:scale(.6);transform-origin:0 100%;transition:.25s}' +
      '#ikSah .bl::after{content:"";position:absolute;left:10px;bottom:-9px;border:10px solid transparent;border-top-color:#fffaf0;border-bottom:0}#ikSah .bl.on{opacity:1;transform:scale(1)}' +
      '#ikSah .us{position:absolute;left:50%;top:22%;transform:translate(-50%,-14px);background:#c8102e;color:#fff;font:900 15px system-ui;padding:8px 14px;border-radius:14px;box-shadow:0 0 0 3px #f6c94a,0 10px 20px #0009;opacity:0;transition:.35s;max-width:92vw;text-align:center}#ikSah .us.on{opacity:1;transform:translate(-50%,0)}' +
      '#ikSah .bd{position:absolute;left:24%;bottom:30%;width:54px;height:86px;transform:translateX(-50%) scale(.2);opacity:0;transition:transform .4s cubic-bezier(.3,1.6,.5,1),opacity .3s;filter:drop-shadow(0 6px 8px #0008)}#ikSah .bd.on{transform:translateX(-50%) scale(1);opacity:1}' +
      '#ikSah .bd svg{width:100%;height:100%}.ikBh path{fill:none;stroke:#fff;stroke-width:2.6;stroke-linecap:round;opacity:0;animation:ikBh 2.6s ease-in-out 3}.ikBh path:nth-child(2){animation-delay:.9s}.ikBh path:nth-child(3){animation-delay:1.7s}' +
      '@keyframes ikBh{0%{opacity:0;transform:translateY(6px)}30%{opacity:.6}100%{opacity:0;transform:translateY(-14px)}}' +
      '@media (prefers-reduced-motion:reduce){#ikSah .hu{transition:none}#ikSah .hu .gv,#ikSah .hu .ba1,#ikSah .hu .ba2,.ikBh path{animation:none!important}}';
    D.head.appendChild(st); }
  function masa() { var m = null; try { m = window.AO_MASA && AO_MASA(); } catch (e) {} if (!m) m = {};
    var yerelOkey = /^\/(okey|kahvehane)/.test(p) && !m.masa && D.getElementById('startMenu') && D.getElementById('startMenu').classList.contains('hidden');
    return { var: !!m.masa || yerelOkey, id: m.masa || '', kisiler: (m.kisiler || []).slice(0, 6), online: !!m.masa && !/^y/.test(m.masa) && (m.kisiler || []).length > 0 }; }
  function dat(s) { var v = s.toLocaleLowerCase('tr').replace(/[^aeıioöuü]/g, ''), son = v.slice(-1); return s + "'" + (/[aeıioöuü]$/i.test(s) ? 'y' : '') + (/[aıou]/.test(son) ? 'a' : 'e'); }
  var btn = null, mesgul = false, gorulen = {};
  function kur() { css(); if (p.indexOf('/tavla') === 0) D.documentElement.classList.add('ikTavla'); btn = D.createElement('button'); btn.id = 'ikBtn'; btn.type = 'button'; btn.title = 'İkram et'; btn.textContent = '☕'; D.body.appendChild(btn);
    var suruklendi = false;
    btn.onclick = function (e) { e.stopPropagation(); if (suruklendi) { suruklendi = false; return; } var o = D.getElementById('ikMenu'); if (o) { o.remove(); return; } menuAc(); };
    /* parmakla sürüklenebilir; yeri bu oyun ve ekran yönü için hatırlanır */
    function anahtar() { var h = D.documentElement.classList; return 'ao_ikyer_' + (p.split('/')[1] || '') + '_' + (h.contains('frot') ? 'r' : (innerWidth > innerHeight ? 'y' : 'd')); }
    function sinir() { var cb = getComputedStyle(D.body).transform !== 'none' ? D.body : D.documentElement; /* yan Okey: gövde döndürülmüş, düğme onun içinde */ return { W: cb.clientWidth || innerWidth, H: cb.clientHeight || innerHeight }; }
    /* kamera çentiği / ekran kenarı: düğme oraya giremesin */
    function guvenli() { var pr = D.createElement('div'); pr.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:var(--sa_top,env(safe-area-inset-top,0px)) var(--sa_right,env(safe-area-inset-right,0px)) var(--sa_bottom,env(safe-area-inset-bottom,0px)) var(--sa_left,env(safe-area-inset-left,0px))';
      D.body.appendChild(pr); var cs = getComputedStyle(pr), g = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 }; pr.remove(); if (D.documentElement.classList.contains('frot')) g = { l: g.t, t: g.r, r: g.b, b: g.l }; /* yan çevrilmiş Okey: kamera tarafı soldadır */ return g; }
    function koy(x, y) { var s = sinir(), g = guvenli(); x = Math.max(4 + g.l, Math.min(s.W - 46 - g.r, x)); y = Math.max(4 + g.t, Math.min(s.H - 46 - g.b, y)); btn.style.left = x + 'px'; btn.style.top = y + 'px'; btn.style.bottom = 'auto'; return [x, y]; }
    function yukle() { if (getComputedStyle(btn).display === 'none') return; var v = null; try { v = JSON.parse(localStorage.getItem(anahtar()) || 'null'); } catch (e) {} if (v) { var s = sinir(); koy(v[0] * s.W, v[1] * s.H); } else { btn.style.left = ''; btn.style.top = ''; btn.style.bottom = ''; } }
    var sy = null, gv = null;
    btn.addEventListener('pointerdown', function (e) { var r0 = btn.getBoundingClientRect(), x0 = btn.offsetLeft, y0 = btn.offsetTop;
      /* ekran döndürülmüş olabilir (yan Okey): parmak hareketini düğmenin kendi yönüne çevir */
      btn.style.left = (x0 + 10) + 'px'; btn.style.top = y0 + 'px'; btn.style.bottom = 'auto'; var r1 = btn.getBoundingClientRect(); btn.style.left = x0 + 'px'; btn.style.top = (y0 + 10) + 'px'; var r2 = btn.getBoundingClientRect(); btn.style.top = y0 + 'px';
      var a = (r1.left - r0.left) / 10, c = (r1.top - r0.top) / 10, bb = (r2.left - r0.left) / 10, d = (r2.top - r0.top) / 10, det = a * d - bb * c || 1;
      sy = { px: e.clientX, py: e.clientY, x0: x0, y0: y0, i: [d / det, -bb / det, -c / det, a / det], oynadi: false }; try { btn.setPointerCapture(e.pointerId); } catch (x) {} });
    btn.addEventListener('pointermove', function (e) { if (!sy) return; var dx = e.clientX - sy.px, dy = e.clientY - sy.py; if (!sy.oynadi && Math.abs(dx) + Math.abs(dy) < 8) return; sy.oynadi = true;
      koy(sy.x0 + sy.i[0] * dx + sy.i[1] * dy, sy.y0 + sy.i[2] * dx + sy.i[3] * dy); var o = D.getElementById('ikMenu'); if (o) o.remove(); });
    function birak() { if (!sy) return; if (sy.oynadi) { suruklendi = true; var s = sinir(); try { localStorage.setItem(anahtar(), JSON.stringify([btn.offsetLeft / s.W, btn.offsetTop / s.H])); } catch (e) {} setTimeout(function () { suruklendi = false; }, 400); } sy = null; }
    btn.addEventListener('pointerup', birak); btn.addEventListener('pointercancel', birak);
    var sonAn = ''; setInterval(function () { if (D.hidden || getComputedStyle(btn).display === 'none') return; var k = anahtar(); if (k !== sonAn) { sonAn = k; yukle(); }
      var s = sinir(), x = btn.offsetLeft, y = btn.offsetTop; if (x < -10 || y < -10 || x > s.W - 20 || y > s.H - 20) { try { localStorage.removeItem(k); } catch (e) {} btn.style.left = ''; btn.style.top = ''; btn.style.bottom = ''; } }, 1000);
    addEventListener('resize', function () { sonAn = ''; }); D.addEventListener('visibilitychange', function () { if (!D.hidden) sonAn = ''; });
    setInterval(function () { if (D.hidden) return; var v = masa().var; D.documentElement.classList.toggle('ikVar', v); if (!v) { var o = D.getElementById('ikMenu'); if (o) o.remove(); } }, 1000); }
  function menuAc() { var m = masa(), tur = 'cay', kime = ''; var g = D.createElement('div'); g.id = 'ikMenu';
    function ciz() { g.innerHTML = '<h4>☕ Çaycı Hüseyin</h4><div class="ic">' + Object.keys(AD).map(function (k) { return '<button data-t="' + k + '" class="' + (k === tur ? 'on' : '') + '">' + bardak(k) + AD[k] + '</button>'; }).join('') + '</div>' +
      '<div class="km"><button data-k="" style="background:#c8102e;color:#fff">Herkese</button>' + m.kisiler.map(function (n) { return '<button data-k="' + esc(n) + '" style="background:#2f9e5b;color:#fff">' + esc(n) + '</button>'; }).join('') + '</div>'; }
    ciz(); g.onclick = function (e) { e.stopPropagation(); var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.t) { tur = b.dataset.t; ciz(); } else if (b.dataset.k != null) { g.remove(); gonder(tur, b.dataset.k); } };
    D.body.appendChild(g); yerles(g); setTimeout(function () { D.addEventListener('click', function k() { g.remove(); D.removeEventListener('click', k); }); }, 0); }
  function yerles(g) { var cb = getComputedStyle(D.body).transform !== 'none' ? D.body : D.documentElement, W = cb.clientWidth || innerWidth, H = cb.clientHeight || innerHeight;
    var x = btn.offsetLeft, y = btn.offsetTop, gw = g.offsetWidth, gh = g.offsetHeight;
    var l, t; if (x + 50 + gw < W) { l = x + 50; t = y - 20; } else if (x - gw - 8 > 0) { l = x - gw - 8; t = y - 20; } else { l = Math.min(Math.max(4, x - gw / 2 + 21), W - gw - 4); t = y + 50 + gh < H ? y + 50 : y - gh - 8; }
    t = Math.min(Math.max(4, t), Math.max(4, H - gh - 4));
    g.style.left = l + 'px'; g.style.top = t + 'px'; g.style.bottom = 'auto'; g.style.transform = 'none'; }
  function gonder(tur, kime) { if (mesgul) return; var m = masa(), ben = LS('tb_name') || 'Ben';
    if (m.online && window.__aoPost) __aoPost('/api/ikram', { masa: m.id, kime: kime, tur: tur }).then(function (j) { if (j && j.id) gorulen[j.id] = 1; });
    cayCal(1.5); /* iPhone: dokunuş anında kurulur; Hüseyin gelip "Çaylarrr" balonu çıkınca çalar */
    oynat({ kimden: ben, kime: kime, tur: tur }, true); }
  function oynat(ev, benGonderdim) { if (mesgul || D.hidden) return; mesgul = true;
    if (!benGonderdim) cayCal(1.5);
    var ben = (LS('tb_name') || '').toLocaleLowerCase('tr'), tek = !!ev.kime, banaMi = !benGonderdim && (!ev.kime || ev.kime.toLocaleLowerCase('tr') === ben), ad = AD[ev.tur] || 'Çay';
    var s = D.createElement('div'); s.id = 'ikSah';
    var yazi = tek ? esc(ev.kimden) + ': “Hüseyin, ' + ad.toLocaleLowerCase('tr') + ' ver ' + esc(dat(ev.kime)) + '!”' : esc(ev.kimden) + ' herkese ' + ad.toLocaleLowerCase('tr') + ' ısmarladı!';
    s.innerHTML = '<div class="us">' + yazi + '</div><div class="hu yur" style="left:calc(100% + 20px)">' + huseyin(ev.tur) + '<div class="bl">' + (tek ? ad + ' geldiii!' : (ev.tur === 'cay' ? 'Çaylarrr! ☕' : 'Oraletleeer! 🍊')) + '</div></div>' + (banaMi ? '<div class="bd">' + bardak(ev.tur, 1) + '</div>' : '');
    D.body.appendChild(s); var hu = s.querySelector('.hu'), bl = s.querySelector('.bl'), us = s.querySelector('.us'), bd = s.querySelector('.bd');
    requestAnimationFrame(function () { requestAnimationFrame(function () { us.classList.add('on'); hu.style.left = 'calc(42% - 55px)'; }); });
    setTimeout(function () { hu.classList.remove('yur'); bl.classList.add('on');  try { if (banaMi && navigator.vibrate) navigator.vibrate(60); } catch (e) {} }, 1550);
    setTimeout(function () { if (bd) { bd.classList.add('on'); tik(); } }, 2100);
    setTimeout(function () { bl.classList.remove('on'); hu.classList.add('yur'); hu.style.left = '-130px'; us.classList.remove('on'); }, 3600);
    setTimeout(function () { hu.remove(); mesgul = false; }, 5300);
    setTimeout(function () { if (bd) bd.classList.remove('on'); }, 8200);
    setTimeout(function () { s.remove(); }, 8800); }
  /* ses: telefonun kendi Türkçe sesiyle "Çaylarrr!" + bardak tıkırtısı; dosya yok, sessizdeyse çalmaz */
  function sesli(yazi) { try { if (LS('ao_mute') === '1' || D.hidden || !window.speechSynthesis) return; var u = new SpeechSynthesisUtterance(yazi); u.lang = 'tr-TR';
    var v = speechSynthesis.getVoices().filter(function (x) { return /^tr/i.test(x.lang); }); var e = v.filter(function (x) { return /male|erkek|cem|tolga|ahmet/i.test(x.name) && !/female/i.test(x.name); })[0] || v[0]; if (e) u.voice = e;
    u.rate = 0.82; u.pitch = 0.75; u.volume = 1; if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u); } catch (x) {} }
  var AC = null;
  function tik() { try { if (LS('ao_mute') === '1' || D.hidden) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    [0, 0.11].forEach(function (g) { var t = AC.currentTime + g; [2637, 3951, 5274].forEach(function (f, k) { var o = AC.createOscillator(), v = AC.createGain(); o.type = 'sine'; o.frequency.value = f * (g ? 1.06 : 1);
      v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.16 / (k + 1), t + 0.004); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); o.connect(v); v.connect(AC.destination); o.start(t); o.stop(t + 0.4); }); }); } catch (x) {} }
  /* iPhone/Android ses kilidi: ilk dokunuşta sesi aç (sonradan gelen ikramlar da çalabilsin) */
  var konustu = false;
  D.addEventListener('pointerdown', function () { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } catch (x) {}
    if (!konustu) { konustu = true; cayHazirla(); try { var s0 = AC.createBufferSource(); s0.buffer = AC.createBuffer(1, 1, 22050); s0.connect(AC.destination); s0.start(0); } catch (x) {} } }, true);
  /* Özgür'ün kendi sesi: "Çaylaaar!" (6 KB, sayfayla birlikte telefonda saklanır; bir kez çözülür, sonra anında çalar) */
  var CAY_SES = '/ses/caylar.mp3', cayBuf = null, cayYuk = null;
  function cayHazirla() { if (cayBuf || cayYuk) return cayYuk; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (x) { return null; }
    cayYuk = fetch(CAY_SES).then(function (r) { return r.arrayBuffer(); }).then(function (ab) { return new Promise(function (ok, no) { AC.decodeAudioData(ab, ok, no); }); }).then(function (bf) { cayBuf = bf; return bf; }).catch(function () { cayYuk = null; }); return cayYuk; }
  function cayCal(gec) { gec = gec || 0; try { if (LS('ao_mute') === '1' || D.hidden) return; AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    function cal(bf) { var s = AC.createBufferSource(), g = AC.createGain(); g.gain.value = 1; s.buffer = bf; s.connect(g); g.connect(AC.destination); s.start(AC.currentTime + gec); }
    var t0 = Date.now(); if (cayBuf) cal(cayBuf); else { var p = cayHazirla(); if (p) p.then(function (bf) { if (bf) { gec = Math.max(0, gec - (Date.now() - t0) / 1000); cal(bf); } }); } } catch (x) {} }
  var kuyruk = [];
  window.__aoIkSon = 0;
  window.AO_IKRAM = { geldi: function (L) { var ben = (LS('tb_name') || '').toLocaleLowerCase('tr');
    (L || []).forEach(function (ev) { if (ev.id > window.__aoIkSon) window.__aoIkSon = ev.id; if (gorulen[ev.id]) return; gorulen[ev.id] = 1; if (ev.yas > 12000) return; /* bayatsa (sayfa yeni açıldı) oynatma */ if ((ev.kimden || '').toLocaleLowerCase('tr') === ben) return; kuyruk.push(ev); });
    (function sira() { if (!kuyruk.length) return; if (mesgul) { setTimeout(sira, 1500); return; } oynat(kuyruk.shift()); if (kuyruk.length) setTimeout(sira, 6000); })(); } };
  if (D.body) kur(); else D.addEventListener('DOMContentLoaded', kur);
})();

/* ---------- DURAKLAT (⏸): online olmayan oyunlarda. Durunca bütün sayaçlar, çizim döngüleri, sesler ve CSS hareketleri bekler: şarj neredeyse hiç harcanmaz.
   Ekrana dokununca kaldığı yerden devam eder. Uygulamadan çıkınca (arka plana alınca) da kendiliğinden durur. ---------- */
(function () {
  if (window.__aoDur) return; window.__aoDur = 1; var D = document, YOL = location.pathname;
  if (!/^\/(okey|kahvehane|tavla|iskambil|pisti|yedili|bilardo|blok|dama|mangala|kizma)\/?$/.test(YOL)) return;
  /* Blok Patlat'taki gibi: üstteki oyuncu/puan kutusuna bir dokunuş oyunu durdurur (kâğıt oyunlarında kenardaki ⏸ düğmesi) */
  var HEDEF = { '/blok': '#puan' }[YOL.replace(/\/$/, '')] || null; /* Blok'ta puan kutusu da durdurur */
  var dur = false, bekleyen = [], ACler = [], oST = window.setTimeout, oSI = window.setInterval, oRAF = window.requestAnimationFrame ? window.requestAnimationFrame.bind(window) : null;
  window.setTimeout = function (f, ms) { var a = Array.prototype.slice.call(arguments, 2); if (typeof f !== 'function') return oST(f, ms); return oST(function () { if (dur) bekleyen.push(function () { f.apply(null, a); }); else f.apply(null, a); }, ms); };
  window.setInterval = function (f, ms) { var a = Array.prototype.slice.call(arguments, 2); if (typeof f !== 'function') return oSI(f, ms); return oSI(function () { if (!dur) f.apply(null, a); }, ms); };
  if (oRAF) window.requestAnimationFrame = function (f) { if (dur) { bekleyen.push(function () { oRAF(f); }); return 0; } return oRAF(f); };
  ['AudioContext', 'webkitAudioContext'].forEach(function (n) { var A = window[n]; if (!A) return; var Y = function () { var c = new (Function.prototype.bind.apply(A, [null].concat(Array.prototype.slice.call(arguments))))(); ACler.push(c); return c; }; Y.prototype = A.prototype; window[n] = Y; });
  /* oyun durdurulabilir mi: sayfa kendisi söyleyebilir (AO_DURAKLAT), yoksa masa bilgisinden: masa yoksa (giriş ekranı) ya da online ise hayır */
  function olur() { try { if (window.AO_DURAKLAT) return !!window.AO_DURAKLAT(); var m = window.AO_MASA && window.AO_MASA(); if (!m || !m.masa) return false; if (m.bot === false) return false;
      if (/^\/(iskambil|pisti|yedili)/.test(YOL)) return /^y/.test(m.masa); return true; } catch (e) { return false; } }
  var bt, ek;
  var durT = 0; function durdur() { if (dur || !olur()) return; dur = true; durT = Date.now(); D.documentElement.classList.add('aoDur'); ACler.forEach(function (c) { try { if (c.state === 'running') c.suspend(); } catch (e) {} }); ek.style.display = 'flex'; }
  function devam() { if (!dur) return; dur = false; D.documentElement.classList.remove('aoDur'); ek.style.display = 'none'; ACler.forEach(function (c) { try { if (c.state !== 'closed') { var pr = c.resume(); if (pr && pr.catch) pr.catch(function () {}); } } catch (e) {} }); /* kapanmış ses motoru: 'Context is closed' hatası vermesin */ var L = bekleyen; bekleyen = []; L.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
  function kur() {
    var st = D.createElement('style'); st.textContent = 'html.aoDur *,html.aoDur *::before,html.aoDur *::after{animation-play-state:paused!important;transition:none!important}'
      + '#aoDurB{position:fixed;left:0;top:44%;z-index:9998;border:0;border-radius:0 14px 14px 0;padding:12px 11px 12px 8px;font-size:20px;font-weight:900;background:linear-gradient(180deg,#ffe08a,#f2bf4a);color:#3b2a1d;box-shadow:0 4px 0 #a5762a,0 6px 14px rgba(0,0,0,.35);display:none;cursor:pointer;font-family:inherit}'
      + '#aoDurE{position:fixed;inset:0;z-index:9999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(8,6,4,.78);color:#fff3d6;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;text-align:center;padding:20px;-webkit-user-select:none;user-select:none}'
      + '#aoDurE b{font-size:64px;line-height:1}#aoDurE h2{margin:0;font-size:28px;font-weight:900;color:#ffe08a}#aoDurE p{margin:0;font-size:16px;font-weight:700;opacity:.9}';
    D.head.appendChild(st);
    bt = D.createElement('button'); bt.id = 'aoDurB'; bt.textContent = '⏸'; bt.title = 'Oyunu durdur'; bt.onclick = function (e) { e.stopPropagation(); durdur(); }; D.body.appendChild(bt);
    ek = D.createElement('div'); ek.id = 'aoDurE'; ek.innerHTML = '<b>⏸</b><h2>Oyun Durdu</h2><p>Devam etmek için ekrana dokun</p>';
    /* durunca ekrana ilk dokunuş oyuna gitmez, sadece devam ettirir (pencere seviyesinde en önce yakalanır) */
    var yeniBitti = 0; ['pointerdown', 'touchstart', 'mousedown', 'pointerup', 'touchend', 'mouseup', 'click'].forEach(function (n) { window.addEventListener(n, function (e) { if (!dur && Date.now() - yeniBitti > 400) return; e.preventDefault(); e.stopImmediatePropagation(); e.stopPropagation(); if (dur && Date.now() - durT > 500 && (n === 'pointerdown' || n === 'touchstart' || n === 'mousedown')) { yeniBitti = Date.now(); devam(); } /* durduran dokunuşun kendisi hemen devam ettirmesin */ }, { capture: true, passive: false }); });
    D.body.appendChild(ek);
    if (HEDEF) window.addEventListener('pointerdown', function (e) { if (dur || !e.target.closest || !e.target.closest(HEDEF) || !olur()) return; e.preventDefault(); e.stopImmediatePropagation(); durdur(); }, true);
    /* bütün oyunlarda: ekranın ortasına kısa tek dokunuş oyunu durdurur (sürükleme ve uzun basma durdurmaz) */
    var bas = null; window.addEventListener('pointerdown', function (e) { var hamle = false; try { hamle = !window.AO_DUR_NOKTA && !!(window.AO_SIRA_BENDE && window.AO_SIRA_BENDE()); } catch (x) {} /* oyun senden hamle bekliyorsa dokunuş oyuna aittir, durdurmaz */
      bas = dur || hamle ? null : { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId }; }, true);
    window.addEventListener('pointermove', function (e) { if (bas && bas.id === e.pointerId && Math.hypot(e.clientX - bas.x, e.clientY - bas.y) > 14) bas = null; }, true);
    window.addEventListener('pointerup', function (e) { var b = bas; bas = null; if (!b || dur || b.id !== e.pointerId || Date.now() - b.t > 350) return; var W = innerWidth, H = innerHeight;
      var nk = window.AO_DUR_NOKTA; /* oyun kendi durdurma noktasını verirse (Kızma: Karataş Family yazısı) sadece oraya dokununca durur */
      if (nk) { var ic = false; try { ic = !!nk(b.x, b.y); } catch (x) {} if (!ic) return; }
      else if (Math.abs(b.x - W / 2) > W * .2 || Math.abs(b.y - H / 2) > H * .13) return; if (e.target.closest && e.target.closest('button,a,input,select,textarea,[contenteditable],.ekran.on,.modal:not(.hidden)')) return;
      if (olur()) durdur(); }, true);
    var ipucu = false; oSI(function () { var g = olur(); bt.style.display = 'none'; if (!g && dur) devam();
      if (g && !ipucu) { ipucu = true; try { var n = +(localStorage.getItem('ao_durIp2') || 0); if (n < 3) { localStorage.setItem('ao_durIp2', n + 1); var t = D.createElement('div'); t.textContent = '⏸ Durdurmak için ekranın ortasına dokun';
        t.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:9997;background:rgba(20,10,4,.85);color:#ffe08a;font:800 14px -apple-system,Segoe UI,Roboto,Arial,sans-serif;padding:8px 14px;border-radius:12px;pointer-events:none;transition:opacity .5s';
        D.body.appendChild(t); oST(function () { t.style.opacity = '0'; oST(function () { t.remove(); }, 600); }, 3200); } } catch (e) {} } }, 1000); /* online'a geçince ya da oyun bitince durdurma kapanır */ /* online'a geçince ya da oyun bitince düğme gizlenir */
    D.addEventListener('visibilitychange', function () { if (D.hidden) durdur(); }); /* uygulamadan çıkınca kendiliğinden durur */
  }
  if (D.body) kur(); else D.addEventListener('DOMContentLoaded', kur);
  window.AO_DUR = { durdur: durdur, devam: devam, durdu: function () { return dur; }, olur: function () { return olur(); } };
})();

/* ===== Her oyunun kendi liderler sıralaması: sağdaki 🏆 düğmesi, o oyunun en iyi 50 oyuncusu (herkes görür) ===== */
(function () {
  if (window !== window.top) return;
  var YOL = location.pathname.replace(/\/$/, ''), O = { '/okey': ['okey', 'Okey'], '/kahvehane': ['okey', 'Kahvehane Okey'], '/tavla': ['tavla', 'Tavla'], '/iskambil': ['batak', 'Batak'], '/batak': ['batak', 'Batak'], '/pisti': ['pisti', 'Pişti'], '/yedili': ['yedili', 'Pis Yedili'],
    '/bilardo': ['bilardo', 'Bilardo'], '/blok': ['blok', 'Blok Patlat'], '/dama': ['dama', 'Dama'], '/mangala': ['mangala', 'Mangala'], '/kizma': ['kizma', 'Kızma Birader'], '/solitaire': ['solitaire', 'Solitaire'], '/tombala': ['tombala', 'Tombala'], '/akide': ['akide', 'Candy Burst'] }[YOL];
  if (!O) return;
  var D = document, esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function css() { var st = D.createElement('style'); st.textContent =
    '#aoLdB{position:fixed;z-index:99959;right:calc(2px + env(safe-area-inset-right,0px));top:calc(24% + 46px);width:38px;height:38px;border-radius:50%;border:2px solid #fff;background:linear-gradient(180deg,#ffe08a,#e8a21a);font-size:18px;box-shadow:0 3px 8px rgba(0,0,0,.35);cursor:pointer;padding:0}' +
    '#aoLdM{position:fixed;inset:0;z-index:99990;background:rgba(5,10,30,.6);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}' +
    '#aoLdM .b{width:100%;max-width:380px;max-height:86vh;display:flex;flex-direction:column;background:#fff;border-radius:22px;box-shadow:0 20px 50px rgba(0,0,0,.5);overflow:hidden;color:#2a1a10}' +
    '#aoLdM .h{padding:14px 16px 10px;background:linear-gradient(135deg,#ffd36b,#e8a21a);font-weight:900;font-size:19px;color:#4a2b05;display:flex;align-items:center;gap:8px}#aoLdM .h span{flex:1}' +
    '#aoLdM .h button{border:0;width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,.6);font-size:16px;font-weight:900;cursor:pointer}' +
    '#aoLdM .l{overflow:auto;padding:6px 10px 10px}#aoLdM .r{display:flex;align-items:center;gap:9px;padding:8px;border-radius:12px;font-weight:800;font-size:15px}#aoLdM .r:nth-child(odd){background:#faf6ee}' +
    '#aoLdM .r.ben{background:#fff1c4;outline:2px solid #e8a21a}#aoLdM .n{width:28px;text-align:center;font-weight:900;color:#a07a3a}#aoLdM .a{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#aoLdM .p{font-weight:900;color:#7a4a05;white-space:nowrap}#aoLdM .p small{display:block;font-size:11px;color:#9a8a6a;font-weight:700;text-align:right}#aoLdM .s{padding:10px 16px 14px;font-weight:800;font-size:14px;color:#6a5a3a;border-top:1px solid #f0e6d0;text-align:center}';
    D.head.appendChild(st); }
  function ac() { var ad = ''; try { ad = localStorage.getItem('tb_name') || ''; } catch (e) {}
    var m = D.createElement('div'); m.id = 'aoLdM'; m.innerHTML = '<div class="b"><div class="h">🏆 <span>' + esc(O[1]) + ' Sıralaması</span><button>✕</button></div><div class="l"><p style="text-align:center">Yükleniyor…</p></div><div class="s"></div></div>'; D.body.appendChild(m);
    var kapa = function () { m.remove(); }; m.querySelector('.h button').onclick = kapa; m.onclick = function (e) { if (e.target === m) kapa(); };
    (window.__aoFetch || fetch)('/api/rank?n=50&game=' + O[0] + '&name=' + encodeURIComponent(ad)).then(function (r) { return r.json(); }).then(function (r) {
      var L = (r.top || []).filter(function (x) { return x.pts > 0 || x.win > 0; }), ben = ad.trim().toLocaleLowerCase('tr'), sira = -1;
      m.querySelector('.l').innerHTML = L.length ? L.map(function (x, i) { var b = String(x.name).trim().toLocaleLowerCase('tr') === ben; if (b) sira = i; return '<div class="r' + (b ? ' ben' : '') + '"><span class="n">' + (i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1)) + '</span><span class="a">' + esc(x.name) + '</span><span class="p">' + (x.icon || '') + ' ' + x.pts + ' puan<small>' + esc(x.lv || '') + ' · ' + (x.win || 0) + ' galibiyet</small></span></div>'; }).join('') : '<p style="text-align:center;padding:20px 0">Henüz kimse puan almadı. İlk sen ol!</p>';
      var me = r.me || {}; m.querySelector('.s').textContent = ad ? (sira >= 0 ? 'Sen ' + (sira + 1) + '. sıradasın · ' + (me.pts || 0) + ' puan' : (me.pts ? 'Senin puanın: ' + me.pts + ' · ilk 50\'ye gir!' : 'Kazandıkça puanın burada görünecek')) : 'Puanın görünmesi için ana menüden isim seç';
    }).catch(function () { m.querySelector('.l').innerHTML = '<p style="text-align:center;padding:20px 0">📶 İnternet gerekiyor</p>'; }); }
  function bas() { css(); var b = D.createElement('button'); b.id = 'aoLdB'; b.textContent = '🏆'; b.title = O[1] + ' sıralaması'; b.onclick = function (e) { e.stopPropagation(); ac(); }; D.body.appendChild(b); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', bas); else bas();
})();

/* ===== Oyunlarda tek ⚙️ Ayarlar sekmesi: 🏆 Sıralama, 📩 Yöneticiye Bildir (yöneticide 🛠️ Yönetici Paneli), ⏸ Durdur. Yüzen düğmeler oyun alanını kapatmasın diye gizlenir; yeni cevap/uyarı gelince ⚙️ üstünde kırmızı nokta ===== */
(function () {
  if (window !== window.top) return;
  if (!/^\/(okey|kahvehane|tavla|iskambil|batak|pisti|yedili|bilardo|blok|dama|mangala|kizma|solitaire|tombala|kizak)\/?$/.test(location.pathname)) return;
  var D = document, st = D.createElement('style');
  st.textContent = '#aoBdB,#aoLdB,#aoAdmB{display:none!important}' +
    '#aoAyB{position:fixed;z-index:99960;right:0;top:24%;width:30px;height:40px;border:0;border-radius:12px 0 0 12px;background:rgba(40,30,20,.55);color:#fff;font-size:17px;padding:0 0 0 3px;cursor:pointer;box-shadow:-2px 2px 8px rgba(0,0,0,.25);-webkit-tap-highlight-color:transparent}' +
    '#aoAyB i{position:absolute;top:-3px;left:-3px;width:11px;height:11px;border-radius:50%;background:#e8233d;border:2px solid #fff;display:none}#aoAyB.yeni i{display:block}' +
    '#aoAyM{position:fixed;inset:0;z-index:99990;background:rgba(5,10,20,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
    '#aoAyM .b{background:#fffdf8;border:3px solid #c99a3e;border-radius:18px;padding:14px;width:100%;max-width:300px;color:#3b2a1d;box-shadow:0 10px 30px rgba(0,0,0,.4)}' +
    '#aoAyM .h{display:flex;align-items:center;justify-content:space-between;font-size:19px;font-weight:900;margin-bottom:10px}#aoAyM .h button{border:0;background:#eee2c8;border-radius:50%;width:32px;height:32px;font-size:15px;cursor:pointer}' +
    '#aoAyM .s{display:flex;align-items:center;gap:10px;width:100%;border:0;margin-top:8px;padding:13px 14px;border-radius:14px;background:linear-gradient(180deg,#fff3d1,#f6dfa4);color:#3b2a1d;font-size:16px;font-weight:800;font-family:inherit;cursor:pointer;box-shadow:0 3px 0 #c9a25a;text-align:left}' +
    '#aoAyM .rk{text-align:center;font-weight:900;font-size:15px;color:#7b4421;background:#fff3d1;border:2px solid #e8c37a;border-radius:12px;padding:8px 10px;margin-bottom:4px}#aoAyM .rk:before{content:"Bu oyundaki unvanın: ";display:block;font-size:11.5px;font-weight:800;color:#9a7a55}' + '#aoAyM .s b{font-size:20px}#aoAyM .s em{margin-left:auto;font-style:normal;background:#e8233d;color:#fff;border-radius:10px;padding:1px 8px;font-size:13px}';
  var bt, rozetler = function () { return ['#aoBdB i', '#aoAdmB i'].map(function (q) { return D.querySelector(q); }).filter(Boolean); };
  var say = function (b) { return b && b.style.display !== 'none' && b.textContent.trim() && b.textContent.trim() !== '0' ? b.textContent.trim() : ''; };
  function ac() { var o = D.getElementById('aoAyM'); if (o) o.remove();
    var m = D.createElement('div'), L = []; m.id = 'aoAyM';
    if (D.getElementById('aoLdB')) L.push(['ld', '🏆', 'Sıralama', '']);
    if (D.getElementById('aoAdmB') && window.AO_YON) L.push(['adm', '🛠️', 'Yönetici Paneli', say(D.querySelector('#aoAdmB i'))]);
    else if (window.AO_BILDIR) L.push(['bd', '📩', 'Yöneticiye Bildir', say(D.querySelector('#aoBdB i'))]);
    if (window.AO_OKORTAM) L.push(['ortam', '☕', 'Ortam sesi: ' + (window.AO_OKORTAM.acik() ? 'Açık' : 'Kapalı'), '']);
    if (window.AO_OKMASA) L.push(['masa', '🎨', 'Tema: ' + (window.AO_OKMASA.adi ? window.AO_OKMASA.adi() : (window.AO_OKMASA.ad() === 'kahve' ? 'Kahvehane' : 'Klasik')), '']); /* dokununca masa değişir */
    if (typeof window.AO_TEMA === 'function') L.push(['tema', '🎨', 'Tema', '']); /* oyunun teması: ekrandaki düğme yerine Ayarlar'da */
    try { if (window.AO_DUR && !window.AO_DUR.durdu() && window.AO_DUR.olur()) L.push(['dur', '⏸', 'Oyunu Durdur', '']); } catch (e) {}
    if (window.AO_PUAN) L.push(['puan', '⭐', 'Aile Oyunları\'nı puanla', '']);
    m.innerHTML = '<div class="b"><div class="h">⚙️ Ayarlar<button>✕</button></div><div class="rk" id="aoAyRk" style="display:none"></div>' + L.map(function (x) { return '<button class="s" data-k="' + x[0] + '"><b>' + x[1] + '</b>' + x[2] + (x[3] ? '<em>' + x[3] + '</em>' : '') + '</button>'; }).join('') + '</div>';
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) { m.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    m.onclick = function (e) { if (e.target === m) return m.remove(); var b = e.target.closest('button'); if (!b) return; m.remove(); var k = b.dataset.k;
      if (k === 'tema') { try { window.AO_TEMA(); } catch (x) {} return; }
      if (k === 'ld') D.getElementById('aoLdB').click(); else if (k === 'adm') window.AO_YON.ac(); else if (k === 'bd') window.AO_BILDIR.ac(); else if (k === 'ortam') { window.AO_OKORTAM.sec(!window.AO_OKORTAM.acik()); } else if (k === 'masa') { if (window.AO_OKMASA.sonraki) window.AO_OKMASA.sonraki(); else window.AO_OKMASA.sec(window.AO_OKMASA.ad() === 'kahve' ? 'klasik' : 'kahve'); } else if (k === 'dur') setTimeout(function () { window.AO_DUR.durdur(); }, 80); else if (k === 'puan') window.AO_PUAN.git(); };
    D.body.appendChild(m);
    try { var oy = { iskambil:'batak', tombala:'tombala' }[location.pathname.replace(/\W/g, '')] || location.pathname.replace(/\W/g, ''); if (window.AO_RANK) window.AO_RANK.chip(oy, D.getElementById('aoAyRk')); } catch (e) {} }
  function nokta() { if (bt) bt.classList.toggle('yeni', rozetler().some(function (b) { return !!say(b); })); }
  function kur() { D.head.appendChild(st); bt = D.createElement('button'); bt.id = 'aoAyB'; bt.title = 'Ayarlar'; bt.innerHTML = '⚙️<i></i>';
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) { bt.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    bt.onclick = function (e) { e.stopPropagation(); ac(); }; D.body.appendChild(bt);
    setTimeout(function () { rozetler().forEach(function (b) { try { new MutationObserver(nokta).observe(b, { attributes: true, childList: true, characterData: true, subtree: true }); } catch (e) {} }); nokta(); }, 1500); }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', kur); else kur();
})();

/* ===== Site içi puan ve yorum (1-5 yıldız). Ortalama Google'da yıldızlı sonuç olarak görünebilir. Ödül verilmez.
   Ana sayfada, en az 3 farklı gün oynayana; 5 günde bir en fazla, toplam 3 kez; puan veren bir daha görmez. Ayarlar'da her zaman "Puanla" var. */
(function () { var D = document;
  function L(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function es(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ac(oto) { if (D.getElementById('aoPuan')) return; var y = +L('ao_puan_y') || 0, m = D.createElement('div'); m.id = 'aoPuan';
    m.style.cssText = 'position:fixed;inset:0;z-index:2147482000;background:rgba(6,14,36,.6);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,Segoe UI,Roboto,Arial';
    m.innerHTML = '<div style="background:#fff;border-radius:26px;max-width:340px;width:100%;padding:16px 18px 12px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.4);border-top:6px solid #ffc84a;max-height:calc(100% - 10px);overflow:auto;box-sizing:border-box"><img src="/icon-192.png" alt="" style="width:72px;height:72px;border-radius:18px;box-shadow:0 6px 14px rgba(0,0,0,.2)" onerror="this.src=\'/icon-512.png\'"><div style="font-weight:900;font-size:19px;color:#14204a;margin:8px 0 2px">Aile Oyunları\'nı puanla</div><div style="font-size:14px;color:#4b6680;line-height:1.35">Puanın Google\'da yıldız olarak görünür; daha çok aile bizi bulur 💛</div><div id="aoPy" style="font-size:40px;letter-spacing:4px;margin:6px 0 2px;cursor:pointer;user-select:none"></div><textarea id="aoPt" maxlength="300" placeholder="Kısa bir yorum yaz (isteğe bağlı)" style="width:100%;box-sizing:border-box;border:2px solid #dde5ee;border-radius:14px;padding:9px;font:14px -apple-system,Segoe UI,Roboto,Arial;height:58px;resize:none"></textarea><div id="aoPe" style="font-size:12px;color:#c8102e;min-height:14px"></div><button id="aoPg" style="width:100%;border:0;border-radius:14px;padding:12px;font-weight:900;font-size:16px;color:#fff;background:linear-gradient(180deg,#5ee08a,#1fae55);box-shadow:0 4px 0 #137a3a">Gönder</button><button id="aoPs" style="margin-top:8px;border:0;background:none;color:#7a8a9a;font-weight:700;font-size:14px">' + (oto ? 'Daha sonra' : 'Kapat') + '</button></div>';
    function ciz() { var h = ''; for (var i = 1; i <= 5; i++) h += '<span data-y="' + i + '" style="color:' + (i <= y ? '#ffc22a' : '#d8dee6') + '">★</span>'; D.getElementById('aoPy').innerHTML = h; }
    D.body.appendChild(m); ciz(); var t = D.getElementById('aoPt'); t.value = L('ao_puan_yorum') || '';
    D.getElementById('aoPy').onclick = function (e) { var s = e.target.closest('[data-y]'); if (s) { y = +s.dataset.y; ciz(); D.getElementById('aoPe').textContent = ''; } };
    D.getElementById('aoPs').onclick = function () { m.remove(); }; m.onclick = function (e) { if (e.target === m) m.remove(); };
    D.getElementById('aoPg').onclick = function () { var e = D.getElementById('aoPe'); if (!y) { e.textContent = 'Önce yıldızlara dokunup puan ver.'; return; } if (!L('tb_name')) { e.textContent = 'Önce oyunda bir isim seç.'; return; } var b = this; b.disabled = true;
      fetch('/api/oy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ad: L('tb_name'), ids: (function () { try { return window.AO_ISIM ? AO_ISIM.ids() : [L('ao_pid'), L('ao_uid')]; } catch (x) { return []; } })(), y: y, yorum: t.value.trim() }) }).then(function (r) { return r.json(); }).then(function (r) { b.disabled = false;
        if (!r || !r.ok) { e.textContent = (r && r.error) || 'Gönderilemedi, tekrar dene.'; return; } L('ao_puanladi', '1'); L('ao_puan_y', String(y)); L('ao_puan_yorum', t.value.trim());
        m.firstChild.innerHTML = '<div style="font-size:54px">💛</div><div style="font-weight:900;font-size:19px;color:#14204a;margin:6px 0">Teşekkürler!</div><div style="font-size:14px;color:#4b6680">Puanın kaydedildi. İstediğin zaman ⚙️ Ayarlar\'dan değiştirebilirsin.</div><button style="margin-top:12px;border:0;border-radius:14px;padding:10px 22px;font-weight:900;color:#fff;background:#2f7ee0">Tamam</button>'; m.firstChild.querySelector('button').onclick = function () { m.remove(); }; })
        .catch(function () { b.disabled = false; e.textContent = 'Bağlantı yok, sonra tekrar dene.'; }); }; }
  window.AO_PUAN = window.AO_PUAN || {}; window.AO_PUAN.ac = function () { ac(false); }; window.AO_PUAN.git = function () { ac(false); }; /* puan kuyruğunu (AO_PUAN.ekle) silmeden yalnız 'puanla' penceresini ekle */
  var gun = new Date().toDateString(), G = []; try { G = JSON.parse(L('ao_gunler') || '[]'); } catch (e) {} if (G.indexOf(gun) < 0) { G.push(gun); L('ao_gunler', JSON.stringify(G.slice(-30))); }
  if (location.pathname !== '/' || L('ao_puanladi') || G.length < 3 || (+L('ao_puan_say') || 0) >= 3 || Date.now() - (+L('ao_puan_t') || 0) < 5 * 864e5) return;
  setTimeout(function () { if (D.hidden || !L('tb_name') || D.getElementById('aoPuan') || D.querySelector('#aoAyM') || [].some.call(D.body.children, function (c) { return /2147483000/.test(c.style.zIndex); })) return;
    L('ao_puan_t', String(Date.now())); L('ao_puan_say', String((+L('ao_puan_say') || 0) + 1)); ac(true); }, 3000); })();

/* 2027 yeni yıl mesajı: 1 Ocak 00:00'da (sunucu saatiyle) açık olan herkese, sonra açanlara ilk açışta; her cihazda 1 kez (1-7 Ocak) */
(function () { var D = document, W = window, ANAH = 'ao_yy2027', BAS = Date.parse('2027-01-01T00:00:00+03:00'), BIT = Date.parse('2027-01-08T00:00:00+03:00');
  function L(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } } var test = /[?&]yytest\b/.test(location.search) && !!L('ao_admin'); /* deneme yalnız yöneticide */
  /* yönetim panelinden deneme: panel bu sayfanın içinde açık olduğundan mesaj burada, dokunuşla sesli açılır */
  W.AO_YY_DENE = function () { if (!L('ao_admin')) return false; test = true; dogrudan = true; kilitAc(); var e = D.getElementById('aoYY'); if (e) e.remove(); goster(); return true; };
  var dogrudan = false; if (!test && L(ANAH)) return; var fark = 0, tmr = 0;
  /* ses kilidi: telefonlar dokunmadan ses çaldırmaz; sayfadaki ilk dokunuşta ses açılır, böylece 00:00'da mesaj doğrudan sesli gelir */
  function sesAl() { if (!W.__aoSes) { try { W.__aoSes = new (W.AudioContext || W.webkitAudioContext)(); } catch (e) { return null; } } return W.__aoSes; }
  function kilitAc() { var A = sesAl(); if (!A) return; try { if (A.state !== 'running') A.resume(); var b = A.createBuffer(1, 1, 22050), s0 = A.createBufferSource(); s0.buffer = b; s0.connect(A.destination); s0.start(0); } catch (e) {}
    if (A.state === 'running') { D.removeEventListener('pointerdown', kilitAc, true); D.removeEventListener('touchend', kilitAc, true); D.removeEventListener('keydown', kilitAc, true); } }
  if (test || (Date.now() > BAS - 864e5 && Date.now() < BIT)) { D.addEventListener('pointerdown', kilitAc, true); D.addEventListener('touchend', kilitAc, true); D.addEventListener('keydown', kilitAc, true); }
  function simdi() { return Date.now() + fark; }
  function goster() { if (D.getElementById('aoYY')) return; if (!test) { if (L(ANAH)) return; L(ANAH, '1'); }
    var st = D.createElement('style'); st.textContent = '#aoYY{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;background:radial-gradient(90% 70% at 50% 40%,rgba(58,36,120,.92),rgba(7,5,26,.96));font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;opacity:0;transition:opacity .6s;touch-action:manipulation}#aoYY.ac{opacity:1}#aoYY canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}'
      + '#aoYY .k{position:relative;z-index:2;text-align:center;padding:0 18px;max-width:94vw;opacity:0;transform:scale(.6);transition:transform .9s cubic-bezier(.2,1.4,.4,1),opacity .5s}#aoYY.msg .k{opacity:1;transform:scale(1)}'
      + '#aoYY .pr{position:absolute;left:50%;bottom:0;height:min(58vh,78vw);width:auto;z-index:1;transform:translate(-50%,105%);transition:transform .7s cubic-bezier(.2,1.25,.4,1),height .7s,left .7s;filter:drop-shadow(0 10px 24px #000b);pointer-events:none}#aoYY.ac .pr{transform:translate(-50%,0)}#aoYY.msg .pr{height:min(24vh,30vw);left:86%}'
      + '#aoYY .pr.vur{animation:aoYYv .22s ease-out}@keyframes aoYYv{40%{transform:translate(-50%,0) scale(1.07) rotate(-2deg)}}#aoYY.sars{animation:aoYYs .2s}@keyframes aoYYs{30%{transform:translate(3px,-2px)}60%{transform:translate(-3px,2px)}}'
      + '#aoYY .hl{position:absolute;z-index:3;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;border:3px solid #fff8;pointer-events:none;animation:aoYYh .55s ease-out forwards}@keyframes aoYYh{to{transform:scale(4);opacity:0}}'
      + '#aoYY .tk{position:absolute;z-index:3;color:#fff;font-weight:900;font-size:min(7vw,5vh,34px);text-shadow:0 2px 8px #000a;pointer-events:none;animation:aoYYt .8s ease-out forwards}@keyframes aoYYt{0%{opacity:0;transform:scale(.5)}20%{opacity:1;transform:scale(1.1)}100%{opacity:0;transform:translateY(-30px)}}'
      + '#aoYY .bsl{position:absolute;z-index:4;left:50%;top:50%;transform:translate(-50%,-50%);padding:18px 26px;border-radius:24px;background:rgba(20,12,50,.85);border:2px solid #e8b54a;color:#fff2c2;font-weight:900;font-size:min(5vw,22px);text-align:center;box-shadow:0 0 30px rgba(232,181,74,.4)}#aoYY .bsl b{display:block;font-size:min(14vw,60px);line-height:1.1}'
      + '#aoYY .mu{font-weight:900;font-size:min(15vw,11vh,84px);line-height:1;color:#fff;text-shadow:0 0 18px #ffd76acc,0 0 42px #ff9a3c66;letter-spacing:-.01em}'
      + '#aoYY .yl{font-weight:900;font-size:min(30vw,22vh,170px);line-height:1.02;margin-top:.04em;background:linear-gradient(100deg,#ff3b55 0%,#ff9a3c 15%,#ffe14a 30%,#2fd16b 46%,#3fc8ff 62%,#8a6bff 78%,#ff5ab4 90%,#ff3b55 100%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 4px 14px rgba(255,255,255,.35));animation:aoYYp 2.6s linear infinite}@keyframes aoYYp{to{background-position:-250% 0}}'
      + '#aoYY .al{color:#fff2c2;font-weight:700;font-size:min(4.6vw,3.2vh,20px);margin:.5em auto 0;max-width:30em;line-height:1.35;opacity:.95}'
      + '#aoYY button{margin-top:min(5vw,3.4vh,26px);border:2px solid #fff6d6;border-radius:999px;padding:.6em 1.6em;font-family:inherit;font-weight:900;font-size:min(6.4vw,4.4vh,28px);letter-spacing:.01em;color:#3a1a00;text-shadow:0 1px 0 #fff6;background:linear-gradient(180deg,#fff6d6,#f2c45a 55%,#d9992a);box-shadow:0 0 22px rgba(255,210,110,.75),0 6px 20px rgba(0,0,0,.35),inset 0 -4px 0 #a86f12;cursor:pointer;animation:aoYYb 1.6s ease-in-out infinite}@keyframes aoYYb{50%{box-shadow:0 0 34px rgba(255,220,130,1),0 6px 20px rgba(0,0,0,.35),inset 0 -4px 0 #a86f12}}#aoYY button:disabled{opacity:1;color:#3a1a00;font-size:min(5.6vw,4vh,25px)}#aoYY button{white-space:nowrap;max-width:92vw}'
      + '#aoYY .pz{position:absolute;width:22px;height:22px;pointer-events:none;background:radial-gradient(circle,#fffbe8 0,#fffbe8 12%,transparent 13%),linear-gradient(0deg,transparent 46%,#fffbe8 50%,transparent 54%),linear-gradient(90deg,transparent 46%,#fffbe8 50%,transparent 54%);border-radius:50%;opacity:0;animation:aoYYz 2.2s ease-in-out infinite}@keyframes aoYYz{0%,40%,100%{opacity:0;transform:scale(.2) rotate(0)}62%{opacity:1;transform:scale(1.3) rotate(45deg)}85%{opacity:0;transform:scale(.3) rotate(90deg)}}';
    D.head.appendChild(st);
    var o = D.createElement('div'); o.id = 'aoYY'; o.setAttribute('role', 'dialog');
    o.innerHTML = '<canvas></canvas><img class="pr" src="/img/pars_noelon.webp" onerror="this.onerror=null;this.src=\'/img/pars_selam.webp\'" alt=""><div class="k"><div class="mu">Mutlu Yıllar!</div><div class="yl">2027</div><div class="al">Aile Oyunları ailesi olarak sevdiklerinizle birlikte sağlıklı, mutlu ve bol kahkahalı bir yıl dileriz 🎉</div><button type="button">Teşekkürler 🎆</button></div>';
    D.body.appendChild(o); var k = o.querySelector('.k'), yl = o.querySelector('.yl');
    for (var i = 0; i < 9; i++) { var p = D.createElement('i'); p.className = 'pz'; p.style.left = (8 + Math.random() * 84) + '%'; p.style.top = (20 + Math.random() * 60) + '%'; p.style.animationDelay = (-Math.random() * 2.2).toFixed(2) + 's'; p.style.animationDuration = (1.6 + Math.random() * 1.4).toFixed(2) + 's'; yl.style.position = 'relative'; yl.appendChild(p); }
    var c = o.querySelector('canvas'), x = c.getContext('2d'), w = 0, h = 0, P = [], raf = 0, son = 0, roketT = 0, t0 = performance.now();
    function boy() { var d = Math.min(1.5, W.devicePixelRatio || 1); w = W.innerWidth; h = W.innerHeight; c.width = w * d; c.height = h * d; x.setTransform(d, 0, 0, d, 0, 0); } boy(); W.addEventListener('resize', boy);
    /* gerçekçi havai fişek: iz bırakan kıvılcımlar, yerçekimi, hava direnci, parlama, çatırtı; türler: şakayık, söğüt (altın), halka, çatırdayan, palmiye */
    var R = [[255, 70, 90], [255, 200, 80], [90, 200, 255], [170, 120, 255], [110, 255, 160], [255, 140, 60], [255, 255, 255], [255, 110, 200]], F = [], fl = [];
    function rk(a, al) { return 'rgba(' + a[0] + ',' + a[1] + ',' + a[2] + ',' + al + ')'; }
    function kiv(x0, y0, vx, vy, renk, o2) { o2 = o2 || {}; P.push({ x: x0, y: y0, px: x0, py: y0, vx: vx, vy: vy, c: renk, t: 1, om: (o2.om || (1.1 + Math.random() * .6)) * 1.25, dr: o2.dr || .975, g: o2.g || .045, s: (o2.s || (1.6 + Math.random() * 1.2)) * 1.4, tit: o2.tit, cat: o2.cat, kuyruk: o2.kuyruk }); }
    function sesPat(buyuk) { if (!ses || ses.state !== 'running') return; try { var n = ses.currentTime + .05, len = Math.floor(ses.sampleRate * (buyuk ? 1.2 : .8)), bf = ses.createBuffer(1, len, ses.sampleRate), d = bf.getChannelData(0); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
        var nz = ses.createBufferSource(); nz.buffer = bf; var lp = ses.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = buyuk ? 380 : 600; var g = ses.createGain(); g.gain.value = buyuk ? .55 : .35; nz.connect(lp); lp.connect(g); g.connect(ses.destination); nz.start(n); } catch (e) {} }
    function sesCat() { if (!ses || ses.state !== 'running') return; try { for (var k = 0; k < 10; k++) { var n = ses.currentTime + .2 + Math.random() * .6, len = 300, bf = ses.createBuffer(1, len, ses.sampleRate), d = bf.getChannelData(0); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        var nz = ses.createBufferSource(); nz.buffer = bf; var hp = ses.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500; var g = ses.createGain(); g.gain.value = .12; nz.connect(hp); hp.connect(g); g.connect(ses.destination); nz.start(n); } } catch (e) {} }
    function patla(px, py, tur) { tur = tur || ['sakayik', 'sakayik', 'sogut', 'halka', 'cat', 'palmiye'][Math.random() * 6 | 0];
      var c1 = R[Math.random() * R.length | 0], c2 = R[Math.random() * R.length | 0], k = Math.min(w, h) / 280, i, a, v, n;
      fl.push({ x: px, y: py, t: 1, r: 145 * k, c: c1 }); sesPat(tur !== 'cat');
      if (tur === 'sakayik') { n = 150; for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = (2.2 + Math.random() * 2.6) * k * (Math.random() < .5 ? 1 : .8); kiv(px, py, Math.cos(a) * v, Math.sin(a) * v, i % 4 ? c1 : c2, { tit: 1 }); } }
      else if (tur === 'sogut') { n = 120; var al = [255, 190, 90]; for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = (1.6 + Math.random() * 2.2) * k; kiv(px, py, Math.cos(a) * v, Math.sin(a) * v, al, { om: 2.6 + Math.random(), dr: .965, g: .028, s: 1.6, kuyruk: 1 }); } }
      else if (tur === 'halka') { n = 70; var ey = Math.random() * 6.283; for (i = 0; i < n; i++) { a = i / n * 6.283; v = 3.6 * k; var vx = Math.cos(a) * v, vy = Math.sin(a) * v * .55; kiv(px, py, vx * Math.cos(ey) - vy * Math.sin(ey), vx * Math.sin(ey) + vy * Math.cos(ey), c1, { s: 1.8 }); } for (i = 0; i < 30; i++) { a = Math.random() * 6.283; v = Math.random() * 1.2 * k; kiv(px, py, Math.cos(a) * v, Math.sin(a) * v, c2); } }
      else if (tur === 'cat') { n = 110; for (i = 0; i < n; i++) { a = Math.random() * 6.283; v = (1.8 + Math.random() * 2.4) * k; kiv(px, py, Math.cos(a) * v, Math.sin(a) * v, [255, 230, 170], { cat: 1, om: .8 + Math.random() * .5 }); } sesCat(); }
      else { n = 9; for (i = 0; i < n; i++) { a = i / n * 6.283 + Math.random() * .2; v = 3.4 * k; for (var j = 0; j < 9; j++) { var vv = v * (1 - j * .07); kiv(px, py, Math.cos(a) * vv, Math.sin(a) * vv, j ? c1 : [255, 255, 230], { om: 1.9, dr: .97, g: .04, s: 2 - j * .12, kuyruk: 1 }); } } } }
    function roket() { var x0 = w * (.12 + Math.random() * .76); F.push({ x: x0, y: h + 6, vx: (Math.random() - .5) * 1.2, vy: -(h * .0115 + Math.random() * 2.2), hy: h * (.1 + Math.random() * .32) }); }
    var sonT = 0;
    function ad(t) { raf = requestAnimationFrame(ad); if (D.hidden) return; var dt = Math.min(2.5, sonT ? (t - sonT) / 16.7 : 1); sonT = t;
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,' + (0.17 * dt) + ')'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'lighter';
      if (o.classList.contains('msg') && t - roketT > 450 + Math.random() * 650) { roketT = t; roket(); if (Math.random() < .3) roket(); }
      for (var i = F.length - 1; i >= 0; i--) { var r = F[i], ox = r.x, oy = r.y; r.x += r.vx * dt; r.vy += .07 * dt; r.y += r.vy * dt;
        x.strokeStyle = 'rgba(255,230,180,.9)'; x.lineWidth = 2; x.beginPath(); x.moveTo(ox, oy); x.lineTo(r.x, r.y); x.stroke();
        if (Math.random() < .7) kiv(r.x, r.y, (Math.random() - .5) * .8, Math.random() * .8, [255, 180, 90], { om: .35 + Math.random() * .3, s: 1, g: .03 });
        if (r.y <= r.hy || r.vy >= -0.4) { F.splice(i, 1); patla(r.x, r.y); } }
      for (i = P.length - 1; i >= 0; i--) { var p = P[i]; p.px = p.x; p.py = p.y; var dr = Math.pow(p.dr, dt); p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt / (60 * p.om);
        if (p.t <= 0) { if (p.cat) { for (var q = 0; q < 3; q++) kiv(p.x, p.y, (Math.random() - .5) * 2, (Math.random() - .5) * 2, [255, 255, 255], { om: .15, s: 1.2, g: .01 }); } P.splice(i, 1); continue; }
        var al = Math.min(1, p.t * 1.6); if (p.tit && p.t < .45) al *= Math.random() < .5 ? .25 : 1; if (p.cat && p.t < .5) al *= Math.random() < .6 ? 0 : 1;
        var lw = p.s * (p.kuyruk ? 1 : .5 + p.t * .7), sx = p.px - (p.kuyruk ? p.vx * 2 : 0), sy = p.py - (p.kuyruk ? p.vy * 2 : 0); x.lineCap = 'round';
        x.strokeStyle = rk(p.c, al * .2); x.lineWidth = lw * 3; x.beginPath(); x.moveTo(sx, sy); x.lineTo(p.x, p.y); x.stroke();
        x.strokeStyle = rk([Math.min(255, p.c[0] + 70), Math.min(255, p.c[1] + 70), Math.min(255, p.c[2] + 70)], al); x.lineWidth = lw; x.beginPath(); x.moveTo(sx, sy); x.lineTo(p.x, p.y); x.stroke(); }
      for (i = fl.length - 1; i >= 0; i--) { var f = fl[i]; f.t -= .07 * dt; if (f.t <= 0) { fl.splice(i, 1); continue; } var gr = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r); gr.addColorStop(0, rk([255, 255, 240], .72 * f.t)); gr.addColorStop(.25, rk(f.c, .36 * f.t)); gr.addColorStop(1, rk(f.c, 0)); x.fillStyle = gr; x.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
      x.globalCompositeOperation = 'source-over'; }
    raf = requestAnimationFrame(ad);
    function bas() { requestAnimationFrame(function () { requestAnimationFrame(function () { o.classList.add('ac'); }); });
    /* Pars ekrana "tık tık" vurur, sonra mesaj gelir */
    }
    var pr = o.querySelector('.pr'), ses = sesAl(); try { if (ses && ses.state === 'suspended') ses.resume(); } catch (e) {}
    function tik() { if (ses) try { var n = ses.currentTime, len = Math.floor(ses.sampleRate * .09), bf = ses.createBuffer(1, len, ses.sampleRate), d = bf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6); var nz = ses.createBufferSource(); nz.buffer = bf; var lp = ses.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; var g = ses.createGain(); g.gain.value = .9; nz.connect(lp); lp.connect(g); g.connect(ses.destination); nz.start(n);
        var os = ses.createOscillator(), g2 = ses.createGain(); os.frequency.setValueAtTime(190, n); os.frequency.exponentialRampToValueAtTime(90, n + .12); g2.gain.setValueAtTime(.7, n); g2.gain.exponentialRampToValueAtTime(.001, n + .16); os.connect(g2); g2.connect(ses.destination); os.start(n); os.stop(n + .18); } catch (e) {}
      pr.classList.remove('vur'); void pr.offsetWidth; pr.classList.add('vur'); o.classList.remove('sars'); void o.offsetWidth; o.classList.add('sars');
      var nb = /noelon/.test(pr.src), r = pr.getBoundingClientRect(), x0 = r.left + r.width * (nb ? .1 : .74), y0 = r.top + r.height * (nb ? .37 : .3), hl = D.createElement('i'); hl.className = 'hl'; hl.style.left = x0 + 'px'; hl.style.top = y0 + 'px'; o.appendChild(hl);
      var tk = D.createElement('b'); tk.className = 'tk'; tk.textContent = 'tık!'; tk.style.left = (x0 + 18) + 'px'; tk.style.top = (y0 - 40) + 'px'; o.appendChild(tk); setTimeout(function () { hl.remove(); tk.remove(); }, 900); }
    function akis() { bas(); setTimeout(tik, 1000); setTimeout(tik, 1380);
    setTimeout(function () { o.classList.add('msg'); ['sogut', 'sakayik', 'halka', 'palmiye', 'cat'].forEach(function (tr, j) { setTimeout(function () { patla(w * (.18 + Math.random() * .64), h * (.12 + Math.random() * .28), tr); }, j * 420); }); }, 2100); setTimeout(kapat, 25000); }
    var kapandi = 0; function kapat() { if (kapandi) return; kapandi = 1; o.classList.remove('ac'); setTimeout(function () { cancelAnimationFrame(raf); W.removeEventListener('resize', boy); o.remove(); st.remove(); if (test && /[?&]geri=1/.test(location.search)) location.replace('/yonetim'); }, 650); }
    var tsk = o.querySelector('button'); tsk.onclick = function () { if (tsk.disabled) return; tsk.disabled = true; kilitAc(); tsk.textContent = '🎉 Size de mutlu yıllar!'; /* teşekkür: son bir fişek gösterisi, 2 sn sonra kapanır */
      ['sakayik', 'sogut', 'palmiye'].forEach(function (tr, j) { setTimeout(function () { patla(w * (.2 + j * .3), h * (.18 + Math.random() * .15), tr); }, j * 250); }); setTimeout(kapat, 2000); }; o.addEventListener('pointerdown', kilitAc, true);
    /* ses hâlâ kapalıysa ve deneme ise: tek dokunuşla sesli başlat (gerçek mesajda beklemeden başlar, ilk dokunuşta ses gelir) */
    if (test && !dogrudan && (!ses || ses.state !== 'running')) { var bt = D.createElement('div'); bt.className = 'bsl'; bt.innerHTML = '<b>🔊</b>Sesli izlemek için dokun'; o.appendChild(bt); o.style.opacity = '1';
      bt.addEventListener('pointerdown', function () { kilitAc(); bt.remove(); akis(); }, { once: true }); } else akis(); }
  function kur() { clearTimeout(tmr); var n = simdi(); if (test) return goster(); if (n >= BIT) return;
    if (n >= BAS) { if (D.hidden) D.addEventListener('visibilitychange', function f() { if (!D.hidden) { D.removeEventListener('visibilitychange', f); goster(); } }); else goster(); return; }
    var k = BAS - n; tmr = setTimeout(kur, k > 6e5 ? 6e5 : k + 50); }
  function saat() { var t1 = Date.now(); (W.__aoFetch || fetch)('/favicon.ico', { method: 'HEAD', cache: 'no-store' }).then(function (r) { var d = Date.parse(r.headers.get('date') || ''); if (d) fark = d + 500 - (t1 + Date.now()) / 2; }).catch(function () {}).then(kur); }
  if (test) { (D.readyState === 'loading' ? D.addEventListener('DOMContentLoaded', kur) : kur()); return; }
  if (Date.now() < BIT + 864e5 && Date.now() > BAS - 30 * 864e5) saat();
  D.addEventListener('visibilitychange', function () { if (!D.hidden && !L(ANAH)) saat(); }); })();

/* web bildirimi izni: yılbaşı gecesi 00:00 bildirimi için (izin verenlere site kapalıyken de gelir) */
(function () { var D = document, W = window, N = navigator; function L(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  if (!('serviceWorker' in N) || !('PushManager' in W) || !W.Notification || !W.isSecureContext) return;
  function cihaz() { var u = N.userAgent, ios = /iPhone|iPad|iPod/.test(u) || (N.platform === 'MacIntel' && N.maxTouchPoints > 1), uyg = N.standalone || (W.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (ios) return (/iPad/.test(u) || !/iPhone|iPod/.test(u) ? 'iPad' : 'iPhone') + (uyg ? ' · Uygulama' : ' · Safari'); if (/Android/.test(u)) return 'Android' + (uyg ? ' · Uygulama' : ' · Chrome'); return 'Bilgisayar' + (uyg ? ' · Uygulama' : ''); }
  function b64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); var r = atob(s + '==='.slice((s.length + 3) % 4)), u = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) u[i] = r.charCodeAt(i); return u; }
  function abone() { var f = W.__aoFetch || fetch; return N.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription().then(function (s) { if (s) return s;
      return f('/api/push/anahtar', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.pub) throw 0; return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(j.pub) }); }); }); })
    .then(function (s) { var j = s.toJSON ? s.toJSON() : s; return f('/api/push/abone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: j.endpoint, keys: j.keys, ad: L('tb_name') || '', cihaz: cihaz() }) }).then(function () { L('ao_bild_t', String(Date.now())); L('ao_bild_v', '2'); W.__aoAbone = j; }); }).catch(function () {}); }
  if (Notification.permission === 'granted') { if (L('ao_bild_v') !== '2' || Date.now() - (+L('ao_bild_t') || 0) > 864e5) setTimeout(abone, 4000); return; }
  if (Notification.permission !== 'default') return; var YYm = Date.now() < Date.parse('2027-01-01T00:00:00+03:00');
  if (location.pathname !== '/' || Date.now() - (+L('ao_bild_s') || 0) < 12 * 3600e3 || (+L('ao_bild_n') || 0) >= 3) return;
  setTimeout(function () { if (D.hidden || !L('tb_name') || D.getElementById('aoBild') || D.getElementById('aoYY') || D.getElementById('aoPuan') || D.querySelector('#aoAyM')) return;
    L('ao_bild_s', String(Date.now())); L('ao_bild_n', String((+L('ao_bild_n') || 0) + 1));
    var st = D.createElement('style'); st.textContent = '#aoBild{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translate(-50%,140%);z-index:2147483500;width:min(94vw,440px);box-sizing:border-box;padding:14px 14px 12px;border-radius:20px;background:linear-gradient(135deg,#2a1b5e,#140d33);border:1.5px solid #e8b54a;box-shadow:0 12px 40px #000a,0 0 24px rgba(232,181,74,.3);color:#fff2c2;font:700 14px/1.35 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;transition:transform .5s cubic-bezier(.2,1.2,.4,1)}#aoBild.ac{transform:translate(-50%,0)}#aoBild b{display:block;color:#fff;font-size:16.5px;font-weight:900;margin-bottom:3px}#aoBild .r{display:flex;gap:8px;margin-top:10px}#aoBild button{flex:1;border:0;border-radius:999px;padding:10px 8px;font:900 15px inherit;font-family:inherit;cursor:pointer}#aoBild .e{color:#3a2205;background:linear-gradient(180deg,#fff2c2,#e8b54a);box-shadow:inset 0 -3px 0 #b9801e}#aoBild .h{color:#fff2c2;background:rgba(255,255,255,.1)}#aoBild .i{float:left;font-size:34px;line-height:1;margin:0 10px 2px 0}';
    D.head.appendChild(st); var m = D.createElement('div'); m.id = 'aoBild'; m.setAttribute('role', 'dialog');
    m.innerHTML = (YYm ? '<span class="i">🎆</span><b>Yılbaşı gecesi sana bir sürprizimiz var!</b>Tam 00:00\'da "Mutlu Yıllar 2027" bildirimi göndereceğiz. Yeni oyunlar ve yenilikleri de haber vereceğiz. Kaçırmamak için bildirimlere izin ver; uygulama kapalı olsa da gelir.' : '<span class="i">🔔</span><b>Yeniliklerden haberdar ol!</b>Yeni oyunlar, yeni bölümler ve güncellemeler eklendiğinde sana haber verelim. Uygulama kapalı olsa da gelir.') + '<div class="r"><button type="button" class="h">Şimdi değil</button><button type="button" class="e">🔔 İzin ver</button></div>';
    D.body.appendChild(m); requestAnimationFrame(function () { requestAnimationFrame(function () { m.classList.add('ac'); }); });
    function kapat() { m.classList.remove('ac'); setTimeout(function () { m.remove(); st.remove(); }, 500); }
    m.querySelector('.h').onclick = kapat;
    m.querySelector('.e').onclick = function () { kapat(); var p = Notification.requestPermission(function (x) { if (x === 'granted') abone(); }); if (p && p.then) p.then(function (x) { if (x === 'granted') abone(); }); };
  }, 6000); })();
