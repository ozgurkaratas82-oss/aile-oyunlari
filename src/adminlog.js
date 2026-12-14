// Yöneticiye oyun içindeyken giden bildirimler (yeni masa, katılan, izin cevabı…). Son 200 olay bellekte.
const L = []; let seq = 0;
function add(oyun, metin) { L.push({ id: ++seq, t: Date.now(), oyun, metin: String(metin).slice(0, 160) }); if (L.length > 200) L.shift(); }
function since(id) { id = +id || 0; return { son: seq, olaylar: L.filter((e) => e.id > id) }; }
module.exports = { add, since };
