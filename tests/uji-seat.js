// Uji seat baru untuk calon: lewat Add a name (semua peran) dan tombol + seat. Jalankan dari akar repo: node tests/uji-seat.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const akar = path.join(__dirname, '..');
const ctx = { console, setTimeout, localStorage: { getItem() { return null; }, setItem() {} }, location: { search: '' }, URLSearchParams, fetch: undefined,
  CONFIG: { CSV_TEKS: fs.readFileSync(path.join(akar, 'data/klasifikasi-awal.csv'), 'utf8') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(akar, 'apps-script/Inti.js'), 'utf8') + '\nthis.Inti = Inti;', ctx);
vm.runInContext(fs.readFileSync(path.join(akar, 'web/tiruan.js'), 'utf8') + '\nthis.Tiruan = Tiruan;', ctx);
(async () => {
  const T = ctx.Tiruan, call = (kode, action, extra) => T.panggil(Object.assign({ action, kode }, extra || {}));
  let ok = 0, gagal = 0;
  const cek = (nama, kondisi, info) => { if (kondisi) ok++; else { gagal++; console.log('GAGAL', nama, info || ''); } };
  const baris = async () => (await call('LDC001', 'kursi')).baris;
  const semuaSeat = async () => (await baris()).flatMap(b => b.kursi);
  const n0 = (await semuaSeat()).length;

  // member menambah calon dengan bidang baru: seat dibuat dan calon terhubung
  let r = await call('AGT001', 'tambahCalon', { nama: 'Calon Baru Satu', bisnis: 'Halal catering', whatsapp: '0813 7000 0001', kursi_baru: { bidang: 'Halal catering', singkat: '', baris: 1 } });
  cek('member menambah calon dengan seat baru', r.ok, JSON.stringify(r));
  let seats = await semuaSeat();
  const baru = seats.find(x => x.bidang === 'Halal catering');
  cek('seat baru ada dan jumlah seat naik satu', baru && seats.length === n0 + 1, JSON.stringify(baru));
  cek('seat baru tidak penuh dan punya satu calon', baru && baru.status !== 'terisi' && baru.jumlah_calon === 1, JSON.stringify(baru));

  // duplikat nama seat ditolak, dan tidak meninggalkan calon
  r = await call('AGT001', 'tambahCalon', { nama: 'Calon Baru Dua', bisnis: 'halal catering', whatsapp: '0813 7000 0002', kursi_baru: { bidang: 'halal catering', baris: 1 } });
  cek('nama seat yang sudah ada ditolak', !r.ok && /already on the seat list/.test(r.pesan), JSON.stringify(r));
  // validasi gagal sesudah seat: tidak boleh ada seat yatim (nomor WA kembar)
  const sebelum = (await semuaSeat()).length;
  r = await call('AGT001', 'tambahCalon', { nama: 'Calon Kembar', bisnis: 'Studio tari', whatsapp: '0813 7000 0001', kursi_baru: { bidang: 'Studio tari', baris: 2 } });
  cek('nomor kembar ditolak', !r.ok, JSON.stringify(r));
  cek('tidak ada seat yatim saat validasi gagal', (await semuaSeat()).length === sebelum);
  // baris tidak valid
  r = await call('AGT001', 'tambahCalon', { nama: 'Calon Baris', bisnis: 'Studio tari', whatsapp: '0813 7000 0003', kursi_baru: { bidang: 'Studio tari', baris: 99 } });
  cek('baris tidak valid ditolak', !r.ok, JSON.stringify(r));

  // LT juga bisa
  r = await call('LT0001', 'tambahCalon', { nama: 'Calon LT Baru', bisnis: 'Studio tari', whatsapp: '0813 7000 0004', kursi_baru: { bidang: 'Studio tari', singkat: 'Tari', baris: 2 } });
  cek('LT menambah calon dengan seat baru', r.ok, JSON.stringify(r));

  // + seat untuk calon: pindah, seat lama jadi tanpa calon
  const lst = await call('LT0001', 'anggota');
  cek('anggota() membawa daftar calon aktif', Array.isArray(lst.calon) && lst.calon.some(c => c.nama === 'Calon Baru Satu'), JSON.stringify(lst.calon));
  const calon = lst.calon.find(c => c.nama === 'Calon Baru Satu');
  r = await call('LT0001', 'tambahKursi', { id_orang: calon.id_orang, kursi_baru: { bidang: 'Fotografi produk', baris: 3 } });
  cek('+ seat untuk calon berhasil', r.ok && r.kursi === 'Fotografi produk', JSON.stringify(r));
  seats = await semuaSeat();
  cek('calon pindah ke seat baru', seats.find(x => x.bidang === 'Fotografi produk').jumlah_calon === 1 && seats.find(x => x.bidang === 'Halal catering').jumlah_calon === 0);
  // anggota biasa tidak boleh memakai + seat
  r = await call('AGT001', 'tambahKursi', { id_orang: calon.id_orang, kursi_baru: { bidang: 'Lain lagi', baris: 3 } });
  cek('member tidak boleh memakai + seat', !r.ok, JSON.stringify(r));
  // orang bukan member/calon aktif (LDC sendiri) ditolak
  const ldc = (await call('LDC001', 'anggota')).pendiri[0];
  r = await call('LT0001', 'tambahKursi', { id_orang: ldc.id_orang, kursi_baru: { bidang: 'Lain lagi', baris: 3 } });
  cek('pendiri tidak bisa diberi seat', !r.ok, JSON.stringify(r));
  console.log('lulus', ok, 'gagal', gagal);
})();
