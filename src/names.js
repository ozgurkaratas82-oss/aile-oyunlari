// İsim sahiplenme: bir ismi ilk alan cihaz sahibidir. Aynı kişi başka cihazda oynamak isterse 4 haneli kodla bağlar.
// Kayıt Upstash'te kalıcı (anahtar: aile-isim). Kod ve cihaz kimlikleri kimseye gösterilmez; kodu yalnız sahibi görür.
const crypto = require('crypto');
const UP = process.env.UPSTASH_REDIS_REST_URL, UPT = process.env.UPSTASH_REDIS_REST_TOKEN;
const clean = (v) => String(v || '').trim().replace(/^["']|["']$/g, '');
const KEY = 'aile-isim';
let R = {}; // anahtar -> { ad, ids: [], kod, t }
const key = (n) => String(n || '').trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
const has = (rec, ids) => (ids || []).some((x) => x && rec.ids.includes(String(x)));
function up(cmd) { return fetch(clean(UP), { method: 'POST', headers: { Authorization: 'Bearer ' + clean(UPT), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) }).then((r) => r.json()); }
const useUp = () => UP && UPT && typeof fetch === 'function';
const ready = useUp() ? up(['GET', KEY]).then((r) => { try { const d = JSON.parse(r.result || '{}'); for (const k of Object.keys(d)) { if (!R[k]) R[k] = d[k]; else { R[k].ids = [...new Set(R[k].ids.concat(d[k].ids || []))]; } } } catch (e) {} }).catch(() => {}) : Promise.resolve();
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(() => { if (useUp()) up(['SET', KEY, JSON.stringify(R)]).catch(() => {}); }, 1500); }
const kod4 = () => String(crypto.randomInt(1000, 10000));
const fails = {}; // yanlış kod denemesi sınırı
function clean_ids(ids) { return [...new Set((Array.isArray(ids) ? ids : [ids]).map((x) => String(x || '').slice(0, 64)).filter((x) => x.length >= 6))]; }
// ismi al (ilk kez) ya da sahibi olduğunu doğrula
async function al(ad, ids) {
  await ready; ad = String(ad || '').trim().slice(0, 20); ids = clean_ids(ids); const k = key(ad);
  if (!ad || !ids.length) return { error: 'İsim ya da cihaz kimliği yok.' };
  const r = R[k];
  if (!r) { R[k] = { ad, ids, kod: kod4(), t: Date.now() }; save(); return { ok: true, yeni: true }; }
  if (has(r, ids)) { let ch = false; ids.forEach((x) => { if (!r.ids.includes(x)) { r.ids.push(x); ch = true; } }); if (ch) save(); return { ok: true }; }
  return { error: 'alinmis', ad: r.ad };
}
async function bagla(ad, kod, ids) {
  await ready; ids = clean_ids(ids); const k = key(ad), r = R[k];
  if (!r) return al(ad, ids);
  const f = fails[k] || (fails[k] = { n: 0, t: 0 });
  if (f.n >= 5 && Date.now() - f.t < 10 * 60e3) return { error: 'Çok fazla yanlış deneme. 10 dakika sonra tekrar dene.' };
  if (String(kod || '').trim() !== r.kod) { f.n++; f.t = Date.now(); return { error: 'Kod yanlış.' }; }
  f.n = 0; ids.forEach((x) => { if (!r.ids.includes(x)) r.ids.push(x); }); save(); return { ok: true, ad: r.ad };
}
async function kod(ad, ids) { await ready; const r = R[key(ad)]; if (!r || !has(r, clean_ids(ids))) return { error: 'Bu isim bu cihaza ait değil.' }; return { ok: true, kod: r.kod }; }
// oyun sunucuları için: bu kimlik bu ismi kullanabilir mi? (kayıtsız isim serbest)
function ok(ad, id) { const r = R[key(ad)]; return !r || r.ids.includes(String(id || '')); }
const MSG = 'Bu isim başka bir cihaza ait. Ana menüde farklı bir isim seç ya da diğer cihazındaki kodla bağla.';
// yönetici: isim listesi ve serbest bırakma
function liste() { return Object.values(R).map((r) => ({ ad: r.ad, cihaz: Math.max(1, Math.ceil(r.ids.length / 2)), t: r.t })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')); }
async function birak(ad) { await ready; const k = key(ad); if (!R[k]) return { error: 'İsim bulunamadı.' }; delete R[k]; save(); return { ok: true }; }
function idsOf(ad) { const r = R[key(ad)]; return r ? r.ids.slice() : []; }
module.exports = { idsOf, al, bagla, kod, ok, MSG, liste, birak, ready };
