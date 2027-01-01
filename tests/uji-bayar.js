// Uji pembayaran acara onsite: kode bayar, unggah bukti, cek dan tandai lunas, hak akses, dan acara online gratis.
// Jalankan: node tests/uji-bayar.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const akar = path.join(__dirname, '..'), simpan = {};
const ctx = { console, setTimeout, localStorage: { getItem() { return null; }, setItem(k, v) { simpan[k] = v; } }, location: { search: '' }, URLSearchParams, fetch: undefined,
  CONFIG: { CSV_TEKS: fs.readFileSync(path.join(akar, 'data/klasifikasi-awal.csv'), 'utf8') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(akar, 'apps-script/Inti.js'), 'utf8') + '\nthis.Inti = Inti;', ctx);
vm.runInContext(fs.readFileSync(path.join(akar, 'web/tiruan.js'), 'utf8') + '\nthis.Tiruan = Tiruan;', ctx);
let ok = 0, gagal = 0;
const cek = (n, k, i) => { if (k) ok++; else { gagal++; console.log('GAGAL', n, i === undefined ? '' : JSON.stringify(i)); } };
const call = (kode, action, x) => ctx.Tiruan.panggil(Object.assign({ kode, action }, x || {}));
const tamu = (id, wa, nama) => call('', 'daftarTamu', { id_event: id, nama: nama || 'Siti Uji', whatsapp: wa, email: 'uji@contoh.id', perusahaan: 'PT Uji', usaha: 'Konsultan', kota: 'Jakarta', situs: '' });
const JPG = '/9j/' + 'A'.repeat(400);
(async () => {
  let info = await call('', 'infoDaftar');
  const lunch = info.acara.find(e => e.jenis === 'Lunch Networking'), bod = info.acara.find(e => e.mode === 'Online');
  cek('onsite tanpa biaya tidak perlu bayar', lunch && lunch.perlu_bayar === false, lunch);
  let r = await tamu(lunch.id_event, '081290000001');
  cek('pendaftaran gratis tanpa panel bayar', r.ok && r.bayar === null, r);
  r = await call('LDC001', 'ubahAcara', { id_event: lunch.id_event, biaya: 'Rp. 175.000,-' }); cek('biaya disimpan', r.ok, r);
  for (const [v, t] of [['Free', false], ['gratis untuk tamu', false], ['Rp. 175.000,-', true]]) {
    await call('LDC001', 'ubahAcara', { id_event: lunch.id_event, biaya: v });
    info = await call('', 'infoDaftar'); cek('perlu_bayar untuk ' + v, info.acara.find(e => e.id_event === lunch.id_event).perlu_bayar === t);
  }
  cek('info publik tidak memuat rekening', !/rekening/.test(JSON.stringify(info)));
  if (bod) cek('online tidak perlu bayar', bod.perlu_bayar === false);

  r = await call('LT0001', 'ubahPengaturan', { kunci: 'rekening_nomor', nilai: '0001112223' }); cek('LT tidak bisa mengubah rekening', !r.ok, r);
  r = await call('LDC001', 'ubahPengaturan', { kunci: 'rekening_nomor', nilai: 'abc' }); cek('nomor rekening hanya angka', !r.ok, r);
  for (const [k, v] of [['rekening_bank', 'Bank Uji'], ['rekening_nomor', '0001112223'], ['rekening_nama', 'Nama Uji']]) { r = await call('LDC001', 'ubahPengaturan', { kunci: k, nilai: v }); cek('LDC mengisi ' + k, r.ok, r); }

  r = await tamu(lunch.id_event, '081290000002', 'Rudi Uji');
  const kode = r.bayar && r.bayar.kode;
  cek('kode bayar 24 huruf dan rekening terkirim', /^[A-Z0-9]{24}$/.test(kode) && r.bayar.rekening.nomor === '0001112223' && r.bayar.biaya === 'Rp. 175.000,-' && r.bayar.status === '', r);
  const r2 = await tamu(lunch.id_event, '081290000002', 'Rudi Uji'); cek('daftar ulang memakai kode yang sama', !r2.ok || r2.bayar.kode === kode, r2);
  r = await tamu(lunch.id_event, '081290000001'); cek('pendaftar lama mendapat kode saat biaya baru diisi', !r.ok || /^[A-Z0-9]{24}$/.test(r.bayar.kode), r);

  r = await call('', 'infoBayar', { b: kode }); cek('infoBayar', r.ok && r.nama === 'Rudi' && r.acara.id_event === lunch.id_event && !/0812|contoh\.id/.test(JSON.stringify(r)), r);
  for (const b of ['', 'X', kode.slice(1) + (kode[0] === 'A' ? 'B' : 'A')]) cek('kode salah ditolak', !(await call('', 'infoBayar', { b })).ok);
  cek('berkas html ditolak', !(await call('', 'unggahBukti', { b: kode, data: Buffer.from('<html><script>').toString('base64') })).ok);
  cek('berkas dengan isi aneh ditolak', !(await call('', 'unggahBukti', { b: kode, data: '/9j/<script>' })).ok);
  cek('berkas terlalu besar ditolak', /5 MB/.test((await call('', 'unggahBukti', { b: kode, data: '/9j/' + 'A'.repeat(7000001) })).pesan));
  r = await call('', 'unggahBukti', { b: kode, data: JPG }); cek('bukti diterima', r.ok && r.status === 'Menunggu', r);

  r = await call('AGT001', 'daftarHadir', { id_event: lunch.id_event }); cek('member tidak bisa membuka daftar pembayaran', !r.ok);
  r = await call('LT0001', 'daftarHadir', { id_event: lunch.id_event });
  const o = r.orang.find(x => x.nama === 'Rudi Uji');
  cek('LT melihat status menunggu', r.acara.perlu_bayar && o.bayar.status === 'Menunggu' && o.bayar.bukti === true, o);
  const arg = { id_event: lunch.id_event, id_orang: o.id_orang };
  for (const a of ['lihatBukti', 'tandaiBayar']) { cek('member ditolak: ' + a, !(await call('AGT001', a, Object.assign({ status: 'Lunas' }, arg))).ok); cek('tanpa kode ditolak: ' + a, !(await call('', a, Object.assign({ status: 'Lunas' }, arg))).ok); }
  r = await call('LT0001', 'lihatBukti', arg); cek('LT membuka bukti', r.ok && r.jenis === 'image/jpeg' && r.data === JPG, r);
  cek('status asing ditolak', !(await call('LT0001', 'tandaiBayar', Object.assign({ status: 'Apa' }, arg))).ok);
  await call('LT0001', 'tandaiBayar', Object.assign({ status: 'Ditolak' }, arg));
  cek('tamu melihat ditolak', (await call('', 'infoBayar', { b: kode })).bayar.status === 'Ditolak');
  r = await call('', 'unggahBukti', { b: kode, data: JPG }); cek('bisa unggah ulang', r.ok, r);
  r = await call('LT0001', 'tandaiBayar', Object.assign({ status: 'Lunas' }, arg)); cek('tandai lunas', r.ok && r.status === 'Lunas', r);
  cek('sudah lunas tidak bisa ditimpa', !(await call('', 'unggahBukti', { b: kode, data: JPG })).ok);
  r = await call('LT0001', 'tandaiBayar', Object.assign({ status: '' }, arg)); cek('batal lunas kembali menunggu', r.status === 'Menunggu', r);

  // Jendela check-in: acara berbayar yang dibuka dan masih jauh sudah bisa dicek.
  const jauh = new Date(Date.now() + 27 * 864e5).toISOString().slice(0, 10);
  r = await call('LDC001', 'ubahAcara', { id_event: lunch.id_event, tanggal: jauh }); cek('geser acara', r.ok, r);
  r = await call('LT0001', 'acaraCheckin');
  cek('acara berbayar yang masih jauh ada di check-in', JSON.stringify(r).includes(lunch.id_event), r);
  console.log('lulus', ok, 'gagal', gagal);
})();
