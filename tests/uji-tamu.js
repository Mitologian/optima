// Uji acara custom untuk tamu, teks pendaftaran mengikuti format acara (online atau onsite), dan acara custom yang dibuka.
// Jalankan: node tests/uji-tamu.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const akar = path.join(__dirname, '..');
const ctx = { console, setTimeout, localStorage: { getItem() { return null; }, setItem() {} }, location: { search: '' }, URLSearchParams, fetch: undefined,
  CONFIG: { CSV_TEKS: fs.readFileSync(path.join(akar, 'data/klasifikasi-awal.csv'), 'utf8') } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(akar, 'apps-script/Inti.js'), 'utf8') + '\nthis.Inti = Inti;', ctx);
vm.runInContext(fs.readFileSync(path.join(akar, 'web/tiruan.js'), 'utf8') + '\nthis.Tiruan = Tiruan;', ctx);

let ok = 0, gagal = 0;
const cek = (nama, kondisi, info) => { if (kondisi) ok++; else { gagal++; console.log('GAGAL', nama, info || ''); } };
const tanggalDepan = n => new Date(Date.now() + n * 864e5 + 7 * 36e5).toISOString().slice(0, 10);

/* Ambil satu fungsi atau baris var dari berkas sumber, lalu jalankan di sandbox terpisah. */
function potong(t, nama) {
  const awal = t.indexOf('function ' + nama + '(');
  if (awal < 0) throw new Error('fungsi tidak ada: ' + nama);
  let i = t.indexOf('{', awal), dalam = 0, kutip = '';
  for (; i < t.length; i++) {
    const c = t[i];
    if (kutip) { if (c === '\\') { i++; continue; } if (c === kutip) kutip = ''; continue; }
    if (c === '"' || c === "'") { kutip = c; continue; }
    if (c === '{') dalam++;
    else if (c === '}') { dalam--; if (!dalam) return t.slice(awal, i + 1); }
  }
  throw new Error('fungsi tidak tertutup: ' + nama);
}
function barisVar(t, nama) {
  const m = t.match(new RegExp('var ' + nama + ' = [^\\n]+;'));
  if (!m) throw new Error('var tidak ada: ' + nama);
  return m[0];
}

