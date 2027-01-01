/* =====================================================================
   INTI OPTIMA · logika permainan dan aturan data
   Dipakai bersama oleh:
   - Apps Script (Api.js) dengan adaptor sheet
   - PWA mode tiruan (web/tiruan.js) dengan adaptor memori
   Jangan memakai sintaks modul (import/export) supaya jalan di keduanya.
   Acuan: KONTRAK.md
   ===================================================================== */
var Inti = (function () {
  'use strict';

  // Alur status calon mengikuti app Ventura:
  // Listed (nama masuk) > Invited > Coffee_Scheduled > Attended > Coffee_Session (wawancara selesai) > Applied > Anggota (Joined_Optima)
  // Keluar: Joined_Other, Declined, Rejected
  var TAHAP_AKTIF = ['Listed', 'Invited', 'Coffee_Scheduled', 'Attended', 'Coffee_Session', 'Applied'];
  var TAHAP_TUTUP = ['Joined_Other', 'Declined', 'Rejected'];
  var BARIS_BARU = 10;   // baris khusus untuk klasifikasi baru yang belum ditempatkan di contact sphere
  var TAHAP_LT = TAHAP_AKTIF.concat(TAHAP_TUTUP);
  var JAM = 3600 * 1000;
  var HARI = 24 * JAM;
  var WIB = 7 * JAM;

  var LENCANA = [
    { kode: 'UNDANGAN_PERTAMA', nama: 'First Invitation', ket: 'Invited one person' },
    { kode: 'TAMU_DATANG', nama: 'Guest Arrived', ket: 'One invitation attended an event' },
    { kode: 'SPONSOR_PERTAMA', nama: 'First Sponsor', ket: 'Sponsored one member' },
    { kode: 'TIGA_KURSI', nama: 'Three Seat Opener', ket: 'Sponsored three members' },
    { kode: 'RABU_5', nama: 'Five Wednesday Streak', ket: 'Invited five rounds in a row' }
  ];


  // pengaturan yang boleh diubah LDC dari app, dan tab yang boleh dilihat (tanpa Master dan Akses; keduanya lewat People)
  var PENGATURAN_BISA = ['fase', 'tanggal_mulai', 'tanggal_esm', 'tanggal_core_group', 'tanggal_grand_launch', 'tautan_zoom_cs', 'tautan_zoom_bod', 'zoom_bod_id', 'zoom_bod_kode', 'tautan_form', 'form_entry_pengundang', 'target_founding', 'target_cgt', 'target_launch', 'target_nama_min', 'target_nama_maks', 'target_gold', 'target_driver',
    'driver_ronde_min', 'driver_hadir_bod', 'driver_undang', 'driver_tamu_hadir', 'driver_konversi', 'driver_lunch', 'driver_aktif_ronde', 'tim_maks', 'rekening_bank', 'rekening_nomor', 'rekening_nama'];
  var PENGATURAN_CONTOH = { rekening_bank: 'BCA', tanggal_esm: 'YYYY-MM-DD', tanggal_grand_launch: 'YYYY-MM-DD', tautan_zoom_cs: 'https://...', tautan_zoom_bod: 'https://...', zoom_bod_id: '820 2571 8641', zoom_bod_kode: 'optima', tautan_form: 'https://...', form_entry_pengundang: 'entry.1234567890' };
  var FASE_BOLEH = ['Pembentukan', 'BOD', 'CGT', 'Soft Launch', 'Grand Launch'];
  var TAB_LIHAT = ['Undangan', 'Hadir', 'Events', 'Wawancara', 'Jadwal_CS', 'Responses', 'Butuh', 'Lencana', 'Pengumuman', 'Log'];

  /* ---------- alat bantu ---------- */

  function Gagal(pesan, tambahan) {
    this.pesan = pesan;
    this.tambahan = tambahan || null;
  }
  function gagal(pesan, tambahan) { throw new Gagal(pesan, tambahan); }

  function teks(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function sama(a, b) { return teks(a).toLowerCase() === teks(b).toLowerCase(); }
  function benar(v) { return v === true || /^(true|ya|1)$/i.test(teks(v)); }

  function tgl(v) {
    if (!v) return null;
    if (v instanceof Date) return isNaN(v) ? null : v;
    var s = teks(v);
    // tanggal saja dibaca sebagai tengah malam WIB
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(Date.parse(s + 'T00:00:00+07:00'));
    var d = new Date(s);
    return isNaN(d) ? null : d;
  }
  function isoTanggal(d) {
    var w = new Date(d.getTime() + WIB);
    return w.toISOString().slice(0, 10);
  }
  function normWa(v) {
    var s = teks(v).replace(/\D/g, '');
    if (!s) return '';
    if (s.indexOf('620') === 0) s = '62' + s.slice(3);
    else if (s.charAt(0) === '0') s = '62' + s.slice(1);
    else if (s.indexOf('62') !== 0 && s.charAt(0) === '8') s = '62' + s;
    return s;
  }
  function timPendiri(r) { var kat = teks(r.kategori); return kat === 'LT' || kat === 'LDC'; }
  function namaPanggil(o) {
    if (!o) return '';
    return teks(o.nama_depan) || teks(o.nama).split(/\s+/)[0] || '';
  }
  /* Nama yang tampil di daftar dan papan. Coach Dedy selalu tampil dengan nama lengkap: "Dedy Dahlan". Perannya sudah ada di label peran. */
  function namaDepan(o) {
    if (!o) return '';
    return teks(o.kategori) === 'LDC' ? teks(o.nama) : namaPanggil(o);
  }
  function namaTampil(o) {
    return teks(o.nama);
  }
  function idBaru(baris, kolom, awalan, lebar) {
    var maks = 0;
    baris.forEach(function (r) {
      var m = teks(r[kolom]).match(/(\d+)$/);
      if (m && teks(r[kolom]).indexOf(awalan) === 0) maks = Math.max(maks, Number(m[1]));
    });
    var n = String(maks + 1);
    while (n.length < lebar) n = '0' + n;
    return awalan + n;
  }

  /* Ronde Rabu: Kamis 00.00 sampai Rabu 23.59 WIB.
     Nomor ronde dihitung dari Kamis 1 Januari 1970 (hari ke-0 epoch adalah Kamis). */
  function nomorRonde(d) { return Math.floor((d.getTime() + WIB) / (7 * HARI)); }
  function batasRonde(n) {
    var mulai = new Date(n * 7 * HARI - WIB);
    return { mulai: mulai, selesai: new Date(mulai.getTime() + 7 * HARI - 1000) };
  }

  /* ---------- konteks satu permintaan ---------- */

  function Konteks(db, sekarang) {
    this.db = db;
    this.now = sekarang || new Date();
    this._tab = {};
  }
  Konteks.prototype.tab = function (nama) {
    if (!this._tab[nama]) this._tab[nama] = this.db.baca(nama);
    return this._tab[nama];
  };
  Konteks.prototype.tambah = function (nama, obj) {
    this.db.tambah(nama, obj);
    if (this._tab[nama]) this._tab[nama].push(obj);
  };
  Konteks.prototype.ubah = function (nama, obj, perubahan) {
    this.db.ubah(nama, obj, perubahan);
    for (var k in perubahan) obj[k] = perubahan[k];
  };
  Konteks.prototype.hapus = function (nama, obj) {
    this.db.hapus(nama, obj);
    if (this._tab[nama]) this._tab[nama] = this._tab[nama].filter(function (r) { return r !== obj; });
  };
  Konteks.prototype.log = function (aksi, ringkasan) {
    this.tambah('Log', { waktu: this.now.toISOString(), id_orang: this.saya ? this.saya.id_orang : '', aksi: aksi, ringkasan: ringkasan });
  };
  Konteks.prototype.pengaturan = function () {
    if (this._atur) return this._atur;
    var a = {};
    this.tab('Pengaturan').forEach(function (r) { if (teks(r.kunci)) a[teks(r.kunci)] = r.nilai; });
    ['target_founding', 'target_cgt', 'target_launch', 'target_nama_min', 'target_nama_maks', 'target_gold', 'target_driver', 'driver_ronde_min', 'driver_hadir_bod', 'driver_undang', 'driver_tamu_hadir', 'driver_konversi', 'driver_lunch', 'driver_aktif_ronde', 'tim_maks'].forEach(function (k) { a[k] = Number(a[k]) || 0; });
    a.target_founding = a.target_founding || 20;
    a.target_cgt = a.target_cgt || 40;
    a.target_launch = a.target_launch || 51;
    a.target_nama_min = a.target_nama_min || 20;
    a.target_nama_maks = a.target_nama_maks || 40;
    a.target_gold = a.target_gold || 6;
    a.target_driver = a.target_driver || 5;
    // ambang rekomendasi driver (persen), dapat diubah di Pengaturan
    a.driver_ronde_min = a.driver_ronde_min || 4;
    a.driver_hadir_bod = a.driver_hadir_bod || 80;
    a.driver_undang = a.driver_undang || 60;
    a.driver_tamu_hadir = a.driver_tamu_hadir || 60;
    a.driver_konversi = a.driver_konversi || 20;
    a.driver_lunch = a.driver_lunch || 50;
    a.driver_aktif_ronde = a.driver_aktif_ronde || 2;
    a.fase = teks(a.fase) || 'Pembentukan';
    a.nama_chapter = teks(a.nama_chapter) || 'Optima';
    a.hari_bod = teks(a.hari_bod) || 'Rabu';
    a.tautan_form = teks(a.tautan_form);
    a.tautan_zoom_cs = teks(a.tautan_zoom_cs);
    a.tautan_zoom_bod = teks(a.tautan_zoom_bod);
    a.zoom_bod_id = teks(a.zoom_bod_id);
    a.zoom_bod_kode = teks(a.zoom_bod_kode);
    a.form_entry_pengundang = teks(a.form_entry_pengundang);
    a.tim_maks = Math.min(Math.max(a.tim_maks || 10, 4), 20);
    if (a.tim_mulai instanceof Date) a.tim_mulai = isoTanggal(a.tim_mulai);
    a.tim_mulai = teks(a.tim_mulai);
    if (a.tanggal_esm instanceof Date) a.tanggal_esm = isoTanggal(a.tanggal_esm);
    if (a.tanggal_grand_launch instanceof Date) a.tanggal_grand_launch = isoTanggal(a.tanggal_grand_launch);
    this._atur = a;
    return a;
  };
  Konteks.prototype.orang = function (id) {
    if (!this._idx) {
      var idx = {};
      this.tab('Master').forEach(function (r) { idx[teks(r.id_orang)] = r; });
      this._idx = idx;
    }
    return this._idx[teks(id)] || null;
  };
  Konteks.prototype.anggota = function () {
    // LDC dan LT adalah pendiri, bukan member chapter: tidak masuk daftar member, kursi, dan hitungan anggota
    return this.tab('Master').filter(function (r) { return teks(r.tahap) === 'Anggota' && !timPendiri(r); });
  };
  Konteks.prototype.calonAktif = function () {
    return this.tab('Master').filter(function (r) {
      return teks(r.kategori) === 'Calon' && TAHAP_AKTIF.indexOf(teks(r.tahap)) >= 0;
    });
  };
  Konteks.prototype.kursiDipakai = function () {
    var peta = {};
    this.anggota().forEach(function (r) { if (teks(r.id_kursi)) peta[teks(r.id_kursi)] = r; });
    return peta;
  };
  Konteks.prototype.isLT = function () { return this.saya && (this.saya.peran === 'LT' || this.saya.peran === 'LDC'); };
  Konteks.prototype.isLDC = function () { return this.saya && this.saya.peran === 'LDC'; };
  Konteks.prototype.undanganAktif = function () {
    return this.tab('Undangan').filter(function (u) { return teks(u.status) !== 'Batal'; });
  };
  Konteks.prototype.ronde = function () { return nomorRonde(this.now); };
  Konteks.prototype.hariDiam = function (o) {
    var t = tgl(o.tanggal_sentuh) || tgl(o.tanggal_masuk);
    return t ? Math.max(0, Math.floor((this.now - t) / HARI)) : 0;
  };

  /* ---------- masuk ---------- */

  function autentikasi(k, kode) {
    var db = k.db;
    if (db.terkunci && db.terkunci()) gagal('Too many login attempts. Try again in 10 minutes.');
    var bersih = teks(kode).toUpperCase();
    var akses = bersih && k.tab('Akses').filter(function (a) {
      return teks(a.kode_akses).toUpperCase() === bersih && benar(a.aktif);
    })[0];
    if (!akses) {
      if (db.catatGagal) db.catatGagal();
      gagal('Access code not recognized.');
    }
    var o = k.orang(akses.id_orang);
    k.saya = {
      id_orang: teks(akses.id_orang),
      nama: o ? teks(o.nama) : '',
      nama_depan: namaPanggil(o),
      peran: teks(akses.peran) || 'Anggota',
      akses: akses
    };
  }

  /* ---------- perhitungan bersama ---------- */

  function statistik(k, id) {
    var ronde = k.ronde();
    var milik = k.undanganAktif().filter(function (u) { return teks(u.id_pengundang) === id; });
    var set = {};
    milik.forEach(function (u) { var t = tgl(u.tanggal); if (t) set[nomorRonde(t)] = true; });
    var mulai = set[ronde] ? ronde : ronde - 1;
    var beruntun = 0;
    while (set[mulai - beruntun]) beruntun++;
    var hadirVisitor = {};
    k.tab('Hadir').forEach(function (h) { if (teks(h.peran) === 'Visitor') hadirVisitor[teks(h.id_orang)] = true; });
    var tamu = {};
    milik.forEach(function (u) { if (hadirVisitor[teks(u.id_orang_calon)]) tamu[teks(u.id_orang_calon)] = true; });
    var sponsor = k.anggota().filter(function (r) { return teks(r.id_sponsor) === id; }).length;
    return {
      undangan_ronde: milik.filter(function (u) { var t = tgl(u.tanggal); return t && nomorRonde(t) === ronde; }).length,
      undangan_total: milik.length,
      tamu_hadir: Object.keys(tamu).length,
      sponsor: sponsor,
      rabu_beruntun: beruntun
    };
  }

  function lencana(k, id, st) {
    var syarat = {
      UNDANGAN_PERTAMA: st.undangan_total >= 1,
      TAMU_DATANG: st.tamu_hadir >= 1,
      SPONSOR_PERTAMA: st.sponsor >= 1,
      TIGA_KURSI: st.sponsor >= 3,
      RABU_5: st.rabu_beruntun >= 5
    };
    var tercatat = {};
    k.tab('Lencana').forEach(function (l) { if (teks(l.id_orang) === id) tercatat[teks(l.lencana)] = l; });
    return LENCANA.map(function (L) {
      var ada = tercatat[L.kode];
      if (!ada && syarat[L.kode]) {
        ada = { id_orang: id, lencana: L.kode, tanggal: k.now.toISOString() };
        k.tambah('Lencana', ada);
        ada._baru = true;
      }
      return { kode: L.kode, nama: L.nama, ket: L.ket, didapat: !!ada, baru: !!(ada && ada._baru), tanggal: ada ? teks(tgl(ada.tanggal) ? tgl(ada.tanggal).toISOString() : '') : '' };
    });
  }

  function petaKursi(k) {
    var dipakai = k.kursiDipakai();
    var calon = {}, sayaCalon = {};
    var idSaya = k.saya ? k.saya.id_orang : '';
    k.calonAktif().forEach(function (r) {
      var id = teks(r.id_kursi);
      if (!id) return;
      calon[id] = (calon[id] || 0) + 1;
      if (teks(r.diajukan_oleh) === idSaya) sayaCalon[id] = (sayaCalon[id] || 0) + 1;
    });
    var butuh = {}, sayaButuh = {};
    var saya = k.saya ? k.saya.id_orang : '';
    k.tab('Butuh').forEach(function (b) {
      var id = teks(b.id_kursi);
      butuh[id] = (butuh[id] || 0) + 1;
      if (teks(b.id_orang) === saya) sayaButuh[id] = true;
    });
    var baris = {};
    k.tab('Klasifikasi').filter(function (r) { return benar(r.aktif) || teks(r.aktif) === ''; }).forEach(function (r) {
      var no = Number(r.baris) || 99;
      if (!baris[no]) baris[no] = { nomor: no, sphere: teks(r.sphere), kursi: [] };
      var id = teks(r.id_kursi);
      var p = dipakai[id];
      baris[no].kursi.push({
        id_kursi: id,
        bidang: teks(r.bidang),
        singkat: teks(r.singkat) || teks(r.bidang),
        sphere: teks(r.sphere),
        status: p ? 'terisi' : (calon[id] ? 'ada_calon' : 'kosong'),
        pemilik: p ? namaDepan(p) : '',
        jumlah_calon: calon[id] || 0,
        jumlah_butuh: butuh[id] || 0,
        saya_butuh: !!sayaButuh[id],
        saya_calon: sayaCalon[id] || 0
      });
    });
    return Object.keys(baris).map(Number).sort(function (a, b) { return a - b; }).map(function (no) {
      var b = baris[no];
      b.kursi.sort(function (x, y) { return x.id_kursi < y.id_kursi ? -1 : 1; });
      b.terisi = b.kursi.filter(function (x) { return x.status === 'terisi'; }).length;
      b.lengkap = b.kursi.length >= (b.nomor <= 8 ? 8 : 1) && b.terisi === b.kursi.length;
      return b;
    });
  }

  function kursiById(k, id) {
    var hasil = null;
    petaKursi(k).forEach(function (b) { b.kursi.forEach(function (x) { if (x.id_kursi === teks(id)) hasil = x; }); });
    return hasil;
  }

  /* Jam selesai acara (WIB). Bila jam selesai kosong, dianggap dua jam sesudah mulai. */
  function akhirAcara(e) {
    var t = tgl(e.tanggal);
    if (!t) return null;
    var mulai = mulaiAcara(e);
    var sl = jamEv(e.jam_selesai);
    var akhir = sl ? new Date(isoTanggal(t) + 'T' + sl + ':00+07:00') : null;
    return akhir && mulai && akhir > mulai ? akhir : (mulai ? new Date(mulai.getTime() + 2 * JAM) : null);
  }
  function acaraBerikut(k) {
    var buka = jendelaForm(k.tab('Events'), k.now);
    return k.tab('Events').filter(function (e) {
      var t = tgl(e.tanggal);
      var st = teks(e.status);
      var akhir = akhirAcara(e);
      return t && akhir && akhir.getTime() > k.now.getTime() && st !== 'Batal' && st !== 'Selesai';
    }).map(function (e) {
      return {
        id_event: teks(e.id_event), tanggal: isoTanggal(tgl(e.tanggal)), jam_mulai: jamEv(e.jam_mulai), jam_selesai: jamEv(e.jam_selesai),
        nama_acara: teks(e.nama_acara), jenis: teks(e.jenis), mode: teks(e.mode), lokasi: teks(e.lokasi),
        pembicara: teks(e.pembicara), poster: teks(e.poster), deskripsi: teks(e.deskripsi), pembuka: teks(e.pembuka), judul_topik: teks(e.judul_topik), biaya: teks(e.biaya), tautan_lokasi: teks(e.tautan_lokasi), di_form: !!buka[teks(e.id_event)], buka_tamu: benar(e.buka_tamu), perlu_bayar: perluBayar(e)
      };
    }).sort(function (a, b) { return (a.tanggal + a.jam_mulai) < (b.tanggal + b.jam_mulai) ? -1 : 1; });
  }

  /* Driver: orang yang punya jaringan, pengaruh, aktif, dan berkomitmen. Hanya terlihat oleh LT dan LDC. */
  function driverAktif(k) {
    return k.tab('Master').filter(function (r) {
      var t = teks(r.tahap);
      return benar(r.driver) && !timPendiri(r) && (t === 'Anggota' || TAHAP_AKTIF.indexOf(t) >= 0);
    });
  }

  /* Rekomendasi driver otomatis. Hanya bahan diskusi untuk LT dan LDC, tidak pernah tampil ke anggota.
     Enam syarat, semuanya dari data yang sudah tercatat. Kehadiran BOD adalah kewajiban, Lunch Networking
     bersifat sukarela dan dihitung terpisah, tidak pernah ikut kehadiran wajib. */
  function rekomendasiDriver(k) {
    var a = k.pengaturan();
    var kini = k.ronde();
    var hariIni = isoTanggal(k.now);
    var acara = {};
    k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
    // hadir anggota per acara; acara tanpa catatan hadir sama sekali dianggap belum diabsen dan tidak dihitung
    var hadirAnggota = {}, diabsen = {};
    var hadirVisitor = {};
    k.tab('Hadir').forEach(function (h) {
      var idE = teks(h.id_event), peran = teks(h.peran);
      if (peran === 'Visitor') { hadirVisitor[teks(h.id_orang)] = true; return; }
      diabsen[idE] = true;
      hadirAnggota[teks(h.id_orang) + '|' + idE] = true;
    });
    var undanganPer = {};
    k.undanganAktif().forEach(function (u) { var id = teks(u.id_pengundang); if (id) (undanganPer[id] = undanganPer[id] || []).push(u); });
    var sponsorPer = {};
    k.anggota().forEach(function (r) { var sp = teks(r.id_sponsor); if (sponsorPerson(k, sp)) sponsorPer[sp] = (sponsorPer[sp] || 0) + 1; });
    var aktifRonde = {};
    k.tab('Log').forEach(function (l) {
      var t = tgl(l.waktu), id = teks(l.id_orang);
      if (t && id) (aktifRonde[id] = aktifRonde[id] || {})[nomorRonde(t)] = true;
    });
    function persen(x, y) { return y ? Math.round(100 * x / y) : 0; }

    var hasil = [];
    k.anggota().forEach(function (m) {
      var id = teks(m.id_orang);
      if (teks(m.kategori) === 'LDC' || benar(m.driver)) return;
      var gabung = tgl(m.tanggal_bergabung);
      if (!gabung) return;
      var awal = nomorRonde(gabung);
      var ronde = kini - awal;               // ronde penuh sejak bergabung, ronde berjalan tidak dihitung
      if (ronde < a.driver_ronde_min) return;

      // 1 dan 6: kehadiran BOD (wajib) dan Lunch Networking (sukarela), dihitung terpisah
      var bod = { total: 0, hadir: 0 }, lunch = { total: 0, hadir: 0 };
      Object.keys(acara).forEach(function (idE) {
        var e = acara[idE], t = tgl(e.tanggal), j = teks(e.jenis);
        if (!t || teks(e.status) === 'Batal' || isoTanggal(t) >= hariIni || t < gabung || !diabsen[idE]) return;
        var tujuan = j === 'BOD' ? bod : j === 'Lunch Networking' ? lunch : null;
        if (!tujuan) return;
        tujuan.total++;
        if (hadirAnggota[id + '|' + idE]) tujuan.hadir++;
      });
      // 2: mengundang di setidaknya satu orang tiap ronde
      var punya = undanganPer[id] || [];
      var rondeUndang = {};
      punya.forEach(function (u) { var t = tgl(u.tanggal); if (t) { var n = nomorRonde(t); if (n >= awal && n < kini) rondeUndang[n] = true; } });
      var jmlRondeUndang = Object.keys(rondeUndang).length;
      // 3 dan 4: tamu terdaftar, hadir, dan yang bergabung
      var terdaftar = {}, hadir = {};
      punya.forEach(function (u) {
        var st = teks(u.status), c = teks(u.id_orang_calon);
        if (st === 'Terdaftar' || st === 'Hadir') terdaftar[c] = true;
        if (st === 'Hadir' || hadirVisitor[c]) { terdaftar[c] = true; hadir[c] = true; }
      });
      var nTerdaftar = Object.keys(terdaftar).length, nHadir = Object.keys(hadir).length;
      var bergabung = sponsorPer[id] || 0;
      // 5: aktif memakai app, ada aksi tulis di sedikitnya N dari 4 ronde terakhir
      var rondeAktif = 0;
      for (var n = kini - 1; n >= kini - 4 && n >= awal; n--) if ((aktifRonde[id] || {})[n]) rondeAktif++;
      var perluAktif = Math.min(a.driver_aktif_ronde, Math.min(4, ronde));

      var pBod = persen(bod.hadir, bod.total), pUndang = persen(jmlRondeUndang, ronde);
      var pTamu = persen(nHadir, nTerdaftar), pKonv = persen(bergabung, nHadir), pLunch = persen(lunch.hadir, lunch.total);
      var kriteria = [
        { kode: 'bod', label: 'BOD attendance', ok: bod.total >= 3 ? pBod >= a.driver_hadir_bod : null, teks: bod.hadir + ' of ' + bod.total + ' BOD (' + pBod + '%), needs ' + a.driver_hadir_bod + '%' },
        { kode: 'undang', label: 'Invites each week', ok: pUndang >= a.driver_undang, teks: 'Invited in ' + jmlRondeUndang + ' of ' + ronde + ' weeks (' + pUndang + '%), needs ' + a.driver_undang + '%' },
        { kode: 'tamu', label: 'Guests show up', ok: nTerdaftar >= 3 ? pTamu >= a.driver_tamu_hadir : null, teks: nHadir + ' of ' + nTerdaftar + ' registered guests attended (' + pTamu + '%), needs ' + a.driver_tamu_hadir + '%' },
        { kode: 'konversi', label: 'Guests who join', ok: bergabung >= 1 && nHadir >= 1 && pKonv >= a.driver_konversi, teks: bergabung + ' joined from ' + nHadir + ' guests who attended (' + pKonv + '%), needs ' + a.driver_konversi + '% and at least 1' },
        { kode: 'app', label: 'Active in the app', ok: rondeAktif >= perluAktif, teks: 'Active in ' + rondeAktif + ' of the last ' + Math.min(4, ronde) + ' weeks, needs ' + perluAktif },
        { kode: 'lunch', label: 'Lunch Networking (voluntary)', ok: lunch.total >= 3 ? pLunch >= a.driver_lunch : null, teks: lunch.hadir + ' of ' + lunch.total + ' lunches (' + pLunch + '%), needs ' + a.driver_lunch + '%' }
      ];
      function ok(kode) { return kriteria.filter(function (c) { return c.kode === kode; })[0].ok; }
      // tiga pilar: komit, punya network, punya pengaruh. Lunch Networking hanya bonus, tidak diwajibkan.
      var pilar = [
        { kode: 'komit', label: 'Committed', ok: ok('bod') === true && ok('app') === true, kriteria: ['bod', 'app'] },
        { kode: 'network', label: 'Has a network', ok: ok('undang') === true && ok('tamu') !== false, kriteria: ['undang', 'tamu'] },
        { kode: 'pengaruh', label: 'Has influence', ok: ok('konversi') === true, kriteria: ['konversi'] }
      ];
      var x = kursiById(k, m.id_kursi);
      hasil.push({
        id_orang: id, nama: teks(m.nama), bidang: x ? x.bidang : (teks(m.bisnis) || ''), minggu: ronde,
        memenuhi: pilar.filter(function (q) { return q.ok; }).length, dari: pilar.length,
        bonus_lunch: ok('lunch') === true,
        tamu_bergabung: bergabung, tamu_hadir: nHadir, pilar: pilar, kriteria: kriteria
      });
    });
    return hasil.sort(function (p, q) { return q.memenuhi - p.memenuhi || (q.bonus_lunch ? 1 : 0) - (p.bonus_lunch ? 1 : 0) || q.tamu_bergabung - p.tamu_bergabung || q.tamu_hadir - p.tamu_hadir || (p.nama < q.nama ? -1 : 1); });
  }

  function pendaftarPerluCek(k) {
    return k.tab('Responses').filter(function (r) { return teks(r.status_cocok) === 'Perlu_Cek' && teks(r.id_response) && !teks(r.id_orang_hasil); });
  }
  function pendaftarTanpaPengundang(k) {
    return k.undanganAktif().filter(function (u) { return !teks(u.id_pengundang) && (teks(u.sumber) === 'form' || teks(u.sumber) === 'daftar'); });
  }

  function tautanAman(v) {
    var u = teks(v);
    if (!u) return '';
    if (u.length > 500 || !/^https:\/\/[^\s]+$/i.test(u)) gagal('The poster link must start with https://');
    return u;
  }

  function pengumumanAktif(k) {
    var hariIni = isoTanggal(k.now);
    return k.tab('Pengumuman').filter(function (r) {
      if (teks(r.status) === 'Dihapus' || !teks(r.judul)) return false;
      var tayang = tgl(r.tanggal_tayang);
      if (tayang && tayang > k.now) return false;
      var akhir = tgl(r.tanggal_berakhir);
      return !(akhir && isoTanggal(akhir) < hariIni);
    }).sort(function (a, b) {
      var x = tgl(a.tanggal_tayang), y = tgl(b.tanggal_tayang);
      return (y ? y.getTime() : 0) - (x ? x.getTime() : 0);
    });
  }

  function misi(k) {
    var a = k.pengaturan();
    var jumlah = k.anggota().length;
    var target = a.fase === 'Pembentukan' ? a.target_founding : (a.fase === 'BOD' ? a.target_cgt : a.target_launch);
    // Garis waktu tetap: dari awal chapter (kegiatan pertama di Master, atau anggota pertama) sampai Grand Launch. Satu titik per ronde Rabu,
    // dihitung dari tanggal bergabung, jadi grafik tumbuh ke kanan seiring waktu dan naik seiring anggota baru.
    var kini = k.ronde();
    var tglGabung = k.anggota().map(function (r) { return tgl(r.tanggal_bergabung); });
    // Awal grafik = saat member pertama bergabung (bila belum ada, minggu ini). Day 1 di kalender peluncuran (Pengaturan.tanggal_mulai)
    // hanya penanda "official start" di garis waktu, bukan awal sumbu.
    var awalWaktu = null;
    tglGabung.forEach(function (d) { if (d && (!awalWaktu || d < awalWaktu)) awalWaktu = d; });
    var awal = awalWaktu ? nomorRonde(awalWaktu) : kini;
    awal = Math.min(Math.max(awal, kini - 78), kini);
    var riwayat = [];
    for (var n = awal; n <= kini; n++) {
      var batas = batasRonde(n).selesai;
      riwayat.push({ selesai: batas.toISOString(), jumlah: tglGabung.filter(function (d) { return !d || d <= batas; }).length });
    }
    function hariKe(v) { var d = tgl(v); return d ? Math.max(0, Math.ceil((d.getTime() - k.now.getTime()) / HARI)) : null; }
    var mulai = batasRonde(kini).mulai, akhir = batasRonde(kini).selesai;
    var tamuPekan = 0, sudahTamu = {};
    var acaraRonde = {};
    k.tab('Events').forEach(function (e) { var t = tgl(e.tanggal); if (t && nomorRonde(t) === kini && teks(e.status) !== 'Batal') acaraRonde[teks(e.id_event)] = true; });
    k.undanganAktif().forEach(function (u) {
      var st = teks(u.status), kunci = teks(u.id_orang_calon) + '|' + teks(u.id_event);
      if (acaraRonde[teks(u.id_event)] && (st === 'Terdaftar' || st === 'Hadir') && !sudahTamu[kunci]) { sudahTamu[kunci] = true; tamuPekan++; }
    });
    var baruPekan = tglGabung.filter(function (d) { return d && d >= mulai && d <= akhir; }).length;
    return { anggota: jumlah, gerbang: [a.target_founding, a.target_cgt, a.target_launch], fase: a.fase, target: target, riwayat: riwayat,
      mulai: batasRonde(awal).mulai.toISOString(), tanggal_mulai: tgl(a.tanggal_mulai) ? isoTanggal(tgl(a.tanggal_mulai)) : '', sekarang: k.now.toISOString(), tanggal_esm: tgl(a.tanggal_esm) ? isoTanggal(tgl(a.tanggal_esm)) : '', tanggal_launch: tgl(a.tanggal_grand_launch) ? isoTanggal(tgl(a.tanggal_grand_launch)) : '', tanggal_core_group: tgl(a.tanggal_core_group) ? isoTanggal(tgl(a.tanggal_core_group)) : '',
      hari_ke_esm: hariKe(a.tanggal_esm), hari_ke_launch: hariKe(a.tanggal_grand_launch), tamu_pekan: tamuPekan, anggota_baru_pekan: baruPekan };
  }

  function kabar(k) {
    var hasil = [];
    k.anggota().forEach(function (r) {
      var t = tgl(r.tanggal_bergabung);
      if (!t) return;
      var s = sponsorPerson(k, r.id_sponsor);
      var kursi = kursiById(k, r.id_kursi);
      hasil.push({ jenis: 'anggota', waktu: t.toISOString(), teks: namaDepan(r) + ' took the ' + (kursi ? kursi.bidang : 'new') + ' seat' + (s ? ', sponsored by ' + namaDepan(s) : '') });
    });
    k.tab('Hadir').forEach(function (h) {
      if (teks(h.peran) !== 'Visitor') return;
      var o = k.orang(h.id_orang), t = tgl(h.waktu_checkin);
      if (o && t) hasil.push({ jenis: 'tamu', waktu: t.toISOString(), teks: namaDepan(o) + ' attended as a Visitor' });
    });
    k.tab('Lencana').forEach(function (l) {
      var o = k.orang(l.id_orang), t = tgl(l.tanggal);
      var L = LENCANA.filter(function (x) { return x.kode === teks(l.lencana); })[0];
      if (o && t && L) hasil.push({ jenis: 'lencana', waktu: t.toISOString(), teks: namaDepan(o) + ' earned ' + L.nama });
    });
    petaKursi(k).forEach(function (b) {
      if (!b.lengkap) return;
      var akhir = null;
      k.anggota().forEach(function (r) {
        var x = kursiById(k, r.id_kursi);
        var t = tgl(r.tanggal_bergabung);
        if (x && x.sphere === b.sphere && t && (!akhir || t > akhir)) akhir = t;
      });
      if (akhir) hasil.push({ jenis: 'baris', waktu: akhir.toISOString(), teks: 'Row ' + b.sphere + ' complete, ' + b.kursi.length + ' of ' + b.kursi.length + ' seats filled' });
    });
    return hasil.sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }).slice(0, 12);
  }

  function waktuSlot(r) {
    var t = r.tanggal instanceof Date ? isoTanggal(r.tanggal) : teks(r.tanggal).slice(0, 10);
    var j = r.jam instanceof Date ? jamWIB(r.jam) : teks(r.jam).replace('.', ':');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || !/^\d{1,2}:\d{2}$/.test(j)) return null;
    if (j.length === 4) j = '0' + j;
    return tgl(t + 'T' + j + ':00+07:00');
  }
  function perannya(k, id) {
    var a = k.tab('Akses').filter(function (x) { return teks(x.id_orang) === teks(id); })[0];
    return a ? teks(a.peran) : '';
  }
  function daftarPendamping(r) { return teks(r.pendamping).split(',').map(teks).filter(Boolean); }
  function jamEv(v) { return v instanceof Date ? jamWIB(v) : teks(v).replace(/^(\d):/, '0$1:'); }
  /* Sel jam di Sheets yang bertipe waktu (contoh 10:30) terbaca Apps Script sebagai tanggal 30 Des 1899 dengan selisih zona historis
     (LMT, sekitar 7 menit 12 detik), sehingga 10:30 menjadi 10:22. Untuk nilai setua itu, pakai jam dan menit lokal apa adanya. */
  function jamWIB(d) {
    if (d.getUTCFullYear() < 1950) {
      var m = d.getHours() * 60 + d.getMinutes() + (d.getSeconds() >= 30 ? 1 : 0);
      return ('0' + Math.floor(m / 60) % 24).slice(-2) + ':' + ('0' + m % 60).slice(-2);
    }
    return new Date(d.getTime() + WIB).toISOString().slice(11, 16);
  }
  function slotById(k, id) {
    var r = k.tab('Jadwal_CS').filter(function (x) { return teks(x.id_slot) === teks(id); })[0];
    if (!r) gagal('That time is no longer available.');
    return r;
  }
  // bebaskan slot lama milik calon (saat jadwal diganti atau dibatalkan)
  function lepasSlot(k, o) {
    k.tab('Jadwal_CS').forEach(function (r) {
      if (teks(r.id_orang) !== teks(o.id_orang) || teks(r.status) !== 'Terisi') return;
      var w = waktuSlot(r);
      if (w && w < k.now) return;
      k.ubah('Jadwal_CS', r, { status: 'Kosong', id_orang: '', dipesan_oleh: '' });
    });
  }
  function wajibLT(k) { if (!k.isLT()) gagal('This feature is for the launch team only.'); }
  /* Isi acara yang berubah tiap pekan: deskripsi singkat (halaman pendaftaran dan app), kalimat pembuka (teks undangan), judul topik, pembicara, biaya, tautan peta. Dipakai tambahAcara dan ubahAcara. */
  function isiAcara(b, ubah) {
    if (b.pembicara !== undefined) {
      var pembicara = teks(b.pembicara);
      if (pembicara.length > 240) gagal('The speaker line is too long (240 characters at most).');
      ubah.pembicara = pembicara;
    }
    if (b.deskripsi !== undefined) {
      var deskripsi = teks(b.deskripsi);
      if (deskripsi.length > 600) gagal('The description is too long (600 characters at most).');
      ubah.deskripsi = deskripsi;
    }
    if (b.pembuka !== undefined) {
      var pembuka = teks(b.pembuka);
      if (pembuka.length > 700) gagal('The opening text is too long (700 characters at most).');
      ubah.pembuka = pembuka;
    }
    if (b.judul_topik !== undefined) {
      var judul = teks(b.judul_topik);
      if (judul.length > 120) gagal('The topic title is too long (120 characters at most).');
      ubah.judul_topik = judul;
    }
    if (b.biaya !== undefined) {
      var biaya = teks(b.biaya);
      if (biaya.length > 120) gagal('The fee line is too long (120 characters at most).');
      ubah.biaya = biaya;
    }
    if (b.tautan_lokasi !== undefined) ubah.tautan_lokasi = tautanAman(b.tautan_lokasi);
    return ubah;
  }
  function wajibLDC(k) { if (!k.isLDC()) gagal('This feature is for the LDC only.'); }


  /* ---------- kode akses ---------- */
  var HURUF_KODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function kodeBaru(k) {
    var ada = {};
    k.tab('Akses').forEach(function (a) { ada[teks(a.kode_akses).toUpperCase()] = true; });
    for (var n = 0; n < 300; n++) {
      var s = '';
      for (var i = 0; i < 6; i++) s += HURUF_KODE.charAt(Math.floor(Math.random() * HURUF_KODE.length));
      if (!ada[s]) return s;
    }
    gagal('Could not make a unique code. Try again.');
  }
  function aksesOrang(k, id) {
    return k.tab('Akses').filter(function (a) { return teks(a.id_orang) === teks(id); })[0] || null;
  }
  function setelahEsm(k) { return k.pengaturan().fase !== 'Pembentukan'; }
  function peranUntuk(o) {
    if (teks(o.kategori) === 'LT') return 'LT';
    if (teks(o.kategori) === 'LDC') return 'LDC';
    return teks(o.tahap) === 'Anggota' ? 'Anggota' : '';
  }
  /* Satu orang satu baris Akses. Member baru mendapat kode otomatis; sebelum ESM kodenya belum aktif. */
  function pastikanAkses(k, o, aktif) {
    var a = aksesOrang(k, o.id_orang);
    if (a) return a;
    var peran = peranUntuk(o);
    if (!peran) gagal('Only the launch team and members can have an access code.');
    a = { id_orang: teks(o.id_orang), kode_akses: kodeBaru(k), peran: peran, aktif: aktif ? 'TRUE' : 'FALSE', terakhir_masuk: '' };
    k.tambah('Akses', a);
    return a;
  }
  function infoAkses(a) {
    return a ? { ada: true, kode: teks(a.kode_akses), peran: teks(a.peran), aktif: benar(a.aktif), terakhir_masuk: teks(a.terakhir_masuk) } : { ada: false };
  }
  /* Menjadikan seseorang member: dipakai alur wawancara (jadikanAnggota) dan penambahan langsung dari luar chapter. */
  function resmikanAnggota(k, o, x, sp, tambahan) {
    var jenis = k.pengaturan().fase === 'Pembentukan' ? 'Founding' : 'Core Group';
    var ubah = { tahap: 'Anggota', id_kursi: x.id_kursi, id_sponsor: sp, jenis_anggota: jenis, tanggal_bergabung: k.now.toISOString(), tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() };
    for (var z in tambahan || {}) ubah[z] = tambahan[z];
    k.ubah('Master', o, ubah);
    var a = pastikanAkses(k, o, setelahEsm(k));
    tetapkanTim(k, o);
    return { jenis_anggota: jenis, akses: a };
  }
  /* Sponsor boleh: member chapter, LDC atau LT, BNI Indonesia ('BNI'), atau nama bebas ("Luar: nama") untuk orang di luar daftar.
     Mengembalikan nilai yang disimpan. */
  var AWALAN_LUAR = 'Luar: ';
  function cekSponsor(k, sp) {
    sp = teks(sp);
    if (!sp) gagal('Choose a sponsor. If no one is known personally, choose BNI Indonesia.');
    if (sp === 'BNI') return sp;
    if (sp.toLowerCase().indexOf('luar:') === 0) {
      var nama = sp.slice(5).replace(/\s+/g, ' ').trim();
      if (nama.length < 2) gagal('Type the sponsor name.');
      if (nama.length > 100) gagal('The sponsor name is too long.');
      return AWALAN_LUAR + nama;
    }
    var so = k.orang(sp);
    if (!so || !(timPendiri(so) || teks(so.tahap) === 'Anggota')) gagal('The sponsor must be a chapter member, the LDC or launch team, BNI Indonesia, or a typed name.');
    return sp;
  }
  /* Sponsor rencana: sponsor yang berbeda dari pengundang, dicatat sejak calon ditambahkan. Hanya LDC dan LT yang mengaturnya. Kosong = sponsor mengikuti pengundang.
     Kredit tetap jatuh ke Master.id_sponsor saat calon resmi bergabung, dan nilai ini menjadi isian awalnya. */
  function sponsorRencana(k, v) {
    if (!k.isLT()) gagal('Only the launch team can set a sponsor different from the inviter.');
    v = teks(v);
    return v ? cekSponsor(k, v) : '';
  }
  /* Nama sponsor untuk ditampilkan. */
  function namaSponsor(k, sp) {
    sp = teks(sp);
    if (!sp) return '';
    if (sp === 'BNI') return 'BNI Indonesia';
    var so = k.orang(sp);
    if (so) return timPendiri(so) ? namaTampil(so) : namaDepan(so);
    return sp.indexOf(AWALAN_LUAR) === 0 ? sp.slice(AWALAN_LUAR.length) : sp;
  }
  function sponsorPerson(k, sp) { var so = teks(sp) ? k.orang(sp) : null; return so && teks(so.tahap) === 'Anggota' && !timPendiri(so) ? so : null; }

  /* Seat baru untuk bidang yang belum ada di daftar. Dipanggil saat ada member atau calon yang langsung menempatinya. */
  function buatKursi(k, kb) {
    kb = kb || {};
    var bidang = teks(kb.bidang), singkat = teks(kb.singkat);
    // tanpa pilihan baris: masuk baris khusus "New classifications" (10), nanti dipindah LDC ke contact sphere yang benar lewat Edit seat
    var baris = teks(kb.baris) === '' ? BARIS_BARU : Number(kb.baris);
    if (bidang.length < 3 || bidang.length > 60) gagal('The classification name must be 3 to 60 characters.');
    if (singkat.length > 16) gagal('The short name is too long (16 characters at most).');
    var aktif = k.tab('Klasifikasi').filter(function (r) { return benar(r.aktif) || teks(r.aktif) === ''; });
    if (aktif.some(function (r) { return sama(r.bidang, bidang); })) gagal('That classification is already on the seat list. Choose its seat instead.');
    var contoh = aktif.filter(function (r) { return Number(r.baris) === baris; })[0];
    if (!contoh && baris !== BARIS_BARU) gagal('Choose the row (contact sphere) for the new seat.');
    var r = { id_kursi: idBaru(k.tab('Klasifikasi'), 'id_kursi', 'K', 2), baris: baris, sphere: contoh ? teks(contoh.sphere) : 'New classifications', bidang: bidang, singkat: singkat || bidang, aktif: 'TRUE' };
    k.tambah('Klasifikasi', r);
    k.log('buatKursi', bidang + ' di baris ' + baris);
    return kursiById(k, r.id_kursi);
  }

  /* Kehadiran member sejak bergabung: BOD dan Lunch Networking yang sudah lewat (yang dibatalkan tidak dihitung). */
  function kehadiranOrang(k, o) {
    if (teks(o.tahap) !== 'Anggota' || timPendiri(o)) return null;
    var mulai = tgl(o.tanggal_bergabung);
    var hadir = {};
    k.tab('Hadir').forEach(function (h) { if (teks(h.id_orang) === teks(o.id_orang)) hadir[teks(h.id_event)] = true; });
    var h = { bod: 0, total_bod: 0, lunch: 0, total_lunch: 0, absen: [] };
    k.tab('Events').forEach(function (e) {
      var t = tgl(e.tanggal), jenis = teks(e.jenis);
      if (!t || t > k.now || teks(e.status) === 'Batal' || (mulai && t < new Date(mulai.getTime() - 7 * HARI))) return;
      if (jenis === 'BOD') { h.total_bod++; if (hadir[teks(e.id_event)]) h.bod++; else h.absen.push(isoTanggal(t)); }
      else if (jenis === 'Lunch Networking') { h.total_lunch++; if (hadir[teks(e.id_event)]) h.lunch++; }
    });
    h.absen.sort();
    return h;
  }

  /* ---------- pilihan acara di Form: hanya yang terdekat ---------- */
  var JENIS_FORM = ['BOD', 'Lunch Networking'];   // ESM bukan untuk tamu: wajib bagi member yang sudah bergabung
  function mulaiAcara(e) {
    var t = tgl(e.tanggal);
    return t ? new Date(isoTanggal(t) + 'T' + (jamEv(e.jam_mulai) || '00:00') + ':00+07:00') : null;
  }
  /* Coffee session, Core Group Training, dan ESM tidak pernah dibuka untuk tamu walau jenisnya Other. */
  function acaraTerlarangTamu(e) { return /^(coffee[\s_-]*session|core[\s_-]*group|esm)\b/i.test(teks(e.nama_acara)); }
  /* Acara yang boleh dibuka untuk pendaftaran tamu: BOD dan Lunch Networking selalu boleh;
     acara custom (jenis Other) hanya bila dicentang "Open for guest registration" (kolom Events.buka_tamu). */
  function bukaTamu(e) {
    var j = teks(e.jenis);
    if (JENIS_FORM.indexOf(j) >= 0) return true;
    if (j !== 'Other') return false;
    if (acaraTerlarangTamu(e)) return false;
    return benar(e.buka_tamu);
  }
  /* Acara tamu onsite dengan biaya: tamu transfer setelah mendaftar, lalu mengunggah bukti. Acara online gratis. */
  function perluBayar(e) { return teks(e.mode) === 'Onsite' && bukaTamu(e) && !!teks(e.biaya) && !/^(free|gratis)\b/i.test(teks(e.biaya)); }
  function rekening(k) { var a = k.pengaturan(); return { bank: teks(a.rekening_bank), nomor: teks(a.rekening_nomor), nama: teks(a.rekening_nama) }; }
  function kodeBayarBaru() { var s = ''; for (var i = 0; i < 24; i++) s += HURUF_AJAK.charAt(Math.floor(Math.random() * HURUF_AJAK.length)); return s; }
  /* Jenis berkas dibaca dari isinya, bukan dari keterangan pengirim. */
  function jenisBukti(b64) {
    return /^\/9j\//.test(b64) ? 'image/jpeg' : /^iVBORw0KGgo/.test(b64) ? 'image/png' : /^UklGR.{6}V0VCU/.test(b64) ? 'image/webp' : /^JVBERi0/.test(b64) ? 'application/pdf' : '';
  }
  function undanganDariKodeBayar(k, kode) {
    var c = teks(kode).toUpperCase();
    var u = c.length === 24 ? k.undanganAktif().filter(function (x) { return teks(x.kode_bayar) === c; })[0] : null;
    var ev = u ? k.tab('Events').filter(function (e) { return teks(e.id_event) === teks(u.id_event); })[0] : null;
    if (!u || !ev) gagal('Link pembayaran tidak dikenali. Silakan hubungi pengundang Anda.');
    return { u: u, ev: ev };
  }
  function dataBayar(k, u, ev) { return { kode: teks(u.kode_bayar), biaya: teks(ev.biaya), rekening: rekening(k), status: teks(u.bayar_status) }; }

  /* Acara yang boleh tampil di pilihan Form saat ini: acara terdekat yang belum mulai, dan acara lain dalam 6 hari sesudahnya.
     Jadi pada hari biasa hanya terlihat BOD pagi dan Lunch Networking siang Rabu berikutnya.
     Acara custom yang dibuka untuk tamu (jenis Other, buka_tamu TRUE) tampil selama belum mulai, tidak menunggu jendela 6 hari.
     Hasil: {id_event: true}. */
  function jendelaForm(events, sekarang) {
    var kand = [], buka = {};
    events.forEach(function (e) {
      if (teks(e.status) === 'Batal') return;
      var m = mulaiAcara(e);
      if (!m || m.getTime() <= sekarang.getTime()) return;
      if (teks(e.jenis) === 'Other') {
        if (bukaTamu(e)) buka[teks(e.id_event)] = true;
        return;
      }
      if (JENIS_FORM.indexOf(teks(e.jenis)) < 0) return;
      kand.push({ id: teks(e.id_event), hari: isoTanggal(tgl(e.tanggal)), t: tgl(e.tanggal) });
    });
    if (!kand.length) return buka;
    kand.sort(function (a, b) { return a.hari < b.hari ? -1 : a.hari > b.hari ? 1 : 0; });
    var batas = isoTanggal(new Date(kand[0].t.getTime() + 6 * HARI));
    kand.forEach(function (c) { if (c.hari <= batas) buka[c.id] = true; });
    return buka;
  }
  function aturPengaturan(k, kunci, nilai) {
    var baris = k.tab('Pengaturan').filter(function (r) { return teks(r.kunci) === kunci; })[0];
    if (baris) k.ubah('Pengaturan', baris, { nilai: nilai }); else k.tambah('Pengaturan', { kunci: kunci, nilai: nilai });
    k._atur = null;
  }
  function acaraEsm(k) {
    return k.tab('Events').filter(function (e) { return teks(e.jenis) === 'ESM' && teks(e.status) !== 'Batal'; });
  }

  /* ---------- tim: dibagi rata, bertambah saat anggota bertambah ---------- */
  function timDipakai(k) {
    var ukuran = {}, nomor = 0;
    k.anggota().forEach(function (r) {
      var t = Number(r.tim) || 0;
      if (!t) return;
      ukuran[t] = (ukuran[t] || 0) + 1;
      nomor = Math.max(nomor, t);
    });
    return { ukuran: ukuran, jumlah: Math.max(3, nomor) };
  }
  /* Member baru masuk tim yang paling kecil. Bila semua tim sudah penuh (tim_maks), dibuat tim baru. */
  function tetapkanTim(k, o) {
    var a = k.pengaturan();
    if (!a.tim_mulai || teks(o.tahap) !== 'Anggota' || timPendiri(o)) return;
    var u = timDipakai(k), pilih = 1, kecil = Infinity;
    for (var i = 1; i <= u.jumlah; i++) {
      var n = u.ukuran[i] || 0;
      if (n < kecil) { kecil = n; pilih = i; }
    }
    if (kecil >= a.tim_maks) pilih = u.jumlah + 1;
    k.ubah('Master', o, { tim: pilih });
  }
  function labelTim(n) { return 'Team ' + n; }
  function urutBergabung(k) {
    return k.anggota().slice().sort(function (x, y) {
      var a = tgl(x.tanggal_bergabung), b = tgl(y.tanggal_bergabung);
      var d = (a ? a.getTime() : 0) - (b ? b.getTime() : 0);
      return d || (teks(x.id_orang) < teks(y.id_orang) ? -1 : 1);
    });
  }

  /* Angka tim per ronde: tamu yang hadir (diundang anggota tim itu), anggota yang bergabung lewat sponsor tim itu,
     dan kehadiran BOD anggota sendiri. Pembanding antar tim memakai rata-rata per anggota supaya ukuran tim tidak menentukan. */
  function ronde1(k, n, ctx) {
    var b = batasRonde(n);
    var tim = {};
    function ambil(t) { return tim[t] || (tim[t] = { tim: t, nama: labelTim(t), anggota: 0, tamu: 0, gabung: 0, hadir: 0, jatah: 0 }); }
    ctx.anggota.forEach(function (r) { var t = Number(r.tim) || 0; if (!t) return; var d = tgl(r.tanggal_bergabung); if (!d || d <= b.selesai) ambil(t).anggota++; });
    // tamu hadir
    var tamuSudah = {};
    ctx.acara.forEach(function (e) {
      if (e.t < b.mulai || e.t > b.selesai || e.t > k.now) return;
      var hadir = ctx.hadir[e.id] || {};
      Object.keys(hadir).forEach(function (idOrang) {
        if (hadir[idOrang] !== 'Visitor' || tamuSudah[idOrang]) return;
        var pengundang = ctx.undangan[e.id + '|' + idOrang];
        var t = pengundang ? ctx.timDari[pengundang] : 0;
        if (!t) return;
        tamuSudah[idOrang] = true;
        ambil(t).tamu++;
      });
      // absen BOD anggota sendiri
      if (e.jenis !== 'BOD') return;
      ctx.anggota.forEach(function (r) {
        var t = Number(r.tim) || 0; if (!t) return;
        var d = tgl(r.tanggal_bergabung);
        if (d && d.getTime() - 7 * HARI > e.t.getTime()) return;
        var x = ambil(t); x.jatah++;
        if (hadir[teks(r.id_orang)]) x.hadir++;
      });
    });
    ctx.anggota.forEach(function (r) {
      var t = Number(r.tim) || 0, d = tgl(r.tanggal_bergabung), sp = teks(r.id_sponsor);
      if (!t || !d || d < b.mulai || d > b.selesai) return;
      var tp = sp && sp !== 'BNI' ? ctx.timDari[sp] : 0;
      if (tp) ambil(tp).gabung++;
    });
    var daftar = Object.keys(tim).map(Number).sort(function (a, c) { return a - c; }).map(function (t) { return tim[t]; });
    daftar.forEach(function (x) {
      var m = x.anggota || 1;
      x.tamu_per = x.tamu / m; x.gabung_per = x.gabung / m;
      x.persen = x.jatah ? Math.round(100 * x.hadir / x.jatah) : 0;
      x.unggul = [];
    });
    [['tamu', 'tamu_per'], ['gabung', 'gabung_per'], ['hadir', 'persen']].forEach(function (u) {
      var maks = Math.max.apply(null, daftar.map(function (x) { return x[u[1]]; }).concat([0]));
      if (maks > 0) daftar.forEach(function (x) { if (x[u[1]] === maks) x.unggul.push(u[0]); });
    });
    daftar.forEach(function (x) { x.skor = x.unggul.length; });
    var ada = daftar.filter(function (x) { return x.skor > 0; });
    var juara = null;
    if (ada.length) {
      ada.sort(function (x, y) { return y.skor - x.skor || y.tamu_per - x.tamu_per || y.persen - x.persen || x.tim - y.tim; });
      juara = ada[0].tim;
    }
    return { nomor: n, mulai: b.mulai.toISOString(), selesai: b.selesai.toISOString(), tim: daftar, juara: juara };
  }
  function hitungTim(k) {
    var a = k.pengaturan();
    var awal = tgl(a.tim_mulai);
    var ctx = { anggota: k.anggota(), acara: [], hadir: {}, undangan: {}, timDari: {} };
    ctx.anggota.forEach(function (r) { ctx.timDari[teks(r.id_orang)] = Number(r.tim) || 0; });
    k.tab('Events').forEach(function (e) {
      var t = tgl(e.tanggal);
      if (t && teks(e.status) !== 'Batal') ctx.acara.push({ id: teks(e.id_event), t: t, jenis: teks(e.jenis) });
    });
    k.tab('Hadir').forEach(function (h) { (ctx.hadir[teks(h.id_event)] = ctx.hadir[teks(h.id_event)] || {})[teks(h.id_orang)] = teks(h.peran); });
    k.undanganAktif().forEach(function (u) { ctx.undangan[teks(u.id_event) + '|' + teks(u.id_orang_calon)] = teks(u.id_pengundang); });
    var sekarang = k.ronde(), mulai = nomorRonde(awal);
    var semua = [];
    for (var n = mulai; n <= sekarang; n++) semua.push(ronde1(k, n, ctx));
    return { awal: awal, mulai: mulai, sekarang: sekarang, ronde: semua };
  }

  function buatUndangan(k, idCalon, idEvent) {
    var calon = k.orang(idCalon);
    if (!calon) gagal('Prospect not found.');
    if (teks(calon.tahap) === 'Anggota') gagal(namaDepan(calon) + ' is already a member.');
    if (!teks(calon.whatsapp_norm)) gagal('The prospect\'s WhatsApp number is required before inviting.');
    var acara = acaraBerikut(k).filter(function (e) { return e.id_event === teks(idEvent); })[0];
    if (!acara) gagal('Event not found or already past.');
    var batal = {};
    k.tab('Events').forEach(function (e) { if (teks(e.status) === 'Batal') batal[teks(e.id_event)] = true; });
    var milikCalon = k.undanganAktif().filter(function (u) { return teks(u.id_orang_calon) === teks(idCalon); });
    // Sudah tercatat untuk acara ini (mis. tamu sudah mendaftar lewat Form): anggap berhasil, jangan menolak.
    var sudah = milikCalon.filter(function (u) { return teks(u.id_event) === acara.id_event; })[0];
    if (sudah) return sudah;
    if (milikCalon.filter(function (u) { return !batal[teks(u.id_event)]; }).length >= 2) gagal('Per BNI rules, a person can be invited as a Visitor only twice. ' + namaDepan(calon) + ' has already been invited twice.');
    var u = {
      id_undangan: idBaru(k.tab('Undangan'), 'id_undangan', 'U', 4),
      tanggal: k.now.toISOString(),
      id_pengundang: k.saya.id_orang,
      id_orang_calon: teks(idCalon),
      id_event: acara.id_event,
      status: 'Diundang',
      sumber: 'app'
    };
    k.tambah('Undangan', u);
    if (teks(calon.tahap) === 'Listed') k.ubah('Master', calon, { tahap: 'Invited', tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() });
    k.log('undang', namaDepan(calon) + ' ke ' + acara.nama_acara + ' ' + acara.tanggal);
    return u;
  }

  /* ---------- aksi ---------- */

  /* Aksi yang boleh dipanggil tanpa kode akses (halaman pendaftaran tamu). Harus memeriksa semua masukan sendiri. */
  var VERSI_KODE = '2027-01-01.2';   // tampil di infoDaftar (publik) supaya deploy bisa dipastikan dari luar
  var PUBLIK = { infoDaftar: 1, daftarTamu: 1, cariPengundang: 1, infoBayar: 1, unggahBukti: 1 };
  var HURUF_AJAK = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function kodeAjakBaru(k) {
    var kode, ada = {};
    k.tab('Master').forEach(function (r) { if (teks(r.kode_ajak)) ada[teks(r.kode_ajak).toUpperCase()] = true; });
    do {
      kode = '';
      for (var i = 0; i < 6; i++) kode += HURUF_AJAK.charAt(Math.floor(Math.random() * HURUF_AJAK.length));
    } while (ada[kode]);
    return kode;
  }
  /* Kode ajak: kode pendek pribadi untuk tautan pendaftaran tamu. Terpisah dari kode akses, aman dibagikan. */
  function pastikanKodeAjak(k, o) {
    if (!o) return '';
    if (!teks(o.kode_ajak)) k.ubah('Master', o, { kode_ajak: kodeAjakBaru(k) });
    return teks(o.kode_ajak);
  }
  function orangDariKodeAjak(k, kode) {
    var c = teks(kode).toUpperCase();
    return c ? k.tab('Master').filter(function (r) { return teks(r.kode_ajak).toUpperCase() === c; })[0] || null : null;
  }
  function undanganTamu(k, b) {
    var u = k.undanganAktif().filter(function (x) { return teks(x.id_orang_calon) === teks(b.id_orang) && teks(x.id_event) === teks(b.id_event); })[0];
    if (!u) gagal('Registration not found.');
    return u;
  }
  function batasi(k, kunci, maks, detik) {
    if (k.db.batasi && !k.db.batasi(kunci, maks, detik)) gagal('Terlalu banyak percobaan. Coba lagi beberapa saat lagi.');
  }
  var AKSI = {
    masuk: function (k) {
      var a = k.pengaturan();
      if (k.saya.akses) k.ubah('Akses', k.saya.akses, { terakhir_masuk: k.now.toISOString() });
      var diri = k.orang(k.saya.id_orang);
      return {
        profil: { id_orang: k.saya.id_orang, nama: k.saya.nama, nama_depan: k.saya.nama_depan, peran: k.saya.peran, usaha: diri ? (teks(diri.perusahaan) || teks(diri.bisnis)) : '', kode_ajak: pastikanKodeAjak(k, diri) },
        pengaturan: {
          nama_chapter: a.nama_chapter, fase: a.fase, hari_bod: a.hari_bod, tautan_form: a.tautan_form, tautan_zoom_cs: a.tautan_zoom_cs,
          tautan_zoom_bod: a.tautan_zoom_bod, zoom_bod_id: a.zoom_bod_id, zoom_bod_kode: a.zoom_bod_kode, form_entry_pengundang: a.form_entry_pengundang,
          target_founding: a.target_founding, target_cgt: a.target_cgt, target_launch: a.target_launch,
          target_nama_min: a.target_nama_min, target_nama_maks: a.target_nama_maks, target_gold: a.target_gold, tanggal_esm: teks(a.tanggal_esm), tanggal_grand_launch: teks(a.tanggal_grand_launch)
        }
      };
    },

    beranda: function (k) {
      var id = k.saya.id_orang;
      var st = statistik(k, id);
      var atur = k.pengaturan();
      st.nama_daftar = k.tab('Master').filter(function (r) { return teks(r.diajukan_oleh) === id && teks(r.kategori) === 'Calon'; }).length;
      st.target_nama_min = atur.target_nama_min;
      st.target_nama_maks = atur.target_nama_maks;
      st.target_gold = atur.target_gold;
      var r = batasRonde(k.ronde());
      var berikut = acaraBerikut(k);
      return {
        misi: misi(k),
        ronde: { mulai: r.mulai.toISOString(), selesai: r.selesai.toISOString(), acara_berikut: berikut[0] || null },
        saya: st,
        lencana: k.isLT() ? [] : lencana(k, id, st),
        kabar: kabar(k)
      };
    },

    kursi: function (k) {
      var hasil = { baris: petaKursi(k) };
      if (k.isLT()) {
        var per = {};
        k.calonAktif().forEach(function (r) {
          if (teks(r.id_kursi)) return;
          var t = teks(r.bisnis) || 'Not described';
          per[t.toLowerCase()] = per[t.toLowerCase()] || { bisnis: t, jumlah: 0 };
          per[t.toLowerCase()].jumlah++;
        });
        hasil.tanpa_kursi = Object.keys(per).map(function (z) { return per[z]; }).sort(function (a, b) { return b.jumlah - a.jumlah; });
      }
      return hasil;
    },

    kursiDetail: function (k, b) {
      var x = kursiById(k, b.id_kursi);
      if (!x) gagal('Seat not found.');
      var calon = [];
      var milikSaya = k.calonAktif().filter(function (r) { return teks(r.id_kursi) === x.id_kursi && teks(r.diajukan_oleh) === k.saya.id_orang; })
        .map(function (r) { return { id_orang: teks(r.id_orang), nama: teks(r.nama), tahap: teks(r.tahap) }; });
      if (k.isLT()) {
        calon = k.calonAktif().filter(function (r) { return teks(r.id_kursi) === x.id_kursi; }).map(function (r) {
          var pic = k.orang(r.PIC), aju = k.orang(r.diajukan_oleh);
          return { id_orang: teks(r.id_orang), nama: teks(r.nama), bisnis: teks(r.bisnis), tahap: teks(r.tahap), pic: namaDepan(pic), diajukan: namaDepan(aju) };
        });
      }
      return { kursi: x, calon: calon, calon_saya: milikSaya };
    },

    tambahCalon: function (k, b) {
      var x = teks(b.id_kursi) ? kursiById(k, b.id_kursi) : null;
      if (teks(b.id_kursi) && !x) gagal('Seat not found.');
      if (x && x.status === 'terisi') gagal('The ' + x.bidang + ' seat is already taken by ' + x.pemilik + '. One classification is for one member only.');
      var nama = teks(b.nama), bisnis = teks(b.bisnis), wa = normWa(b.whatsapp);
      if (nama.length < 2) gagal('Name is required.');
      if (!bisnis) gagal('Business name or type is required.');
      if (k.isLT() && !wa) gagal('WhatsApp number is required for prospects from the launch team.');
      if (b.id_event && !wa) gagal('WhatsApp number is required to invite.');
      if (wa && wa.length < 10) gagal('WhatsApp number is too short.');
      var ada = k.tab('Master').filter(function (r) {
        return (wa && teks(r.whatsapp_norm) === wa) || (x && sama(r.nama, nama) && teks(r.id_kursi) === x.id_kursi);
      })[0];
      if (ada) {
        var info = { nama_depan: namaDepan(ada) };
        if (k.isLT()) { info.tahap = teks(ada.tahap); info.pic = namaDepan(k.orang(ada.PIC)); info.id_orang = teks(ada.id_orang); }
        gagal('This name is already on the chapter list.', { duplikat: info });
      }
      // Bidang yang belum ada di daftar: seat dibuat bersama calonnya (semua peran). Dibuat paling akhir supaya tidak ada seat yatim bila validasi gagal.
      if (!x && b.kursi_baru && teks(b.kursi_baru.bidang)) x = buatKursi(k, b.kursi_baru);
      var bagian = nama.split(/\s+/);
      var o = {
        id_orang: idBaru(k.tab('Master'), 'id_orang', 'P', 4),
        nama: nama, nama_depan: bagian[0], whatsapp_norm: wa, email: '', perusahaan: teks(b.perusahaan), bisnis: bisnis,
        id_kursi: x ? x.id_kursi : '', kota: '', sumber: 'app', kategori: 'Calon', tahap: 'Listed', jenis_anggota: '',
        tanggal_bergabung: '', id_sponsor: '', PIC: k.isLT() ? k.saya.id_orang : '', diajukan_oleh: k.saya.id_orang,
        tanggal_masuk: k.now.toISOString(), tanggal_sentuh: k.now.toISOString(), alasan_tidak_lanjut: '', catatan: '',
        terakhir_diubah: k.now.toISOString(), jadwal_cs: '', sponsor_rencana: teks(b.sponsor_rencana) ? sponsorRencana(k, b.sponsor_rencana) : ''
      };
      k.tambah('Master', o);
      k._idx = null;
      k.log('tambahCalon', o.nama_depan + ' untuk ' + (x ? x.bidang : 'bidang belum pasti') + (b.kursi_baru && x ? ' (seat baru)' : ''));
      var hasil = { id_orang: o.id_orang };
      if (b.id_event) hasil.id_undangan = buatUndangan(k, o.id_orang, b.id_event).id_undangan;
      return hasil;
    },

    butuh: function (k, b) {
      var x = kursiById(k, b.id_kursi);
      if (!x) gagal('Seat not found.');
      var ada = k.tab('Butuh').filter(function (r) { return teks(r.id_kursi) === x.id_kursi && teks(r.id_orang) === k.saya.id_orang; })[0];
      if (ada) { k.hapus('Butuh', ada); return { saya_butuh: false }; }
      k.tambah('Butuh', { id_kursi: x.id_kursi, id_orang: k.saya.id_orang, tanggal: k.now.toISOString() });
      return { saya_butuh: true };
    },

    acara: function (k) { return { acara: acaraBerikut(k) }; },

    undang: function (k, b) {
      var calon = k.orang(b.id_orang);
      if (!k.isLT() && calon && teks(calon.diajukan_oleh) !== k.saya.id_orang) gagal('Members can only invite names they added themselves.');
      var wa = normWa(b.whatsapp);
      if (calon && wa && !teks(calon.whatsapp_norm)) {
        if (wa.length < 10) gagal('WhatsApp number is too short.');
        var kembar = k.tab('Master').filter(function (r) { return teks(r.whatsapp_norm) === wa; })[0];
        if (kembar) gagal('This number is already used by ' + namaDepan(kembar) + ' on the chapter list.');
        k.ubah('Master', calon, { whatsapp_norm: wa, terakhir_diubah: k.now.toISOString() });
      }
      // Pesan pembuka dan pesan detail acara belum mengundang: hanya menyimpan nomor. Undangan tercatat saat link Form dikirim.
      if (b.catat === false) return { nomor_tersimpan: !!(calon && teks(calon.whatsapp_norm)) };
      return { id_undangan: buatUndangan(k, b.id_orang, b.id_event).id_undangan };
    },

    usulanSaya: function (k) {
      var id = k.saya.id_orang;
      var hitung = {};
      k.undanganAktif().forEach(function (u) { hitung[teks(u.id_orang_calon)] = (hitung[teks(u.id_orang_calon)] || 0) + 1; });
      var acara = {}, terakhir = {};
      k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
      k.undanganAktif().forEach(function (u) { terakhir[teks(u.id_orang_calon)] = u; });
      return {
        usulan: k.tab('Master').filter(function (r) { return teks(r.diajukan_oleh) === id && teks(r.kategori) === 'Calon'; }).map(function (r) {
          var x = kursiById(k, r.id_kursi);
          var u = terakhir[teks(r.id_orang)], e = u ? acara[teks(u.id_event)] : null;
          return { id_orang: teks(r.id_orang), nama: teks(r.nama), bidang: x ? x.bidang : 'Undecided classification', tahap: teks(r.tahap), punya_wa: !!teks(r.whatsapp_norm), whatsapp: teks(r.whatsapp_norm), bisnis: teks(r.bisnis), jumlah_undangan: hitung[teks(r.id_orang)] || 0,
            jadwal_cs: tgl(r.jadwal_cs) ? tgl(r.jadwal_cs).toISOString() : '', sponsor_rencana: teks(r.sponsor_rencana), sponsor_nama: namaSponsor(k, r.sponsor_rencana), status_undangan: u ? teks(u.status) : '', acara_undangan: e ? teks(e.nama_acara) : '', tanggal_undangan: e && tgl(e.tanggal) ? isoTanggal(tgl(e.tanggal)) : '',
            id_event_undangan: u ? teks(u.id_event) : '',
            acara_detail: e && tgl(e.tanggal) ? { id_event: teks(e.id_event), tanggal: isoTanggal(tgl(e.tanggal)), jam_mulai: jamEv(e.jam_mulai), jam_selesai: jamEv(e.jam_selesai), nama_acara: teks(e.nama_acara), jenis: teks(e.jenis), mode: teks(e.mode), lokasi: teks(e.lokasi) } : null };
        }).reverse()
      };
    },

    undanganSaya: function (k) {
      var id = k.saya.id_orang;
      var acara = {};
      k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
      return {
        undangan: k.tab('Undangan').filter(function (u) { return teks(u.id_pengundang) === id; }).map(function (u) {
          var o = k.orang(u.id_orang_calon), e = acara[teks(u.id_event)];
          var x = o ? kursiById(k, o.id_kursi) : null;
          return { id_undangan: teks(u.id_undangan), nama_depan: namaDepan(o), bidang: x ? x.bidang : '', acara: e ? teks(e.nama_acara) : '', tanggal: e && tgl(e.tanggal) ? isoTanggal(tgl(e.tanggal)) : '', status: o && teks(o.tahap) === 'Anggota' ? 'Bergabung' : teks(u.status) };
        }).reverse()
      };
    },

    papan: function (k) {
      var ronde = k.ronde();
      var hitung = {};
      k.undanganAktif().forEach(function (u) {
        var t = tgl(u.tanggal);
        if (t && nomorRonde(t) === ronde && k.orang(teks(u.id_pengundang))) hitung[teks(u.id_pengundang)] = (hitung[teks(u.id_pengundang)] || 0) + 1;
      });
      var sp = {};
      k.anggota().forEach(function (r) {
        var s = teks(r.id_sponsor);
        if (sponsorPerson(k, s)) sp[s] = (sp[s] || 0) + 1;
      });
      function urut(peta) {
        return Object.keys(peta).map(function (id) { return { nama_depan: namaDepan(k.orang(id)), jumlah: peta[id], saya: id === k.saya.id_orang }; })
          .sort(function (a, b) { return b.jumlah - a.jumlah || (a.nama_depan < b.nama_depan ? -1 : 1); });
      }
      /* Impact Board: sejak awal, per orang. Undangan dan hadir dihitung per tamu unik, bergabung = anggota yang disponsori. */
      var hadirVisitor = {};
      k.tab('Hadir').forEach(function (h) { if (teks(h.peran) === 'Visitor') hadirVisitor[teks(h.id_orang)] = true; });
      var dampak = {};
      function barisDampak(id) { return dampak[id] || (dampak[id] = { u: {}, h: {}, b: 0 }); }
      k.undanganAktif().forEach(function (u) {
        var id = teks(u.id_pengundang), calon = teks(u.id_orang_calon);
        if (!k.orang(id)) return;
        var d = barisDampak(id);
        d.u[calon] = true;
        if (hadirVisitor[calon]) d.h[calon] = true;
      });
      Object.keys(sp).forEach(function (id) { if (k.orang(id)) barisDampak(id).b = sp[id]; });
      var daftarDampak = Object.keys(dampak).map(function (id) {
        var d = dampak[id];
        return { nama_depan: namaDepan(k.orang(id)), undangan: Object.keys(d.u).length, hadir: Object.keys(d.h).length, bergabung: d.b, saya: id === k.saya.id_orang };
      }).filter(function (d) { return d.undangan + d.hadir + d.bergabung > 0; })
        .sort(function (a, b) { return b.bergabung - a.bergabung || b.hadir - a.hadir || b.undangan - a.undangan || (a.nama_depan < b.nama_depan ? -1 : 1); });
      var hasil = { pengundang: urut(hitung).slice(0, 15), sponsor: urut(sp), dampak: daftarDampak };
      if (k.isLT()) {
        hasil.belum_ronde = k.anggota().filter(function (r) { return !hitung[teks(r.id_orang)]; })
          .map(function (r) { return namaDepan(r); }).sort();
      }
      return hasil;
    },

    calonSaya: function (k, b) {
      wajibLT(k);
      var semua = k.isLDC() && b.semua;
      var id = k.saya.id_orang;
      // Undangan terakhir tiap calon: status (Diundang, Terdaftar, Hadir) dan acaranya, untuk dibaca sekali lirik di Interviews.
      var undTerakhir = {};
      k.undanganAktif().forEach(function (u) { var c = teks(u.id_orang_calon); if (!undTerakhir[c] || teks(u.tanggal) >= teks(undTerakhir[c].tanggal)) undTerakhir[c] = u; });
      var evById = {}; k.tab('Events').forEach(function (e) { evById[teks(e.id_event)] = e; });
      function statusU(r) { var u = undTerakhir[teks(r.id_orang)]; return u ? teks(u.status) : ''; }
      function acaraU(r) { var u = undTerakhir[teks(r.id_orang)], e = u ? evById[teks(u.id_event)] : null; return e ? (teks(e.jenis) === 'BOD' ? 'BOD' : teks(e.nama_acara)) + ', ' + isoTanggal(tgl(e.tanggal)) : ''; }
      return {
        calon: k.tab('Master').filter(function (r) { return teks(r.kategori) === 'Calon' && TAHAP_LT.indexOf(teks(r.tahap)) >= 0; }).filter(function (r) { return semua || teks(r.PIC) === id || (!teks(r.PIC) && k.isLDC()); }).map(function (r) {
          var x = kursiById(k, r.id_kursi);
          return { id_orang: teks(r.id_orang), nama: teks(r.nama), bisnis: teks(r.bisnis), id_kursi: x ? x.id_kursi : '', bidang: x ? x.bidang : 'Undecided classification', tahap: teks(r.tahap), whatsapp: teks(r.whatsapp_norm), hari_diam: k.hariDiam(r), pic: namaDepan(k.orang(r.PIC)) || 'None yet', jadwal_cs: tgl(r.jadwal_cs) ? tgl(r.jadwal_cs).toISOString() : '', alasan: teks(r.alasan_tidak_lanjut), status_undangan: statusU(r), acara_undangan: acaraU(r), diajukan_id: teks(r.diajukan_oleh), sponsor_rencana: teks(r.sponsor_rencana), sponsor_nama: namaSponsor(k, r.sponsor_rencana), sponsor_default: teks(r.sponsor_rencana) || teks(r.diajukan_oleh) };
        }).sort(function (a, b) { return b.hari_diam - a.hari_diam; })
      };
    },

    tindakLanjut: function (k, b) {
      wajibLT(k);
      var o = k.orang(b.id_orang);
      if (!o || teks(o.kategori) !== 'Calon') gagal('Prospect not found.');
      var tahap = teks(b.tahap);
      if (TAHAP_LT.indexOf(tahap) < 0) gagal('Unknown stage.');
      if (!k.isLDC() && teks(o.PIC) && teks(o.PIC) !== k.saya.id_orang) gagal('This prospect is handled by ' + namaDepan(k.orang(o.PIC)) + '.');
      var ubah = { tahap: tahap, tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() };
      if (!teks(o.PIC)) ubah.PIC = k.saya.id_orang;
      if (tahap === 'Coffee_Scheduled') {
        var j = tgl(b.jadwal_cs);
        if (!j) gagal('Enter the date and time of the coffee session.');
        ubah.jadwal_cs = j.toISOString();
        lepasSlot(k, o);
        k.tambah('Jadwal_CS', { id_slot: idBaru(k.tab('Jadwal_CS'), 'id_slot', 'S', 4), tanggal: isoTanggal(j), jam: jamWIB(j), PIC: teks(o.PIC) || k.saya.id_orang, tempat: 'Zoom', status: 'Terisi', id_orang: teks(o.id_orang), dipesan_oleh: k.saya.id_orang });
      }
      if (teks(b.id_kursi) && teks(b.id_kursi) !== teks(o.id_kursi)) {
        var kx = kursiById(k, b.id_kursi);
        if (!kx) gagal('Seat not found.');
        if (kx.status === 'terisi') gagal('The ' + kx.bidang + ' seat is already taken by ' + kx.pemilik + '.');
        ubah.id_kursi = kx.id_kursi;
      }
      if (teks(b.catatan)) ubah.catatan = (teks(o.catatan) ? teks(o.catatan) + '\n' : '') + isoTanggal(k.now) + ' ' + k.saya.nama_depan + ': ' + teks(b.catatan);
      if (TAHAP_TUTUP.indexOf(tahap) >= 0 && teks(b.catatan)) ubah.alasan_tidak_lanjut = teks(b.catatan);
      k.ubah('Master', o, ubah);
      k.log('tindakLanjut', namaDepan(o) + ' menjadi ' + tahap);
      return { tahap: tahap };
    },

    regroup: function (k) {
      wajibLT(k);
      var a = k.pengaturan();
      var ronde = k.ronde();
      var lt = k.tab('Akses').filter(function (x) { return (teks(x.peran) === 'LT' || teks(x.peran) === 'LDC') && benar(x.aktif); }).map(function (x) {
        var id = teks(x.id_orang);
        var milik = k.tab('Master').filter(function (r) { return teks(r.diajukan_oleh) === id && teks(r.kategori) === 'Calon'; });
        return {
          nama_depan: namaDepan(k.orang(id)),
          peran: teks(x.peran),
          total: milik.length,
          ronde: milik.filter(function (r) { var t = tgl(r.tanggal_masuk); return t && nomorRonde(t) === ronde; }).length,
          target: a.target_nama_min,
          maks: a.target_nama_maks
        };
      }).sort(function (x, y) { return y.total - x.total; });
      var kosong = 0;
      petaKursi(k).forEach(function (b) { b.kursi.forEach(function (x) { if (x.status === 'kosong') kosong++; }); });
      var founding = k.anggota().filter(function (r) { return teks(r.jenis_anggota) === 'Founding'; }).length;
      var rek = rekomendasiDriver(k);
      var drv = driverAktif(k).map(function (r) {
        var x = kursiById(k, r.id_kursi);
        return { id_orang: teks(r.id_orang), nama: namaTampil(r), tahap: teks(r.tahap), bidang: x ? x.bidang : (teks(r.bisnis) || '') };
      }).sort(function (x, y) { return x.nama < y.nama ? -1 : 1; });
      return {
        founding: { jumlah: founding, target: a.target_founding },
        driver: { jumlah: drv.length, target: a.target_driver, daftar: drv, rekomendasi: rek.filter(function (x) { return x.memenuhi === 3; }), hampir: rek.filter(function (x) { return x.memenuhi === 2; }) },
        lt: lt,
        kursi_tanpa_calon: kosong,
        calon_diam: k.calonAktif().map(function (r) { return { nama: teks(r.nama), pic: namaDepan(k.orang(r.PIC)) || 'None yet', hari: k.hariDiam(r) }; })
          .filter(function (r) { return r.hari >= 7; }).sort(function (x, y) { return y.hari - x.hari; }).slice(0, 10)
      };
    },

    /* ---------- halaman pendaftaran tamu (publik, tanpa kode akses) ---------- */
    infoDaftar: function (k, b) {
      var peng = teks(b.m) ? orangDariKodeAjak(k, b.m) : null;
      return {
        versi: VERSI_KODE,
        chapter: teks(k.pengaturan().nama_chapter) || 'Optima',
        pengundang: peng ? teks(peng.nama) : '',
        acara: acaraBerikut(k).filter(function (e) { return e.di_form && bukaTamu(e); }).map(function (e) {
          return { id_event: e.id_event, tanggal: e.tanggal, jam_mulai: e.jam_mulai, jam_selesai: e.jam_selesai, nama_acara: e.nama_acara, jenis: e.jenis, mode: e.mode, lokasi: e.lokasi, deskripsi: e.deskripsi, pembuka: e.pembuka, judul_topik: e.judul_topik, pembicara: e.pembicara, biaya: e.biaya, tautan_lokasi: e.tautan_lokasi, poster: e.poster, perlu_bayar: e.perlu_bayar };
        })
      };
    },

    /* Tautan umum (tanpa kode): tamu mengetik nama pengundang. Hanya nama dan kode ajak, maksimal 5 hasil, minimal 3 huruf. */
    cariPengundang: function (k, b) {
      var q = teks(b.q).toLowerCase().replace(/\s+/g, ' ');
      if (q.length < 3) return { hasil: [] };
      batasi(k, 'cari_semua', 600, 3600);
      var hasil = k.tab('Master').filter(function (r) {
        return (teks(r.tahap) === 'Anggota' || timPendiri(r)) && teks(r.nama).toLowerCase().indexOf(q) >= 0;
      }).slice(0, 5).map(function (r) { return { nama: teks(r.nama), kode: pastikanKodeAjak(k, r) }; });
      return { hasil: hasil };
    },

    daftarTamu: function (k, b) {
      if (teks(b.situs)) return { terdaftar: true };   // jebakan untuk bot: pura-pura berhasil, tidak menulis apa pun
      var nama = teks(b.nama).replace(/\s+/g, ' ');
      if (nama.length < 2) gagal('Mohon isi nama lengkap.');
      if (nama.length > 80) gagal('Nama terlalu panjang.');
      var wa = normWa(b.whatsapp);
      if (wa.length < 10 || wa.length > 15) gagal('Mohon isi nomor WhatsApp yang benar, misalnya 0812 3456 7890.');
      var email = teks(b.email);
      if (!email) gagal('Mohon isi alamat email.');
      if (email.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) gagal('Alamat email tampaknya belum benar.');
      if (!teks(b.perusahaan)) gagal('Mohon isi nama bisnis atau perusahaan.');
      if (!teks(b.usaha)) gagal('Mohon isi bidang usaha.');
      batasi(k, 'daftar_wa_' + wa, 5, 3600);
      batasi(k, 'daftar_semua', 400, 3600);
      var peng = teks(b.m) ? orangDariKodeAjak(k, b.m) : null;
      if (peng) batasi(k, 'daftar_ajak_' + teks(peng.id_orang), 80, 3600);
      var ev = acaraBerikut(k).filter(function (e) { return e.id_event === teks(b.id_event) && e.di_form && bukaTamu(e); })[0];
      if (!ev) gagal('Acara ini belum atau sudah tidak dibuka untuk pendaftaran. Silakan pilih acara lain.');
      var o = k.tab('Master').filter(function (r) { return teks(r.whatsapp_norm) === wa; })[0];
      if (o && (teks(o.tahap) === 'Anggota' || timPendiri(o))) gagal('Nomor ini sudah terdaftar sebagai anggota atau tim kami. Silakan hubungi pengundang Anda.');
      var norma = function (t) { return teks(t).toLowerCase().replace(/\s+/g, ' '); };
      if (!o && peng) {
        // Nama yang sama persis dengan yang didaftarkan pengundang ini: orang yang sama, jangan dibuat ganda.
        o = k.tab('Master').filter(function (r) {
          return teks(r.kategori) === 'Calon' && teks(r.tahap) !== 'Anggota' && teks(r.diajukan_oleh) === teks(peng.id_orang) && norma(r.nama) === norma(nama);
        })[0] || null;
      }
      var usaha = teks(b.usaha).slice(0, 80), perusahaan = teks(b.perusahaan).slice(0, 80), kota = teks(b.kota).slice(0, 40);
      if (!o) {
        o = {
          id_orang: idBaru(k.tab('Master'), 'id_orang', 'P', 4), nama: nama, nama_depan: nama.split(' ')[0], whatsapp_norm: wa, email: email, perusahaan: perusahaan, bisnis: usaha,
          id_kursi: '', kota: kota, sumber: 'daftar', kategori: 'Calon', tahap: 'Invited', jenis_anggota: '', tanggal_bergabung: '', id_sponsor: '',
          PIC: peng && timPendiri(peng) ? teks(peng.id_orang) : '', diajukan_oleh: peng ? teks(peng.id_orang) : '',
          tanggal_masuk: k.now.toISOString(), tanggal_sentuh: k.now.toISOString(), alasan_tidak_lanjut: '', catatan: '', terakhir_diubah: k.now.toISOString(), jadwal_cs: ''
        };
        k.tambah('Master', o);
        k._idx = null;
      } else {
        var isi = { tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() };
        if (!teks(o.whatsapp_norm)) isi.whatsapp_norm = wa;
        if (!teks(o.email) && email) isi.email = email;
        if (!teks(o.perusahaan) && perusahaan) isi.perusahaan = perusahaan;
        if (!teks(o.bisnis) && usaha) isi.bisnis = usaha;
        if (!teks(o.kota) && kota) isi.kota = kota;
        if (teks(o.tahap) === 'Listed') isi.tahap = 'Invited';
        k.ubah('Master', o, isi);
      }
      var milik = k.undanganAktif().filter(function (u) { return teks(u.id_orang_calon) === teks(o.id_orang); });
      var u = milik.filter(function (x) { return teks(x.id_event) === ev.id_event; })[0];
      if (!u) u = milik.filter(function (x) { return teks(x.status) === 'Diundang'; }).pop();   // diundang ke acara lain: ikut pilihan tamu
      if (u) {
        var ubah = {};
        if (teks(u.id_event) !== ev.id_event) ubah.id_event = ev.id_event;
        if (teks(u.status) === 'Diundang') ubah.status = 'Terdaftar';
        if (!teks(u.id_pengundang) && peng) ubah.id_pengundang = teks(peng.id_orang);
        if (Object.keys(ubah).length) k.ubah('Undangan', u, ubah);
      } else {
        u = { id_undangan: idBaru(k.tab('Undangan'), 'id_undangan', 'U', 4), tanggal: k.now.toISOString(), id_pengundang: peng ? teks(peng.id_orang) : '', id_orang_calon: teks(o.id_orang), id_event: ev.id_event, status: 'Terdaftar', sumber: 'daftar' };
        if (ev.perlu_bayar) u.kode_bayar = kodeBayarBaru();
        k.tambah('Undangan', u);
      }
      if (ev.perlu_bayar && !teks(u.kode_bayar)) k.ubah('Undangan', u, { kode_bayar: kodeBayarBaru() });
      k.log('daftarTamu', namaDepan(o) + ' ke ' + ev.nama_acara + ' ' + ev.tanggal + (peng ? ', diajak ' + namaDepan(peng) : ', tanpa pengundang'));
      return { terdaftar: true, nama: nama, bayar: ev.perlu_bayar ? dataBayar(k, u, ev) : null, pengundang: peng ? teks(peng.nama) : '', acara: { tanggal: ev.tanggal, jam_mulai: ev.jam_mulai, jam_selesai: ev.jam_selesai, nama_acara: ev.nama_acara, jenis: ev.jenis, mode: ev.mode, lokasi: ev.lokasi } };
    },

    /* ---------- pembayaran acara onsite (publik, lewat kode bayar pribadi tamu) ---------- */
    infoBayar: function (k, b) {
      var x = undanganDariKodeBayar(k, b.b), ev = x.ev;
      return { nama: namaDepan(k.orang(x.u.id_orang_calon)), bayar: dataBayar(k, x.u, ev),
        acara: { id_event: teks(ev.id_event), tanggal: isoTanggal(tgl(ev.tanggal)), jam_mulai: jamEv(ev.jam_mulai), jam_selesai: jamEv(ev.jam_selesai), nama_acara: teks(ev.nama_acara), jenis: teks(ev.jenis), mode: teks(ev.mode), lokasi: teks(ev.lokasi), pembicara: teks(ev.pembicara), poster: teks(ev.poster), judul_topik: teks(ev.judul_topik), biaya: teks(ev.biaya) } };
    },
    unggahBukti: function (k, b) {
      var x = undanganDariKodeBayar(k, b.b), isi = teks(b.data);
      if (teks(x.u.bayar_status) === 'Lunas') gagal('Pembayaran ini sudah dikonfirmasi. Tidak perlu mengunggah lagi.');
      if (isi.length > 7000000) gagal('Berkas terlalu besar. Maksimal 5 MB.');
      var mime = jenisBukti(isi);
      if (!mime || !/^[A-Za-z0-9+\/]+={0,2}$/.test(isi)) gagal('Mohon unggah foto (JPG, PNG) atau PDF.');
      batasi(k, 'bukti_' + teks(x.u.kode_bayar), 6, 3600);
      batasi(k, 'bukti_semua', 150, 3600);
      var o = k.orang(x.u.id_orang_calon);
      var url = k.db.simpanBukti(teks(x.ev.id_event) + ' ' + teks(x.u.id_undangan) + ' ' + (o ? teks(o.nama).replace(/[^\w .-]/g, '') : '') + '.' + { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' }[mime], mime, isi);
      k.ubah('Undangan', x.u, { bukti_bayar: url, bayar_status: 'Menunggu', bayar_waktu: k.now.toISOString(), bayar_oleh: '' });
      k.log('unggahBukti', namaDepan(o) + ' untuk ' + teks(x.ev.id_event));
      return { status: 'Menunggu' };
    },
    /* LT dan LDC melihat bukti di dalam app. Berkasnya tetap privat di Drive pemilik app. */
    lihatBukti: function (k, b) {
      wajibLT(k);
      var u = undanganTamu(k, b);
      if (!teks(u.bukti_bayar)) gagal('No payment proof yet.');
      return k.db.bacaBukti(teks(u.bukti_bayar));
    },
    tandaiBayar: function (k, b) {
      wajibLT(k);
      var u = undanganTamu(k, b), st = teks(b.status);
      if (['', 'Lunas', 'Ditolak'].indexOf(st) < 0) gagal('Unknown status.');
      if (!st && teks(u.bukti_bayar)) st = 'Menunggu';
      k.ubah('Undangan', u, { bayar_status: st, bayar_oleh: st === 'Lunas' || st === 'Ditolak' ? k.saya.id_orang : '' });
      k.log('tandaiBayar', namaDepan(k.orang(u.id_orang_calon)) + ' di ' + teks(u.id_event) + ': ' + (st || 'belum bayar'));
      return { status: st };
    },

    /* Pemilik nama (yang mendaftarkannya) atau LT memperbaiki nama, nomor WhatsApp, dan jenis usaha calon. */
    ubahCalonSaya: function (k, b) {
      var o = k.orang(b.id_orang);
      if (!o || teks(o.kategori) !== 'Calon' || teks(o.tahap) === 'Anggota') gagal('Prospect not found.');
      if (!k.isLT() && teks(o.diajukan_oleh) !== k.saya.id_orang) gagal('Members can only edit names they added themselves.');
      var ubah = {};
      if (b.nama !== undefined) {
        var nama = teks(b.nama).replace(/\s+/g, ' ');
        if (nama.length < 2) gagal('Name is required.');
        if (nama.length > 80) gagal('The name is too long.');
        ubah.nama = nama; ubah.nama_depan = nama.split(' ')[0];
      }
      if (b.bisnis !== undefined) { ubah.bisnis = teks(b.bisnis).slice(0, 80); }
      if (b.whatsapp !== undefined) {
        var wa = normWa(b.whatsapp);
        if (wa && wa.length < 10) gagal('WhatsApp number is too short.');
        var kembar = wa && k.tab('Master').filter(function (r) { return teks(r.whatsapp_norm) === wa && teks(r.id_orang) !== teks(o.id_orang); })[0];
        if (kembar) gagal('This number is already used by ' + namaDepan(kembar) + ' on the chapter list.');
        ubah.whatsapp_norm = wa;
      }
      if (b.sponsor_rencana !== undefined) {
        var baru = sponsorRencana(k, b.sponsor_rencana);
        if (baru !== teks(o.sponsor_rencana)) ubah.sponsor_rencana = baru;
      }
      if (!Object.keys(ubah).length) gagal('Nothing to change.');
      ubah.terakhir_diubah = k.now.toISOString();
      k.ubah('Master', o, ubah);
      k.log('ubahCalonSaya', teks(o.id_orang) + ': ' + Object.keys(ubah).join(', '));
      return { nama: teks(o.nama), whatsapp: teks(o.whatsapp_norm), bisnis: teks(o.bisnis), sponsor_rencana: teks(o.sponsor_rencana) };
    },

    /* Pengundang (atau LT) membatalkan undangan atau menggantinya ke acara lain, selama tamu belum mendaftar. */
    ubahUndangan: function (k, b) {
      var o = k.orang(b.id_orang);
      if (!o) gagal('Prospect not found.');
      var daftar = k.undanganAktif().filter(function (u) { return teks(u.id_orang_calon) === teks(o.id_orang) && (k.isLT() || teks(u.id_pengundang) === k.saya.id_orang); });
      var u = daftar.filter(function (x) { return teks(x.status) === 'Diundang'; }).pop();
      if (!u) gagal(daftar.length ? 'This guest already registered. Ask the launch team to change it.' : 'There is no invitation to change.');
      var aksi = teks(b.aksi);
      if (aksi === 'batal') {
        k.ubah('Undangan', u, { status: 'Batal' });
        var sisa = k.undanganAktif().filter(function (x) { return teks(x.id_orang_calon) === teks(o.id_orang); });
        if (!sisa.length && teks(o.tahap) === 'Invited') k.ubah('Master', o, { tahap: 'Listed', terakhir_diubah: k.now.toISOString() });
        k.log('ubahUndangan', namaDepan(o) + ' batal');
        return { status: 'Batal' };
      }
      if (aksi === 'ganti') {
        var e = acaraBerikut(k).filter(function (x) { return x.id_event === teks(b.id_event); })[0];
        if (!e) gagal('Event not found or already past.');
        if (daftar.some(function (x) { return x !== u && teks(x.id_event) === e.id_event; })) gagal(namaDepan(o) + ' is already invited to that event.');
        k.ubah('Undangan', u, { id_event: e.id_event });
        k.log('ubahUndangan', namaDepan(o) + ' dipindah ke ' + e.nama_acara + ' ' + e.tanggal);
        return { id_event: e.id_event };
      }
      gagal('Unknown action.');
    },

    /* LT mencatat tamu yang hadir tanpa mendaftar lebih dulu, atau yang hadir di acara lain dari yang diundang. */
    tambahTamuHadir: function (k, b) {
      wajibLT(k);
      var idEv = teks(b.id_event);
      var ev = k.tab('Events').filter(function (e) { return teks(e.id_event) === idEv && teks(e.status) !== 'Batal'; })[0];
      if (!ev) gagal('Event not found.');
      var wa = normWa(b.whatsapp);
      var o = wa ? k.tab('Master').filter(function (r) { return teks(r.whatsapp_norm) === wa; })[0] : null;
      if (o && (teks(o.tahap) === 'Anggota' || timPendiri(o))) gagal(namaDepan(o) + ' is already on the list as a member or launch team. Use the normal check-in list.');
      var peng = teks(b.id_pengundang);
      if (peng && peng !== 'Walk-in' && !k.orang(peng)) gagal('Choose the inviter from the list.');
      if (!o) {
        var nama = teks(b.nama).replace(/\s+/g, ' ');
        if (nama.length < 2) gagal('Name is required.');
        if (wa && wa.length < 10) gagal('WhatsApp number is too short.');
        o = {
          id_orang: idBaru(k.tab('Master'), 'id_orang', 'P', 4), nama: nama, nama_depan: nama.split(' ')[0], whatsapp_norm: wa, email: '', perusahaan: '', bisnis: teks(b.bisnis).slice(0, 80),
          id_kursi: '', kota: '', sumber: 'walk-in', kategori: 'Calon', tahap: 'Attended', jenis_anggota: '', tanggal_bergabung: '', id_sponsor: '',
          PIC: k.saya.id_orang, diajukan_oleh: peng && peng !== 'Walk-in' ? peng : '', tanggal_masuk: k.now.toISOString(), tanggal_sentuh: k.now.toISOString(), alasan_tidak_lanjut: '', catatan: '',
          terakhir_diubah: k.now.toISOString(), jadwal_cs: ''
        };
        k.tambah('Master', o);
        k._idx = null;
      }
      var u = k.undanganAktif().filter(function (x) { return teks(x.id_orang_calon) === teks(o.id_orang) && teks(x.id_event) === idEv; })[0];
      if (!u) {
        u = { id_undangan: idBaru(k.tab('Undangan'), 'id_undangan', 'U', 4), tanggal: k.now.toISOString(), id_pengundang: peng || 'Walk-in', id_orang_calon: teks(o.id_orang), id_event: idEv, status: 'Hadir', sumber: 'app' };
        k.tambah('Undangan', u);
      } else if (teks(u.status) !== 'Hadir') k.ubah('Undangan', u, { status: 'Hadir' });
      var ada = k.tab('Hadir').filter(function (h) { return teks(h.id_event) === idEv && teks(h.id_orang) === teks(o.id_orang); })[0];
      if (!ada) k.tambah('Hadir', { id_hadir: idBaru(k.tab('Hadir'), 'id_hadir', 'H', 5), id_event: idEv, id_orang: teks(o.id_orang), peran: 'Visitor', waktu_checkin: k.now.toISOString(), dicatat_oleh: k.saya.id_orang });
      if (['Listed', 'Invited'].indexOf(teks(o.tahap)) >= 0) k.ubah('Master', o, { tahap: 'Attended', tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() });
      k.log('tambahTamuHadir', namaDepan(o) + ' di ' + idEv);
      return { id_orang: teks(o.id_orang), nama: teks(o.nama) };
    },

    /* LT mencatat bahwa pesan konfirmasi sudah dikirim, supaya LT lain tidak mengirim dua kali. */
    catatKonfirmasi: function (k, b) {
      wajibLT(k);
      var idEv = teks(b.id_event), idO = teks(b.id_orang);
      var ev = k.tab('Events').filter(function (e) { return teks(e.id_event) === idEv; })[0];
      var u = k.undanganAktif().filter(function (x) { return teks(x.id_orang_calon) === idO && teks(x.id_event) === idEv; })[0];
      if (!ev || !u) gagal('Registration not found.');
      k.ubah('Undangan', u, { konfirmasi_oleh: k.saya.id_orang, konfirmasi_waktu: k.now.toISOString(), konfirmasi_acara: isoTanggal(tgl(ev.tanggal)) + ' ' + jamEv(ev.jam_mulai) });
      return { oleh: k.saya.nama_depan, waktu: k.now.toISOString() };
    },

    daftarHadir: function (k, b) {
      wajibLT(k);
      var idEv = teks(b.id_event);
      var ev = k.tab('Events').filter(function (e) { return teks(e.id_event) === idEv; })[0];
      if (!ev) gagal('Event not found.');
      var hadir = {};
      k.tab('Hadir').forEach(function (h) { if (teks(h.id_event) === idEv) hadir[teks(h.id_orang)] = true; });
      var orang = [];
      var sudah = {};
      k.undanganAktif().forEach(function (u) {
        if (teks(u.id_event) !== idEv) return;
        var o = k.orang(u.id_orang_calon);
        if (!o || sudah[o.id_orang]) return;
        sudah[o.id_orang] = true;
        var peng = teks(u.id_pengundang) ? k.orang(u.id_pengundang) : null;
        orang.push({ id_orang: teks(o.id_orang), nama: teks(o.nama), peran: 'Visitor', pengundang: namaDepan(peng), pengundang_lengkap: peng ? teks(peng.nama) : '', whatsapp: teks(o.whatsapp_norm), status: teks(u.status), hadir: !!hadir[teks(o.id_orang)],
          bayar: perluBayar(ev) ? { status: teks(u.bayar_status), bukti: !!teks(u.bukti_bayar), waktu: teks(u.bayar_waktu), oleh: teks(u.bayar_oleh) ? namaDepan(k.orang(teks(u.bayar_oleh))) : '', kode: teks(u.kode_bayar) } : null,
          konfirmasi: teks(u.konfirmasi_waktu) ? { oleh: namaDepan(k.orang(teks(u.konfirmasi_oleh))), waktu: teks(u.konfirmasi_waktu), lama: teks(u.konfirmasi_acara) !== (isoTanggal(tgl(ev.tanggal)) + ' ' + jamEv(ev.jam_mulai)) } : null });
      });
      k.tab('Master').forEach(function (r) {
        var kat = teks(r.kategori);
        if (sudah[r.id_orang]) return;
        if (teks(r.tahap) === 'Anggota' || kat === 'LT' || kat === 'LDC') {
          orang.push({ id_orang: teks(r.id_orang), nama: namaTampil(r), peran: kat === 'LDC' ? 'LDC' : kat === 'LT' ? 'LT' : 'Anggota', pengundang: '', hadir: !!hadir[teks(r.id_orang)] });
        }
      });
      return { acara: { biaya: teks(ev.biaya), perlu_bayar: perluBayar(ev), rekening: perluBayar(ev) ? rekening(k) : null, id_event: idEv, nama_acara: teks(ev.nama_acara), jenis: teks(ev.jenis), mode: teks(ev.mode), lokasi: teks(ev.lokasi), tautan_lokasi: teks(ev.tautan_lokasi), jam_mulai: jamEv(ev.jam_mulai), jam_selesai: jamEv(ev.jam_selesai), tanggal: tgl(ev.tanggal) ? isoTanggal(tgl(ev.tanggal)) : '' }, orang: orang };
    },

    checkin: function (k, b) {
      wajibLT(k);
      var idEv = teks(b.id_event), idO = teks(b.id_orang);
      var o = k.orang(idO);
      if (!o) gagal('Person not found.');
      var ada = k.tab('Hadir').filter(function (h) { return teks(h.id_event) === idEv && teks(h.id_orang) === idO; })[0];
      var und = k.undanganAktif().filter(function (u) { return teks(u.id_event) === idEv && teks(u.id_orang_calon) === idO; });
      if (b.hadir && !ada) {
        var kat = teks(o.kategori);
        var peran = (kat === 'LT' || kat === 'LDC') ? 'LT' : (teks(o.tahap) === 'Anggota' ? 'Anggota' : 'Visitor');
        k.tambah('Hadir', { id_hadir: idBaru(k.tab('Hadir'), 'id_hadir', 'H', 5), id_event: idEv, id_orang: idO, peran: peran, waktu_checkin: k.now.toISOString(), dicatat_oleh: k.saya.id_orang });
        und.forEach(function (u) { k.ubah('Undangan', u, { status: 'Hadir' }); });
        if (peran === 'Visitor' && ['Listed', 'Invited'].indexOf(teks(o.tahap)) >= 0) k.ubah('Master', o, { tahap: 'Attended', tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() });
      } else if (!b.hadir && ada) {
        k.hapus('Hadir', ada);
        und.forEach(function (u) { k.ubah('Undangan', u, { status: 'Diundang' }); });
        if (teks(o.tahap) === 'Attended') k.ubah('Master', o, { tahap: 'Invited', terakhir_diubah: k.now.toISOString() });
      }
      k.log('checkin', namaDepan(o) + (b.hadir ? ' hadir' : ' batal hadir') + ' di ' + idEv);
      return { hadir: !!b.hadir };
    },

    anggota: function (k) {
      wajibLT(k);
      var urutNama = function (a, b) { return a.nama < b.nama ? -1 : 1; };
      return {
        anggota: k.anggota().map(function (r) { return { id_orang: teks(r.id_orang), nama: namaTampil(r) }; }).sort(urutNama),
        pendiri: k.tab('Master').filter(function (r) { return timPendiri(r) && teks(r.nama); }).map(function (r) { return { id_orang: teks(r.id_orang), nama: namaTampil(r), peran: teks(r.kategori) }; }).sort(urutNama),
        // calon yang masih aktif, untuk tombol + seat di halaman Seats
        calon: k.tab('Master').filter(function (r) { return teks(r.kategori) === 'Calon' && teks(r.tahap) !== 'Anggota' && TAHAP_TUTUP.indexOf(teks(r.tahap)) < 0 && teks(r.nama); }).map(function (r) { return { id_orang: teks(r.id_orang), nama: namaTampil(r), bisnis: teks(r.bisnis) }; }).sort(urutNama)
      };
    },

    jadikanAnggota: function (k, b) {
      wajibLT(k);
      var o = k.orang(b.id_orang);
      if (!o) gagal('Person not found.');
      if (teks(o.tahap) === 'Anggota') gagal(namaDepan(o) + ' is already a member.');
      if (timPendiri(o)) gagal('Launch team members are founders, not chapter members.');
      var sp = cekSponsor(k, teks(b.id_sponsor) || teks(o.sponsor_rencana));
      var x;
      if (b.kursi_baru) x = buatKursi(k, b.kursi_baru);
      else {
        x = kursiById(k, b.id_kursi || o.id_kursi);
        if (!x) gagal('Choose the classification seat.');
        if (x.status === 'terisi') gagal('The ' + x.bidang + ' seat is already taken by ' + x.pemilik + '.');
      }
      var h = resmikanAnggota(k, o, x, sp);
      k.log('jadikanAnggota', namaDepan(o) + ' di kursi ' + x.bidang + ', sponsor ' + sp);
      return { jenis_anggota: h.jenis_anggota, kursi: x.bidang, akses: { kode: teks(h.akses.kode_akses), aktif: benar(h.akses.aktif) }, whatsapp: teks(o.whatsapp_norm) };
    },

    /* Papan tim untuk semua peran: ronde ini, riwayat juara tiap ronde, dan total sejak tim dimulai. */
    timPapan: function (k) {
      var a = k.pengaturan();
      if (!a.tim_mulai) return { aktif: false };
      var h = hitungTim(k);
      var sekarang = h.ronde[h.ronde.length - 1];
      var selesai = h.ronde.slice(0, -1);
      var total = {};
      h.ronde.forEach(function (r) {
        r.tim.forEach(function (x) {
          var t = total[x.tim] || (total[x.tim] = { tim: x.tim, nama: x.nama, anggota: 0, tamu: 0, gabung: 0, hadir: 0, jatah: 0, menang: 0 });
          t.anggota = x.anggota; t.tamu += x.tamu; t.gabung += x.gabung; t.hadir += x.hadir; t.jatah += x.jatah;
        });
      });
      selesai.forEach(function (r) { if (r.juara && total[r.juara]) total[r.juara].menang++; });
      var daftarTotal = Object.keys(total).map(Number).sort(function (x, y) { return x - y; }).map(function (t) {
        var x = total[t], m = x.anggota || 1;
        x.tamu_per = x.tamu / m; x.gabung_per = x.gabung / m; x.persen = x.jatah ? Math.round(100 * x.hadir / x.jatah) : 0;
        x.unggul = [];
        return x;
      });
      [['tamu', 'tamu_per'], ['gabung', 'gabung_per'], ['hadir', 'persen']].forEach(function (u) {
        var maks = Math.max.apply(null, daftarTotal.map(function (x) { return x[u[1]]; }).concat([0]));
        if (maks > 0) daftarTotal.forEach(function (x) { if (x[u[1]] === maks) x.unggul.push(u[0]); });
      });
      daftarTotal.sort(function (x, y) { return y.menang - x.menang || y.tamu_per - x.tamu_per || y.persen - x.persen || x.tim - y.tim; });
      var urutRonde = sekarang.tim.slice().sort(function (x, y) { return y.skor - x.skor || y.tamu_per - x.tamu_per || y.persen - x.persen || x.tim - y.tim; });
      var me = k.orang(k.saya.id_orang), timSaya = me && teks(me.tahap) === 'Anggota' && !timPendiri(me) ? Number(me.tim) || 0 : 0;
      var peringkat = 0;
      urutRonde.forEach(function (x, i) { if (x.tim === timSaya) peringkat = i + 1; });
      return {
        aktif: true, mulai: a.tim_mulai, tim_maks: a.tim_maks,
        saya: timSaya ? { tim: timSaya, nama: labelTim(timSaya), peringkat: peringkat, dari: urutRonde.length } : null,
        ronde: { mulai: sekarang.mulai, selesai: sekarang.selesai, tim: urutRonde },
        riwayat: selesai.slice().reverse().slice(0, 12).map(function (r) { return { mulai: r.mulai, juara: r.juara, nama: r.juara ? labelTim(r.juara) : '' }; }),
        total: daftarTotal
      };
    },

    /* LDC: anggota per tim, untuk mengatur dan menukar. */
    timDaftar: function (k) {
      wajibLDC(k);
      var a = k.pengaturan();
      var u = timDipakai(k);
      var tim = [];
      for (var i = 1; i <= u.jumlah; i++) tim.push({ tim: i, nama: labelTim(i), anggota: [] });
      var belum = [];
      urutBergabung(k).forEach(function (r) {
        var t = Number(r.tim) || 0, x = kursiById(k, r.id_kursi);
        var baris = { id_orang: teks(r.id_orang), nama: namaTampil(r), bidang: x ? x.bidang : '' };
        if (t && tim[t - 1]) tim[t - 1].anggota.push(baris); else belum.push(baris);
      });
      return { aktif: !!a.tim_mulai, mulai: a.tim_mulai, tim_maks: a.tim_maks, jumlah_anggota: k.anggota().length, tim: tim, belum: belum };
    },

    /* LDC: memulai atau menyeimbangkan ulang semua tim, atau memindahkan satu anggota. */
    timAtur: function (k, b) {
      wajibLDC(k);
      var a = k.pengaturan();
      var tindakan = teks(b.tindakan);
      if (tindakan === 'seimbangkan') {
        var daftar = urutBergabung(k);
        if (!daftar.length) gagal('There are no members yet. Teams are formed from members who have joined.');
        var n = Math.max(3, Math.ceil(daftar.length / a.tim_maks));
        daftar.forEach(function (r, i) { k.ubah('Master', r, { tim: (i % n) + 1 }); });
        if (!a.tim_mulai) {
          var baris = k.tab('Pengaturan').filter(function (r) { return teks(r.kunci) === 'tim_mulai'; })[0];
          var hari = isoTanggal(k.now);
          if (baris) k.ubah('Pengaturan', baris, { nilai: hari }); else k.tambah('Pengaturan', { kunci: 'tim_mulai', nilai: hari });
          k._atur = null;
        }
        k.log('timAtur', 'seimbangkan ' + daftar.length + ' anggota ke ' + n + ' tim');
        return { jumlah_tim: n, jumlah_anggota: daftar.length };
      }
      if (tindakan === 'pindah') {
        if (!a.tim_mulai) gagal('Start the teams first.');
        var o = k.orang(b.id_orang);
        if (!o || teks(o.tahap) !== 'Anggota' || timPendiri(o)) gagal('Only chapter members join a team.');
        var t = parseInt(b.tim, 10), u = timDipakai(k);
        if (!(t >= 1 && t <= u.jumlah + 1)) gagal('Choose one of the existing teams, or the next new team.');
        k.ubah('Master', o, { tim: t, terakhir_diubah: k.now.toISOString() });
        k.log('timAtur', namaDepan(o) + ' pindah ke ' + labelTim(t));
        return { tim: t };
      }
      gagal('Unknown action.');
    },

    /* LDC mengubah nama seat, memindahkannya ke baris lain, atau mematikannya (hanya bila kosong dan tanpa calon). */
    ubahKursi: function (k, b) {
      wajibLDC(k);
      var r = k.tab('Klasifikasi').filter(function (x) { return teks(x.id_kursi) === teks(b.id_kursi); })[0];
      if (!r) gagal('Seat not found.');
      var aktifBaris = k.tab('Klasifikasi').filter(function (x) { return benar(x.aktif) || teks(x.aktif) === ''; });
      var ubah = {};
      if (b.matikan === true || b.matikan === 'true') {
        var x = kursiById(k, r.id_kursi);
        if (x && x.status === 'terisi') gagal('The ' + x.bidang + ' seat belongs to ' + x.pemilik + '. A seat with a member cannot be removed.');
        if (x && x.jumlah_calon) gagal('The ' + x.bidang + ' seat still has ' + x.jumlah_calon + ' prospect' + (x.jumlah_calon > 1 ? 's' : '') + '. Move them first.');
        k.ubah('Klasifikasi', r, { aktif: 'FALSE' });
        k.log('ubahKursi', teks(r.bidang) + ' dihapus');
        return { dihapus: true };
      }
      if (b.bidang !== undefined) {
        var bidang = teks(b.bidang);
        if (bidang.length < 3 || bidang.length > 60) gagal('The classification name must be 3 to 60 characters.');
        if (aktifBaris.some(function (x) { return x !== r && sama(x.bidang, bidang); })) gagal('That classification is already on another seat.');
        ubah.bidang = bidang;
      }
      if (b.singkat !== undefined) {
        var singkat = teks(b.singkat);
        if (singkat.length > 16) gagal('The short name is too long (16 characters at most).');
        ubah.singkat = singkat || (ubah.bidang || teks(r.bidang));
      }
      if (b.baris !== undefined && Number(b.baris) !== Number(r.baris)) {
        var contoh = aktifBaris.filter(function (x) { return Number(x.baris) === Number(b.baris) && x !== r; })[0];
        if (!contoh) gagal('Choose a row (contact sphere) from the list.');
        ubah.baris = Number(b.baris);
        ubah.sphere = teks(contoh.sphere);
      }
      if (!Object.keys(ubah).length) return { id_kursi: teks(r.id_kursi) };
      k.ubah('Klasifikasi', r, ubah);
      k.log('ubahKursi', teks(r.id_kursi) + ': ' + Object.keys(ubah).join(', '));
      return { id_kursi: teks(r.id_kursi) };
    },

    /* Seat baru dari halaman Seats, untuk member atau calon yang masih aktif. Orangnya pindah ke seat baru, seat lamanya kosong kembali. */
    tambahKursi: function (k, b) {
      wajibLT(k);
      var o = k.orang(b.id_orang);
      var anggota = o && teks(o.tahap) === 'Anggota' && !timPendiri(o);
      var calon = o && teks(o.kategori) === 'Calon' && !anggota && TAHAP_TUTUP.indexOf(teks(o.tahap)) < 0;
      if (!anggota && !calon) gagal('A new seat can only be added for a member or for a prospect who is still active.');
      var x = buatKursi(k, b.kursi_baru);
      var lama = kursiById(k, o.id_kursi);
      k.ubah('Master', o, { id_kursi: x.id_kursi, terakhir_diubah: k.now.toISOString() });
      k.log('tambahKursi', namaDepan(o) + ' pindah ke ' + x.bidang + (lama ? ', seat lama ' + lama.bidang + ' kosong' : ''));
      return { kursi: x.bidang, seat_lama: lama ? lama.bidang : '' };
    },

    /* ---------- pendaftar Form yang perlu diputuskan LT ---------- */
    perluCek: function (k) {
      wajibLT(k);
      var acara = {};
      k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
      function infoAcara(id) {
        var e = acara[teks(id)];
        if (!e) return null;
        return { id_event: teks(e.id_event), nama_acara: teks(e.nama_acara), jenis: teks(e.jenis), tanggal: isoTanggal(tgl(e.tanggal)), jam_mulai: jamEv(e.jam_mulai) };
      }
      var cek = pendaftarPerluCek(k).map(function (r) {
        var c = k.orang(teks(r.id_kandidat));
        var x = c ? kursiById(k, c.id_kursi) : null;
        var t = tgl(r.timestamp);
        return {
          id_response: teks(r.id_response), nama: teks(r.nama), whatsapp: teks(r.whatsapp), bisnis: teks(r.bisnis), perusahaan: teks(r.perusahaan),
          acara: infoAcara(r.id_event), pengundang: namaDepan(k.orang(teks(r.id_pengundang))), waktu: t ? t.toISOString() : '',
          kandidat: c ? { id_orang: teks(c.id_orang), nama: teks(c.nama), bidang: x ? x.bidang : (teks(c.bisnis) || ''), tahap: teks(c.tahap), punya_wa: !!teks(c.whatsapp_norm) } : null
        };
      });
      var tanpa = pendaftarTanpaPengundang(k).map(function (u) {
        var o = k.orang(teks(u.id_orang_calon)) || {};
        var x = kursiById(k, o.id_kursi);
        var t = tgl(u.tanggal);
        // Saran: pengundang dari undangan lain milik orang yang sama (yang paling baru), bila ada.
        var lain = k.undanganAktif().filter(function (v) { return teks(v.id_orang_calon) === teks(o.id_orang) && teks(v.id_undangan) !== teks(u.id_undangan) && teks(v.id_pengundang) && teks(v.id_pengundang) !== 'Walk-in' && k.orang(teks(v.id_pengundang)); })
          .sort(function (a, b) { return (tgl(b.tanggal) ? tgl(b.tanggal).getTime() : 0) - (tgl(a.tanggal) ? tgl(a.tanggal).getTime() : 0); })[0];
        return { id_undangan: teks(u.id_undangan), id_orang: teks(o.id_orang), nama: teks(o.nama), bidang: x ? x.bidang : (teks(o.bisnis) || ''), acara: infoAcara(u.id_event), waktu: t ? t.toISOString() : '', saran: lain ? { id_orang: teks(lain.id_pengundang), nama: namaTampil(k.orang(teks(lain.id_pengundang))), alasan: 'invitation' }
            : (k.orang(teks(o.diajukan_oleh)) ? { id_orang: teks(o.diajukan_oleh), nama: namaTampil(k.orang(teks(o.diajukan_oleh))), alasan: 'list' } : null) };
      });
      return { perlu_cek: cek, tanpa_pengundang: tanpa, jumlah: cek.length + tanpa.length };
    },

    selesaikanCek: function (k, b) {
      wajibLT(k);
      var r = pendaftarPerluCek(k).filter(function (x) { return teks(x.id_response) === teks(b.id_response); })[0];
      if (!r) gagal('This sign-up was already handled or does not exist.');
      var keputusan = teks(b.keputusan);
      if (keputusan !== 'sama' && keputusan !== 'beda') gagal('Choose Same person or Different person.');
      var wa = normWa(r.whatsapp);
      if (wa.length < 10) gagal('This sign-up has no valid WhatsApp number. Fix it in the sheet first.');
      var nama = teks(r.nama);
      if (nama.length < 2) gagal('This sign-up has no name. Fix it in the sheet first.');
      var idEv = teks(r.id_event);
      if (!k.tab('Events').some(function (e) { return teks(e.id_event) === idEv; })) gagal('The event chosen in the form was not found. Fix it in the sheet first.');
      var idPeng = teks(r.id_pengundang);
      var adaNomor = k.tab('Master').filter(function (x) { return teks(x.whatsapp_norm) === wa; })[0];
      var sekarang = k.now.toISOString();
      var idOrang, status;
      if (keputusan === 'sama') {
        var c = k.orang(teks(r.id_kandidat));
        if (!c) gagal('The suggested match was not found. Choose Different person, or fix it in the sheet.');
        if (adaNomor && teks(adaNomor.id_orang) !== teks(c.id_orang)) gagal('This number already belongs to ' + namaDepan(adaNomor) + '. Merge the two rows in the sheet first.');
        var ubah = { whatsapp_norm: wa, tanggal_sentuh: sekarang, terakhir_diubah: sekarang };
        [['email', 'email'], ['perusahaan', 'perusahaan'], ['kota', 'kota'], ['bisnis', 'bisnis']].forEach(function (p) { if (!teks(c[p[0]]) && teks(r[p[1]])) ubah[p[0]] = teks(r[p[1]]); });
        if (teks(c.tahap) === 'Listed') ubah.tahap = 'Invited';
        k.ubah('Master', c, ubah);
        var u = k.undanganAktif().filter(function (x) { return teks(x.id_orang_calon) === teks(c.id_orang) && teks(x.status) === 'Diundang'; })[0];
        if (u) k.ubah('Undangan', u, { status: 'Terdaftar', id_event: idEv });
        else k.tambah('Undangan', { id_undangan: idBaru(k.tab('Undangan'), 'id_undangan', 'U', 4), tanggal: sekarang, id_pengundang: idPeng || teks(c.diajukan_oleh), id_orang_calon: teks(c.id_orang), id_event: idEv, status: 'Terdaftar', sumber: 'form' });
        idOrang = teks(c.id_orang); status = 'Cocok';
      } else {
        if (adaNomor) gagal('This number already belongs to ' + namaDepan(adaNomor) + '. Choose Same person, or merge the rows in the sheet.');
        var bagian = nama.split(/\s+/);
        var o = {
          id_orang: idBaru(k.tab('Master'), 'id_orang', 'P', 4), nama: nama, nama_depan: bagian[0], whatsapp_norm: wa, email: teks(r.email), perusahaan: teks(r.perusahaan), bisnis: teks(r.bisnis),
          id_kursi: '', kota: teks(r.kota), sumber: 'form', kategori: 'Calon', tahap: 'Invited', jenis_anggota: '', tanggal_bergabung: '', id_sponsor: '', PIC: '', diajukan_oleh: idPeng,
          tanggal_masuk: sekarang, tanggal_sentuh: sekarang, alasan_tidak_lanjut: '', catatan: '', terakhir_diubah: sekarang, jadwal_cs: ''
        };
        k.tambah('Master', o);
        k._idx = null;
        k.tambah('Undangan', { id_undangan: idBaru(k.tab('Undangan'), 'id_undangan', 'U', 4), tanggal: sekarang, id_pengundang: idPeng, id_orang_calon: o.id_orang, id_event: idEv, status: 'Terdaftar', sumber: 'form' });
        idOrang = o.id_orang; status = 'Baru';
      }
      k.ubah('Responses', r, { status_cocok: status, id_orang_hasil: idOrang });
      k.log('selesaikanCek', teks(r.id_response) + ' ' + keputusan + ' ' + idOrang);
      return { id_orang: idOrang, status_cocok: status };
    },

    tetapkanPengundang: function (k, b) {
      wajibLT(k);
      var u = pendaftarTanpaPengundang(k).filter(function (x) { return teks(x.id_undangan) === teks(b.id_undangan); })[0];
      if (!u) gagal('This sign-up already has an inviter or does not exist.');
      var id = teks(b.id_pengundang);
      if (id !== 'Walk-in') {
        var o = k.orang(id);
        if (!o || !(teks(o.tahap) === 'Anggota' || teks(o.kategori) === 'LT' || teks(o.kategori) === 'LDC')) gagal('Choose a member or a launch team person.');
      }
      k.ubah('Undangan', u, { id_pengundang: id });
      var calon = k.orang(teks(u.id_orang_calon));
      if (calon && id !== 'Walk-in' && !teks(calon.diajukan_oleh)) k.ubah('Master', calon, { diajukan_oleh: id, terakhir_diubah: k.now.toISOString() });
      k.log('tetapkanPengundang', teks(u.id_undangan) + ' ' + id);
      return { id_pengundang: id };
    },

    /* ---------- riwayat per ronde (hanya membaca, tidak ada yang dihapus) ---------- */
    riwayatRonde: function (k) {
      var acara = {};
      k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
      var per = {};
      function ronde(n) {
        return per[n] || (per[n] = { undangan: {}, pengundang: {}, tamu: { BOD: {}, Lunch: {} }, hadir: { BOD: {}, Lunch: {} }, bergabung: 0 });
      }
      function jenis(e) { var j = teks(e.jenis); return j === 'BOD' ? 'BOD' : j === 'Lunch Networking' ? 'Lunch' : null; }
      k.undanganAktif().forEach(function (u) {
        var t = tgl(u.tanggal), calon = teks(u.id_orang_calon), id = teks(u.id_pengundang);
        if (t) {
          var r = ronde(nomorRonde(t));
          r.undangan[calon] = true;
          if (k.orang(id)) { var p = r.pengundang[id] || (r.pengundang[id] = {}); p[calon] = true; }
        }
        var e = acara[teks(u.id_event)], st = teks(u.status);
        if (e && (st === 'Terdaftar' || st === 'Hadir') && tgl(e.tanggal) && jenis(e)) ronde(nomorRonde(tgl(e.tanggal))).tamu[jenis(e)][calon + '|' + teks(e.id_event)] = true;
      });
      k.tab('Hadir').forEach(function (h) {
        var e = acara[teks(h.id_event)];
        if (teks(h.peran) !== 'Visitor' || !e || !tgl(e.tanggal) || !jenis(e)) return;
        ronde(nomorRonde(tgl(e.tanggal))).hadir[jenis(e)][teks(h.id_orang) + '|' + teks(h.id_event)] = true;
      });
      k.anggota().forEach(function (r) { var t = tgl(r.tanggal_bergabung); if (t) ronde(nomorRonde(t)).bergabung++; });
      var kini = k.ronde();
      var nomor = Object.keys(per).map(Number);
      var awal = nomor.length ? Math.min.apply(null, nomor) : kini;
      var hasil = [];
      for (var n = kini; n >= awal && hasil.length < 26; n--) {
        var r = per[n] || ronde(n);
        var b = batasRonde(n);
        function jml(o) { return Object.keys(o).length; }
        hasil.push({
          nomor: n, mulai: b.mulai.toISOString(), selesai: b.selesai.toISOString(), berjalan: n === kini,
          undangan: jml(r.undangan), tamu_bod: jml(r.tamu.BOD), tamu_lunch: jml(r.tamu.Lunch), hadir_bod: jml(r.hadir.BOD), hadir_lunch: jml(r.hadir.Lunch), bergabung: r.bergabung,
          pengundang: Object.keys(r.pengundang).map(function (id) { return { nama_depan: namaDepan(k.orang(id)), jumlah: jml(r.pengundang[id]), saya: id === k.saya.id_orang }; })
            .sort(function (a, c) { return c.jumlah - a.jumlah || (a.nama_depan < c.nama_depan ? -1 : 1); })
        });
      }
      return { ronde: hasil };
    },

    /* ---------- kontak untuk LT dan LDC: nama, klasifikasi, nomor ---------- */
    kontak: function (k) {
      wajibLT(k);
      function baris(r, jenis) {
        var x = kursiById(k, r.id_kursi);
        return { id_orang: teks(r.id_orang), nama: teks(r.nama), jenis: jenis, tahap: teks(r.tahap), bidang: x ? x.bidang : (teks(r.bisnis) || ''), whatsapp: teks(r.whatsapp_norm) };
      }
      var urut = function (a, b) { return a.nama < b.nama ? -1 : 1; };
      return {
        anggota: k.anggota().map(function (r) { return baris(r, 'Member'); }).sort(urut),
        calon: k.calonAktif().map(function (r) { return baris(r, 'Prospect'); }).sort(urut)
      };
    },

    /* ---------- driver (hanya LT dan LDC) ---------- */
    kandidatDriver: function (k) {
      wajibLT(k);
      var hasil = k.tab('Master').filter(function (r) {
        var t = teks(r.tahap);
        return !timPendiri(r) && (t === 'Anggota' || TAHAP_AKTIF.indexOf(t) >= 0) && teks(r.nama);
      }).map(function (r) {
        var x = kursiById(k, r.id_kursi);
        return { id_orang: teks(r.id_orang), nama: namaTampil(r), tahap: teks(r.tahap), bidang: x ? x.bidang : (teks(r.bisnis) || ''), driver: benar(r.driver) };
      }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
      return { orang: hasil };
    },

    tandaiDriver: function (k, b) {
      wajibLT(k);
      var o = k.orang(teks(b.id_orang));
      if (!o) gagal('Person not found.');
      var t = teks(o.tahap);
      var aktif = !timPendiri(o) && (t === 'Anggota' || TAHAP_AKTIF.indexOf(t) >= 0);
      var jadi = b.driver === true || b.driver === 'true';
      if (jadi && !aktif) gagal(namaDepan(o) + ' is not an active member or prospect, so cannot be marked as a driver.');
      k.ubah('Master', o, { driver: jadi ? 'TRUE' : '', terakhir_diubah: k.now.toISOString() });
      k.log('tandaiDriver', namaDepan(o) + (jadi ? ' jadi driver' : ' bukan driver'));
      return { driver: jadi };
    },

    /* ---------- People: seluruh orang sejak awal (hanya LDC) ---------- */
    orangSemua: function (k) {
      wajibLDC(k);
      var akses = {};
      k.tab('Akses').forEach(function (a) { akses[teks(a.id_orang)] = a; });
      var diundang = {}, hadir = {};
      k.undanganAktif().forEach(function (u) { var c = teks(u.id_orang_calon); diundang[c] = (diundang[c] || 0) + 1; });
      k.tab('Hadir').forEach(function (h) { var c = teks(h.id_orang); hadir[c] = (hadir[c] || 0) + 1; });
      var orang = k.tab('Master').filter(function (r) { return teks(r.nama); }).map(function (r) {
        var t = teks(r.tahap), kat = teks(r.kategori);
        var jenis = timPendiri(r) ? kat : (t === 'Anggota' ? 'Member' : (TAHAP_TUTUP.indexOf(t) >= 0 ? 'Closed' : 'Prospect'));
        var x = kursiById(k, r.id_kursi);
        var a = akses[teks(r.id_orang)];
        var sp = teks(r.id_sponsor);
        return {
          id_orang: teks(r.id_orang), nama: namaTampil(r), jenis: jenis, tahap: t, bidang: x ? x.bidang : (teks(r.bisnis) || ''),
          whatsapp: teks(r.whatsapp_norm), sumber: teks(r.sumber),
          sponsor: namaSponsor(k, sp), diajukan: namaDepan(k.orang(r.diajukan_oleh)), pic: namaDepan(k.orang(r.PIC)),
          masuk: teks(r.tanggal_masuk), bergabung: teks(r.tanggal_bergabung),
          undangan: diundang[teks(r.id_orang)] || 0, hadir: hadir[teks(r.id_orang)] || 0,
          kode: a ? (benar(a.aktif) ? 'aktif' : 'nonaktif') : (peranUntuk(r) ? 'belum' : '')
        };
      });
      return { orang: orang, setelah_esm: setelahEsm(k) };
    },

    orangDetail: function (k, b) {
      wajibLDC(k);
      var o = k.orang(b.id_orang);
      if (!o) gagal('Person not found.');
      var id = teks(o.id_orang);
      var acara = {};
      k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
      function labelAcara(idE) {
        var e = acara[teks(idE)];
        return e ? (teks(e.jenis) === 'BOD' ? 'BOD' : 'Lunch') + ' ' + (e.tanggal instanceof Date ? isoTanggal(e.tanggal) : teks(e.tanggal).slice(0, 10)) : teks(idE);
      }
      var x = kursiById(k, o.id_kursi);
      var sp = teks(o.id_sponsor);
      var mengundang = k.undanganAktif().filter(function (u) { return teks(u.id_pengundang) === id; });
      var hadirVisitor = {};
      k.tab('Hadir').forEach(function (h) { if (teks(h.peran) === 'Visitor') hadirVisitor[teks(h.id_orang)] = true; });
      return {
        orang: {
          id_orang: id, nama: namaTampil(o), nama_depan: namaPanggil(o), jenis: timPendiri(o) ? teks(o.kategori) : (teks(o.tahap) === 'Anggota' ? 'Member' : 'Prospect'),
          tahap: teks(o.tahap), id_kursi: teks(o.id_kursi), bidang: x ? x.bidang : '', bisnis: teks(o.bisnis), perusahaan: teks(o.perusahaan),
          whatsapp: teks(o.whatsapp_norm), sumber: teks(o.sumber), jenis_anggota: teks(o.jenis_anggota),
          id_sponsor: sp, sponsor: namaSponsor(k, sp), diajukan: namaDepan(k.orang(o.diajukan_oleh)), pic: namaDepan(k.orang(o.PIC)),
          masuk: teks(o.tanggal_masuk), bergabung: teks(o.tanggal_bergabung), jadwal_cs: teks(o.jadwal_cs), catatan: teks(o.catatan), alasan: teks(o.alasan_tidak_lanjut),
          driver: benar(o.driver)
        },
        akses: infoAkses(aksesOrang(k, id)),
        bisa_akses: !!peranUntuk(o),
        diundang_ke: k.undanganAktif().filter(function (u) { return teks(u.id_orang_calon) === id; }).map(function (u) {
          return { acara: labelAcara(u.id_event), status: teks(u.status), oleh: namaDepan(k.orang(u.id_pengundang)) || 'No inviter', tanggal: teks(u.tanggal) };
        }),
        hadir: k.tab('Hadir').filter(function (h) { return teks(h.id_orang) === id; }).map(function (h) {
          return { acara: labelAcara(h.id_event), peran: teks(h.peran), waktu: teks(h.waktu_checkin) };
        }),
        wawancara: k.tab('Wawancara').filter(function (w) { return teks(w.id_orang) === id; }).map(function (w) {
          return { tanggal: teks(w.tanggal), kanal: teks(w.kanal), hasil: teks(w.hasil), pic: namaDepan(k.orang(w.PIC)) };
        }),
        mengundang: { jumlah: mengundang.length, tamu_hadir: mengundang.filter(function (u) { return hadirVisitor[teks(u.id_orang_calon)]; }).length },
        kehadiran: kehadiranOrang(k, o),
        tim: teks(o.tahap) === 'Anggota' && !timPendiri(o) && Number(o.tim) ? labelTim(Number(o.tim)) : ''
      };
    },

    /* LT baru, atau member yang masuk langsung dari luar chapter (bukan lewat LDC, LT, atau member) */
    tambahOrang: function (k, b) {
      wajibLDC(k);
      var jenis = teks(b.jenis);
      if (jenis !== 'LT' && jenis !== 'Anggota') gagal('Choose what to add: a launch team member or a member.');
      var nama = teks(b.nama), wa = normWa(b.whatsapp);
      if (nama.length < 2) gagal('Name is required.');
      if (!wa) gagal('WhatsApp number is required.');
      if (wa.length < 10) gagal('WhatsApp number is too short.');
      var ada = k.tab('Master').filter(function (r) { return teks(r.whatsapp_norm) === wa; })[0];
      if (ada) gagal(namaDepan(ada) + ' is already on the list with this number. Open that person to change the status.');
      var o = {
        id_orang: idBaru(k.tab('Master'), 'id_orang', 'P', 4),
        nama: nama, nama_depan: nama.split(/\s+/)[0], whatsapp_norm: wa, email: '', perusahaan: teks(b.perusahaan), bisnis: teks(b.bisnis),
        id_kursi: '', kota: '', sumber: jenis === 'LT' ? 'LDC' : 'Luar chapter', kategori: jenis === 'LT' ? 'LT' : 'Calon', tahap: '', jenis_anggota: '',
        tanggal_bergabung: '', id_sponsor: '', PIC: k.saya.id_orang, diajukan_oleh: '',
        tanggal_masuk: k.now.toISOString(), tanggal_sentuh: k.now.toISOString(), alasan_tidak_lanjut: '', catatan: teks(b.catatan),
        terakhir_diubah: k.now.toISOString(), jadwal_cs: ''
      };
      var x = null, sp = '';
      if (jenis === 'Anggota') {
        sp = cekSponsor(k, teks(b.id_sponsor) || 'BNI');
        if (b.kursi_baru) x = buatKursi(k, b.kursi_baru);
        else {
          x = kursiById(k, b.id_kursi);
          if (!x) gagal('Choose the classification seat.');
          if (x.status === 'terisi') gagal('The ' + x.bidang + ' seat is already taken by ' + x.pemilik + '.');
        }
        if (!o.bisnis) o.bisnis = x.bidang;
      }
      k.tambah('Master', o);
      k._idx = null;
      var akses;
      if (jenis === 'LT') {
        akses = pastikanAkses(k, o, true);
        k.log('tambahOrang', 'LT baru: ' + o.nama_depan);
      } else {
        akses = resmikanAnggota(k, o, x, sp).akses;
        k.log('tambahOrang', 'member dari luar chapter: ' + o.nama_depan + ' di kursi ' + x.bidang + ', sponsor ' + sp);
      }
      return { id_orang: o.id_orang, akses: infoAkses(akses), whatsapp: wa, nama_depan: o.nama_depan };
    },

    ubahOrang: function (k, b) {
      wajibLDC(k);
      var o = k.orang(b.id_orang);
      if (!o) gagal('Person not found.');
      var ubah = {};
      if (b.nama !== undefined) {
        var nama = teks(b.nama);
        if (nama.length < 2) gagal('Name is required.');
        if (nama !== teks(o.nama)) {
          ubah.nama = nama;
          if (!teks(o.nama_depan) || teks(o.nama_depan) === teks(o.nama).split(/\s+/)[0]) ubah.nama_depan = nama.split(/\s+/)[0];
        }
      }
      if (b.whatsapp !== undefined) {
        var wa = normWa(b.whatsapp);
        if (wa && wa.length < 10) gagal('WhatsApp number is too short.');
        var dobel = wa && k.tab('Master').filter(function (r) { return r !== o && teks(r.whatsapp_norm) === wa; })[0];
        if (dobel) gagal('That number belongs to ' + namaDepan(dobel) + '.');
        ubah.whatsapp_norm = wa;
      }
      if (b.bisnis !== undefined) ubah.bisnis = teks(b.bisnis);
      if (b.perusahaan !== undefined) ubah.perusahaan = teks(b.perusahaan);
      if (b.catatan !== undefined) ubah.catatan = teks(b.catatan);
      if (b.kursi_baru) {
        if (teks(o.tahap) !== 'Anggota' || timPendiri(o)) gagal('A new seat can only be added for a member who has joined.');
        ubah.id_kursi = buatKursi(k, b.kursi_baru).id_kursi;
      } else if (b.id_kursi !== undefined && teks(b.id_kursi) !== teks(o.id_kursi)) {
        if (timPendiri(o)) gagal('Launch team members do not take a seat.');
        var x = kursiById(k, b.id_kursi);
        if (!x) gagal('Seat not found.');
        if (x.status === 'terisi') gagal('The ' + x.bidang + ' seat is already taken by ' + x.pemilik + '.');
        ubah.id_kursi = x.id_kursi;
      }
      if (b.id_sponsor !== undefined && teks(b.id_sponsor) !== teks(o.id_sponsor)) {
        if (teks(o.tahap) !== 'Anggota') gagal('Only members have a sponsor.');
        if (teks(b.id_sponsor) === teks(o.id_orang)) gagal('A member cannot sponsor themselves.');
        ubah.id_sponsor = cekSponsor(k, b.id_sponsor);
      }
      ubah.terakhir_diubah = k.now.toISOString();
      k.ubah('Master', o, ubah);
      k.log('ubahOrang', namaDepan(o) + ': ' + Object.keys(ubah).filter(function (z) { return z !== 'terakhir_diubah'; }).join(', '));
      return { id_orang: teks(o.id_orang) };
    },

    /* Kode akses: buat, buat ulang (kode lama mati), matikan, hidupkan */
    aturAkses: function (k, b) {
      wajibLDC(k);
      var o = k.orang(b.id_orang);
      if (!o) gagal('Person not found.');
      if (teks(o.id_orang) === k.saya.id_orang) gagal('Your own access cannot be changed here.');
      var tindakan = teks(b.tindakan);
      var a = aksesOrang(k, o.id_orang);
      if (tindakan === 'buat') {
        if (a) gagal(namaDepan(o) + ' already has a code.');
        a = pastikanAkses(k, o, true);
      } else if (!a) {
        gagal(namaDepan(o) + ' has no code yet.');
      } else if (tindakan === 'ulang') {
        k.ubah('Akses', a, { kode_akses: kodeBaru(k), aktif: 'TRUE' });
      } else if (tindakan === 'matikan') {
        k.ubah('Akses', a, { aktif: 'FALSE' });
      } else if (tindakan === 'hidupkan') {
        k.ubah('Akses', a, { aktif: 'TRUE' });
      } else {
        gagal('Unknown action.');
      }
      k.log('aturAkses', namaDepan(o) + ': ' + tindakan);
      return { akses: infoAkses(a) };
    },

    /* Setelah ESM: hidupkan kode semua member (dan buat yang belum punya) */
    aktifkanKodeAnggota: function (k) {
      wajibLDC(k);
      var n = 0;
      k.anggota().forEach(function (r) {
        var a = aksesOrang(k, r.id_orang);
        if (!a) { pastikanAkses(k, r, true); n++; }
        else if (!benar(a.aktif)) { k.ubah('Akses', a, { aktif: 'TRUE' }); n++; }
      });
      k.log('aktifkanKodeAnggota', n + ' kode');
      return { jumlah: n };
    },

    /* LDC mengganti kodenya sendiri. Kode lama harus diketik ulang. */
    gantiKodeSaya: function (k, b) {
      wajibLDC(k);
      var lama = teks(b.kode_lama).toUpperCase();
      var baru = teks(b.kode_baru).toUpperCase();
      if (!k.saya.akses || teks(k.saya.akses.kode_akses).toUpperCase() !== lama) gagal('The current code is not correct.');
      if (!/^[A-Z0-9]{6,8}$/.test(baru)) gagal('Use 6 to 8 letters or digits, without spaces or symbols.');
      if (baru === lama) gagal('The new code must be different from the current one.');
      var jenis = {};
      baru.split('').forEach(function (c) { jenis[c] = true; });
      if (Object.keys(jenis).length < 4 || /^(0123456|1234567|12345678|123456|234567|345678|456789|654321|987654)$/.test(baru) || /^(LDC|LT|AGT)\d+$/.test(baru) || /^(PASSWORD|BNIOPTIMA|OPTIMA\d*)$/.test(baru)) gagal('That code is too easy to guess. Mix letters and digits.');
      var dipakai = k.tab('Akses').some(function (a) { return teks(a.kode_akses).toUpperCase() === baru; });
      if (dipakai) gagal('That code is already in use. Choose another.');
      k.ubah('Akses', k.saya.akses, { kode_akses: baru });
      k.log('gantiKodeSaya', 'kode LDC diganti');
      return { panjang: baru.length };
    },

    /* Keadaan darurat (kode bocor, banyak yang lupa): semua kode lain diganti, kode lama mati. Status aktif tidak berubah. */
    ulangSemuaKode: function (k, b) {
      wajibLDC(k);
      if (teks(b.konfirmasi).toUpperCase() !== 'RESET') gagal('Type RESET to confirm.');
      var hasil = [];
      k.tab('Akses').slice().forEach(function (a) {
        if (teks(a.id_orang) === k.saya.id_orang) return;
        var o = k.orang(a.id_orang);
        var kode = kodeBaru(k);
        k.ubah('Akses', a, { kode_akses: kode });
        hasil.push({ id_orang: teks(a.id_orang), nama: o ? namaTampil(o) : teks(a.id_orang), nama_depan: o ? namaPanggil(o) : '', peran: teks(a.peran), whatsapp: o ? teks(o.whatsapp_norm) : '', kode: kode, aktif: benar(a.aktif) });
      });
      hasil.sort(function (x, y) { return x.nama < y.nama ? -1 : 1; });
      k.log('ulangSemuaKode', hasil.length + ' kode');
      return { daftar: hasil };
    },

    /* ---------- Settings (hanya LDC) ---------- */
    bacaPengaturan: function (k) {
      wajibLDC(k);
      var a = k.pengaturan();
      return { pengaturan: PENGATURAN_BISA.map(function (kunci) { return { kunci: kunci, nilai: teks(a[kunci]), contoh: PENGATURAN_CONTOH[kunci] || '' }; }), fase_boleh: FASE_BOLEH };
    },

    ubahPengaturan: function (k, b) {
      wajibLDC(k);
      var kunci = teks(b.kunci);
      if (PENGATURAN_BISA.indexOf(kunci) < 0) gagal('This setting cannot be changed here.');
      var nilai = teks(b.nilai);
      if (kunci === 'fase' && FASE_BOLEH.indexOf(nilai) < 0) gagal('Unknown phase.');
      if (/^(tanggal_mulai|tanggal_esm|tanggal_core_group|tanggal_grand_launch)$/.test(kunci) && nilai && !/^\d{4}-\d{2}-\d{2}$/.test(nilai)) gagal('Use the date format YYYY-MM-DD.');
      if (/^(target_|driver_)/.test(kunci) && (!/^\d{1,3}$/.test(nilai) || Number(nilai) < 1)) gagal('Enter a whole number.');
      if (kunci === 'tim_maks' && (!/^\d{1,2}$/.test(nilai) || Number(nilai) < 4 || Number(nilai) > 20)) gagal('Team size must be a whole number from 4 to 20.');
      if (/^tautan_/.test(kunci) && nilai && !/^https:\/\/[^\s]{4,480}$/i.test(nilai)) gagal('The link must start with https://');
      if (kunci === 'form_entry_pengundang' && nilai) {
        var m = nilai.match(/^(?:entry\.)?(\d{6,14})$/);
        if (!m) gagal('Use the form field code, like entry.1234567890.');
        nilai = 'entry.' + m[1];
      }
      if (kunci === 'rekening_nomor' && nilai && !/^[\d .-]{5,30}$/.test(nilai)) gagal('Use digits only for the account number.');
      if (/^rekening_/.test(kunci) && nilai.length > 60) gagal('That value is too long.');
      if (/^zoom_bod_/.test(kunci) && nilai.length > 40) gagal('That value is too long.');
      var baris = k.tab('Pengaturan').filter(function (r) { return teks(r.kunci) === kunci; })[0];
      if (baris) k.ubah('Pengaturan', baris, { nilai: nilai });
      else k.tambah('Pengaturan', { kunci: kunci, nilai: nilai });
      k._atur = null;
      // Tanggal ESM di Settings dan acara ESM di Events dijaga sama.
      if (kunci === 'tanggal_esm' && nilai) {
        var esm = acaraEsm(k);
        if (esm.length === 1 && isoTanggal(tgl(esm[0].tanggal)) !== nilai) k.ubah('Events', esm[0], { tanggal: nilai });
      }
      k.log('ubahPengaturan', kunci + ' = ' + nilai);
      return { kunci: kunci, nilai: nilai };
    },

    /* ---------- Data viewer: baca saja (hanya LDC) ---------- */
    lihatTab: function (k, b) {
      wajibLDC(k);
      var nama = teks(b.tab);
      if (TAB_LIHAT.indexOf(nama) < 0) gagal('This tab cannot be viewed here.');
      var baris = k.tab(nama);
      var kolom = baris.length ? Object.keys(baris[0]) : [];
      var nilai = function (v) { return v instanceof Date ? v.toISOString() : teks(v).slice(0, 200); };
      return {
        tab: nama, total: baris.length, kolom: kolom,
        baris: baris.slice(-150).reverse().map(function (r) { return kolom.map(function (c) { return nilai(r[c]); }); })
      };
    },

    /* ---------- pengumuman dan info acara ---------- */
    pengumuman: function (k) {
      return {
        pengumuman: pengumumanAktif(k).map(function (r) {
          var akhir = tgl(r.tanggal_berakhir);
          var tayang = tgl(r.tanggal_tayang);
          return {
            id_pengumuman: teks(r.id_pengumuman), judul: teks(r.judul), isi: teks(r.isi), poster: teks(r.poster),
            tanggal_tayang: tayang ? tayang.toISOString() : '', tanggal_berakhir: akhir ? isoTanggal(akhir) : '',
            oleh: namaDepan(k.orang(r.dibuat_oleh)) || 'Launch team'
          };
        })
      };
    },

    tulisPengumuman: function (k, b) {
      wajibLT(k);
      var judul = teks(b.judul), isi = teks(b.isi);
      if (!judul) gagal('Write a title.');
      if (judul.length > 80) gagal('The title is too long (80 characters at most).');
      if (!isi) gagal('Write the announcement text.');
      if (isi.length > 1000) gagal('The text is too long (1000 characters at most).');
      var poster = tautanAman(b.poster);
      var akhir = teks(b.tanggal_berakhir);
      if (akhir && !/^\d{4}-\d{2}-\d{2}$/.test(akhir)) gagal('The end date is not valid.');
      if (akhir && akhir < isoTanggal(k.now)) gagal('The end date is already past.');
      var id = teks(b.id_pengumuman);
      if (id) {
        var r = k.tab('Pengumuman').filter(function (x) { return teks(x.id_pengumuman) === id && teks(x.status) !== 'Dihapus'; })[0];
        if (!r) gagal('Announcement not found.');
        k.ubah('Pengumuman', r, { judul: judul, isi: isi, poster: poster, tanggal_berakhir: akhir });
        k.log('tulisPengumuman', 'ubah ' + id);
        return { id_pengumuman: id };
      }
      id = idBaru(k.tab('Pengumuman'), 'id_pengumuman', 'A', 4);
      k.tambah('Pengumuman', { id_pengumuman: id, tanggal_tayang: k.now.toISOString(), tanggal_berakhir: akhir, judul: judul, isi: isi, poster: poster, dibuat_oleh: k.saya.id_orang, status: 'Aktif' });
      k.log('tulisPengumuman', 'baru ' + id + ': ' + judul);
      return { id_pengumuman: id };
    },

    hapusPengumuman: function (k, b) {
      wajibLT(k);
      var id = teks(b.id_pengumuman);
      var r = k.tab('Pengumuman').filter(function (x) { return teks(x.id_pengumuman) === id && teks(x.status) !== 'Dihapus'; })[0];
      if (!r) gagal('Announcement not found.');
      k.ubah('Pengumuman', r, { status: 'Dihapus' });
      k.log('hapusPengumuman', id);
      return {};
    },

    ubahAcara: function (k, b) {
      wajibLT(k);
      var e = k.tab('Events').filter(function (x) { return teks(x.id_event) === teks(b.id_event); })[0];
      if (!e) gagal('Event not found.');
      // LT mengisi detail (pembicara, poster, topik, biaya, peta). Tanggal, jam, tempat, pembatalan, dan pilihan
      // "Open for guest registration" hanya oleh LDC.
      if (!k.isLDC() && ['tanggal', 'jam_mulai', 'jam_selesai', 'mode', 'lokasi', 'status', 'buka_tamu'].some(function (f) { return b[f] !== undefined; })) gagal('Only the LDC can change the date, time, place, cancel an event, or open it for guest registration.');
      var ubah = {};
      isiAcara(b, ubah);
      if (b.poster !== undefined) ubah.poster = tautanAman(b.poster);
      if (b.tanggal !== undefined) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(teks(b.tanggal)) || !tgl(b.tanggal)) gagal('Enter the date.');
        ubah.tanggal = teks(b.tanggal);
      }
      ['jam_mulai', 'jam_selesai'].forEach(function (f) {
        if (b[f] === undefined) return;
        var v = teks(b[f]);
        if (v && !/^\d{2}:\d{2}$/.test(v)) gagal('Use the time format HH:MM.');
        ubah[f] = v;
      });
      if (b.jam_mulai !== undefined || b.jam_selesai !== undefined) {
        var m = ubah.jam_mulai !== undefined ? ubah.jam_mulai : jamEv(e.jam_mulai), sl = ubah.jam_selesai !== undefined ? ubah.jam_selesai : jamEv(e.jam_selesai);
        if (!m) gagal('Enter the start time.');
        if (sl && sl <= m) gagal('The end time must be after the start time.');
      }
      if (b.mode !== undefined) ubah.mode = teks(b.mode) === 'Online' ? 'Online' : 'Onsite';
      if (b.lokasi !== undefined) ubah.lokasi = teks(b.lokasi).slice(0, 120);
      if (b.status !== undefined) {
        if (['Terbuka', 'Batal'].indexOf(teks(b.status)) < 0) gagal('Unknown status.');
        ubah.status = teks(b.status);
      }
      // Centang "Open for guest registration": hanya untuk acara custom (jenis Other); Coffee session, Core Group, ESM tetap ditolak.
      if (b.buka_tamu !== undefined) ubah.buka_tamu = (teks(e.jenis) === 'Other' && benar(b.buka_tamu) && !acaraTerlarangTamu(e)) ? 'TRUE' : 'FALSE';
      k.ubah('Events', e, ubah);
      if (ubah.tanggal && teks(e.jenis) === 'ESM' && teks(e.status) !== 'Batal') aturPengaturan(k, 'tanggal_esm', ubah.tanggal);
      k.log('ubahAcara', teks(e.id_event) + ': ' + Object.keys(ubah).join(', '));
      return { pembicara: teks(e.pembicara), poster: teks(e.poster), status: teks(e.status), deskripsi: teks(e.deskripsi), pembuka: teks(e.pembuka), judul_topik: teks(e.judul_topik), biaya: teks(e.biaya), tautan_lokasi: teks(e.tautan_lokasi), buka_tamu: teks(e.buka_tamu) };
    },

    /* LDC menggeser semua acara yang belum lewat (mulai dari tanggal tertentu) sekian hari maju atau mundur, misalnya saat ESM berubah.
       Tanggal ESM di Settings ikut berubah bila acara ESM ikut tergeser. */
    geserAcara: function (k, b) {
      wajibLDC(k);
      var dari = teks(b.dari) || isoTanggal(k.now);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dari) || !tgl(dari)) gagal('Enter the date to start from.');
      var hari = parseInt(b.hari, 10);
      if (!hari || hari < -90 || hari > 90) gagal('Enter how many days to move, from -90 to 90, not zero.');
      var jumlah = 0, esmBaru = '';
      k.tab('Events').forEach(function (e) {
        var t = tgl(e.tanggal);
        if (!t || teks(e.status) === 'Batal' || isoTanggal(t) < dari) return;
        var baru = isoTanggal(new Date(t.getTime() + hari * HARI));
        k.ubah('Events', e, { tanggal: baru });
        if (teks(e.jenis) === 'ESM') esmBaru = baru;
        jumlah++;
      });
      if (!jumlah) gagal('No upcoming events on or after that date.');
      if (esmBaru) aturPengaturan(k, 'tanggal_esm', esmBaru);
      // Tonggak sesudah tanggal mulai ikut bergeser: tanggal Core Group dan Grand Launch di Settings.
      var a = k.pengaturan(), tonggak = {};
      ['tanggal_mulai', 'tanggal_core_group', 'tanggal_grand_launch'].forEach(function (kunci) {
        var t = tgl(a[kunci]);
        if (!t || isoTanggal(t) < dari) return;
        tonggak[kunci] = isoTanggal(new Date(t.getTime() + hari * HARI));
        aturPengaturan(k, kunci, tonggak[kunci]);
      });
      k.log('geserAcara', jumlah + ' acara dari ' + dari + ' digeser ' + hari + ' hari');
      return { digeser: jumlah, tanggal_esm: esmBaru, tanggal_core_group: tonggak.tanggal_core_group || '', tanggal_grand_launch: tonggak.tanggal_grand_launch || '' };
    },

    /* LDC menambah jadwal: BOD, Lunch Networking, ESM, atau lainnya; bisa diulang tiap pekan (sampai 12 kali). Kalender peluncuran dipegang LDC. */
    tambahAcara: function (k, b) {
      wajibLDC(k);
      var JENIS = ['BOD', 'Lunch Networking', 'ESM', 'Other'];
      var jenis = teks(b.jenis);
      if (JENIS.indexOf(jenis) < 0) gagal('Choose the event type.');
      var tanggal = teks(b.tanggal), awal = /^\d{4}-\d{2}-\d{2}$/.test(tanggal) ? tgl(tanggal) : null;
      if (!awal) gagal('Enter the date.');
      if (awal < new Date(k.now.getTime() - 60 * HARI) || awal > new Date(k.now.getTime() + 800 * HARI)) gagal('That date is too far from today. Check the year.');
      var mulai = teks(b.jam_mulai), selesai = teks(b.jam_selesai);
      if (!/^\d{2}:\d{2}$/.test(mulai)) gagal('Enter the start time.');
      if (selesai && !/^\d{2}:\d{2}$/.test(selesai)) gagal('Use the time format HH:MM.');
      if (selesai && selesai <= mulai) gagal('The end time must be after the start time.');
      var nama = jenis === 'Other' ? teks(b.nama_acara) : jenis;
      if (!nama) gagal('Name the event.');
      if (nama.length > 80) gagal('The event name is too long (80 characters at most).');
      var mode = teks(b.mode) === 'Online' ? 'Online' : 'Onsite';
      var lokasi = teks(b.lokasi).slice(0, 120);
      var kap = parseInt(b.kapasitas, 10);
      var bukaTamuBaru = jenis === 'Other' && benar(b.buka_tamu) && !acaraTerlarangTamu({ nama_acara: nama });
      var tambahan = isiAcara(b, {});
      var ulang = Math.min(Math.max(parseInt(b.ulang, 10) || 1, 1), 12);
      var ada = {};
      k.tab('Events').forEach(function (e) { if (teks(e.status) !== 'Batal' && tgl(e.tanggal)) ada[teks(e.jenis) + '|' + isoTanggal(tgl(e.tanggal)) + '|' + jamEv(e.jam_mulai)] = true; });
      var dibuat = [], dilewati = 0;
      for (var i = 0; i < ulang; i++) {
        var hari = isoTanggal(new Date(awal.getTime() + 7 * i * HARI));
        if (ada[jenis + '|' + hari + '|' + mulai]) { dilewati++; continue; }
        var ev = { id_event: idBaru(k.tab('Events'), 'id_event', 'E', 4), tanggal: hari, jam_mulai: mulai, jam_selesai: selesai, nama_acara: nama, jenis: jenis, mode: mode, lokasi: lokasi, kapasitas: isNaN(kap) ? '' : kap, status: 'Terbuka', tampil_di_form: (JENIS_FORM.indexOf(jenis) >= 0 || bukaTamuBaru) ? 'TRUE' : 'FALSE', buka_tamu: bukaTamuBaru ? 'TRUE' : 'FALSE', pembicara: '', poster: '' };
        Object.keys(tambahan).forEach(function (f) { ev[f] = tambahan[f]; });
        k.tambah('Events', ev);
        dibuat.push(ev.id_event);
      }
      if (jenis === 'ESM' && dibuat.length) aturPengaturan(k, 'tanggal_esm', isoTanggal(awal));
      k.log('tambahAcara', nama + ' ' + tanggal + ' x' + dibuat.length + (dilewati ? ', ' + dilewati + ' sudah ada' : ''));
      return { dibuat: dibuat.length, dilewati: dilewati, id_event: dibuat[0] || '' };
    },

    /* Acara untuk absen: dua pekan ke depan dan tiga pekan ke belakang, supaya absen yang terlambat tetap bisa dicatat. */
    acaraCheckin: function (k) {
      wajibLT(k);
      var dari = isoTanggal(new Date(k.now.getTime() - 21 * HARI)), sampai = isoTanggal(new Date(k.now.getTime() + 14 * HARI));
      var jumlah = {};
      k.tab('Hadir').forEach(function (h) { jumlah[teks(h.id_event)] = (jumlah[teks(h.id_event)] || 0) + 1; });
      return {
        hari_ini: isoTanggal(k.now),
        acara: k.tab('Events').filter(function (e) {
          var t = tgl(e.tanggal);
          return t && teks(e.status) !== 'Batal' && isoTanggal(t) >= dari && (isoTanggal(t) <= sampai || (perluBayar(e) && benar(e.tampil_di_form)));   // acara berbayar yang sudah dibuka: bukti transfer bisa dicek lebih awal
        }).map(function (e) {
          return { id_event: teks(e.id_event), tanggal: isoTanggal(tgl(e.tanggal)), jam_mulai: jamEv(e.jam_mulai), jam_selesai: jamEv(e.jam_selesai), nama_acara: teks(e.nama_acara), jenis: teks(e.jenis), hadir: jumlah[teks(e.id_event)] || 0 };
        }).sort(function (a, b) { return (a.tanggal + a.jam_mulai) < (b.tanggal + b.jam_mulai) ? -1 : 1; })
      };
    },

    tamuPekanIni: function (k) {
      var n = k.ronde();
      var acara = {};
      k.tab('Events').forEach(function (e) {
        var t = tgl(e.tanggal);
        if (t && nomorRonde(t) === n && teks(e.status) !== 'Batal') acara[teks(e.id_event)] = e;
      });
      var sudah = {};
      var tamu = [];
      k.undanganAktif().forEach(function (u) {
        var e = acara[teks(u.id_event)];
        var st = teks(u.status);
        if (!e || (st !== 'Terdaftar' && st !== 'Hadir')) return;
        var o = k.orang(u.id_orang_calon);
        if (!o) return;
        var kunci = teks(o.id_orang) + '|' + teks(e.id_event);
        if (sudah[kunci]) return;
        sudah[kunci] = true;
        var x = kursiById(k, o.id_kursi);
        tamu.push({
          nama: teks(o.nama), bidang: x ? x.bidang : (teks(o.bisnis) || 'Undecided classification'), sphere: x ? x.sphere : '',
          pengundang: namaDepan(k.orang(u.id_pengundang)), saya: teks(u.id_pengundang) === k.saya.id_orang, acara: teks(e.nama_acara), jenis: teks(e.jenis),
          tanggal: isoTanggal(tgl(e.tanggal)), jam_mulai: jamEv(e.jam_mulai), status: st, bergabung: teks(o.tahap) === 'Anggota'
        });
      });
      var r = batasRonde(n);
      var acaraRonde = Object.keys(acara).map(function (id) {
        var e = acara[id];
        return { id_event: id, tanggal: isoTanggal(tgl(e.tanggal)), jam_mulai: jamEv(e.jam_mulai), jam_selesai: jamEv(e.jam_selesai), nama_acara: teks(e.nama_acara), jenis: teks(e.jenis), mode: teks(e.mode), lokasi: teks(e.lokasi), pembicara: teks(e.pembicara), poster: teks(e.poster), judul_topik: teks(e.judul_topik) };
      }).sort(function (a, b) { return (a.tanggal + a.jam_mulai) < (b.tanggal + b.jam_mulai) ? -1 : 1; });
      return { ronde: { mulai: r.mulai.toISOString(), selesai: r.selesai.toISOString() }, acara_ronde: acaraRonde, tamu: tamu.sort(function (a, b) { return (a.tanggal + a.jam_mulai + a.nama) < (b.tanggal + b.jam_mulai + b.nama) ? -1 : 1; }) };
    },

    jadwalCS: function (k) {
      wajibLT(k);
      var batas = new Date(k.now.getTime() - 12 * JAM);
      return {
        cs: k.tab('Master').filter(function (r) { var j = tgl(r.jadwal_cs); return teks(r.tahap) === 'Coffee_Scheduled' && j && j >= batas; }).map(function (r) {
          var x = kursiById(k, r.id_kursi);
          return { id_orang: teks(r.id_orang), nama: teks(r.nama), bidang: x ? x.bidang : 'Undecided classification', pic: namaDepan(k.orang(r.PIC)) || 'None yet', jadwal_cs: tgl(r.jadwal_cs).toISOString(), whatsapp: teks(r.whatsapp_norm) };
        }).sort(function (a, b) { return a.jadwal_cs < b.jadwal_cs ? -1 : 1; })
      };
    },

    /* ---------- jadwal coffee session (slot) ----------
       LT dan LDC membuka jam kosong. Anggota memesan jam kosong untuk calon miliknya sendiri,
       LT boleh untuk semua calon dan boleh memakai jam di luar slot. */
    slotCS: function (k, b) {
      var lt = k.isLT(), id = k.saya.id_orang;
      var dari = new Date(k.now.getTime() - (lt ? 3 * HARI : 0)), sampai = new Date(k.now.getTime() + 28 * HARI);
      var slot = k.tab('Jadwal_CS').filter(function (r) {
        var w = waktuSlot(r);
        if (!w || w < dari || w > sampai || teks(r.status) === 'Batal') return false;
        if (lt) return true;
        if (teks(r.status) === 'Kosong') return w > k.now;
        var o = k.orang(r.id_orang);
        return o && teks(o.diajukan_oleh) === id;
      }).map(function (r) {
        var o = k.orang(r.id_orang), x = o ? kursiById(k, o.id_kursi) : null;
        var h = { id_slot: teks(r.id_slot), waktu: waktuSlot(r).toISOString(), tanggal: isoTanggal(tgl(r.tanggal) || waktuSlot(r)), jam: r.jam instanceof Date ? jamWIB(r.jam) : teks(r.jam), tempat: teks(r.tempat) || 'Zoom', pic: namaDepan(k.orang(r.PIC)), pic_id: teks(r.PIC), pic_ldc: perannya(k, r.PIC) === 'LDC', status: teks(r.status),
          pendamping: daftarPendamping(r).map(function (x) { return namaDepan(k.orang(x)); }) };
        if (lt) { h.saya_dampingi = daftarPendamping(r).indexOf(id) >= 0; h.boleh_hapus = k.isLDC() || teks(r.PIC) === id; }
        if (o) {
          h.id_orang = teks(o.id_orang); h.nama = teks(o.nama); h.tahap = teks(o.tahap); h.bisnis = teks(o.bisnis);
          if (lt) { h.bidang = x ? x.bidang : (teks(o.bisnis) || 'Undecided classification'); h.whatsapp = teks(o.whatsapp_norm); h.pengundang = namaDepan(k.orang(r.dipesan_oleh || o.diajukan_oleh)); }
        }
        return h;
      }).sort(function (a, c) { return a.waktu < c.waktu ? -1 : 1; });
      var hasil = { slot: slot };
      if (lt) {
        hasil.pewawancara = k.tab('Akses').filter(function (x) { return (teks(x.peran) === 'LT' || teks(x.peran) === 'LDC') && benar(x.aktif); }).map(function (x) { return { id_orang: teks(x.id_orang), nama_depan: namaDepan(k.orang(x.id_orang)), peran: teks(x.peran) }; });
        // coffee session yang sudah lewat tetapi belum diberi hasil
        hasil.perlu_hasil = k.tab('Master').filter(function (r) { var j = tgl(r.jadwal_cs); return teks(r.tahap) === 'Coffee_Scheduled' && j && j < k.now; }).map(function (r) {
          return { id_orang: teks(r.id_orang), nama: teks(r.nama), waktu: tgl(r.jadwal_cs).toISOString(), pic: namaDepan(k.orang(r.PIC)) };
        });
      }
      return hasil;
    },

    tambahSlot: function (k, b) {
      wajibLT(k);
      var tanggal = teks(b.tanggal), jam = [].concat(b.jam || []).map(teks).filter(Boolean);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) gagal('Choose a date.');
      if (!jam.length) gagal('Choose at least one time.');
      var pic = teks(b.pic) || k.saya.id_orang;
      if (!k.isLDC() && pic !== k.saya.id_orang) gagal('Only Coach Dedy can open times for someone else.');
      var dampingi = [].concat(b.pendamping || []).map(teks).filter(function (x) { return x && x !== pic; });
      var dibuat = 0;
      jam.forEach(function (j) {
        if (!/^\d{2}:\d{2}$/.test(j)) gagal('Time format is HH:MM.');
        var w = tgl(tanggal + 'T' + j + ':00+07:00');
        if (w <= k.now) gagal(j + ' on that date has already passed.');
        var ada = k.tab('Jadwal_CS').some(function (r) { return teks(r.PIC) === pic && teks(r.status) !== 'Batal' && waktuSlot(r) && waktuSlot(r).getTime() === w.getTime(); });
        if (ada) return;
        k.tambah('Jadwal_CS', { id_slot: idBaru(k.tab('Jadwal_CS'), 'id_slot', 'S', 4), tanggal: tanggal, jam: j, PIC: pic, tempat: teks(b.tempat) || 'Zoom', status: 'Kosong', id_orang: '', dipesan_oleh: '', pendamping: dampingi.join(',') });
        dibuat++;
      });
      k.log('tambahSlot', dibuat + ' jam ' + tanggal);
      return { dibuat: dibuat };
    },

    hapusSlot: function (k, b) {
      wajibLT(k);
      var r = slotById(k, b.id_slot);
      if (!k.isLDC() && teks(r.PIC) !== k.saya.id_orang) gagal('Only the interviewer or Coach Dedy can remove this time.');
      if (teks(r.status) !== 'Kosong') gagal('This time is booked. Cancel the booking first.');
      k.ubah('Jadwal_CS', r, { status: 'Batal' });
      return { ok: true };
    },

    // LT ikut mendampingi (atau batal mendampingi) sebuah jam coffee session
    dampingiSlot: function (k, b) {
      wajibLT(k);
      var r = slotById(k, b.id_slot), id = k.saya.id_orang;
      if (teks(r.PIC) === id) gagal('You are the interviewer for this time.');
      var d = daftarPendamping(r).filter(function (x) { return x !== id; });
      if (benar(b.ikut)) d.push(id);
      k.ubah('Jadwal_CS', r, { pendamping: d.join(',') });
      k.log('dampingiSlot', teks(r.id_slot) + (benar(b.ikut) ? ' ikut' : ' batal'));
      return { ikut: benar(b.ikut) };
    },

    pesanSlot: function (k, b) {
      var o = k.orang(b.id_orang);
      if (!o || teks(o.kategori) !== 'Calon') gagal('Prospect not found.');
      var lt = k.isLT();
      if (!lt && teks(o.diajukan_oleh) !== k.saya.id_orang) gagal('Only prospects on your own list can be booked.');
      if (TAHAP_TUTUP.indexOf(teks(o.tahap)) >= 0 || teks(o.tahap) === 'Anggota') gagal('This prospect is closed or already a member.');
      var waktu, slot = null;
      if (teks(b.id_slot)) {
        slot = slotById(k, b.id_slot);
        if (teks(slot.status) !== 'Kosong') gagal('That time was just taken. Pick another one.');
        waktu = waktuSlot(slot);
      } else {
        waktu = tgl(b.waktu);
        if (!waktu) gagal('Enter the date and time of the coffee session.');
      }
      if (waktu <= k.now) gagal('That time has already passed.');
      var waBaru = normWa(b.whatsapp);
      if (!teks(o.whatsapp_norm)) {
        if (!waBaru || waBaru.length < 10) gagal('Enter the WhatsApp number first.');
        var dobel = k.tab('Master').some(function (r) { return r !== o && teks(r.whatsapp_norm) === waBaru; });
        if (dobel) gagal('This WhatsApp number is already on the chapter list.');
        k.ubah('Master', o, { whatsapp_norm: waBaru });
      }
      // Waktu baru dari anggota: dipegang Coach Dedy (LDC), karena anggota sudah mengonfirmasi waktunya lebih dulu lewat WhatsApp.
      var ldcRow = k.tab('Master').filter(function (r) { return teks(r.kategori) === 'LDC'; })[0];
      var picBaru = teks(b.pic) || (lt ? k.saya.id_orang : (ldcRow ? teks(ldcRow.id_orang) : k.saya.id_orang));
      lepasSlot(k, o);
      if (slot) k.ubah('Jadwal_CS', slot, { status: 'Terisi', id_orang: teks(o.id_orang), dipesan_oleh: k.saya.id_orang });
      else k.tambah('Jadwal_CS', { id_slot: idBaru(k.tab('Jadwal_CS'), 'id_slot', 'S', 4), tanggal: isoTanggal(waktu), jam: jamWIB(waktu), PIC: picBaru, tempat: teks(b.tempat) || 'Zoom', status: 'Terisi', id_orang: teks(o.id_orang), dipesan_oleh: k.saya.id_orang });
      var ubah = { tahap: 'Coffee_Scheduled', jadwal_cs: waktu.toISOString(), tanggal_sentuh: k.now.toISOString(), terakhir_diubah: k.now.toISOString() };
      if (!teks(o.PIC)) ubah.PIC = slot ? teks(slot.PIC) : picBaru;
      k.ubah('Master', o, ubah);
      k.log('pesanSlot', namaDepan(o) + ' ' + waktu.toISOString());
      return { waktu: waktu.toISOString(), tempat: slot ? (teks(slot.tempat) || 'Zoom') : (teks(b.tempat) || 'Zoom'), pic: namaDepan(k.orang(slot ? slot.PIC : picBaru)) };
    },

    batalSlot: function (k, b) {
      var o = k.orang(b.id_orang);
      if (!o) gagal('Prospect not found.');
      if (!k.isLT() && teks(o.diajukan_oleh) !== k.saya.id_orang) gagal('Only prospects on your own list can be changed.');
      if (teks(o.tahap) !== 'Coffee_Scheduled') gagal('No coffee session is booked.');
      lepasSlot(k, o);
      var adaUndangan = k.tab('Undangan').some(function (u) { return teks(u.id_orang_calon) === teks(o.id_orang); });
      var adaHadir = k.tab('Hadir').some(function (h) { return teks(h.id_orang) === teks(o.id_orang); });
      k.ubah('Master', o, { tahap: adaHadir ? 'Attended' : adaUndangan ? 'Invited' : 'Listed', jadwal_cs: '', terakhir_diubah: k.now.toISOString() });
      return { tahap: teks(o.tahap) };
    },

    daftarAnggota: function (k) {
      var urut = {};
      var lt = k.isLT();
      var bod = {}, nBod = 0, hadirOrang = {};
      if (lt) {
        k.tab('Events').forEach(function (e) {
          var t = tgl(e.tanggal);
          if (teks(e.jenis) === 'BOD' && teks(e.status) !== 'Batal' && t && t <= k.now) { bod[teks(e.id_event)] = true; nBod++; }
        });
        k.tab('Hadir').forEach(function (h) { if (bod[teks(h.id_event)]) hadirOrang[teks(h.id_orang)] = (hadirOrang[teks(h.id_orang)] || 0) + 1; });
      }
      petaKursi(k).forEach(function (b, i) { b.kursi.forEach(function (x, j) { urut[x.id_kursi] = { n: i * 100 + j, x: x }; }); });
      return {
        anggota: k.anggota().map(function (r) {
          var u = urut[teks(r.id_kursi)];
          var s = teks(r.id_sponsor);
          return {
            nama: namaTampil(r), bidang: u ? u.x.bidang : '', sphere: u ? u.x.sphere : '', jenis_anggota: teks(r.jenis_anggota),
            id_orang: lt ? teks(r.id_orang) : undefined, hadir_bod: lt ? (hadirOrang[teks(r.id_orang)] || 0) : undefined, total_bod: lt ? nBod : undefined,
            sponsor: namaSponsor(k, s), tanggal_bergabung: tgl(r.tanggal_bergabung) ? tgl(r.tanggal_bergabung).toISOString() : '', _n: u ? u.n : 99999
          };
        }).sort(function (a, b) { return a._n - b._n; }).map(function (a) { delete a._n; return a; })
      };
    },

    ringkas: function (k) {
      wajibLDC(k);
      var a = k.pengaturan();
      var ronde = k.ronde();
      function diRonde(v, n) { var t = tgl(v); return t && nomorRonde(t) === n; }
      var anggota = k.anggota();
      var calon = k.calonAktif();
      var namaBaru = k.tab('Master').filter(function (r) { return teks(r.kategori) === 'Calon' && diRonde(r.tanggal_masuk, ronde); }).length;
      var cs = k.tab('Wawancara').filter(function (w) { return diRonde(w.tanggal, ronde); }).length;
      var undRonde = k.undanganAktif().filter(function (u) { return diRonde(u.tanggal, ronde); });
      var pengundang = {};
      undRonde.forEach(function (u) { pengundang[teks(u.id_pengundang)] = true; });
      var persenMengundang = anggota.length ? Math.round(100 * anggota.filter(function (r) { return pengundang[teks(r.id_orang)]; }).length / anggota.length) : 0;
      var baru = [0, 1].map(function (m) { return anggota.filter(function (r) { return diRonde(r.tanggal_bergabung, ronde - m); }).length; });
      var reg = AKSI.regroup(k);
      var ltKurang = reg.lt.filter(function (x) { return x.peran === 'LT' && x.ronde < 3; }).map(function (x) { return x.nama_depan; });
      var sphere = {};
      calon.forEach(function (r) { var x = kursiById(k, r.id_kursi); if (x) sphere[x.sphere] = (sphere[x.sphere] || 0) + 1; });
      var dominan = Object.keys(sphere).sort(function (x, y) { return sphere[y] - sphere[x]; })[0];
      var porsi = calon.length ? Math.round(100 * (sphere[dominan] || 0) / calon.length) : 0;
      var setelahEsm = a.fase !== 'Pembentukan';
      return {
        angka: {
          anggota: anggota.length, target: misi(k).target, fase: a.fase, calon_aktif: calon.length,
          nama_baru_ronde: namaBaru, cs_ronde: cs, undangan_ronde: undRonde.length,
          persen_mengundang: persenMengundang, anggota_baru_ronde: baru[0], kursi_tanpa_calon: reg.kursi_tanpa_calon
        },
        peringatan: [
          { teks: 'ESM date has passed but the phase is still Pembentukan. Update the phase in Settings.', menyala: !setelahEsm && !!tgl(a.tanggal_esm) && k.now.getTime() > tgl(a.tanggal_esm).getTime() + HARI },
          { teks: 'LT with fewer than 3 new names this week: ' + (ltKurang.join(', ') || 'none'), menyala: ltKurang.length > 0 },
          { teks: 'CS this week: ' + cs + ', threshold 5', menyala: cs < 5 },
          { teks: 'Members who invited this week: ' + persenMengundang + '%, threshold 50%', menyala: setelahEsm && persenMengundang < 50 },
          { teks: 'New members in the last two weeks: ' + (baru[0] + baru[1]), menyala: setelahEsm && baru[0] + baru[1] === 0 },
          { teks: 'Most prospects from ' + (dominan || '-') + ', ' + porsi + '% of active prospects', menyala: calon.length >= 10 && porsi > 40 },
          { teks: 'Drivers on the list: ' + reg.driver.jumlah + ', threshold ' + reg.driver.target, menyala: reg.driver.jumlah < reg.driver.target },
          { teks: 'Prospects untouched for over 7 days: ' + reg.calon_diam.length, menyala: reg.calon_diam.length > 0 }
        ]
      };
    }
  };

  var TANPA_LOG = { infoBayar: 1, lihatBukti: 1, infoDaftar: 1, cariPengundang: 1, masuk: 1, kursi: 1, kursiDetail: 1, acara: 1, usulanSaya: 1, undanganSaya: 1, papan: 1, calonSaya: 1, regroup: 1, daftarHadir: 1, anggota: 1, ringkas: 1, tamuPekanIni: 1, jadwalCS: 1, daftarAnggota: 1, slotCS: 1, pengumuman: 1, perluCek: 1, riwayatRonde: 1, kandidatDriver: 1, kontak: 1, orangSemua: 1, orangDetail: 1, acaraCheckin: 1, timPapan: 1, timDaftar: 1, bacaPengaturan: 1, lihatTab: 1 };

  /* Titik masuk tunggal. db = adaptor; badan = objek dari JSON. */
  function jalankan(db, badan, sekarang) {
    var k = new Konteks(db, sekarang);
    try {
      badan = badan || {};
      var nama = teks(badan.action);
      if (!AKSI[nama]) gagal('Unknown action: ' + nama);
      if (PUBLIK[nama]) k.saya = { id_orang: '', nama: '', nama_depan: '', peran: 'Tamu', akses: null };
      else autentikasi(k, badan.kode);
      var hasil = AKSI[nama](k, badan) || {};
      hasil.ok = true;
      return hasil;
    } catch (e) {
      if (e instanceof Gagal) {
        var r = { ok: false, pesan: e.pesan };
        if (e.tambahan) for (var x in e.tambahan) r[x] = e.tambahan[x];
        return r;
      }
      throw e;
    }
  }


  /* ---------- tampilan sheet: tiga tab baca-saja (Tim Peluncuran, Member, Visitor) disusun dari Master ----------
     Master tetap satu sumber data supaya app konsisten. Tab ini hanya untuk dibaca sekali lirik, ditulis ulang oleh Api.js. */
  var STATUS_TAHAP = { Listed: 'Calon, belum diundang', Invited: 'Diundang', Coffee_Scheduled: 'Coffee session dijadwalkan', Attended: 'Sudah hadir', Coffee_Session: 'Sudah wawancara',
    Applied: 'Melamar bergabung', Joined_Other: 'Bergabung di chapter lain', Declined: 'Menolak', Rejected: 'Tidak dilanjutkan chapter' };
  function tanggalPendekSheet(iso) { var t = tgl(iso); return t ? isoTanggal(t) : teks(iso); }
  function tampilanSheet(db, sekarang) {
    var k = new Konteks(db, sekarang || new Date());
    var kursi = {}; k.tab('Klasifikasi').forEach(function (r) { kursi[teks(r.id_kursi)] = teks(r.bidang); });
    var acara = {}; k.tab('Events').forEach(function (e) { acara[teks(e.id_event)] = e; });
    var akses = {}; k.tab('Akses').forEach(function (a) { akses[teks(a.id_orang)] = a; });
    var undPer = {};
    k.undanganAktif().forEach(function (u) { var id = teks(u.id_orang_calon); if (id) (undPer[id] = undPer[id] || []).push(u); });
    function nama(id) { var o = teks(id) ? k.orang(id) : null; return o ? teks(o.nama) : ''; }
    function lengkapSponsor(sp) { sp = teks(sp); if (!sp) return ''; if (sp === 'BNI') return 'BNI Indonesia'; var o = k.orang(sp); return o ? teks(o.nama) : (sp.indexOf(AWALAN_LUAR) === 0 ? sp.slice(AWALAN_LUAR.length) : sp); }
    function urut(a, b) { return String(a[0]).toLowerCase() < String(b[0]).toLowerCase() ? -1 : 1; }
    var orang = k.tab('Master');
    var tim = [], member = [], visitor = [];
    orang.forEach(function (o) {
      var wa = teks(o.whatsapp_norm), bidang = teks(o.bisnis);
      if (timPendiri(o)) {
        var a = akses[teks(o.id_orang)];
        tim.push([teks(o.nama), teks(o.kategori), wa, teks(o.email), teks(o.perusahaan), bidang, a ? (benar(a.aktif) ? 'Aktif' : 'Belum aktif') : 'Belum ada kode', teks(o.tanggal_masuk).slice(0, 10)]);
      } else if (teks(o.tahap) === 'Anggota') {
        var a2 = akses[teks(o.id_orang)];
        member.push([teks(o.nama), teks(o.perusahaan), bidang, kursi[teks(o.id_kursi)] || '', wa, teks(o.email), lengkapSponsor(o.id_sponsor), a2 ? (benar(a2.aktif) ? 'Aktif' : 'Belum aktif') : 'Belum ada kode',
          teks(o.jenis_anggota), teks(o.tim), tanggalPendekSheet(o.tanggal_bergabung)]);
      } else if (teks(o.kategori) === 'Calon') {
        var uds = (undPer[teks(o.id_orang)] || []).slice().sort(function (x, y) { return teks(x.tanggal) < teks(y.tanggal) ? -1 : 1; });
        var u = uds[uds.length - 1];
        var ev = u ? acara[teks(u.id_event)] : null;
        var tahap = teks(o.tahap), status = STATUS_TAHAP[tahap] || tahap;
        if (u && (tahap === 'Listed' || tahap === 'Invited' || tahap === 'Attended')) {
          var st = teks(u.status);
          status = st === 'Hadir' ? 'Hadir di acara' : st === 'Terdaftar' ? (teks(u.konfirmasi_oleh) ? 'Terdaftar, sudah dikonfirmasi' : 'Terdaftar, menunggu konfirmasi') : 'Diundang, belum mendaftar';
        }
        if (tahap === 'Coffee_Scheduled' && teks(o.jadwal_cs)) status += ' (' + teks(o.jadwal_cs).replace('T', ' ').slice(0, 16) + ' UTC)';
        var peng = u && teks(u.id_pengundang) ? nama(u.id_pengundang) : nama(o.diajukan_oleh);
        visitor.push([teks(o.nama), teks(o.perusahaan), bidang || (kursi[teks(o.id_kursi)] || ''), wa, teks(o.email), peng, lengkapSponsor(o.sponsor_rencana) || (peng ? peng + ' (pengundang)' : ''), status,
          ev ? tanggalPendekSheet(ev.tanggal) + ' ' + (teks(ev.jenis) === 'BOD' ? 'BOD' : teks(ev.nama_acara)) : '', u && teks(u.konfirmasi_oleh) ? 'Sudah (' + nama(u.konfirmasi_oleh) + ')' : '', ev && perluBayar(ev) && teks(u.status) !== 'Diundang' ? ({ Lunas: 'Lunas', Menunggu: 'Bukti perlu dicek', Ditolak: 'Bukti ditolak' }[teks(u.bayar_status)] || 'Belum bayar') : '', teks(o.sumber)]);
      }
    });
    tim.sort(urut); member.sort(urut); visitor.sort(urut);
    return {
      tim: { tab: 'Tim Peluncuran', kolom: ['Nama lengkap', 'Peran', 'WhatsApp', 'Email', 'Nama bisnis', 'Bidang bisnis', 'Kode akses', 'Masuk'], baris: tim },
      member: { tab: 'Member', kolom: ['Nama lengkap', 'Nama bisnis', 'Bidang bisnis', 'Seat', 'WhatsApp', 'Email', 'Sponsor', 'Kode akses', 'Jenis', 'Tim', 'Bergabung'], baris: member },
      visitor: { tab: 'Visitor', kolom: ['Nama lengkap', 'Nama bisnis', 'Bidang bisnis', 'WhatsApp', 'Email', 'Diundang oleh', 'Sponsor', 'Status sekarang', 'Acara', 'Konfirmasi H-1', 'Pembayaran', 'Sumber'], baris: visitor }
    };
  }

  return {
    jalankan: jalankan,
    tampilanSheet: tampilanSheet,
    jendelaForm: jendelaForm,
    JENIS_FORM: JENIS_FORM,
    bukaTamu: bukaTamu,
    normWa: normWa,
    nomorRonde: nomorRonde,
    batasRonde: batasRonde,
    LENCANA: LENCANA,
    TAHAP_LT: TAHAP_LT,
    _tanpaLog: TANPA_LOG
  };
})();
