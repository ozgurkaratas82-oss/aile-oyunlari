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
