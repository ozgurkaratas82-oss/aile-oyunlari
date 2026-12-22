/* Aile Oyunları — iki kişilik masa oyunları (Dama, Mangala) için ortak çerçeve:
   giriş ekranı (bilgisayara karşı / online / aynı telefonda), üst bilgi, oyun sonu, online masa, davet, görüntülü görüşme, puan.
   Oyunun kendisi (kurallar, 3D tahta, bilgisayar oyuncusu) her oyunun kendi sayfasında. */
const $ = (i) => document.getElementById(i);
export const LSg = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
export const LSs = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
export function myPid() { let p = LSg('ao_pid'); if (!p) { p = Math.random().toString(36).slice(2, 12); LSs('ao_pid', p); } return p; }
export function myName() { return LSg('tb_name') || ''; }

/* ---------- ses: kısa, telefonda duyulan tahta/taş sesleri ---------- */
let AC = null;
export function sesAc() { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state !== 'running') AC.resume(); } catch (e) {} }
['pointerdown', 'touchend', 'keydown'].forEach((e) => addEventListener(e, sesAc, { passive: true }));
export let SES = LSg('ikili_ses') !== '0';
export function tak(hacim = 1, perde = 1, gec = 0, sert = 1) { if (!SES || !AC || AC.state !== 'running') return; const t = AC.currentTime + gec, sr = AC.sampleRate, n = Math.floor(sr * .12), b = AC.createBuffer(1, n, sr), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) { const q = i / n; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - q, 6 * sert) + Math.sin(i / sr * 2 * Math.PI * 900 * perde) * Math.pow(1 - q, 9) * .8; }
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), v = AC.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 1500 * perde; f.Q.value = 1.4; v.gain.value = .9 * hacim; s.connect(f).connect(v).connect(AC.destination); s.start(t); }
export function cin(f = 880, sure = .25, hacim = .12, tip = 'sine', gec = 0) { if (!SES || !AC || AC.state !== 'running') return; const t = AC.currentTime + gec, o = AC.createOscillator(), v = AC.createGain(); o.type = tip; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(.0001, t); v.gain.exponentialRampToValueAtTime(hacim, t + .01); v.gain.exponentialRampToValueAtTime(.0001, t + sure); o.connect(v).connect(AC.destination); o.start(t); o.stop(t + sure + .02); }
export const titre = (d) => { try { if (navigator.vibrate) navigator.vibrate(d); } catch (x) {} };

