// Aile Oyunları — oyun içi sesli ve görüntülü arama (WebRTC, en çok 4 kişi, herkes herkese doğrudan bağlanır)
// Kullanım: CALL.setup({ room, name, pid, place(member) -> {x,y,w} | null })
(function () {
  var C = {}; window.CALL = C;
  var cfg = null, es = null, local = null, peers = {}, me = null, inCall = false, mic = true, cam = true, list = [], video = true;
  /* ses kalitesi: Opus'u daha yüksek bit hızına çıkar (varsayılan ~32 kbps → 64 kbps), kopan paketleri telafi et */
  function hq(d) { try { var sdp = d.sdp, m = sdp.match(/a=rtpmap:(\d+) opus\/48000/i); if (!m) return d; var pt = m[1], re = new RegExp('a=fmtp:' + pt + ' ([^\\r\\n]*)');
      sdp = re.test(sdp) ? sdp.replace(re, function (x, prm) { prm = prm.replace(/;?(maxaveragebitrate|useinbandfec|usedtx|stereo)=[^;]*/g, '').replace(/^;/, ''); return 'a=fmtp:' + pt + ' ' + prm + ';maxaveragebitrate=64000;useinbandfec=1;usedtx=0;stereo=0'; }) : sdp;
      return { type: d.type, sdp: sdp }; } catch (e) { return d; } }
  var ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function rotNow() { return document.documentElement.classList.contains('frot'); } /* telefon dikey kilitli, oyun yan dönmüş: kamera görüntüsü yan gelir */
  function post(act, body) { return fetch('/api/call/' + act, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(function () {}); }
  function toast(t) { var e = $('callToast'); if (!e) return; e.textContent = t; e.style.opacity = '1'; clearTimeout(e._t); e._t = setTimeout(function () { e.style.opacity = '0'; }, 3200); }

  // ---------- arayüz ----------
  var css = '' +
    '.cv-tile{position:fixed;z-index:60;width:150px;aspect-ratio:4/3;border-radius:14px;overflow:hidden;border:3px solid #e2a93b;background:#1b140e;box-shadow:0 10px 24px rgba(0,0,0,.55);touch-action:none;transition:border-color .2s,box-shadow .2s;box-sizing:border-box}' +
    '.cv-tile video{width:100%;height:100%;object-fit:cover;display:block;background:#1b140e}' +
    '.cv-tile.rotv video{position:absolute;left:50%;top:50%;width:75%;height:133.34%;transform:translate(-50%,-50%) rotate(-90deg)}html.frot #cvSelf video{position:absolute;left:50%;top:50%;width:133.34%;height:75%;transform:translate(-50%,-50%) scaleX(-1) rotate(-90deg)}' +
    '.cv-tile .nm{position:absolute;left:6px;bottom:6px;background:rgba(0,0,0,.6);color:#fff;font:800 12px -apple-system,Segoe UI,Arial;padding:3px 8px;border-radius:8px;max-width:75%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.cv-tile .mi{position:absolute;right:6px;bottom:6px;width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font-size:13px}' +
    '.cv-tile .ini{position:absolute;top:0;right:0;bottom:0;left:0;display:none;align-items:center;justify-content:center;font:900 40px -apple-system,Arial;color:#f1dcb4;background:radial-gradient(#4a3524,#1b140e)}' +
    '.cv-tile.nocam .ini{display:flex}.cv-tile.talk,#cvSelf.talk{border-color:#3fe08a!important;border-width:4px;box-shadow:0 0 0 4px rgba(63,224,138,.75),0 0 26px rgba(63,224,138,.9),0 10px 24px rgba(0,0,0,.55)!important}.cv-tile.talk .nm{background:#1fae5a}' +
    ''+
    '#cvSelf{position:fixed;z-index:61;left:calc(10px + var(--sa_left,env(safe-area-inset-left,0px)));bottom:calc(92px + var(--sa_bottom,env(safe-area-inset-bottom,0px)));box-sizing:border-box;width:96px;aspect-ratio:3/4;border-radius:14px;overflow:hidden;border:2px solid #fff;box-shadow:0 8px 20px rgba(0,0,0,.5);background:#1b140e;touch-action:none}' +
    '#cvSelf video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}' +
    '#cvSelf .kt{position:absolute;left:4px;right:4px;bottom:4px;display:flex;justify-content:space-between;pointer-events:none}#cvSelf .kt button{pointer-events:auto;width:28px;height:28px;border-radius:50%;border:0;padding:0;background:rgba(0,0,0,.55);font-size:15px;line-height:28px;box-shadow:0 2px 5px rgba(0,0,0,.4);cursor:pointer}#cvSelf .kt button.off{background:#e5383b}#cvSelf{transition:transform .2s ease}#cvSelf.ac{transform:scale(1.6);z-index:63}' +
    '.cv-tile .bh,#cvSelf .bh{position:absolute;right:3px;top:3px;width:28px;height:28px;border-radius:50%;background:rgba(0,0,0,.6);color:#fff;font:900 16px Arial;display:none;align-items:center;justify-content:center;touch-action:none;z-index:3;box-shadow:0 2px 5px rgba(0,0,0,.4)}.cv-tile.ac .bh,#cvSelf.ac .bh{display:flex}.cv-tile{touch-action:none}' +
    '#cvBar{position:fixed;z-index:62;left:calc(10px + var(--sa_left,env(safe-area-inset-left,0px)));bottom:calc(10px + var(--sa_bottom,env(safe-area-inset-bottom,0px)));display:flex;gap:10px}' +
    '#cvBar button{display:flex;flex-direction:column;align-items:center;gap:2px;width:58px;padding:6px 0 5px;border:0;border-radius:16px;background:rgba(255,255,255,.94);box-shadow:0 6px 14px rgba(0,0,0,.4);font:800 10.5px -apple-system,Segoe UI,Arial;color:#3b2a1d;cursor:pointer}' +
    '#cvBar button span{font-size:22px;line-height:24px}#cvBar button.off{background:#5a4a3c;color:#fff}#cvBar button.end{background:#e5383b;color:#fff}' +
    '#cvJoin{position:fixed;z-index:62;left:calc(10px + var(--sa_left,env(safe-area-inset-left,0px)));bottom:calc(10px + var(--sa_bottom,env(safe-area-inset-bottom,0px)));display:flex;align-items:center;gap:4px;padding:4px 8px;border-radius:999px;background:rgba(250,248,244,.94);border:1px solid rgba(0,0,0,.08);box-shadow:0 6px 16px rgba(0,0,0,.28);}' +
    '#cvJoin button{border:0;background:none;color:#111;width:50px;height:42px;display:flex;align-items:center;justify-content:center;border-radius:999px;cursor:pointer}' +
    '#cvJoin button:active{background:rgba(0,0,0,.08)}' +
    '.cv-tile.audio .ini,.cv-tile.gizli .ini{display:flex}.cv-tile.audio video,.cv-tile.gizli video{opacity:0}' +
    '#cvSelf:not(.ac) .kt,.cv-tile:not(.ac) .kt{display:none}.cv-tile .kt{position:absolute;left:4px;right:4px;top:4px;display:flex;justify-content:space-between;pointer-events:none;z-index:2}.cv-tile .kt button,#cvSelf .kt button{pointer-events:auto;width:30px;height:30px;border-radius:50%;border:0;padding:0;background:rgba(0,0,0,.55);color:#fff;font-size:15px;line-height:30px;box-shadow:0 2px 5px rgba(0,0,0,.4);cursor:pointer}.cv-tile .kt button.off{background:#e5383b}.cv-tile.ac .bh{top:auto;bottom:30px}' +
    '#callToast{position:fixed;z-index:70;left:50%;top:60px;transform:translateX(-50%);background:rgba(20,12,6,.9);color:#fff;padding:10px 14px;border-radius:12px;font:700 14px -apple-system,Arial;opacity:0;transition:opacity .3s;pointer-events:none;max-width:90vw;text-align:center}' +
    '#cvRing{position:fixed;z-index:99990;left:50%;top:calc(12px + var(--sa_top,env(safe-area-inset-top,0px)));transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:10px 12px 10px 16px;border-radius:22px;background:rgba(28,28,30,.96);color:#fff;box-shadow:0 14px 34px rgba(0,0,0,.5);font:600 15px -apple-system,Segoe UI,Arial;animation:cvIn .35s ease;max-width:94vw}' +
    '#cvRing .who{display:flex;flex-direction:column;line-height:1.25}#cvRing .who b{font-size:16px}#cvRing .who small{opacity:.75;font-size:12.5px}' +
    '#cvRing .av{width:42px;height:42px;border-radius:50%;background:#4a3524;display:flex;align-items:center;justify-content:center;font:900 20px -apple-system,Arial;color:#f1dcb4;animation:cvPulse 1.2s ease infinite}' +
    '#cvRing button{border:0;width:44px;height:44px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}' +
    '#cvRing .no{background:#e5383b}#cvRing .ya{background:rgba(255,255,255,.18)}#cvRing .yv{background:#2fae66;width:52px;height:52px;box-shadow:0 0 0 0 rgba(47,174,102,.6);animation:cvYv 1.4s ease-out infinite}@keyframes cvYv{to{box-shadow:0 0 0 12px rgba(47,174,102,0)}}#cvRing{padding-bottom:22px!important}#cvRing button{position:relative}#cvRing button::after{content:attr(data-l);position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:3px;font:600 10.5px -apple-system,Arial;color:rgba(255,255,255,.8);white-space:nowrap}' +
    '@keyframes cvIn{from{opacity:0;transform:translate(-50%,-20px)}to{opacity:1;transform:translate(-50%,0)}}@keyframes cvPulse{0%,100%{box-shadow:0 0 0 0 rgba(47,174,102,.7)}50%{box-shadow:0 0 0 9px rgba(47,174,102,0)}}' +
    '@media (max-height:500px){.cv-tile{width:104px}#cvSelf{width:64px;bottom:76px}#cvBar button{width:50px}#cvBar button span{font-size:19px}}' +
    /* görüşme paneli: üstte 📹 düğmesi; dokununca soldan panel açılır (Ses/Kamera/Kapat + Çevrimiçi), oyun küçülüp sağa kayar, oynanmaya devam eder */
    '#cvPanB{position:fixed;z-index:99950;top:calc(8px + env(safe-area-inset-top,0px));right:calc(56px + env(safe-area-inset-right,0px));height:40px;border-radius:20px;border:2px solid #fff;background:linear-gradient(180deg,#43d685,#1c9450);color:#fff;font:800 13px -apple-system,Arial;display:flex;align-items:center;gap:4px;padding:0 11px 0 9px;box-shadow:0 4px 12px rgba(0,0,0,.45),0 0 0 0 rgba(67,214,133,.6);cursor:pointer;animation:cvPB 2.6s ease-out infinite;white-space:nowrap}#cvPanB .ik{font-size:18px;line-height:1}#cvPanB{touch-action:none;-webkit-user-select:none;user-select:none}#cvPanB.surk{animation:none;transform:scale(1.08);opacity:.9}#cvPanB .say{position:absolute;top:-6px;left:-6px;min-width:18px;height:18px;line-height:18px;padding:0 4px;background:#ff8a1a;color:#fff;font:900 11px -apple-system,Arial;border-radius:9px;border:1.5px solid #fff;display:none;text-align:center}#cvPanB.var .say{display:block}@keyframes cvPB{0%{box-shadow:0 4px 12px rgba(0,0,0,.45),0 0 0 0 rgba(67,214,133,.65)}70%{box-shadow:0 4px 12px rgba(0,0,0,.45),0 0 0 10px rgba(67,214,133,0)}100%{box-shadow:0 4px 12px rgba(0,0,0,.45),0 0 0 0 rgba(67,214,133,0)}}@media (max-width:380px){#cvPanB .yz{display:none}}html.frot #cvPanB .yz{display:none}' +
    'html.cvIn #cvPanB{background:linear-gradient(180deg,#2fb4ff,#1a6fd6);animation:none}#cvPanB .rz{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;line-height:18px;background:#1fae5a;color:#fff;font:900 11px -apple-system,Arial;border-radius:9px;display:none}html.cvIn #cvPanB .rz{display:block}html.cv-hide #cvPanB,html.cvPanAcik #cvPanB{visibility:hidden}' +
    '#cvPan{position:fixed;z-index:99960;left:0;top:0;bottom:0;width:calc(var(--cvpb,112px) + env(safe-area-inset-left,0px));box-sizing:border-box;padding:calc(8px + env(safe-area-inset-top,0px)) 6px calc(10px + env(safe-area-inset-bottom,0px)) calc(6px + env(safe-area-inset-left,0px));background:rgba(12,24,26,.97);border-right:2px solid #5ee08a;box-shadow:6px 0 18px rgba(0,0,0,.5);display:flex;flex-direction:column;align-items:center;gap:8px;overflow-y:auto;transform:translateX(-110%);transition:transform .25s ease;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;touch-action:pan-y}' +
    'html.cvPanAcik #cvPan{transform:none}html.cvVar body{transition:transform .25s ease}html.cvPanAcik body{transform:translateX(var(--cvpw,112px)) scale(var(--cvps,.7));transform-origin:0 50%}html.cvPanAcik{background:#0c181a}#cvPan #aoOnP .r{flex-wrap:wrap;gap:6px;padding:6px 0}#cvPan #aoOnP .av{width:30px;height:30px;font-size:13px}#cvPan #aoOnP .n{flex:1 1 60px;font-size:13px}#cvPan #aoOnP .r button{flex:1 1 100%;padding:7px 6px;font-size:13px}#cvPan #aoOnP .pn{padding:8px 8px 6px;border-radius:14px}#cvPan #aoOnP .bos{font-size:12px}' +
    '#cvPan .ph{display:flex;align-items:center;justify-content:space-between;width:100%;color:#5ee08a;font:900 13px -apple-system,Arial}#cvPan .ph button{border:0;background:rgba(255,255,255,.12);color:#fff;width:30px;height:30px;border-radius:50%;font-size:18px}' +
    'html #cvPan #cvJoin,html #cvPan #cvBar{position:static!important;transform:none!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;flex-direction:column!important;gap:8px;align-items:center}html #cvPan #cvJoin{padding:6px 4px;border-radius:18px}html #cvPan #cvBar button{width:76px}' +
    '#cvPan .onl{width:100%}html.cvVar body #aoOnP{display:none!important}html #cvPan #aoOnP{position:static!important;transform:none!important;left:auto!important;top:auto!important;right:auto!important;bottom:auto!important;width:100%!important;display:block!important;margin:0!important}' +
    'html #cvPan #aoOnP .tab,html #cvPan #aoOnP .hd button{display:none!important}html #cvPan #aoOnP .pn{display:block!important;position:static!important;width:100%!important;max-width:none!important;max-height:none!important;margin:0!important;padding:4px 0!important;box-shadow:none!important;background:transparent!important;border:0!important}html #cvPan #aoOnP .hd{padding:0 0 4px!important;font-size:12.5px!important;color:#5ee08a!important;border:0!important}' +
    'html #cvPan #aoOnP .r{flex-direction:column!important;align-items:center!important;text-align:center;gap:3px!important;padding:6px 0!important;border-bottom:1px solid rgba(255,255,255,.08)!important}html #cvPan #aoOnP .r .n{color:#fff!important;font-size:12px!important}html #cvPan #aoOnP .r small{display:none!important}html #cvPan #aoOnP .r button{font-size:11px!important;padding:4px 8px!important}html #cvPan #aoOnP .bos{color:#cfe3dc!important;font-size:11.5px!important;text-align:center}';
  function ui() {
    if ($('cvJoin')) return;
    var st = el('style'); st.textContent = css; document.head.appendChild(st);
    /* bir menü/pencere açıkken görüşme düğmeleri ve görüntüler onun üstüne binmesin: pencere kapanınca geri gelir (görüşme sürer) */
    var hs = el('style'); hs.textContent = 'html.cv-hide #cvJoin,html.cv-hide #cvBar,html.cv-hide .cv-tile,html.cv-hide #cvSelf{visibility:hidden!important;pointer-events:none!important}'; document.head.appendChild(hs);
    setInterval(function () { var on = false, A = innerWidth * innerHeight; var els = document.querySelectorAll('.modal,.sheet,#sheet,#invSheet,#dvSheet,#temaPick,[role=dialog],.celebrate,#scoreModal,#lvModal,#startMenu,.draw-ov');
      for (var i = 0; i < els.length && !on; i++) { var e = els[i]; if (e.closest('#cvBar,#cvJoin,.cv-tile,#cvRing')) continue; if (cfg && cfg.room && e.closest('#startMenu,#scrWait,#lobi,#lobby,.lobi')) continue; /* masanın bekleme odasında görüşme açık kalsın (Okey, İskambil…) */ if (e.classList.contains('hidden')) continue; var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue; var r = e.getBoundingClientRect(); if (r.width * r.height > A * 0.2) on = true; }
      document.documentElement.classList.toggle('cv-hide', on); }, 600);
    var j = el('div'); j.id = 'cvJoin';
    var IV = '<svg viewBox="0 0 32 24" width="30" height="23" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"><rect x="1.5" y="3" width="20" height="18" rx="4.5"/><path d="M21.5 10 L30 4.8 V19.2 L21.5 14 Z"/></svg>';
    var IA = '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="M6.6 2.8 4.3 3.9C3 4.6 2.5 6.2 3 7.6c2.4 6.6 6.8 11 13.4 13.4 1.4.5 3-.1 3.7-1.3l1.1-2.3c.4-.8.1-1.7-.6-2.2l-3-2c-.7-.5-1.7-.3-2.2.3l-.9 1.1c-2.4-1.2-4.4-3.2-5.6-5.6l1.1-.9c.6-.5.8-1.5.3-2.2l-2-3C8.3 2.7 7.4 2.4 6.6 2.8Z"/></svg>';
    j.innerHTML = '<button id="cvJoinV" title="Görüntülü ara" aria-label="Görüntülü ara">' + IV + '</button><button id="cvJoinA" title="Sesli ara" aria-label="Sesli ara">' + IA + '</button>';
    panKur(); $('cvPan').querySelector('.cvk').appendChild(j); $('cvJoinA').onclick = function () { C.join(false); }; $('cvJoinV').onclick = function () { C.join(true); };
    var t = el('div'); t.id = 'callToast'; document.body.appendChild(t);
  }
  function bar() {
    var b = el('div'); b.id = 'cvBar';
    b.innerHTML = '<button id="cvMic"><span>🎤</span>Ses</button>' + '<button id="cvCam"' + (video ? '' : ' class="off"') + '><span>' + (video ? '📷' : '🚫') + '</span>Kamera</button>' + '<button id="cvEnd" class="end"><span>📞</span>Kapat</button>';
    $('cvPan').querySelector('.cvk').appendChild(b);
    $('cvMic').onclick = function () { mic = !mic; local && local.getAudioTracks().forEach(function (t) { t.enabled = mic; }); $('cvMic').classList.toggle('off', !mic); $('cvMic').firstChild.textContent = mic ? '🎤' : '🔇'; kendiYaz(); post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: rotNow() }); };
    if ($('cvCam')) $('cvCam').onclick = function () { if (!local || !local.getVideoTracks().length) { toast('Kamera açılıyor…'); C.leave(true); C.join(true); return; } /* sesli katılmıştı: görüntülüye geç */ cam = !cam; local && local.getVideoTracks().forEach(function (t) { t.enabled = cam; }); $('cvCam').classList.toggle('off', !cam); $('cvSelf').style.opacity = cam ? '1' : '.6'; kendiYaz(); post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: rotNow() }); };
    $('cvEnd').onclick = function () { C.leave(); };
    if (!video) return;
    var s = el('div'); s.id = 'cvSelf'; var v = el('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.srcObject = local; s.appendChild(v);
    var kt = el('div', 'kt'); kt.innerHTML = '<button type="button" class="km" aria-label="Ses">🎤</button><button type="button" class="kk" aria-label="Kamera">📷</button>'; s.appendChild(kt); /* kendi görüntümün üstünde: sesi ve kamerayı panel açmadan kapat/aç */
    kt.querySelector('.km').onclick = function (e) { e.stopPropagation(); $('cvMic').click(); selfAc(true); }; kt.querySelector('.kk').onclick = function (e) { e.stopPropagation(); if ($('cvCam')) $('cvCam').click(); selfAc(true); };
    document.body.appendChild(s); olcKur(s); kendiYaz();
    drag(s);
  }
  /* ---- görüşme paneli ---- */
  var panAcik = false;
  function panKur() { if ($('cvPan')) return; var H = document.documentElement; H.classList.add('cvVar');
    var p = el('div'); p.id = 'cvPan'; p.innerHTML = '<div class="ph"><span>📹 Görüşme</span><button type="button" aria-label="Kapat">‹</button></div><div class="cvk"></div><div class="onl"></div>'; H.appendChild(p);
    p.querySelector('.ph button').onclick = function () { panAc(false); };
    var sx = null; p.addEventListener('pointerdown', function (e) { sx = e.clientX; }); p.addEventListener('pointerup', function (e) { if (sx != null && e.clientX - sx < -30) panAc(false); sx = null; }); /* sola kaydır: kapanır */
    var sy = 0; p.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true }); p.addEventListener('touchmove', function (e) { if (sx == null) return; var dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy; if (dx < -30 && Math.abs(dx) > Math.abs(dy) * 1.2) { sx = null; panAc(false); } }, { passive: true }); p.addEventListener('touchend', function (e) { var x = e.changedTouches[0].clientX; if (sx != null && x - sx < -30) panAc(false); sx = null; }); /* sola kaydırınca (parmak kalkmadan) hemen kapanır */
    var b = el('button'); b.id = 'cvPanB'; b.type = 'button'; b.setAttribute('aria-label', 'Görüşme'); b.innerHTML = '<span class="ik">📹</span><span class="yz">Görüş · Davet</span><span class="say"></span><span class="rz"></span>'; window.addEventListener('aoOnSay', function (e) { var n = Math.max(0, (e.detail || 0) - 1), s = b.querySelector('.say'); s.textContent = n; b.classList.toggle('var', n > 0); b.title = n ? n + ' kişi çevrimiçi' : 'Görüşme ve davet'; }); H.appendChild(b); b.onclick = function () { if (b._surk) { b._surk = 0; return; } panAc(!panAcik); };
    /* sürükle-bırak: isteyen yerini değiştirir, oyuna göre hatırlanır; ses düğmesinin üstüne bırakınca eski (otomatik) yerine döner */
    (function () { var d = null; b.addEventListener('pointerdown', function (e) { var r = b.getBoundingClientRect(); d = { x: e.clientX, y: e.clientY, l: r.left, t: r.top, m: 0 }; }, { passive: true });
      addEventListener('pointermove', function (e) { if (!d) return; var dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.m && Math.hypot(dx, dy) < 9) return; d.m = 1; b.classList.add('surk'); b.style.right = 'auto'; b.style.left = Math.max(2, Math.min(innerWidth - b.offsetWidth - 2, d.l + dx)) + 'px'; b.style.top = Math.max(2, Math.min(innerHeight - b.offsetHeight - 2, d.t + dy)) + 'px'; }, { passive: true });
      addEventListener('pointerup', function () { if (!d) return; var m = d.m; d = null; b.classList.remove('surk'); if (!m) return; b._surk = 1; setTimeout(function () { b._surk = 0; }, 400);
        var r = b.getBoundingClientRect(), mu = $('muteBtn'), mr = mu && mu.getBoundingClientRect(); try { if (mr && mr.width && Math.abs(r.left + r.width / 2 - (mr.left + mr.width / 2)) < 40 && Math.abs(r.top + r.height / 2 - (mr.top + mr.height / 2)) < 40) localStorage.removeItem(PBK()); else localStorage.setItem(PBK(), JSON.stringify({ x: r.left / innerWidth, y: r.top / innerHeight })); } catch (x) {} panYer(); }); })();
    panYer(); setInterval(panYer, 700); addEventListener('resize', function () { panOlc(); panYer(); }); }
  function panOlc() { var b = innerWidth > innerHeight ? 156 : 124, H = document.documentElement.style; H.setProperty('--cvpb', b + 'px'); var p = $('cvPan'), w = (p && p.offsetWidth) || b; /* çentik / Dynamic Island payı dahil gerçek genişlik */ H.setProperty('--cvpw', w + 'px'); H.setProperty('--cvps', String(Math.max(.5, (innerWidth - w) / innerWidth))); }
  function PBK() { return 'cv_pb' + location.pathname; }
  function panYer() { var b = $('cvPanB'); if (!b) return; var rz = b.querySelector('.rz'); if (rz) rz.textContent = inCall ? String(Object.keys(peers).length + 1) : '';
    if (panAcik || b.classList.contains('surk')) return;
    var kp = null; try { kp = JSON.parse(localStorage.getItem(PBK()) || 'null'); } catch (x) {} /* kullanıcının bıraktığı yer */
    if (kp) { b.style.right = 'auto'; b.style.left = Math.max(2, Math.min(innerWidth - b.offsetWidth - 2, kp.x * innerWidth)) + 'px'; b.style.top = Math.max(2, Math.min(innerHeight - b.offsetHeight - 2, kp.y * innerHeight)) + 'px'; return; } var m = $('muteBtn'), r = m && m.getBoundingClientRect(); if (!r || !r.width) { b.style.left = ''; b.style.right = ''; b.style.top = ''; return; }
    var q = $('quitBtn'), qr = q && q.getBoundingClientRect(), y = r.top + r.height / 2 - 20;
    if (r.left + r.width / 2 > innerWidth / 2) { b.style.left = 'auto'; b.style.right = (innerWidth - r.left + 8) + 'px'; } /* ses düğmesi sağdaysa hemen soluna */
    else { var sag = Math.max(r.right, qr && qr.width && Math.abs(qr.top - r.top) < 30 ? qr.right : 0); b.style.right = 'auto'; b.style.left = (sag + 8) + 'px'; } /* soldaysa simgelerin hemen sağına */
    b.style.top = Math.max(4, y) + 'px'; }
  function panAc(ac) { panAcik = ac; panOlc(); var H = document.documentElement, o = window.AO_ONP, P = o && o.el && o.el(), yer = $('cvPan') && $('cvPan').querySelector('.onl');
    if (ac && window.AO_YON && AO_YON.kapat) try { AO_YON.kapat(); } catch (e) {}
    if (P && yer) { if (ac) { yer.appendChild(P); try { o.ac(true); o.yukle(); } catch (e) {} } else { document.body.appendChild(P); try { o.ac(false); } catch (e) {} } }
    H.classList.toggle('cvPanAcik', ac); setTimeout(function () { try { window.dispatchEvent(new Event('cvpanel')); } catch (e) {} }, 300); }
  C.panel = panAc;
  var OLC = { u: 1, s: 1 }; /* görüntü kutularının boyu: her görüşme ekrana göre kendiliğinden başlar; parmakla büyütülürse yalnız o görüşme boyunca kalır */
  function olcKur(node) { var ben = node.id === 'cvSelf', k = ben ? 's' : 'u', h = el('span', 'bh', '⤡'); node.appendChild(h);
    var kay = function () {}, sin = function (f) { OLC[k] = Math.max(0.6, Math.min(2.2, f)); };
    var bas = null; h.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); bas = { x: e.clientX, y: e.clientY, f: OLC[k], w: node.offsetWidth || 100 }; try { h.setPointerCapture(e.pointerId); } catch (x) {} if (ben) selfAc(true); else tileAc(node, true); });
    h.addEventListener('pointermove', function (e) { if (!bas) return; e.stopPropagation(); var d = (e.clientX - bas.x) - (e.clientY - bas.y); sin(bas.f * (bas.w + d) / bas.w); });
    h.addEventListener('pointerup', function (e) { if (!bas) return; e.stopPropagation(); bas = null; kay(); });
    var pz = null; node.addEventListener('touchstart', function (e) { if (e.touches.length === 2) { var a = e.touches[0], b = e.touches[1]; pz = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, f: OLC[k] }; } }, { passive: true });
    node.addEventListener('touchmove', function (e) { if (pz && e.touches.length === 2) { e.preventDefault(); var a = e.touches[0], b = e.touches[1]; sin(pz.f * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pz.d); } }, { passive: false }); /* iki parmakla büyüt/küçült */
    node.addEventListener('touchend', function (e) { if (pz && e.touches.length < 2) { pz = null; kay(); } }); }
  function tileAc(t, ac) { clearTimeout(t._acT); t.classList.toggle('ac', ac); if (ac) t._acT = setTimeout(function () { t.classList.remove('ac'); }, 6000); }
  function selfAc(ac) { var s = $('cvSelf'); if (!s) return; clearTimeout(selfAc._t); if (ac) { var r = s.getBoundingClientRect(); s.style.transformOrigin = (r.left + r.width / 2 > innerWidth / 2 ? 'right' : 'left') + ' ' + (r.top + r.height / 2 > innerHeight / 2 ? 'bottom' : 'top'); selfAc._t = setTimeout(function () { selfAc(false); }, 6000); } s.classList.toggle('ac', ac); }
  function kendiYaz() { var s = $('cvSelf'); if (!s) return; var a = s.querySelector('.km'), b = s.querySelector('.kk'); if (a) { a.textContent = mic ? '🎤' : '🔇'; a.classList.toggle('off', !mic); } if (b) { b.textContent = cam ? '📷' : '🚫'; b.classList.toggle('off', !cam); } }
  function drag(node) { // parmakla sürüklenebilir
    var sx, sy, ox, oy, on = false;
    node.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.kt button,.bh')) return; on = true; sx = e.clientX; sy = e.clientY; var r = node.getBoundingClientRect(); ox = r.left; oy = r.top; node.setPointerCapture(e.pointerId); e.stopPropagation(); });
    node.addEventListener('pointermove', function (e) { if (!on) return; var dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) < 6) return; node._free = true; node._fx = ox + dx; node._fy = oy + dy; node.style.bottom = 'auto'; keepIn(node, node._fx, node._fy); e.stopPropagation(); });
    node.addEventListener('pointerup', function (e) { var dokun = on && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 6; on = false; e.stopPropagation();
      if (dokun) { var now = Date.now(), kk = node.id === 'cvSelf' ? 's' : 'u'; if (now - (node._son || 0) < 320) { node._son = 0; OLC[kk] = OLC[kk] > 1.3 ? 1 : 1.9; return; } node._son = now; } /* iki kez dokun: büyüt / eski boyuna döndür */ if (node.id === 'cvSelf' && dokun) selfAc(!node.classList.contains('ac')); else if (dokun) tileAc(node, !node.classList.contains('ac')); }); /* kendi görüntüme dokun: büyür, ses/kamera düğmeleri görünür; tekrar dokun: eski haline döner */
  }
  function tileFor(peer, name) {
    var p = peers[peer]; if (p.tile) return p.tile;
    var d = el('div', 'cv-tile'); var v = el('video'); v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', '');
    d.appendChild(v); d.appendChild(el('span', 'ini', (name || '?').charAt(0).toLocaleUpperCase('tr'))); d.appendChild(el('span', 'nm')); d.appendChild(el('span', 'mi', '🎤'));
    d.querySelector('.nm').textContent = name || 'Oyuncu';
    var kt = el('div', 'kt'); kt.innerHTML = '<button type="button" class="ys" aria-label="Sesini kıs">🔊</button><button type="button" class="yg" aria-label="Görüntüsünü gizle">👁</button>'; d.appendChild(kt); /* yalnız benim telefonumda: onun sesini kıs, görüntüsünü gizle */
    kt.querySelector('.ys').onclick = function (e) { e.stopPropagation(); var pp = peers[peer] || {}; pp.sessiz = !pp.sessiz; if (pp.gn) sesYolu(); else v.muted = pp.sessiz; this.textContent = pp.sessiz ? '🔇' : '🔊'; this.classList.toggle('off', pp.sessiz); toast(pp.sessiz ? (name || 'Oyuncu') + ' sessize alındı (yalnız sende)' : (name || 'Oyuncu') + ' sesi açıldı'); };
    kt.querySelector('.yg').onclick = function (e) { e.stopPropagation(); d.classList.toggle('gizli'); var g = d.classList.contains('gizli'); this.textContent = g ? '🙈' : '👁'; this.classList.toggle('off', g); };
    document.body.appendChild(d); p.tile = d; p.video = v; drag(d); olcKur(d); return d;
  }

  // ---------- bağlantılar ----------
  function pcFor(peer, name) {
    if (peers[peer] && peers[peer].pc) return peers[peer].pc;
    var pc = new RTCPeerConnection(ICE);
    peers[peer] = peers[peer] || {}; peers[peer].pc = pc; peers[peer].name = name;
    local.getTracks().forEach(function (t) { pc.addTrack(t, local); });
    pc.onicecandidate = function (e) { if (e.candidate) post('signal', { room: cfg.room, from: me, to: peer, data: { ice: e.candidate } }); };
    pc.ontrack = function (e) { tileFor(peer, name); var v = peers[peer].video; if (v.srcObject !== e.streams[0]) { v.srcObject = e.streams[0]; v.play && v.play().catch(function () {}); talkMeter(peer, e.streams[0]); } };
    pc.onconnectionstatechange = function () {
      var st = pc.connectionState;
      if (st === 'disconnected' || st === 'failed') { clearTimeout(pc._rt); pc._rt = setTimeout(function () { if (pc.connectionState !== 'connected' && inCall && me < peer) restart(peer); }, st === 'failed' ? 300 : 2500); } /* kopan görüntüyü kendiliğinden yeniden bağla */
      clearTimeout(pc._ot);
      if (st === 'disconnected' || st === 'failed' || st === 'closed') { var kont = function () { if (document.hidden) { pc._ot = setTimeout(kont, 5000); return; } /* ekran kapalıyken sayma */
          if (pc.connectionState === 'connected' || !inCall || !peers[peer] || peers[peer].pc !== pc) return; drop(peer); if (!Object.keys(peers).length && C._biriVardi) bitir(peers0[peer]); };
        pc._ot = setTimeout(kont, 20000); } /* karşı taraf haber veremeden gittiyse (ağ koptu, uygulama kapandı): 20 sn sonra kapat */
    };
    return pc;
  }
  function restart(peer) { var p = peers[peer]; if (!p || !p.pc || p.pc.signalingState === 'closed') return; var pc = p.pc;
    pc.createOffer({ iceRestart: true }).then(function (o) { return pc.setLocalDescription(hq(o)); }).then(function () { post('signal', { room: cfg.room, from: me, to: peer, data: { sdp: pc.localDescription } }); }).catch(function () {}); }
  function call(peer, name) {
    var pc = pcFor(peer, name);
    pc.createOffer().then(function (o) { return pc.setLocalDescription(hq(o)); }).then(function () { post('signal', { room: cfg.room, from: me, to: peer, data: { sdp: pc.localDescription } }); });
  }
  function onSignal(m) {
    var who = list.filter(function (x) { return x.peer === m.from; })[0];
    var pc = pcFor(m.from, who ? who.name : '');
    var d = m.data;
    if (d.sdp) {
      if (d.sdp.type === 'offer' && pc.signalingState === 'have-local-offer') { if (me < m.from) return; /* ikisi aynı anda aradı: küçük olan kazanır */ }
      (d.sdp.type === 'offer' && pc.signalingState === 'have-local-offer' ? pc.setLocalDescription({ type: 'rollback' }) : Promise.resolve()).then(function () { return pc.setRemoteDescription(d.sdp); }).then(function () {
        (peers[m.from].qi || []).forEach(function (c) { pc.addIceCandidate(c).catch(function () {}); }); peers[m.from].qi = [];
        if (d.sdp.type === 'offer') return pc.createAnswer().then(function (a) { return pc.setLocalDescription(hq(a)); }).then(function () { post('signal', { room: cfg.room, from: me, to: m.from, data: { sdp: pc.localDescription } }); });
      }).catch(function (e) { console.warn(e); });
    } else if (d.ice) {
      if (pc.remoteDescription) pc.addIceCandidate(d.ice).catch(function () {}); else (peers[m.from].qi = peers[m.from].qi || []).push(d.ice);
    }
  }
  function onMembers(ms) {
    var prev = list.map(function (x) { return x.peer; }); list = ms;
    ms.forEach(function (x) {
      if (x.peer === me) { if (inCall && !!x.rot !== rotNow()) { C._rot = rotNow(); post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: C._rot }); } return; } /* sunucudaki yan-dönme bilgim yanlışsa düzelt (yeniden bağlanınca sıfırlanıyordu) */
      var p = peers[x.peer];
      if (p && p.tile) { p.tile.classList.toggle('rotv', !!x.rot); p.tile.classList.toggle('nocam', !x.cam); p.tile.querySelector('.mi').textContent = x.mic ? '🎤' : '🔇'; p.name = x.name; p.tile.querySelector('.nm').textContent = x.name; p.member = x; }
      // yeni gelen herkese, eskiler değil yeni gelen arar: ben yeniysem ben ararım
      if (prev.indexOf(x.peer) < 0 && C._fresh) { call(x.peer, x.name); }
      else if (prev.indexOf(x.peer) < 0 && prev.length) { toast((x.name || 'Biri') + ' görüşmeye katıldı'); chime(); } /* görüşmedekilere haber ver */
      peers[x.peer] = peers[x.peer] || {}; peers[x.peer].member = x; peers0[x.peer] = x.name;
    });
    var digerleri = ms.filter(function (x) { return x.peer !== me; });
    if (C._fresh && !digerleri.length && inCall) cagriBasla(); /* ilk ben girdim: karşı taraf açana kadar çağrı sesi */
    if (digerleri.length) { cagriDur(); C._biriVardi = true; }
    C._fresh = false;
    var giden = prev.filter(function (k) { return k !== me && !ms.some(function (x) { return x.peer === k; }); });
    Object.keys(peers).forEach(function (k) { if (!ms.some(function (x) { return x.peer === k; })) drop(k); });
    if (inCall && C._biriVardi && !digerleri.length) bitir(giden.length && peers0[giden[0]] ? peers0[giden[0]] : ''); /* karşı taraf kapattı: bende de kapansın */
  }
  var peers0 = {}; /* ayrılanın adını göstermek için */
  function bitir(ad) { if (!inCall) return; toast((ad || 'Karşı taraf') + ' görüşmeyi kapattı'); C.leave(); }
  function chime() { try { var A3 = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.15].forEach(function (d, i) { var o = A3.createOscillator(), g = A3.createGain(); o.frequency.value = i ? 990 : 660; g.gain.setValueAtTime(0.0001, A3.currentTime + d); g.gain.exponentialRampToValueAtTime(0.2, A3.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, A3.currentTime + d + 0.25); o.connect(g); g.connect(A3.destination); o.start(A3.currentTime + d); o.stop(A3.currentTime + d + 0.3); }); setTimeout(function () { try { A3.close(); } catch (e) {} }, 900); } catch (e) {} try { navigator.vibrate && navigator.vibrate(200); } catch (e) {} }
  function drop(k) { var p = peers[k]; if (!p) return; try { p.pc && p.pc.close(); } catch (e) {} if (p.tile) p.tile.remove(); delete peers[k]; }
  // konuşanı yeşil çerçeveyle göster
  var AC = null, selfMeter = null, selfTalk = false;
  function meterOf(stream) { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var src = AC.createMediaStreamSource(stream), an = AC.createAnalyser(); an.fftSize = 256; src.connect(an); var buf = new Uint8Array(an.frequencyBinCount); return function () { an.getByteFrequencyData(buf); var s = 0; for (var i = 0; i < buf.length; i++) s += buf[i]; return s / buf.length; }; }
  // oyunlar konuşanın adını da yakabilsin: konuşanların ph listesi ('me' = ben)
  C.talking = function () { var out = []; if (!inCall) return out; if (selfTalk) out.push('me'); Object.keys(peers).forEach(function (k) { var p = peers[k]; if (p.talk && p.member && p.member.ph) out.push(p.member.ph); if (p.talk && p.member) out.push('n:' + p.member.name); }); return out; };
  function talkMeter(peer, stream) {
    try {
      if (!stream.getAudioTracks().length) return;
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      var src = AC.createMediaStreamSource(stream), an = AC.createAnalyser(); an.fftSize = 256; src.connect(an);
      var buf = new Uint8Array(an.frequencyBinCount);
      peers[peer].meter = function () { an.getByteFrequencyData(buf); var s = 0; for (var i = 0; i < buf.length; i++) s += buf[i]; return s / buf.length; };
      if (IOS) { /* iPhone'da görüşme sesi kısık çıkıyor: sesi yükselt, sıkıştırıcıyla patlamasın */
        var p = peers[peer], gn = AC.createGain(), cp = AC.createDynamicsCompressor();
        cp.threshold.value = -22; cp.knee.value = 12; cp.ratio.value = 4; cp.attack.value = 0.003; cp.release.value = 0.25;
        gn.gain.value = p.sessiz ? 0 : YUK; src.connect(gn); gn.connect(cp); cp.connect(AC.destination); p.gn = gn;
        AC.onstatechange = sesYolu; sesYolu(); if (AC.state !== 'running') AC.resume().catch(function () {});
      }
    } catch (e) {}
  }
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), YUK = 2.2;
  /* yükseltilmiş ses çalışıyorsa görüntünün kendi sesini kapat (çift ses olmasın); çalışmıyorsa normal sesle devam */
  function sesYolu() { var on = AC && AC.state === 'running'; Object.keys(peers).forEach(function (k) { var p = peers[k]; if (!p.gn || !p.video) return; p.video.muted = on || !!p.sessiz; p.gn.gain.value = p.sessiz ? 0 : YUK; }); }
  function keepIn(n, x, y) { // kareyi ekranın içinde tut (çentik ve kenar boşluklarıyla)
    var w = n.offsetWidth, h = n.offsetHeight, m = 6, top = 6 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sat')) || 0);
    x = Math.max(m, Math.min(innerWidth - w - m, x)); y = Math.max(top, Math.min(innerHeight - h - m, y));
    if (cfg && cfg.avoid) { var q = cfg.avoid(x, y, w, h); if (q) { x = q.x; y = Math.max(top, Math.min(innerHeight - h - m, q.y)); } } /* oyun isterse bazı yerlere (ör. yarış pisti) konamaz */
    n.style.left = x + 'px'; n.style.top = y + 'px';
  }
  function frame() {
    if (!inCall) return;
    Object.keys(peers).forEach(function (k) {
      var p = peers[k]; if (!p.tile) return;
      if (p.meter) { var on = p.meter() > 18; p.tile.classList.toggle('talk', on); p.talk = on; }
      var t = p.tile, aud = p.member && p.member.cam === false; t.classList.toggle('audio', !!aud); t.classList.toggle('rotv', !!(p.member && p.member.rot)); /* yan oynayanın görüntüsü düz */ aud = false; /* sesli katılan da görüntülüyle aynı boyda ve şekilde (baş harfiyle) */
      // ekran boyuna göre en büyük boy (yan çevirince küçülür, taşmaz)
      var maxW = Math.min(innerWidth * 0.3, innerHeight * (aud ? 0.22 : 0.28) * (aud ? 1 : 4 / 3), aud ? 96 : 220); if (cfg.maxW) maxW = Math.min(maxW, cfg.maxW());
      var U = OLC.u, ust = innerWidth * 0.7; if (t._free) { var tw = Math.min((t._bw || Math.min(t.offsetWidth || 150, maxW)) * U, ust); if (!t._bw) t._bw = Math.min(t.offsetWidth || 150, maxW) / U; t.style.width = tw + 'px'; if (!aud) { C._tw = tw; C._tile = t; } keepIn(t, t._fx, t._fy); }
      else if (cfg.place) { var pos = cfg.place(p.member || { name: p.name }); if (pos) {
        var w = pos.c ? pos.w : Math.min(pos.w || 150, maxW); if (cfg.equal && C._eqW) w = Math.min(w, C._eqW); if (aud) w = Math.min(w, pos.c ? pos.w * 0.75 : 84); w = Math.min(w * U, ust); var h = aud ? w : w * 3 / 4;
        t.style.width = w + 'px'; t.style.display = ''; if (!aud) { C._tw = w; C._tile = t; } keepIn(t, pos.x - w / 2, pos.c ? pos.y - h / 2 : pos.y - h); } }
    });
    if (inCall && me && rotNow() !== C._rot) { C._rot = rotNow(); post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: C._rot }); } /* yan dönme değişince karşı tarafa bildir */
    var sv = $('cvSelf'); if (sv && selfMeter) { selfTalk = mic && selfMeter() > 18; sv.classList.toggle('talk', selfTalk); }
    if (sv && cfg.equal && C._tw && cfg.selfPlace && !sv._free && C._tile && C._tile.isConnected) { /* kendi görüntüm rakibin yanında, aynı boyda, üst üste binmeden */
      var q = cfg.selfPlace(C._tile.getBoundingClientRect(), Math.min(C._tw / OLC.u * OLC.s, innerWidth * 0.7)); if (q) { var S = function (k, v) { sv.style.setProperty(k, v, 'important'); }; S('aspect-ratio', '4/3'); S('width', q.w + 'px'); S('left', q.x + 'px'); S('top', q.y + 'px'); S('right', 'auto'); S('bottom', 'auto'); } }
    else if (sv) { if (cfg.equal && C._tw) sv.style.aspectRatio = '4/3'; sv.style.width = Math.min(innerWidth * 0.7, (cfg.size ? cfg.size() : (cfg.equal && C._tw ? C._tw / OLC.u : Math.min(96, innerHeight * 0.16, innerWidth * 0.2))) * OLC.s) + 'px'; /* tavla: kendi görüntüm rakibinkiyle aynı boyda */ /* oyun isterse herkesle aynı boy */ if (sv._free) keepIn(sv, sv._fx, sv._fy); }
    requestAnimationFrame(frame);
  }
  window.addEventListener('resize', function () { setTimeout(function () { if (inCall) Object.keys(peers).forEach(function (k) { var t = peers[k].tile; if (t && t._free) keepIn(t, t._fx, t._fy); }); }, 80); });

  // ---------- zil: masadan biri aramaya girince diğerlerine haber ver ----------
  var wes = null, wroom = null, known = null, ringT = null, ringOsc = null;
  function startWatch() {
    if (!cfg || !cfg.room || wroom === cfg.room) return;
    if (wes) try { wes.close(); } catch (e) {}
    wroom = cfg.room; known = null;
    wes = new EventSource('/call/watch?room=' + encodeURIComponent(cfg.room));
    wes.addEventListener('members', function (e) {
      var ms = JSON.parse(e.data), ids = ms.map(function (x) { return x.peer; });
      if (known && !inCall && !joining) {
        var fresh = ms.filter(function (x) { return known.indexOf(x.peer) < 0; });
        if (fresh.length) ring(fresh[0]);
      }
      if (!ms.length) stopRing();
      known = ids;
    });
  }
  /* telefonlar dokunmadan ses çaldırmaz: sayfadaki ilk dokunuşta zil sesi motorunu aç (sonra dinlendir, pil yemesin) */
  var RC = null, rcSus = 0, ringNodes = [];
  function rcAl() { if (!RC) { try { RC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } return RC; }
  function rcAc() { var A = rcAl(); if (!A) return; try { if (A.state !== 'running') A.resume(); var b = A.createBuffer(1, 1, 22050), s0 = A.createBufferSource(); s0.buffer = b; s0.connect(A.destination); s0.start(0); } catch (e) {}
    clearTimeout(rcSus); rcSus = setTimeout(function () { if (!ringNodes.length && RC && RC.state === 'running') try { RC.suspend(); } catch (e) {} }, 1500); }
  document.addEventListener('pointerdown', rcAc, true); document.addEventListener('touchend', rcAc, true);
  function bip(A, t0, f1, f2, sure, ses) { [0, 0.18].forEach(function (d, j) { var o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = j ? f2 : f1; var t = A.currentTime + t0 + d; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ses, t + 0.02); g.gain.setValueAtTime(ses, t + sure - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + sure); o.connect(g); g.connect(A.destination); o.start(t); o.stop(t + sure + 0.02); ringNodes.push(o); }); }
  /* gelen arama zili: pes ve yumuşak kalimba ezgisi (her 3 sn'de bir tekrar) */
  function kalimba(A, t0, f, ses) { var t = A.currentTime + t0;
    [[1, 1, 4], [5.4, .3, 18], [.5, .4, 3]].forEach(function (k) { var o = A.createOscillator(), g = A.createGain(); o.type = 'sine'; o.frequency.value = f * k[0];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(ses * k[1], t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(1, 7 / k[2]));
      o.connect(g); g.connect(A.destination); o.start(t); o.stop(t + 1.05); ringNodes.push(o); }); }
  var EZGI = [[392, 0], [523, .22], [440, .44], [392, .66], [330, .88], [392, 1.2]];
  function tone() {
    try { var A = rcAl(); if (!A) return; clearTimeout(rcSus); if (A.state !== 'running') A.resume();
      for (var i = 0; i < 8; i++) EZGI.forEach(function (n) { kalimba(A, 0.05 + i * 3 + n[1], n[0], 0.45); });
    } catch (e) {}
  }
  function sesKes() { ringNodes.forEach(function (o) { try { o.stop(); } catch (e) {} }); ringNodes = []; clearTimeout(rcSus); rcSus = setTimeout(function () { if (!ringNodes.length && RC && RC.state === 'running') try { RC.suspend(); } catch (e) {} }, 800); }
  /* arayan taraf: karşı taraf açana kadar "düüüt … düüüt" çalar */
  var cagriT = 0;
  function cagriBasla() { cagriDur(); try { var A = rcAl(); if (!A) return; clearTimeout(rcSus); if (A.state !== 'running') A.resume(); for (var i = 0; i < 6; i++) bip(A, 0.3 + i * 5, 450, 450, 1.0, 0.14); /* Türkiye'deki gerçek çalma sesi: 450 Hz, 1 sn çalar 4 sn susar */ } catch (e) {} cagriT = setTimeout(cagriDur, 28000); }
  function cagriDur() { clearTimeout(cagriT); cagriT = 0; sesKes(); }
  function ring(m) {
    stopRing();
    var vid = m.cam !== false;
    var IV = '<svg viewBox="0 0 32 24" width="24" height="18" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"><rect x="1.5" y="3" width="20" height="18" rx="4.5"/><path d="M21.5 10 L30 4.8 V19.2 L21.5 14 Z"/></svg>';
    var IA = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M6.6 2.8 4.3 3.9C3 4.6 2.5 6.2 3 7.6c2.4 6.6 6.8 11 13.4 13.4 1.4.5 3-.1 3.7-1.3l1.1-2.3c.4-.8.1-1.7-.6-2.2l-3-2c-.7-.5-1.7-.3-2.2.3l-.9 1.1c-2.4-1.2-4.4-3.2-5.6-5.6l1.1-.9c.6-.5.8-1.5.3-2.2l-2-3C8.3 2.7 7.4 2.4 6.6 2.8Z"/></svg>';
    var r = el('div'); r.id = 'cvRing';
    r.innerHTML = '<span class="av"></span><span class="who"><b></b><small>' + (vid ? 'görüntülü arıyor…' : 'sesli arıyor…') + '</small></span>' +
      '<button class="no" title="Reddet" data-l="Kapat"><svg viewBox="0 0 24 24" width="22" height="22" fill="#fff"><path d="M12 9c-2.4 0-4.6.5-6.6 1.4-.6.3-1 .9-1 1.6v2.2c0 .6.6 1 1.2.8l2.9-1c.5-.2.8-.6.8-1.1v-1.5c1.7-.5 3.7-.5 5.4 0V13c0 .5.3.9.8 1.1l2.9 1c.6.2 1.2-.2 1.2-.8V12c0-.7-.4-1.3-1-1.6C16.6 9.5 14.4 9 12 9Z"/></svg></button>' +
      '<button class="yv" title="Aç" data-l="Aç">' + IA + '</button>';
    r.querySelector('.av').textContent = (m.name || '?').charAt(0).toLocaleUpperCase('tr'); r.querySelector('b').textContent = m.name || 'Biri';
    document.body.appendChild(r);
    r.querySelector('.no').onclick = stopRing;
    r.querySelector('.yv').onclick = function () { stopRing(); C.join(vid); };
    tone(); try { navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 400]); } catch (e) {}
    ringT = setTimeout(stopRing, 25000);
  }
  function stopRing() { clearTimeout(ringT); var r = $('cvRing'); if (r) r.remove(); sesKes(); try { navigator.vibrate && navigator.vibrate(0); } catch (e) {} }
  var joining = false;

  // ---------- dışa açık ----------
  /* masa ekranı henüz yokken (bekleme odası) görüntüler sol altta yan yana */
  C.yigin = function (m) { var ks = Object.keys(peers), i = 0; for (var j = 0; j < ks.length; j++) { var p = peers[ks[j]]; if (p.member === m || (m && p.name === m.name)) { i = j; break; } } var w = Math.min(110, innerWidth * 0.26); return { x: 12 + w / 2 + i * (w + 8), y: innerHeight - 14, w: w }; };
  C.setup = function (o) { cfg = o; ui(); startWatch(); };
  C.setRoom = function (room) { if (cfg && cfg.room !== room) { var was = inCall; if (was) C.leave(); cfg.room = room; } startWatch(); };
  C.join = function (wantVideo) {
    video = wantVideo !== false; joining = true; stopRing(); try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (e) {} setTimeout(function () { joining = false; }, 4000);
    if (!cfg || !cfg.room) { toast('Önce bir masaya otur'); return; }
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('Kamera ve mikrofon için oyuna internet linkinden (https://…) girmelisin. Linki yönetici ana menüden açar.'); return;
    }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: video ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } } : false })
      .catch(function (er) { C._kHata = video ? (er && er.name) || 'x' : ''; return navigator.mediaDevices.getUserMedia({ audio: true, video: false }); })
      .then(function (s) {
        try { selfMeter = s.getAudioTracks().length ? meterOf(s) : null; } catch (e) { selfMeter = null; }
        OLC.u = 1; OLC.s = 1; local = s; inCall = true; document.documentElement.classList.add('cvIn'); mic = true; cam = s.getVideoTracks().length > 0; video = cam; me = Math.random().toString(36).slice(2, 10);
        $('cvJoin').style.display = 'none'; bar();
        C._fresh = true;
        es = new EventSource('/call/events?room=' + encodeURIComponent(cfg.room) + '&peer=' + me + '&name=' + encodeURIComponent(cfg.name || 'Oyuncu') + '&pid=' + encodeURIComponent(cfg.pid || '') + '&cam=' + (cam ? 1 : 0));
        es.addEventListener('members', function (e) { onMembers(JSON.parse(e.data)); });
        es.addEventListener('signal', function (e) { onSignal(JSON.parse(e.data)); });
        requestAnimationFrame(frame);
        if (C._kHata) { var kh = C._kHata; C._kHata = ''; toast(kh === 'NotAllowedError' ? 'Kameraya izin verilmedi, sesli katıldın. iPhone: Ayarlar › Safari › Kamera › İzin Ver. Sonra 📷 Kamera\'ya dokun.' : 'Kamera açılamadı, sesli katıldın. Açmak için 📷 Kamera\'ya dokun.'); }
        else toast(cam ? 'Görüntülü konuşmaya katıldın' : 'Sesli konuşmaya katıldın');
      }).catch(function () { toast('Kamera/mikrofon izni verilmedi. Telefon ayarlarından tarayıcıya izin ver.'); });
  };
  C.leave = function (gecis) {
    cagriDur(); C._biriVardi = false;
    if (inCall && me && cfg && !gecis) post('leave', { room: cfg.room, from: me }); /* bilerek kapattı: hemen düşür */
    inCall = false; document.documentElement.classList.remove('cvIn'); if (es) try { es.close(); } catch (e) {} es = null;
    Object.keys(peers).forEach(drop);
    if (local) local.getTracks().forEach(function (t) { t.stop(); }); local = null; selfMeter = null; selfTalk = false;
    ['cvBar', 'cvSelf'].forEach(function (id) { var e = $(id); if (e) e.remove(); });
    if ($('cvJoin')) $('cvJoin').style.display = 'flex';
  };
  // uygulamadan çıkıp dönünce (ekran görüntüsü, başka uygulama) telefon mikrofonu/kamerayı kapatır: geri aç
  function revive() {
    if (!inCall || !local) return;
    Object.keys(peers).forEach(function (k) { var pc = peers[k].pc; if (pc && pc.connectionState !== 'connected' && pc.connectionState !== 'connecting') restart(k); }); /* dönünce görüntüyü hemen geri getir */
    Object.keys(peers).forEach(function (k) { var v = peers[k].video; if (v && v.paused && v.play) v.play().catch(function () {}); });
    try { if (AC && AC.state !== 'running') AC.resume(); } catch (e) {}
    var dead = local.getTracks().some(function (t) { return t.readyState === 'ended' || t.muted; });
    if (!dead) return;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: video ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } } : false })
      .catch(function () { return navigator.mediaDevices.getUserMedia({ audio: true, video: false }); })
      .then(function (s) {
        if (!inCall) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        var old = local; local = s;
        s.getAudioTracks().forEach(function (t) { t.enabled = mic; }); s.getVideoTracks().forEach(function (t) { t.enabled = cam; });
        Object.keys(peers).forEach(function (k) {
          var pc = peers[k].pc; if (!pc || !pc.getSenders) return;
          pc.getSenders().forEach(function (sd) { var kind = sd.track && sd.track.kind; if (!kind) return; var nt = s.getTracks().filter(function (t) { return t.kind === kind; })[0]; if (nt) sd.replaceTrack(nt).catch(function () {}); });
        });
        var sv = $('cvSelf'), vv = sv && sv.querySelector('video'); if (vv) { vv.srcObject = s; vv.play && vv.play().catch(function () {}); }
        try { selfMeter = s.getAudioTracks().length ? meterOf(s) : null; } catch (e) { selfMeter = null; }
        if (old) old.getTracks().forEach(function (t) { t.stop(); });
      }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { setTimeout(revive, 400); setTimeout(revive, 2000); } });
  window.addEventListener('pageshow', function () { setTimeout(revive, 400); });
  window.addEventListener('focus', function () { setTimeout(revive, 400); });
  C.active = function () { return inCall; };
})();
