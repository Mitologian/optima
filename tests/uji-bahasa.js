// Uji kamus dua bahasa. Jalankan dari akar repo: node tests/uji-bahasa.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const akar = path.join(__dirname, '..'), baca = f => fs.readFileSync(path.join(akar, f), 'utf8');
const ctx = {}; vm.createContext(ctx);
const sumber = baca('web/bahasa.js');
vm.runInContext(sumber + '\nthis.Bahasa = Bahasa;', ctx);
const B = ctx.Bahasa;
let ok = 0, gagal = 0;
const cek = (nama, kondisi) => { if (kondisi) ok++; else { gagal++; console.log('GAGAL', nama); } };

// kamus: penanda {n} di terjemahan harus ada di teks asli, tanpa em dash dan tanpa kata "kamu"
sumber.split('KAMUS = `')[1].split('`;')[0].trim().split('\n').forEach(b => {
  const [en, id] = b.split(' => ');
  cek('format: ' + b, en && id);
  const n = s => (s.match(/\{\d/g) || []);
  cek('penanda: ' + b, n(id || '').every(x => n(en).includes(x)));
  cek('gaya: ' + b, !/\u2014|\bkamu\b/i.test(id || ''));
});
const sama = (en, id) => cek(en + ' => ' + B.terjemah(en), B.terjemah(en) === id);
sama('Ready to invite', 'Siap diundang');
sama('14 more names to reach the minimum of 20. Type their business and the app suggests the seat.', '14 nama lagi menuju minimal 20. Ketik bisnisnya, app akan menyarankan kursinya.');
sama('Halal catering · Registered for BOD, 6 May · 3 days idle', 'Halal catering · Terdaftar di BOD, 6 Mei · 3 hari tanpa kabar');
sama('Wednesday, 6 Oct', 'Rabu, 6 Okt');
sama(' · Sponsor Budi', ' · Sponsor Budi');
sama('Introduction to Networking', 'Introduction to Networking');

// teks tetap di app.js (isi elemen, placeholder, toast, salah ketik isian) yang belum punya terjemahan
const app = baca('web/app.js').split('\n').filter(l => !/^\s*(\/\/|\/?\*)/.test(l)).join('\n');
const biar = /^(OPTIMA|BNI.*|Optimal Network, Optimal Profits|LDC001|LT0001|AGT001|\(Coach Dedy\),|\(member\)\.|WhatsApp|WA|Bahasa Indonesia|English|ID( \| EN)?|EN|Program|Chapter|Admin|Sponsor|Format|Online|Onsite|BOD|Lunch|Lunch Networking|Kurs Pajak, Kemenkeu|Grand Launch|Selamat datang.*|Welcome|Pilih bahasa.*|Choose a language.*|Poster|Joined &#10003;|https?:.*|Grace Hakim.*|Rp 175.*|The Speed of Trust.*|Great networking.*|Core Group Training 4|Regroup|Driver)$/;
const teks = new Set();
for (const m of app.matchAll(/>([^<>'"+{}=;]*[A-Za-z]{2}[^<>'"+{}=;]*)</g)) teks.add(m[1]);
for (const m of app.matchAll(/placeholder="([^"'+]*[A-Za-z]{2}[^"'+]*)"/g)) teks.add(m[1]);
for (const m of app.matchAll(/(?:toast|textContent = |confirm)\(?'([^']{6,})'[;,)]/g)) teks.add(m[1]);
[...teks].map(t => t.replace(/&nbsp;/g, ' ').replace(/&#8249;/g, '‹').replace(/\s+/g, ' ').trim()).filter(t => t && !/ && /.test(t) && !biar.test(t)).forEach(t => cek('belum ada di kamus: ' + t, B.ada(t)));
console.log('lulus', ok, 'gagal', gagal);
process.exit(gagal ? 1 : 0);
