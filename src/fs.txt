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

// iPhone sessiz düğmesi açıkken de oyun sesleri (zar, taş, alkış, kahkaha) duyulsun
(function () {
  var D = document, done = false, el = null;
  var SIL = 'data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  function setSession(t) { try { if (navigator.audioSession && navigator.audioSession.type !== t) navigator.audioSession.type = t; } catch (e) {} }
  function inCall() { return !!(D.getElementById('cvBar')); }
  function kick() {
    if (!inCall()) setSession('playback'); /* iOS 17+: sessiz düğmeyi dinlemeyen ses kanalı */
    if (done) return; done = true;
    try { el = new Audio(SIL); el.loop = true; el.volume = 0.01; el.setAttribute('playsinline', ''); el.setAttribute('webkit-playsinline', ''); var pr = el.play(); if (pr && pr.catch) pr.catch(function () { done = false; }); } catch (e) { done = false; } /* eski iOS: sessiz bir ses dosyası çalarken web sesleri de sessiz düğmeye takılmaz */
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { D.addEventListener(ev, kick, true); });
  D.addEventListener('visibilitychange', function () {
    if (D.hidden) { /* uygulamadan çıkınca sessiz ses dursun: oyun arkada çalışmaya devam etmesin (pil/ısınma) */
      if (el && !inCall()) { try { el.pause(); } catch (e) {} setSession('auto'); }
      return; }
    if (el) { try { el.play().catch(function () {}); } catch (e) {} } });
  window.addEventListener('pagehide', function () { if (el) { try { el.pause(); } catch (e) {} } });
  try { /* görüntülü/sesli aramada mikrofon çalışsın */
    var md = navigator.mediaDevices; if (md && md.getUserMedia) { var g = md.getUserMedia.bind(md); md.getUserMedia = function (c) { setSession('play-and-record'); return g(c); }; }
  } catch (e) {}
})();
