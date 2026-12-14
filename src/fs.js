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
    if (!inCall()) setSession('playback'); /* iOS 17+: sessiz düğmeyi dinlemeyen ses kanalı */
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
    if (el) { try { el.play().catch(function () {}); } catch (e) {} } });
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
  function save(nm, rec) { if (!nm || !rec) return; var c = get(); var m = c && same(c.name, nm) ? merge(c.rec, rec) : rec; try { localStorage.setItem('ao_rank', JSON.stringify({ name: nm, rec: m })); } catch (e) {} }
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
      '#aoIzinP{position:fixed;z-index:99980;left:50%;transform:translateX(-50%);top:calc(4px + env(safe-area-inset-top,0px));background:rgba(200,16,46,.92);color:#fff;font:800 12.5px -apple-system,Segoe UI,Roboto,Arial,sans-serif;border-radius:14px;padding:5px 6px 5px 10px;display:flex;gap:8px;align-items:center;white-space:nowrap}' +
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
    api('al', { ad: name }).then(function (r) { busy = false; if (!r) return; if (r.ok) { lastChecked = name; rm(); return; } if (r.error === 'alinmis') modal(r.ad || name); }); }
  function rm() { var e = document.getElementById('aoIsimM'); if (e) e.remove(); }
  function modal(name) { rm(); var m = document.createElement('div'); m.id = 'aoIsimM';
    m.style.cssText = 'position:fixed;inset:0;z-index:99995;background:rgba(5,10,20,.7);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif';
    var esc = function (s) { return String(s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); };
    m.innerHTML = '<div style="max-width:360px;width:100%;background:#fffdf8;color:#3b2a1d;border:3px solid #c99a3e;border-radius:18px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.5)">' +
      '<h3 style="margin:0 0 6px;color:#7b4421;font-size:19px;text-align:center">“' + esc(name) + '” ismi başka bir cihaza ait</h3>' +
      '<p style="margin:0 0 10px;font-size:13.5px;line-height:1.4;text-align:center">Aynı isimle iki kişi oynayınca puanlar karışmasın diye her isim tek kişiye ait.</p>' +
      '<div style="background:#f6ecd6;border-radius:12px;padding:10px;margin-bottom:8px"><b>Bu isim senin mi?</b><div style="font-size:12.5px;margin:3px 0 6px">Diğer cihazında ana menüde unvanına dokun, orada 4 haneli kod yazar.</div>' +
      '<div style="display:flex;gap:6px"><input id="aoIsimK" inputmode="numeric" maxlength="4" placeholder="Kod" style="flex:1;font-size:18px;padding:8px;border-radius:10px;border:2px solid #d9b56a;text-align:center;letter-spacing:4px"><button id="aoIsimB" style="border:0;border-radius:10px;padding:8px 14px;font-weight:900;background:#1f9d55;color:#fff">Bağla</button></div></div>' +
      '<div style="background:#eef6ff;border-radius:12px;padding:10px"><b>Ya da farklı bir isim seç</b><div style="display:flex;gap:6px;margin-top:6px"><input id="aoIsimN" maxlength="20" placeholder="Örn. ' + esc(name) + ' K." style="flex:1;font-size:16px;padding:8px;border-radius:10px;border:2px solid #9cc3ea"><button id="aoIsimS" style="border:0;border-radius:10px;padding:8px 14px;font-weight:900;background:#2b6cb0;color:#fff">Kaydet</button></div></div>' +
      '<div id="aoIsimE" style="color:#c8102e;font-weight:800;font-size:13.5px;text-align:center;margin-top:8px;min-height:18px"></div></div>';
    document.body.appendChild(m);
    var err = function (t) { document.getElementById('aoIsimE').textContent = t; };
    document.getElementById('aoIsimB').onclick = function () { var k = document.getElementById('aoIsimK').value.trim(); if (!/^\d{4}$/.test(k)) return err('4 haneli kodu yaz.');
      api('bagla', { ad: name, kod: k }).then(function (r) { if (r && r.ok) { lastChecked = name; rm(); location.reload(); } else err((r && r.error) || 'Bağlantı hatası.'); }); };
    document.getElementById('aoIsimS').onclick = function () { var n = document.getElementById('aoIsimN').value.trim().slice(0, 20); if (!n) return err('Bir isim yaz.');
      api('al', { ad: n }).then(function (r) { if (r && r.ok) { setRaw('tb_name', n); lastChecked = n; rm(); location.reload(); } else err(r && r.error === 'alinmis' ? '“' + n + '” de başkasına ait, başka bir isim dene.' : ((r && r.error) || 'Bağlantı hatası.')); }); };
  }
  // isim herhangi bir sayfada değişince kontrol et
  var t = null;
  try { Storage.prototype.setItem = function (k, v) { rawSet.call(this, k, v); if (this === localStorage && k === 'tb_name') { clearTimeout(t); t = setTimeout(function () { check(v); }, 900); } }; } catch (e) {}
  function start() { ids(); check(LS.g('tb_name')); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  return { check: check, kod: function () { var n = LS.g('tb_name'); if (!n) return Promise.resolve(null); return api('kod', { ad: n }).then(function (r) { return r && r.ok ? r.kod : null; }); }, ids: ids };
})();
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
  var son = 0, unread = 0, first = true, btn, badge, timer = null;
  function css() { var s = document.createElement('style');
    s.textContent = '#aoAdmB{position:fixed;z-index:99970;left:calc(2px + env(safe-area-inset-left,0px));top:22%;width:40px;height:40px;touch-action:none;opacity:.88;border-radius:50%;border:2px solid #f2bf4a;background:rgba(30,20,8,.82);color:#fff;font-size:20px;cursor:pointer;padding:0;box-shadow:0 4px 12px rgba(0,0,0,.4)}' +
      '#aoAdmB i{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;border-radius:9px;background:#c8102e;color:#fff;font:800 11px/18px Arial;font-style:normal;text-align:center;padding:0 4px;display:none}' +
      '#aoAdmT{position:fixed;z-index:99975;left:50%;transform:translateX(-50%);top:calc(48px + env(safe-area-inset-top,0px));display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none}' +
      '#aoAdmT div{background:#fff3c9;color:#4f3305;border:2px solid #e2a93b;border-radius:12px;padding:7px 12px;font:700 13px -apple-system,Segoe UI,Roboto,Arial,sans-serif;box-shadow:0 6px 16px rgba(0,0,0,.3);max-width:88vw;pointer-events:auto;cursor:pointer;transition:opacity .4s}' +
      '#aoAdmO{position:fixed;inset:0;z-index:99985;background:rgba(0,0,0,.45);display:flex;align-items:stretch;justify-content:center;padding:calc(6px + env(safe-area-inset-top,0px)) 6px calc(6px + env(safe-area-inset-bottom,0px))}' +
      '#aoAdmO .w{position:relative;width:100%;max-width:900px;background:#f4efe6;border-radius:16px;overflow:hidden}#aoAdmO iframe{width:100%;height:100%;border:0}' +
      '#aoAdmO .x{position:absolute;top:8px;right:8px;z-index:2;border:0;border-radius:10px;background:#2e2418;color:#fff;font-weight:900;padding:8px 12px;cursor:pointer}';
    document.head.appendChild(s); }
  function setBadge() { badge.textContent = unread > 9 ? '9+' : unread; badge.style.display = unread ? 'block' : 'none'; }
  function toast(t) { var box = document.getElementById('aoAdmT'); if (!box) { box = document.createElement('div'); box.id = 'aoAdmT'; document.body.appendChild(box); }
    var d = document.createElement('div'); d.textContent = '🛠️ ' + t; d.onclick = open; box.appendChild(d); while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { d.style.opacity = '0'; setTimeout(function () { d.remove(); }, 450); }, 5000); }
  function open() { unread = 0; setBadge(); if (document.getElementById('aoAdmO')) return; var o = document.createElement('div'); o.id = 'aoAdmO';
    o.innerHTML = '<div class="w"><button class="x">✕ Oyuna dön</button><iframe src="/yonetim?embed=1"></iframe></div>'; o.querySelector('.x').onclick = function () { o.remove(); };
    o.onclick = function (e) { if (e.target === o) o.remove(); }; document.body.appendChild(o); }
  function poll() { clearTimeout(timer); if (document.hidden) return;
    fetch('/api/yonetim/olay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sifre: pw, son: son }) }).then(function (r) { return r.json().then(function (j) { j.__s = r.status; return j; }); })
      .then(function (r) { if (r.__s === 403 || r.__s === 503) { try { localStorage.removeItem('ao_admin'); } catch (e) {} if (btn) btn.remove(); return; }
        if (r.ok) { var ev = r.olaylar || []; if (!first) { ev.forEach(function (e) { toast(e.metin); }); unread += ev.length; setBadge(); } son = r.son; first = false; btn.title = 'Yönetici paneli · açık masa: ' + r.masa; }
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
  function start() { css(); btn = document.createElement('button'); btn.id = 'aoAdmB'; btn.textContent = '🛠️'; btn.title = 'Yönetici paneli (sürükleyerek yerini değiştirebilirsin)'; badge = document.createElement('i'); btn.appendChild(badge); btn.onclick = open; document.body.appendChild(btn); drag(); poll();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); else clearTimeout(timer); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
