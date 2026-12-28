// Aile Oyunları — oyun içi sesli ve görüntülü arama (WebRTC, en çok 4 kişi, herkes herkese doğrudan bağlanır)
// Kullanım: CALL.setup({ room, name, pid, place(member) -> {x,y,w} | null })
(function () {
  var C = {}; window.CALL = C;
  var cfg = null, es = null, local = null, peers = {}, me = null, inCall = false, mic = true, cam = true, list = [], video = true;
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
    '#cvBar{position:fixed;z-index:62;left:calc(10px + var(--sa_left,env(safe-area-inset-left,0px)));bottom:calc(10px + var(--sa_bottom,env(safe-area-inset-bottom,0px)));display:flex;gap:10px}' +
    '#cvBar button{display:flex;flex-direction:column;align-items:center;gap:2px;width:58px;padding:6px 0 5px;border:0;border-radius:16px;background:rgba(255,255,255,.94);box-shadow:0 6px 14px rgba(0,0,0,.4);font:800 10.5px -apple-system,Segoe UI,Arial;color:#3b2a1d;cursor:pointer}' +
    '#cvBar button span{font-size:22px;line-height:24px}#cvBar button.off{background:#5a4a3c;color:#fff}#cvBar button.end{background:#e5383b;color:#fff}' +
    '#cvJoin{position:fixed;z-index:62;left:calc(10px + var(--sa_left,env(safe-area-inset-left,0px)));bottom:calc(10px + var(--sa_bottom,env(safe-area-inset-bottom,0px)));display:flex;align-items:center;gap:4px;padding:4px 8px;border-radius:999px;background:rgba(250,248,244,.94);border:1px solid rgba(0,0,0,.08);box-shadow:0 6px 16px rgba(0,0,0,.28);}' +
    '#cvJoin button{border:0;background:none;color:#111;width:50px;height:42px;display:flex;align-items:center;justify-content:center;border-radius:999px;cursor:pointer}' +
    '#cvJoin button:active{background:rgba(0,0,0,.08)}' +
    '.cv-tile.audio{aspect-ratio:1/1;border-radius:50%}.cv-tile.audio .nm{left:50%;transform:translateX(-50%);bottom:4px;max-width:90%}.cv-tile.audio .mi{display:none}' +
    '#callToast{position:fixed;z-index:70;left:50%;top:60px;transform:translateX(-50%);background:rgba(20,12,6,.9);color:#fff;padding:10px 14px;border-radius:12px;font:700 14px -apple-system,Arial;opacity:0;transition:opacity .3s;pointer-events:none;max-width:90vw;text-align:center}' +
    '#cvRing{position:fixed;z-index:80;left:50%;top:calc(12px + var(--sa_top,env(safe-area-inset-top,0px)));transform:translateX(-50%);display:flex;align-items:center;gap:12px;padding:10px 12px 10px 16px;border-radius:22px;background:rgba(28,28,30,.96);color:#fff;box-shadow:0 14px 34px rgba(0,0,0,.5);font:600 15px -apple-system,Segoe UI,Arial;animation:cvIn .35s ease;max-width:94vw}' +
    '#cvRing .who{display:flex;flex-direction:column;line-height:1.25}#cvRing .who b{font-size:16px}#cvRing .who small{opacity:.75;font-size:12.5px}' +
    '#cvRing .av{width:42px;height:42px;border-radius:50%;background:#4a3524;display:flex;align-items:center;justify-content:center;font:900 20px -apple-system,Arial;color:#f1dcb4;animation:cvPulse 1.2s ease infinite}' +
    '#cvRing button{border:0;width:44px;height:44px;border-radius:50%;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto}' +
    '#cvRing .no{background:#e5383b}#cvRing .ya{background:#2fae66}#cvRing .yv{background:#2fae66}' +
    '@keyframes cvIn{from{opacity:0;transform:translate(-50%,-20px)}to{opacity:1;transform:translate(-50%,0)}}@keyframes cvPulse{0%,100%{box-shadow:0 0 0 0 rgba(47,174,102,.7)}50%{box-shadow:0 0 0 9px rgba(47,174,102,0)}}' +
    '@media (max-height:500px){.cv-tile{width:104px}#cvSelf{width:64px;bottom:76px}#cvBar button{width:50px}#cvBar button span{font-size:19px}}';
  function ui() {
    if ($('cvJoin')) return;
    var st = el('style'); st.textContent = css; document.head.appendChild(st);
    /* bir menü/pencere açıkken görüşme düğmeleri ve görüntüler onun üstüne binmesin: pencere kapanınca geri gelir (görüşme sürer) */
    var hs = el('style'); hs.textContent = 'html.cv-hide #cvJoin,html.cv-hide #cvBar,html.cv-hide .cv-tile,html.cv-hide #cvSelf{visibility:hidden!important;pointer-events:none!important}'; document.head.appendChild(hs);
    setInterval(function () { var on = false, A = innerWidth * innerHeight; var els = document.querySelectorAll('.modal,.sheet,#sheet,#invSheet,#dvSheet,#temaPick,[role=dialog],.celebrate,#scoreModal,#lvModal,#startMenu,.draw-ov');
      for (var i = 0; i < els.length && !on; i++) { var e = els[i]; if (e.closest('#cvBar,#cvJoin,.cv-tile,#cvRing')) continue; if (e.classList.contains('hidden')) continue; var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue; var r = e.getBoundingClientRect(); if (r.width * r.height > A * 0.2) on = true; }
      document.documentElement.classList.toggle('cv-hide', on); }, 600);
    var j = el('div'); j.id = 'cvJoin';
    var IV = '<svg viewBox="0 0 32 24" width="30" height="23" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"><rect x="1.5" y="3" width="20" height="18" rx="4.5"/><path d="M21.5 10 L30 4.8 V19.2 L21.5 14 Z"/></svg>';
    var IA = '<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round"><path d="M6.6 2.8 4.3 3.9C3 4.6 2.5 6.2 3 7.6c2.4 6.6 6.8 11 13.4 13.4 1.4.5 3-.1 3.7-1.3l1.1-2.3c.4-.8.1-1.7-.6-2.2l-3-2c-.7-.5-1.7-.3-2.2.3l-.9 1.1c-2.4-1.2-4.4-3.2-5.6-5.6l1.1-.9c.6-.5.8-1.5.3-2.2l-2-3C8.3 2.7 7.4 2.4 6.6 2.8Z"/></svg>';
    j.innerHTML = '<button id="cvJoinV" title="Görüntülü ara" aria-label="Görüntülü ara">' + IV + '</button><button id="cvJoinA" title="Sesli ara" aria-label="Sesli ara">' + IA + '</button>';
    document.body.appendChild(j); $('cvJoinA').onclick = function () { C.join(false); }; $('cvJoinV').onclick = function () { C.join(true); };
    var t = el('div'); t.id = 'callToast'; document.body.appendChild(t);
  }
  function bar() {
    var b = el('div'); b.id = 'cvBar';
    b.innerHTML = '<button id="cvMic"><span>🎤</span>Ses</button>' + (video ? '<button id="cvCam"><span>📷</span>Kamera</button>' : '') + '<button id="cvEnd" class="end"><span>📞</span>Kapat</button>';
    document.body.appendChild(b);
    $('cvMic').onclick = function () { mic = !mic; local && local.getAudioTracks().forEach(function (t) { t.enabled = mic; }); $('cvMic').classList.toggle('off', !mic); $('cvMic').firstChild.textContent = mic ? '🎤' : '🔇'; post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: rotNow() }); };
    if ($('cvCam')) $('cvCam').onclick = function () { cam = !cam; local && local.getVideoTracks().forEach(function (t) { t.enabled = cam; }); $('cvCam').classList.toggle('off', !cam); $('cvSelf').style.opacity = cam ? '1' : '.35'; post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: rotNow() }); };
    $('cvEnd').onclick = function () { C.leave(); };
    if (!video) return;
    var s = el('div'); s.id = 'cvSelf'; var v = el('video'); v.muted = true; v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', ''); v.srcObject = local; s.appendChild(v); document.body.appendChild(s);
    drag(s);
  }
  function drag(node) { // parmakla sürüklenebilir
    var sx, sy, ox, oy, on = false;
    node.addEventListener('pointerdown', function (e) { on = true; sx = e.clientX; sy = e.clientY; var r = node.getBoundingClientRect(); ox = r.left; oy = r.top; node.setPointerCapture(e.pointerId); e.stopPropagation(); });
    node.addEventListener('pointermove', function (e) { if (!on) return; var dx = e.clientX - sx, dy = e.clientY - sy; if (Math.abs(dx) + Math.abs(dy) < 6) return; node._free = true; node._fx = ox + dx; node._fy = oy + dy; node.style.bottom = 'auto'; keepIn(node, node._fx, node._fy); e.stopPropagation(); });
    node.addEventListener('pointerup', function (e) { on = false; e.stopPropagation(); });
  }
  function tileFor(peer, name) {
    var p = peers[peer]; if (p.tile) return p.tile;
    var d = el('div', 'cv-tile'); var v = el('video'); v.playsInline = true; v.autoplay = true; v.setAttribute('playsinline', '');
    d.appendChild(v); d.appendChild(el('span', 'ini', (name || '?').charAt(0).toLocaleUpperCase('tr'))); d.appendChild(el('span', 'nm')); d.appendChild(el('span', 'mi', '🎤'));
    d.querySelector('.nm').textContent = name || 'Oyuncu';
    document.body.appendChild(d); p.tile = d; p.video = v; drag(d); return d;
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
    };
    return pc;
  }
  function restart(peer) { var p = peers[peer]; if (!p || !p.pc || p.pc.signalingState === 'closed') return; var pc = p.pc;
    pc.createOffer({ iceRestart: true }).then(function (o) { return pc.setLocalDescription(o); }).then(function () { post('signal', { room: cfg.room, from: me, to: peer, data: { sdp: pc.localDescription } }); }).catch(function () {}); }
  function call(peer, name) {
    var pc = pcFor(peer, name);
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { post('signal', { room: cfg.room, from: me, to: peer, data: { sdp: pc.localDescription } }); });
  }
  function onSignal(m) {
    var who = list.filter(function (x) { return x.peer === m.from; })[0];
    var pc = pcFor(m.from, who ? who.name : '');
    var d = m.data;
    if (d.sdp) {
      if (d.sdp.type === 'offer' && pc.signalingState === 'have-local-offer') { if (me < m.from) return; /* ikisi aynı anda aradı: küçük olan kazanır */ }
      (d.sdp.type === 'offer' && pc.signalingState === 'have-local-offer' ? pc.setLocalDescription({ type: 'rollback' }) : Promise.resolve()).then(function () { return pc.setRemoteDescription(d.sdp); }).then(function () {
        (peers[m.from].qi || []).forEach(function (c) { pc.addIceCandidate(c).catch(function () {}); }); peers[m.from].qi = [];
        if (d.sdp.type === 'offer') return pc.createAnswer().then(function (a) { return pc.setLocalDescription(a); }).then(function () { post('signal', { room: cfg.room, from: me, to: m.from, data: { sdp: pc.localDescription } }); });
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
      peers[x.peer] = peers[x.peer] || {}; peers[x.peer].member = x;
    });
    C._fresh = false;
    Object.keys(peers).forEach(function (k) { if (!ms.some(function (x) { return x.peer === k; })) drop(k); });
  }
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
    } catch (e) {}
  }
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
      var t = p.tile, aud = p.member && p.member.cam === false; t.classList.toggle('audio', !!aud); t.classList.toggle('rotv', !!(p.member && p.member.rot)); /* yan oynayanın görüntüsü düz */
      // ekran boyuna göre en büyük boy (yan çevirince küçülür, taşmaz)
      var maxW = Math.min(innerWidth * 0.3, innerHeight * (aud ? 0.22 : 0.28) * (aud ? 1 : 4 / 3), aud ? 96 : 220); if (cfg.maxW) maxW = Math.min(maxW, cfg.maxW());
      if (t._free) { var tw = Math.min(t.offsetWidth || 150, maxW); t.style.width = tw + 'px'; keepIn(t, t._fx, t._fy); }
      else if (cfg.place) { var pos = cfg.place(p.member || { name: p.name }); if (pos) {
        var w = pos.c ? pos.w : Math.min(pos.w || 150, maxW); if (cfg.equal && C._eqW) w = Math.min(w, C._eqW); if (aud) w = Math.min(w, pos.c ? pos.w * 0.75 : 84); var h = aud ? w : w * 3 / 4;
        t.style.width = w + 'px'; t.style.display = ''; if (!aud) { C._tw = w; C._tile = t; } keepIn(t, pos.x - w / 2, pos.c ? pos.y - h / 2 : pos.y - h); } }
    });
    if (inCall && me && rotNow() !== C._rot) { C._rot = rotNow(); post('state', { room: cfg.room, from: me, cam: cam, mic: mic, rot: C._rot }); } /* yan dönme değişince karşı tarafa bildir */
    var sv = $('cvSelf'); if (sv && selfMeter) { selfTalk = mic && selfMeter() > 18; sv.classList.toggle('talk', selfTalk); }
    if (sv && cfg.equal && C._tw && cfg.selfPlace && !sv._free && C._tile && C._tile.isConnected) { /* kendi görüntüm rakibin yanında, aynı boyda, üst üste binmeden */
      var q = cfg.selfPlace(C._tile.getBoundingClientRect(), C._tw); if (q) { var S = function (k, v) { sv.style.setProperty(k, v, 'important'); }; S('aspect-ratio', '4/3'); S('width', q.w + 'px'); S('left', q.x + 'px'); S('top', q.y + 'px'); S('right', 'auto'); S('bottom', 'auto'); } }
    else if (sv) { if (cfg.equal && C._tw) sv.style.aspectRatio = '4/3'; sv.style.width = (cfg.size ? cfg.size() : (cfg.equal && C._tw ? C._tw : Math.min(96, innerHeight * 0.16, innerWidth * 0.2))) + 'px'; /* tavla: kendi görüntüm rakibinkiyle aynı boyda */ /* oyun isterse herkesle aynı boy */ if (sv._free) keepIn(sv, sv._fx, sv._fy); }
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
  function tone() {
    try {
      var A2 = new (window.AudioContext || window.webkitAudioContext)(); ringOsc = A2;
      var beep = function (t0) { [0, 0.18].forEach(function (d) { var o = A2.createOscillator(), g = A2.createGain(); o.type = 'sine'; o.frequency.value = d ? 660 : 880; g.gain.setValueAtTime(0.0001, A2.currentTime + t0 + d); g.gain.exponentialRampToValueAtTime(0.25, A2.currentTime + t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, A2.currentTime + t0 + d + 0.16); o.connect(g); g.connect(A2.destination); o.start(A2.currentTime + t0 + d); o.stop(A2.currentTime + t0 + d + 0.2); }); };
      for (var i = 0; i < 10; i++) beep(i * 2.2);
    } catch (e) {}
  }
  function ring(m) {
    stopRing();
    var vid = m.cam !== false;
    var IV = '<svg viewBox="0 0 32 24" width="24" height="18" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"><rect x="1.5" y="3" width="20" height="18" rx="4.5"/><path d="M21.5 10 L30 4.8 V19.2 L21.5 14 Z"/></svg>';
    var IA = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"><path d="M6.6 2.8 4.3 3.9C3 4.6 2.5 6.2 3 7.6c2.4 6.6 6.8 11 13.4 13.4 1.4.5 3-.1 3.7-1.3l1.1-2.3c.4-.8.1-1.7-.6-2.2l-3-2c-.7-.5-1.7-.3-2.2.3l-.9 1.1c-2.4-1.2-4.4-3.2-5.6-5.6l1.1-.9c.6-.5.8-1.5.3-2.2l-2-3C8.3 2.7 7.4 2.4 6.6 2.8Z"/></svg>';
    var r = el('div'); r.id = 'cvRing';
    r.innerHTML = '<span class="av"></span><span class="who"><b></b><small>' + (vid ? 'görüntülü arıyor…' : 'sesli arıyor…') + '</small></span>' +
      '<button class="no" title="Reddet"><svg viewBox="0 0 24 24" width="22" height="22" fill="#fff"><path d="M12 9c-2.4 0-4.6.5-6.6 1.4-.6.3-1 .9-1 1.6v2.2c0 .6.6 1 1.2.8l2.9-1c.5-.2.8-.6.8-1.1v-1.5c1.7-.5 3.7-.5 5.4 0V13c0 .5.3.9.8 1.1l2.9 1c.6.2 1.2-.2 1.2-.8V12c0-.7-.4-1.3-1-1.6C16.6 9.5 14.4 9 12 9Z"/></svg></button>' +
      '<button class="ya" title="Sesli katıl">' + IA + '</button>' + '<button class="yv" title="Görüntülü katıl">' + IV + '</button>';
    r.querySelector('.av').textContent = (m.name || '?').charAt(0).toLocaleUpperCase('tr'); r.querySelector('b').textContent = m.name || 'Biri';
    document.body.appendChild(r);
    r.querySelector('.no').onclick = stopRing;
    r.querySelector('.ya').onclick = function () { stopRing(); C.join(false); };
    r.querySelector('.yv').onclick = function () { stopRing(); C.join(true); };
    tone(); try { navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 400]); } catch (e) {}
    ringT = setTimeout(stopRing, 25000);
  }
  function stopRing() { clearTimeout(ringT); var r = $('cvRing'); if (r) r.remove(); if (ringOsc) { try { ringOsc.close(); } catch (e) {} ringOsc = null; } try { navigator.vibrate && navigator.vibrate(0); } catch (e) {} }
  var joining = false;

  // ---------- dışa açık ----------
  C.setup = function (o) { cfg = o; ui(); startWatch(); };
  C.setRoom = function (room) { if (cfg && cfg.room !== room) { var was = inCall; if (was) C.leave(); cfg.room = room; } startWatch(); };
  C.join = function (wantVideo) {
    video = wantVideo !== false; joining = true; stopRing(); setTimeout(function () { joining = false; }, 4000);
    if (!cfg || !cfg.room) { toast('Önce bir masaya otur'); return; }
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('Kamera ve mikrofon için oyuna internet linkinden (https://…) girmelisin. Linki yönetici ana menüden açar.'); return;
    }
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } } : false })
      .catch(function () { return navigator.mediaDevices.getUserMedia({ audio: true, video: false }); })
      .then(function (s) {
        try { selfMeter = s.getAudioTracks().length ? meterOf(s) : null; } catch (e) { selfMeter = null; }
        local = s; inCall = true; mic = true; cam = s.getVideoTracks().length > 0; video = cam; me = Math.random().toString(36).slice(2, 10);
        $('cvJoin').style.display = 'none'; bar();
        C._fresh = true;
        es = new EventSource('/call/events?room=' + encodeURIComponent(cfg.room) + '&peer=' + me + '&name=' + encodeURIComponent(cfg.name || 'Oyuncu') + '&pid=' + encodeURIComponent(cfg.pid || '') + '&cam=' + (cam ? 1 : 0));
        es.addEventListener('members', function (e) { onMembers(JSON.parse(e.data)); });
        es.addEventListener('signal', function (e) { onSignal(JSON.parse(e.data)); });
        requestAnimationFrame(frame);
        toast(cam ? 'Görüntülü konuşmaya katıldın' : 'Sesli konuşmaya katıldın');
      }).catch(function () { toast('Kamera/mikrofon izni verilmedi. Telefon ayarlarından tarayıcıya izin ver.'); });
  };
  C.leave = function () {
    if (inCall && me && cfg) post('leave', { room: cfg.room, from: me }); /* bilerek kapattı: hemen düşür */
    inCall = false; if (es) try { es.close(); } catch (e) {} es = null;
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
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 }, frameRate: { ideal: 20 } } : false })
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
