// Bilgisayar oyuncularına her masada farklı Türkçe isim (masadaki insanların adlarıyla çakışmaz)
const POOL = ['Ahmet', 'Mehmet', 'Mustafa', 'Hasan', 'Hüseyin', 'İbrahim', 'Murat', 'Emre', 'Burak', 'Serkan', 'Kemal', 'Osman', 'Cem', 'Volkan', 'Tolga', 'Kerem', 'Selim', 'Barış', 'Onur', 'Yusuf', 'Ayşe', 'Fatma', 'Zeynep', 'Elif', 'Emine', 'Hatice', 'Merve', 'Esra', 'Derya', 'Gül', 'Selin', 'Büşra', 'Sevgi', 'Canan', 'Ebru', 'Filiz', 'Hülya', 'Pınar', 'Tuğba', 'Nur'];
const low = (s) => String(s || '').toLocaleLowerCase('tr').trim();
function pick(n, taken) {
  const used = new Set((taken || []).map(low));
  const pool = POOL.filter((x) => !used.has(low(x))); const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  while (out.length < n) out.push('Oyuncu ' + (out.length + 1));
  return out;
}
module.exports = { pick, POOL };
