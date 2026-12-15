// Tarayıcıda (internetsiz) oynanan oyunun puanları: telefonda sıraya girer, internet gelince sunucuya gider (fs.js → AO_PUAN)
function ekle(name, g, k, p) { try { if (window.AO_PUAN) window.AO_PUAN.ekle({ name, g, k, p: p || 0 }); } catch (e) {} }
module.exports = {
  badge() { return null; },
  win(name, g, p) { ekle(name, g, 'win', p); },
  lose(name, g) { ekle(name, g, 'lose', 0); },
  penalty(name, p, g) { ekle(name, g, 'penalty', p); },
};