(async () => {
  const T = ctx.Tiruan, call = (kode, action, extra) => T.panggil(Object.assign({ action, kode }, extra || {}));

  // ---------- 1. Acara custom yang dibuka tampil, yang tidak dibuka tidak ----------
  let r = await call('LDC001', 'tambahAcara', { jenis: 'Other', nama_acara: 'Offline Networking Night', tanggal: tanggalDepan(40), jam_mulai: '18:00', jam_selesai: '21:00', mode: 'Onsite', lokasi: 'Jambuluwuk', ulang: 1, buka_tamu: true });
  cek('LDC menambah acara custom yang dibuka', r.ok && r.dibuat === 1, JSON.stringify(r));
  const idBuka = r.id_event;
  r = await call('LDC001', 'tambahAcara', { jenis: 'Other', nama_acara: 'Internal Gathering', tanggal: tanggalDepan(45), jam_mulai: '18:00', jam_selesai: '21:00', mode: 'Onsite', lokasi: 'Kantor', ulang: 1 });
  cek('acara custom bawaan tidak dibuka', r.ok, JSON.stringify(r));
  const idTutup = r.id_event;

  let daftar = await call('', 'infoDaftar');
  cek('acara custom dibuka tampil di halaman daftar', daftar.acara.some(e => e.id_event === idBuka), JSON.stringify(daftar.acara.map(e => e.id_event)));
  cek('acara custom tidak dibuka tidak tampil', !daftar.acara.some(e => e.id_event === idTutup));
  cek('acara custom dibuka jauh di depan tetap tampil', daftar.acara.some(e => e.id_event === idBuka && e.jenis === 'Other'));

  // BOD dan Lunch Networking tetap seperti biasa
  cek('BOD dan Lunch tetap tampil', daftar.acara.some(e => e.jenis === 'BOD') && daftar.acara.some(e => e.jenis === 'Lunch Networking'));

  // Coffee session, Core Group Training, ESM tidak pernah tampil walau diminta
  r = await call('LDC001', 'tambahAcara', { jenis: 'Other', nama_acara: 'Coffee Session', tanggal: tanggalDepan(41), jam_mulai: '10:00', jam_selesai: '11:00', mode: 'Online', lokasi: 'Zoom', ulang: 1, buka_tamu: true });
  const idKopi = r.id_event;
  r = await call('LDC001', 'tambahAcara', { jenis: 'Other', nama_acara: 'Core Group Training 4', tanggal: tanggalDepan(42), jam_mulai: '09:00', jam_selesai: '16:00', mode: 'Onsite', lokasi: 'Jakarta', ulang: 1, buka_tamu: true });
  const idCgt = r.id_event;
  r = await call('LDC001', 'tambahAcara', { jenis: 'ESM', tanggal: tanggalDepan(43), jam_mulai: '09:00', jam_selesai: '12:00', mode: 'Onsite', lokasi: 'Jakarta', ulang: 1, buka_tamu: true });
  const idEsm = r.id_event;
  daftar = await call('', 'infoDaftar');
  cek('Coffee Session tidak tampil', !daftar.acara.some(e => e.id_event === idKopi));
  cek('Core Group Training tidak tampil', !daftar.acara.some(e => e.id_event === idCgt));
  cek('ESM tidak tampil', !daftar.acara.some(e => e.id_event === idEsm));

  // ---------- 2. Centang di form ubah acara: hanya LDC ----------
  r = await call('LT0001', 'ubahAcara', { id_event: idTutup, buka_tamu: true });
  cek('LT tidak bisa membuka acara custom untuk tamu', !r.ok && /Only the LDC/.test(r.pesan), JSON.stringify(r));
  r = await call('AGT001', 'ubahAcara', { id_event: idTutup, buka_tamu: true });
  cek('member tidak bisa membuka acara custom untuk tamu', !r.ok, JSON.stringify(r));
  r = await call('LT0001', 'tambahAcara', { jenis: 'Other', nama_acara: 'Uji LT', tanggal: tanggalDepan(46), jam_mulai: '18:00', jam_selesai: '20:00', mode: 'Onsite', lokasi: 'Kantor', ulang: 1, buka_tamu: true });
  cek('LT tidak bisa menambah acara custom', !r.ok, JSON.stringify(r));
  r = await call('AGT001', 'tambahAcara', { jenis: 'Other', nama_acara: 'Uji Member', tanggal: tanggalDepan(46), jam_mulai: '18:00', jam_selesai: '20:00', mode: 'Onsite', lokasi: 'Kantor', ulang: 1, buka_tamu: true });
  cek('member tidak bisa menambah acara custom', !r.ok, JSON.stringify(r));
  r = await call('LDC001', 'ubahAcara', { id_event: idTutup, buka_tamu: true });
  cek('LDC membuka acara custom lewat Edit', r.ok && r.buka_tamu === 'TRUE', JSON.stringify(r));
  daftar = await call('', 'infoDaftar');
  cek('sesudah dibuka, acara custom tampil', daftar.acara.some(e => e.id_event === idTutup));
  r = await call('LDC001', 'ubahAcara', { id_event: idTutup, buka_tamu: false });
  cek('LDC menutup lagi acara custom', r.ok && r.buka_tamu === 'FALSE', JSON.stringify(r));
  daftar = await call('', 'infoDaftar');
  cek('sesudah ditutup, acara custom tidak tampil', !daftar.acara.some(e => e.id_event === idTutup));
  r = await call('LDC001', 'ubahAcara', { id_event: idCgt, buka_tamu: true });
  cek('Core Group Training tetap ditolak walau dicentang', !(await call('', 'infoDaftar')).acara.some(e => e.id_event === idCgt));

  // ---------- 3. Daftar dan undang ke acara custom yang dibuka ----------
  r = await call('', 'daftarTamu', { id_event: idBuka, nama: 'Tamu Uji Larisa', whatsapp: '081200011122', email: 'larisa@contoh.id', perusahaan: 'PT Uji', usaha: 'Konsultan', kota: 'Jakarta', situs: '' });
  cek('tamu bisa mendaftar ke acara custom yang dibuka', r.ok && r.terdaftar, JSON.stringify(r));
  cek('jawaban daftarTamu membawa format acara', r.acara && r.acara.mode === 'Onsite' && r.acara.lokasi === 'Jambuluwuk', JSON.stringify(r.acara));
  r = await call('', 'daftarTamu', { id_event: idTutup, nama: 'Tamu Uji Ditolak', whatsapp: '081200011133', email: 'ditolak@contoh.id', perusahaan: 'PT Uji', usaha: 'Konsultan', kota: 'Jakarta', situs: '' });
  cek('tamu tidak bisa mendaftar ke acara custom yang ditutup', !r.ok, JSON.stringify(r));

  const ac = await call('AGT001', 'acara');
  cek('acara custom yang dibuka ada di daftar acara app', ac.acara.some(e => e.id_event === idBuka), JSON.stringify(ac.acara.map(e => e.id_event)));
  cek('daftar acara app membawa nama acara custom', ac.acara.filter(e => e.id_event === idBuka)[0].nama_acara === 'Offline Networking Night');
  r = await call('LT0001', 'undang', { id_orang: 'P0015', id_event: idBuka, whatsapp: '', catat: true });
  cek('member bisa mengundang ke acara custom yang dibuka', r.ok && !!r.id_undangan, JSON.stringify(r));

  // ---------- 4. Teks halaman daftar mengikuti format acara ----------
  const html = fs.readFileSync(path.join(akar, 'daftar/index.html'), 'utf8');
  const ctxDaftar = {};
  vm.createContext(ctxDaftar);
  vm.runInContext([potong(html, 'notaWhatsApp'), potong(html, 'pesanSetelahDaftar')].join('\n') + '\nthis.notaWhatsApp = notaWhatsApp; this.pesanSetelahDaftar = pesanSetelahDaftar;', ctxDaftar);
  const onsite = { mode: 'Onsite', lokasi: 'Jambuluwuk' }, online = { mode: 'Online', lokasi: 'Zoom' };
  cek('nota WhatsApp onsite tidak menyebut Zoom', !/Zoom/i.test(ctxDaftar.notaWhatsApp(onsite)), ctxDaftar.notaWhatsApp(onsite));
  cek('nota WhatsApp onsite menyebut lokasi', /lokasi/i.test(ctxDaftar.notaWhatsApp(onsite)));
  cek('nota WhatsApp online menyebut link Zoom', /Link Zoom/.test(ctxDaftar.notaWhatsApp(online)));
  cek('pesan sesudah daftar onsite tidak menyebut Zoom', !/Zoom/i.test(ctxDaftar.pesanSetelahDaftar(onsite)), ctxDaftar.pesanSetelahDaftar(onsite));
  cek('pesan sesudah daftar onsite menyebut lokasi', /Jambuluwuk/.test(ctxDaftar.pesanSetelahDaftar(onsite)));
  cek('pesan sesudah daftar online menyebut link Zoom', /link Zoom/.test(ctxDaftar.pesanSetelahDaftar(online)));

  // ---------- 5. Pesan aplikasi: konfirmasi dan undangan ----------
  const app = fs.readFileSync(path.join(akar, 'web/app.js'), 'utf8');
  const potongan = ['wib', 'tglID', 'tglIDPenuh', 'selisihHari', 'jamEn', 'rentangJamEn', 'tglEnPenuh', 'namaAcara', 'biayaAcara', 'judulLunch', 'batasBayar', 'judulTamu', 'pesanBayar', 'tautanBayar', 'caraBayar', 'pesanKonfirmasi', 'pesanUndanganAcara']
    .map(n => potong(app, n)).join('\n') + '\n' +
    ['HARI_ID', 'BULAN_ID', 'HARI_EN', 'BULAN_EN', 'PEMBUKA_BOD', 'PEMBUKA_LUNCH', 'ONLINE_GRATIS'].map(n => barisVar(app, n)).join('\n') +
    '\nthis.pesanKonfirmasi = pesanKonfirmasi; this.pesanUndanganAcara = pesanUndanganAcara; this.batasBayar = batasBayar; this.pesanBayar = pesanBayar;';
  const ctxApp = { URL, location: { href: "https://mitologian.github.io/optima/web/" }, Api: { tiruan: false }, S: { atur: { nama_chapter: 'Optima', tautan_zoom_bod: 'https://zoom.us/j/123', zoom_bod_id: '123', zoom_bod_kode: 'abc' }, profil: { nama: 'Agung Pratama', usaha: 'Notary Office' } },
    isLDC: () => false, salamSekarang: () => ({ id: 'pagi', en: 'morning' }) };
  vm.createContext(ctxApp);
  vm.runInContext(potongan, ctxApp);

  const evOnsite = { id_event: 'E0102', tanggal: tanggalDepan(27), jam_mulai: '12:00', jam_selesai: '14:00', nama_acara: 'Lunch Networking', jenis: 'Lunch Networking', mode: 'Onsite', lokasi: 'Jambuluwuk', tautan_lokasi: 'https://maps.app.goo.gl/contoh' };
  const evOnline = { id_event: 'E0101', tanggal: tanggalDepan(27), jam_mulai: '07:00', jam_selesai: '09:00', nama_acara: 'BOD', jenis: 'BOD', mode: 'Online', lokasi: 'Zoom' };
  const evCustom = { id_event: 'E9001', tanggal: tanggalDepan(40), jam_mulai: '18:00', jam_selesai: '21:00', nama_acara: 'Offline Networking Night', jenis: 'Other', mode: 'Onsite', lokasi: 'Jambuluwuk', tautan_lokasi: 'https://maps.app.goo.gl/contoh' };
  const konfOn = ctxApp.pesanKonfirmasi({ nama: 'Budi Santoso', pengundang_lengkap: 'Agung Pratama' }, evOnsite);
  const konfOnline = ctxApp.pesanKonfirmasi({ nama: 'Budi Santoso', pengundang_lengkap: 'Agung Pratama' }, evOnline);
  cek('pesan konfirmasi onsite tidak menyebut Zoom', !/Zoom/i.test(konfOn), konfOn);
  cek('pesan konfirmasi onsite menyebut tempat dan peta', /Jambuluwuk/.test(konfOn) && /maps\.app\.goo\.gl/.test(konfOn));
  cek('pesan konfirmasi online tetap menyebut link Zoom', /zoom\.us\/j\/123/.test(konfOnline), konfOnline);
  const undCustom = ctxApp.pesanUndanganAcara(evCustom, 'https://mitologian.github.io/optima/daftar/?m=X');
  cek('undangan acara custom memakai nama acaranya', /Offline Networking Night/.test(undCustom) && !/Lunch Networking/.test(undCustom), undCustom);
  cek('undangan acara custom menyebut tempat dan peta, tanpa Zoom', /Jambuluwuk/.test(undCustom) && /maps\.app\.goo\.gl/.test(undCustom) && !/Zoom/i.test(undCustom));

  const lunchKhusus = { jenis: 'Lunch Networking', nama_acara: 'Start Your 2027 with Strong Business Network', tanggal: '2027-01-27', jam_mulai: '12:00', jam_selesai: '14:00', mode: 'Onsite', lokasi: 'Jambuluwuk', biaya: 'Rp. 175.000,-', perlu_bayar: true };
  const undLunch = ctxApp.pesanUndanganAcara(lunchKhusus, 'https://x.id');
  cek('undangan lunch memuat judul khusus, biaya, dan cara bayar', /Strong Business Network/.test(undLunch) && /Rp\. 175\.000,-/.test(undLunch) && /transfer proof/.test(undLunch), undLunch);
  cek('undangan lunch biasa tanpa judul ganda dan tanpa cara bayar', !/📣|💳/.test(ctxApp.pesanUndanganAcara(Object.assign({}, lunchKhusus, { nama_acara: 'Lunch Networking', biaya: '', perlu_bayar: false }), 'https://x.id')));
  cek('undangan online tertulis gratis', /Free, Limited Seat, Invitation Only/.test(ctxApp.pesanUndanganAcara({ jenis: 'BOD', nama_acara: 'Wednesday BOD', tanggal: '2027-04-07', jam_mulai: '07:30', jam_selesai: '09:30', mode: 'Online', lokasi: 'Zoom' }, 'https://x.id')));
  const acaraPada = n => Object.assign({}, lunchKhusus, { tanggal: tanggalDepan(n) }), belum = { nama: 'Siti', bayar: { status: '', kode: 'ABC' } };
  cek('batas bayar H-2', ctxApp.batasBayar(tanggalDepan(10)) === tanggalDepan(8) && ctxApp.batasBayar(tanggalDepan(2)) === tanggalDepan(0) && ctxApp.batasBayar(tanggalDepan(1)) === '');
  cek('undangan dan pengingat memuat batas, atau segera bila lewat', /received, by \w+/.test(ctxApp.pesanUndanganAcara(acaraPada(10), 'x')) && /received\./.test(ctxApp.pesanUndanganAcara(acaraPada(1), 'x')) && /paling lambat \*/.test(ctxApp.pesanBayar(belum, acaraPada(10))) && /berikut segera\./.test(ctxApp.pesanBayar(belum, acaraPada(1))));
  const tamuBayar = s => ctxApp.pesanKonfirmasi({ nama: 'Siti', pengundang_lengkap: 'Budi', bayar: { status: s, kode: 'ABC' } }, Object.assign({ rekening: { bank: 'Bank Uji', nomor: '000111', nama: 'Uji' } }, lunchKhusus));
  cek('konfirmasi tamu lunas menyebut pembayaran diterima', /terkonfirmasi dan pembayaran sudah kami terima\. Terima kasih\.\n\nAnda diundang oleh teman Anda, \*Budi\*\./.test(tamuBayar('Lunas')) && !/pembayaran sudah/.test(tamuBayar('')) && !/pembayaran sudah/.test(tamuBayar('Menunggu')));
  cek('judul di konfirmasi lunas mengikuti acaranya', /\*Judul Lain\*/.test(ctxApp.pesanKonfirmasi({ nama: 'Siti', bayar: { status: 'Lunas' } }, Object.assign({}, lunchKhusus, { nama_acara: 'Judul Lain' }))) && /\*Topik BOD\*/.test(ctxApp.pesanKonfirmasi({ nama: 'Siti', bayar: { status: 'Lunas' } }, Object.assign({}, lunchKhusus, { jenis: 'BOD', judul_topik: 'Topik BOD' }))));
  cek('pengingat H-1 menagih yang belum bayar saja', /000111/.test(tamuBayar('')) && !/000111/.test(tamuBayar('Lunas')));

  // ---------- 6. Form tambah dan edit acara punya centang "Open for guest registration"; di edit hanya LDC ----------
  cek('form tambah acara punya centang', /Open for guest registration/.test(app) && /l-buka/.test(app));
  cek('form edit acara hanya LDC yang mengirim buka_tamu', /if \(ldc && f\.buka_tamu\) data\.buka_tamu = f\.buka_tamu\.checked;/.test(app) && /\(ldc && e\.jenis === 'Other' \? '<label class="saklar"><input type="checkbox" name="buka_tamu"/.test(app));

  console.log('lulus', ok, 'gagal', gagal);
})();
