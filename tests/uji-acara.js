// Uji kalender peluncuran: hanya LDC menambah, menggeser, dan mengubah jadwal acara; LT mengisi detail. Jalankan: node tests/uji-acara.js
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
  const tanggalDepan = n => new Date(Date.now() + n * 864e5 + 7 * 36e5).toISOString().slice(0, 10);

  let r = await call('LT0001', 'tambahAcara', { jenis: 'BOD', tanggal: tanggalDepan(30), jam_mulai: '07:30', jam_selesai: '09:30', mode: 'Online', lokasi: 'Zoom' });
  cek('LT tidak boleh menambah acara', !r.ok, JSON.stringify(r));
  r = await call('LDC001', 'tambahAcara', { jenis: 'BOD', tanggal: tanggalDepan(30), jam_mulai: '07:30', jam_selesai: '09:30', mode: 'Online', lokasi: 'Zoom' });
  cek('LDC menambah acara', r.ok && r.dibuat === 1, JSON.stringify(r));
  const id = r.id_event;

  r = await call('LT0001', 'ubahAcara', { id_event: id, pembicara: 'Grace Hakim', judul_topik: 'Trust' });
  cek('LT mengisi pembicara dan topik', r.ok && r.pembicara === 'Grace Hakim', JSON.stringify(r));
  r = await call('LT0001', 'ubahAcara', { id_event: id, deskripsi: 'Tentang kepercayaan.' });
  const baca = (await call('AGT001', 'acara')).acara.filter(e => e.id_event === id)[0];
  cek('LT mengisi deskripsi, anggota membacanya, isian lain tetap', r.ok && baca.deskripsi === 'Tentang kepercayaan.' && baca.pembicara === 'Grace Hakim', JSON.stringify([r, baca]));
  r = await call('LT0001', 'ubahAcara', { id_event: id, deskripsi: 'x'.repeat(601) });
  cek('deskripsi terlalu panjang ditolak', !r.ok, JSON.stringify(r));
  r = await call('LT0001', 'ubahAcara', { id_event: id, tanggal: tanggalDepan(37) });
  cek('LT tidak boleh mengubah tanggal', !r.ok && /Only the LDC/.test(r.pesan), JSON.stringify(r));
  r = await call('LT0001', 'ubahAcara', { id_event: id, status: 'Batal' });
  cek('LT tidak boleh membatalkan acara', !r.ok, JSON.stringify(r));
  r = await call('LDC001', 'ubahAcara', { id_event: id, tanggal: tanggalDepan(37), jam_mulai: '07:30' });
  cek('LDC mengubah tanggal', r.ok, JSON.stringify(r));

  // geser: tonggak Core Group dan Grand Launch ikut bila sesudah tanggal mulai
  const atur = async () => { const p = await call('LDC001', 'bacaPengaturan'); const o = {}; p.pengaturan.forEach(x => o[x.kunci] = x.nilai); return o; };
  await call('LDC001', 'ubahPengaturan', { kunci: 'tanggal_core_group', nilai: tanggalDepan(40) });
  await call('LDC001', 'ubahPengaturan', { kunci: 'tanggal_grand_launch', nilai: tanggalDepan(80) });
  const a0 = await atur();
  r = await call('LT0001', 'geserAcara', { dari: tanggalDepan(1), hari: 7 });
  cek('LT tidak boleh menggeser', !r.ok, JSON.stringify(r));
  r = await call('LDC001', 'geserAcara', { dari: tanggalDepan(35), hari: 14 });
  const a1 = await atur();
  const plus = (iso, n) => new Date(new Date(iso + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
  cek('geser berhasil', r.ok && r.digeser >= 1, JSON.stringify(r));
  cek('Core Group ikut bergeser 14 hari', a1.tanggal_core_group.slice(0,10) === plus(a0.tanggal_core_group.slice(0,10), 14), a0.tanggal_core_group + ' -> ' + a1.tanggal_core_group);
  cek('Grand Launch ikut bergeser 14 hari', a1.tanggal_grand_launch.slice(0,10) === plus(a0.tanggal_grand_launch.slice(0,10), 14), a0.tanggal_grand_launch + ' -> ' + a1.tanggal_grand_launch);
  // tonggak sebelum tanggal mulai tidak bergeser
  r = await call('LDC001', 'geserAcara', { dari: tanggalDepan(200), hari: 7 });
  const a2 = await atur();
  cek('tonggak sebelum tanggal mulai tetap', a2.tanggal_grand_launch === a1.tanggal_grand_launch, JSON.stringify(r));
  console.log('lulus', ok, 'gagal', gagal);
})();
// Awal grafik Chapter Mission = member pertama bergabung; Day 1 (tanggal_mulai) hanya penanda
(async () => {
  const T = ctx.Tiruan, call = (kode, action, extra) => T.panggil(Object.assign({ action, kode }, extra || {}));
  let ok = 0, gagal = 0;
  const cek = (nama, kondisi, info) => { if (kondisi) ok++; else { gagal++; console.log('GAGAL', nama, info || ''); } };
  const depan = n => new Date(Date.now() + n * 864e5 + 7 * 36e5).toISOString().slice(0, 10);
  const misi = async () => (await call('AGT001', 'beranda')).misi;
  const m0 = await misi();
  const r = await call('LDC001', 'ubahPengaturan', { kunci: 'tanggal_mulai', nilai: depan(30) });
  cek('LDC mengatur tanggal_mulai', r.ok, JSON.stringify(r));
  const m1 = await misi();
  cek('awal sumbu tidak berubah oleh tanggal_mulai', m1.mulai === m0.mulai, m0.mulai + ' vs ' + m1.mulai);
  cek('tanggal_mulai dikirim sebagai penanda', m1.tanggal_mulai === depan(30), m1.tanggal_mulai);
  const pertama = (await call('LDC001', 'orangSemua')).orang.filter(o => o.jenis === 'Member' && o.tanggal_bergabung).map(o => new Date(o.tanggal_bergabung).getTime()).sort((a, b) => a - b)[0];
  if (pertama) cek('sumbu mulai di ronde member pertama', new Date(m1.mulai).getTime() <= pertama && pertama - new Date(m1.mulai).getTime() < 8 * 864e5, new Date(pertama).toISOString() + ' vs ' + m1.mulai);
  const r2 = await call('AGT001', 'ubahPengaturan', { kunci: 'tanggal_mulai', nilai: depan(10) });
  cek('anggota tidak boleh mengubah tanggal_mulai', !r2.ok);
  console.log('lulus', ok, 'gagal', gagal);
})();