const CSS = `
html,body{margin:0;height:100%;overflow:hidden;background:#2a160a;font-family:-apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}
html,body{position:fixed;inset:0}
canvas{position:fixed;inset:0;width:100%;height:100%;display:block}
.ib{border:0;border-radius:14px;padding:7px 10px;font-size:18px;font-weight:900;background:linear-gradient(180deg,#ffe08a,#f2bf4a);color:#3b2a1d;box-shadow:0 4px 0 #a5762a;cursor:pointer;font-family:inherit}
.ib:active{transform:translateY(3px);box-shadow:0 1px 0 #a5762a}
#iU{position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top) + 8px);display:flex;align-items:center;gap:8px;padding:0 10px;z-index:3}
#iU .bos{flex:1}
.oc{display:flex;align-items:center;gap:7px;background:linear-gradient(180deg,#24100a,#3a1e0e);border:3px solid #a87656;border-radius:16px;padding:4px 10px 4px 4px;color:#fff3d6;min-width:0;max-width:38vw;box-shadow:0 4px 10px rgba(0,0,0,.4);transition:box-shadow .2s,border-color .2s}
.oc.sira{border-color:#ffd34d;box-shadow:0 0 0 3px rgba(255,211,77,.45),0 4px 14px rgba(0,0,0,.5)}
.oc .av{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;color:#3b2206;flex:none;font-size:15px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.25)}
.oc .ad{font-weight:900;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.oc .bl{font-size:12px;font-weight:800;color:#ffd34d;white-space:nowrap}
.oc .yz{min-width:0}
#iA{position:fixed;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 10px);display:flex;justify-content:center;z-index:3;pointer-events:none}
#iBilgi{background:rgba(20,10,4,.82);color:#fff3d6;border:2px solid #a87656;border-radius:14px;padding:7px 14px;font-weight:800;font-size:14px;max-width:88vw;text-align:center;opacity:0;transition:opacity .25s}
#iBilgi.on{opacity:1}
.ekran{position:fixed;inset:0;z-index:6;display:none;align-items:center;justify-content:center;background:rgba(15,7,2,.72);padding:16px}
.ekran.on{display:flex}
.kart{width:100%;max-width:360px;background:linear-gradient(180deg,#fff7e6,#f3dfb8);border:4px solid #a87656;border-radius:22px;padding:18px 16px;color:#3b2a1d;text-align:center;box-shadow:0 18px 40px rgba(0,0,0,.5)}
.kart h1{margin:0 0 4px;font-size:30px;font-weight:900;letter-spacing:.5px}
.kart p{margin:4px 0 12px;font-weight:700;color:#7a5a3a;font-size:14px}
.kart .bt{display:block;width:100%;margin:9px 0;padding:13px 10px;border:0;border-radius:16px;font-size:17px;font-weight:900;color:#fff;cursor:pointer;font-family:inherit;box-shadow:0 5px 0 rgba(0,0,0,.25)}
.kart .bt:active{transform:translateY(3px);box-shadow:0 2px 0 rgba(0,0,0,.25)}
.bt.y{background:linear-gradient(180deg,#36c46e,#13803f)} .bt.m{background:linear-gradient(180deg,#4a8fe8,#2559b8)} .bt.t{background:linear-gradient(180deg,#e8a33a,#b86d12)} .bt.g{background:linear-gradient(180deg,#9a8574,#6b5646)}
.seg{display:flex;gap:6px;justify-content:center;margin:2px 0 6px}
.seg button{flex:1;border:2px solid #c99a62;background:#fffaf0;color:#7a5a3a;border-radius:12px;padding:7px 4px;font-weight:900;font-size:14px;font-family:inherit}
.seg button.on{background:#ffd34d;border-color:#b8860b;color:#3b2206}
#iSon h1{font-size:34px} #iSon .ik{font-size:64px;line-height:1;margin-bottom:6px}
#iKur{font-size:12.5px;color:#7a5a3a;text-align:left;background:#fff;border-radius:12px;padding:8px 10px;margin:6px 0 2px;line-height:1.35;display:none}
#iKur.on{display:block}
#aoBdB{top:auto!important;left:auto!important;right:calc(env(safe-area-inset-right) + 12px)!important;bottom:calc(env(safe-area-inset-bottom) + 14px)!important}
`;

/* oyun: { kod:'dama', ad:'Dama', ikon:'⚫', kurallar:'…', renk:['#..','#..'], taraf:['Beyaz','Siyah'],
   yeni(ilk), oyna(h, anim) → Promise, sira(), bitti() → null|{kaz,neden}, bot(zor) → Promise<h>, girdi(acik), yon(seat), bilgi(seat) → kısa metin } */
