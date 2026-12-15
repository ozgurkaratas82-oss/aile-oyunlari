// Tarayıcıda çalışan oyunlar için node 'crypto' yerine geçen küçük parça (yalnız oyunun kullandıkları)
function rnd(n) { const a = new Uint32Array(1); (self.crypto || window.crypto).getRandomValues(a); return Math.floor((a[0] / 4294967296) * n); }
module.exports = {
  randomInt(a, b) { return b === undefined ? rnd(a) : a + rnd(b - a); },
  // masa numarası: yerel masalar 'y' ile başlar, sunucudakilerle karışmaz
  randomBytes(n) { let s = 'y'; for (let i = 0; i < n * 2 - 1; i++) s += rnd(16).toString(16); return { toString: () => s }; },
  createHash() { let h = 2166136261; return { update(s) { s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return this; }, digest() { return ('0000000' + h.toString(16)).slice(-8) + '00'; } }; },
};
