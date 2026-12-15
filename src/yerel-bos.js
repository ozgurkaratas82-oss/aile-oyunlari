// Tarayıcıda çalışan oyunlarda sunucuya ait işler (isim, yönetici, sayaç) burada boş geçer
module.exports = {
  ok() { return true; }, MSG: '', engelli() { return null; }, ENGEL_MSG() { return ''; }, add() {},
  hit(g, k) { try { if (navigator.onLine && window.__aoFetch) window.__aoFetch('/api/stat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g, k }) }).catch(() => {}); } catch (e) {} },
};