export function cerceve(G) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const div = document.createElement('div'); div.innerHTML = `
<div id="iU"><button class="ib" id="iCik" title="Çık">🚪</button>
  <div class="oc" id="o0"><div class="av"></div><div class="yz"><div class="ad"></div><div class="bl"></div></div></div><div class="bos"></div>
  <div class="oc" id="o1"><div class="av"></div><div class="yz"><div class="ad"></div><div class="bl"></div></div></div>
  <button class="ib" id="iSes">🔊</button></div>
<div id="iA"><div id="iBilgi"></div></div>
<div class="ekran on" id="iBas"><div class="kart"><div style="font-size:52px;line-height:1">${G.ikon}</div><h1>${G.ad}</h1><p>${G.alt}</p>
  <div class="seg" id="iZor"><button data-z="kolay">Kolay</button><button data-z="orta">Orta</button><button data-z="zor">Zor</button></div>
  <button class="bt y" id="iBot">🤖 Bilgisayara Karşı</button>
  <button class="bt m" id="iOn">🌐 Online Oyna (Davet Et)</button>
  <button class="bt t" id="iIki">👥 Aynı Telefonda İki Kişi</button>
  <button class="bt g" id="iKurB">📖 Nasıl Oynanır?</button><div id="iKur">${G.kurallar}</div>
  <button class="bt g" id="iBasCik">🏠 Ana Menü</button></div></div>
<div class="ekran" id="iBekle"><div class="kart"><div style="font-size:46px">⏳</div><h1 style="font-size:24px">Rakip Bekleniyor</h1><p id="iBkY">Arkadaşına davet gönder; linke dokununca masaya gelir.</p>
  <button class="bt y" id="iDavet">📨 Davet Gönder</button><button class="bt g" id="iBkCik">🏠 Vazgeç</button></div></div>
<div class="ekran" id="iSon"><div class="kart"><div class="ik" id="iSonI">🏆</div><h1 id="iSonB">Kazandın!</h1><p id="iSonA"></p>
  <button class="bt y" id="iYeni">🆕 Yeni Oyun</button><button class="bt g" id="iSonCik">🏠 Oyundan Çık</button></div></div>`;
  document.body.appendChild(div);

  const Q = new URLSearchParams(location.search), MID = Q.get('m');
  const K = { mod: null, zor: ['kolay', 'orta', 'zor'].includes(LSg(G.kod + '_zor')) ? LSg(G.kod + '_zor') : 'orta', ad: ['Sen', 'Bilgisayar'], ben: 0, mesgul: false, puanli: false, bittiG: false };
  const NET = { id: null, ben: -1, seats: [], es: null, no: -1, n: 0, kuyruk: [], cagri: '' };
  let bT = 0;
  function bilgi(t, sure) { const e = $('iBilgi'); e.textContent = t; e.classList.add('on'); clearTimeout(bT); if (sure !== 0) bT = setTimeout(() => e.classList.remove('on'), sure || 2600); }
  function zorBoya() { document.querySelectorAll('#iZor button').forEach((b) => b.classList.toggle('on', b.dataset.z === K.zor)); }
  zorBoya(); $('iZor').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; K.zor = b.dataset.z; LSs(G.kod + '_zor', K.zor); zorBoya(); };
  $('iKurB').onclick = () => $('iKur').classList.toggle('on');
  const sesBoya = () => { $('iSes').textContent = SES ? '🔊' : '🔇'; }; sesBoya();
  $('iSes').onclick = (e) => { e.stopPropagation(); SES = !SES; LSs('ikili_ses', SES ? '1' : '0'); sesBoya(); };

  function hud() { const s = G.sira(); [0, 1].forEach((i) => { const o = $('o' + i); o.querySelector('.av').textContent = (K.ad[i] || '?').charAt(0).toLocaleUpperCase('tr'); o.querySelector('.av').style.background = G.renk[i];
      o.querySelector('.ad').textContent = K.ad[i] || ''; o.querySelector('.bl').textContent = G.bilgi(i); o.classList.toggle('sira', !K.bittiG && s === i); });
    /* kendi oyuncun hep solda */ const sol = K.mod === 'online' ? Math.max(0, NET.ben) : 0; $('iU').insertBefore($('o' + sol), $('iU').children[1]); }
  const yerelMi = (s) => K.mod === 'iki' || (K.mod === 'bot' && s === 0) || (K.mod === 'online' && s === NET.ben);

  /* sıradaki hamleyi bekle: yerel oyuncuysa dokunmayı aç, bilgisayarsa düşün, online rakipse bekle */
  function sonraki() { hud(); const b = G.bitti(); if (b) return sonGoster(b); const s = G.sira();
    if (yerelMi(s)) { if (K.mod === 'iki') G.yon(s); G.girdi(true); bilgi(K.mod === 'iki' ? 'Sıra: ' + K.ad[s] : 'Sıra sende', 1600); }
    else if (K.mod === 'bot') { G.girdi(false); bilgi('Bilgisayar düşünüyor…', 0); const t0 = performance.now();
      G.bot(K.zor).then((h) => setTimeout(() => { $('iBilgi').classList.remove('on'); uygula(h, true); }, Math.max(0, 650 - (performance.now() - t0)))); }
    else { G.girdi(false); const o = NET.seats[s]; bilgi(o && !o.online ? o.name + ' bağlantısı koptu, bekleniyor…' : 'Sıra: ' + (K.ad[s] || 'Rakip'), 0); netAkit(); } }
  async function uygula(h, anim) { K.mesgul = true; G.girdi(false); await G.oyna(h, anim); K.mesgul = false; sonraki(); }
  /* oyunun kendisi yerel oyuncunun hamlesini buraya verir */
  function hamle(h) { if (K.mesgul || K.bittiG || !yerelMi(G.sira())) return false;
    if (K.mod === 'online') { const i = NET.n; NET.n++; npost('hamle', { id: NET.id, no: NET.no, i, h }).then((r) => { if (r && r.error && r.hamleler) { /* sıra karıştıysa masadan yeniden kur */ netKur(NET.no, r.hamleler); } }); }
    uygula(h, true); return true; }

  function sonGoster(b) { K.bittiG = true; G.girdi(false); hud(); const ben = K.mod === 'online' ? NET.ben : 0;
    const kazandim = K.mod !== 'iki' && b.kaz === ben, ber = b.kaz < 0;
    $('iSonI').textContent = ber ? '🤝' : K.mod === 'iki' ? '🏆' : kazandim ? '🏆' : '😔';
    $('iSonB').textContent = ber ? 'Berabere' : K.mod === 'iki' ? K.ad[b.kaz] + ' Kazandı!' : kazandim ? 'Kazandın!' : 'Kaybettin';
    $('iSonA').textContent = (b.neden || '') + (K.mod === 'bot' && kazandim ? ' · +' + ({ kolay: 5, orta: 10, zor: 15 }[K.zor]) + ' puan' : K.mod === 'online' && kazandim ? ' · +20 puan' : '');
    if (!ber && K.mod !== 'iki') { if (kazandim) { cin(660, .2, .14); cin(880, .25, .14, 'sine', .15); cin(1320, .4, .12, 'sine', .3); titre([40, 60, 40]); } else cin(330, .5, .12, 'triangle'); }
    if (K.mod === 'bot' && !K.puanli && myName() && window.AO_PUAN) { K.puanli = true; AO_PUAN.ekle({ name: myName(), g: G.kod, k: kazandim ? 'win' : 'lose', p: kazandim ? ({ kolay: 5, orta: 10, zor: 15 }[K.zor] || 10) : 0 }); }
    if (K.mod === 'online' && NET.id) npost('bitti', { id: NET.id, no: NET.no, kaz: b.kaz });
    setTimeout(() => $('iSon').classList.add('on'), 900); }

  function basla(mod) { K.mod = mod; K.bittiG = false; K.puanli = false; $('iBas').classList.remove('on'); $('iSon').classList.remove('on');
    K.ad = mod === 'iki' ? ['1. Oyuncu', '2. Oyuncu'] : [myName() || 'Sen', 'Bilgisayar']; if (mod === 'iki') K.ad = G.taraf.slice();
    const ilk = 0; G.yeni(ilk); G.yon(0); sonraki(); try { fetch('/api/stat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g: G.kod }) }); } catch (x) {} }
  function cik() { const git = () => { location.href = '/'; }; if (K.mod === 'online' && NET.id) Promise.race([npost('ayril', { id: NET.id }), new Promise((r) => setTimeout(r, 1500))]).then(git); else git(); }
  $('iCik').onclick = (e) => { e.stopPropagation(); if (!K.mod) return cik(); (window.AO_SOR || ((a, b, c) => { if (confirm(a)) c(); }))('Oyundan çıkılsın mı?', K.mod === 'online' && !K.bittiG ? 'Online oyunu yarıda bırakırsan ' + G.ad + ' puanından 10 düşer.' : '', cik); };
  $('iBasCik').onclick = $('iSonCik').onclick = $('iBkCik').onclick = cik;
  $('iBot').onclick = () => basla('bot'); $('iIki').onclick = () => basla('iki'); $('iOn').onclick = () => netAc();
  $('iYeni').onclick = () => { if (K.mod === 'online') { $('iYeni').textContent = '⏳'; npost('yeni', { id: NET.id }); return; } basla(K.mod); };

  /* ---------- online ---------- */
  function npost(act, body) { body = body || {}; body.pid = myPid(); body.name = myName() || 'Oyuncu'; return fetch('/api/' + G.kod + '/' + act, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()).catch(() => ({ error: 'Bağlantı kurulamadı.' })); }
  function isimIste() { let n = myName(); if (!n) { n = (prompt('Adın ne? (rakibin bu adı görecek)') || '').trim().slice(0, 20); if (!n) return false; LSs('tb_name', n); } return true; }
  function netAc() { if (!isimIste()) return; npost('create', {}).then((r) => { if (!r || !r.ok) return bilgi((r && r.error) || 'Masa açılamadı.'); history.replaceState(null, '', '/' + G.kod + '?m=' + r.id); netBaglan(r.id); }); }
  function netKatil(id) { if (!isimIste()) return; npost('join', { id }).then((r) => { if (!r || !r.ok) { $('iBas').classList.add('on'); history.replaceState(null, '', '/' + G.kod); return bilgi((r && r.error) || 'Masaya girilemedi.'); } netBaglan(id); }); }
  const davetLink = () => location.origin + '/' + G.kod + '?m=' + NET.id;
  $('iDavet').onclick = () => { const l = davetLink(), t = G.ikon + ' ' + G.ad + ' oynayalım! Bu linke dokun, masaya gel: ' + l; if (window.AO_DAVET && AO_DAVET.sheet) AO_DAVET.sheet('📨 Davet Et', t, l, G.ad, false); else if (navigator.share) navigator.share({ text: t }).catch(() => {}); else location.href = 'https://wa.me/?text=' + encodeURIComponent(t); };
  function netBaglan(id) { NET.id = id; K.mod = 'online'; $('iBas').classList.remove('on'); $('iBekle').classList.add('on'); if (NET.es) NET.es.close();
    const es = NET.es = new EventSource('/' + G.kod + '/events?id=' + encodeURIComponent(id) + '&pid=' + encodeURIComponent(myPid()));
    es.addEventListener('masa', (ev) => { try { netMasa(JSON.parse(ev.data)); } catch (x) { console.error(x); } });
    es.addEventListener('hamle', (ev) => { try { const d = JSON.parse(ev.data); if (d.no === NET.no && d.i >= NET.n) { NET.kuyruk.push(d); netAkit(); } } catch (x) {} });
    es.addEventListener('yok', () => { es.close(); NET.id = null; K.mod = null; $('iBekle').classList.remove('on'); $('iBas').classList.add('on'); history.replaceState(null, '', '/' + G.kod); bilgi('Bu masa kapanmış. Yeni masa açabilirsin.'); }); }
  /* gelen rakip hamlelerini sırayla, animasyonla oynat */
  function netAkit() { if (K.mesgul || !NET.kuyruk.length) return; NET.kuyruk.sort((a, b) => a.i - b.i); const d = NET.kuyruk[0]; if (d.i < NET.n) { NET.kuyruk.shift(); return netAkit(); } if (d.i > NET.n) return;
    NET.kuyruk.shift(); NET.n++; uygula(d.h, true); }
  function netKur(no, hamleler) { NET.no = no; NET.n = 0; NET.kuyruk = []; K.bittiG = false; K.mesgul = false; $('iSon').classList.remove('on'); $('iYeni').textContent = '🆕 Yeni Oyun';
    G.yeni(no % 2); G.yon(Math.max(0, NET.ben)); for (const x of hamleler) { G.oyna(x.h, false); NET.n++; } sonraki(); }
  function netMasa(d) { NET.ben = d.ben; NET.seats = d.seats; const iki = d.seats.every(Boolean);
    K.ad = d.seats.map((x, i) => (x ? x.name : 'Rakip'));
    if (!iki && NET.no < 0) { $('iBekle').classList.add('on'); $('iBkY').textContent = d.ben === 0 ? 'Arkadaşına davet gönder; linke dokununca masaya gelir.' : 'Masa sahibinin dönmesi bekleniyor…'; hud(); return; }
    $('iBekle').classList.remove('on');
    if (d.no !== NET.no || d.hamleler.length < NET.n) netKur(d.no, d.hamleler);
    else if (d.hamleler.length > NET.n + NET.kuyruk.length) { d.hamleler.forEach((x, i) => { if (i >= NET.n && !NET.kuyruk.some((q) => q.i === i)) NET.kuyruk.push({ no: d.no, i, s: x.s, h: x.h }); }); netAkit(); }
    const o = d.seats[1 - NET.ben]; if (!o) bilgi('Rakip masadan ayrıldı', 0); else if (!o.online) bilgi(o.name + ' bağlantısı koptu, bekleniyor…', 0);
    if (d.bitti && d.bitti.terk && !K.bittiG) { sonGoster({ kaz: d.bitti.kaz, neden: 'Rakip oyundan ayrıldı' }); }
    hud(); cagriKur(); }
  function cagriKur() { if (!window.CALL || !NET.id || !NET.seats.every(Boolean)) return; const room = G.kod + ':' + NET.id; if (NET.cagri === room) return; NET.cagri = room;
    CALL.setup({ room, name: myName() || 'Oyuncu', pid: myPid(), place: () => { const w = Math.min(130, innerWidth * .28, innerHeight * .25 * 4 / 3); return { x: 12 + w / 2, y: innerHeight - 150, w }; } }); CALL.setRoom(room); }
  window.AO_MASA = () => { if (K.mod === 'online' && NET.id) return { oyun: G.ad, masa: NET.id, bot: false, link: davetLink(), kisiler: NET.seats.filter((x, i) => x && i !== NET.ben).map((x) => x.name) };
    const basta = !K.mod; return { oyun: G.ad, masa: basta ? '' : 'y-' + G.kod, bot: true, kisiler: [], lobi: basta, kapali: true, link: location.origin + '/' + G.kod }; };

  const A = { hamle, bilgi, hud, K, NET, yerelMi, basla };
  A.baslat = () => { if (MID) netKatil(MID); };
  return A;
}
