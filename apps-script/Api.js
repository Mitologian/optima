/* =====================================================================
   API OPTIMA · endpoint JSON untuk PWA di web/
   Pemilik: Claude. Acuan: KONTRAK.md bagian 6. Logika ada di Inti.js.

   Script Properties yang wajib:
   - DATA_SHEET_ID : ID spreadsheet "Optima - Data Chapter"
   Opsional:
   - BUKTI_FOLDER_ID : folder Drive untuk bukti pembayaran, dibuat otomatis oleh siapkanFolderBukti()
   - EMAIL_PERINGATAN : alamat yang diberi tahu saat masuk dikunci
   ===================================================================== */

function doPost(e) {
  var badan;
  try {
    badan = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return api_json_({ ok: false, pesan: 'Request could not be read.' });
  }
  // Pintu alat Lapis (Optima.js) memakai kunci `aksi`, API app memakai `action`. Satu pintu doPost saja.
  if (badan && badan.aksi && typeof alatLapis_ === 'function') return alatLapis_(badan);
  var kunci = LockService.getScriptLock();
  var tulis = !Inti._tanpaLog[badan.action];
  try {
    if (tulis) kunci.waitLock(20000);
    var db = api_adaptor_();
    var hasil = Inti.jalankan(db, badan, new Date());
    db.simpan();
    api_sesudahTulis_(badan.action, hasil);
    return api_json_(hasil);
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return api_json_({ ok: false, pesan: 'Server error. Try again shortly.' });
  } finally {
    if (tulis) try { kunci.releaseLock(); } catch (x) {}
  }
}

/* Aksi yang mengubah jadwal acara menyegarkan pilihan acara di Google Form (fungsi sinkronPilihan milik Lapis), supaya langsung terlihat.
   Gagalnya sinkron tidak boleh menggagalkan aksi: pemicu tiap jam milik Lapis tetap menjadi jaring pengaman. */
/* Aksi yang mengubah isi pilihan Form: acara dan daftar orang pada "Diundang oleh". */
var AKSI_JADWAL_ = { tambahAcara: true, ubahAcara: true, geserAcara: true, tambahOrang: true, jadikanAnggota: true, ubahOrang: true };
function api_sesudahTulis_(aksi, hasil) {
  if (!hasil || hasil.ok !== true) return;
  // Tab baca-saja (Tim Peluncuran, Member, Visitor) disusun ulang di latar belakang lewat pemicu satu kali, supaya aksi simpan tidak menunggu.
  try {
    if (!Inti._tanpaLog[aksi]) api_jadwalkanTampilan_();
  } catch (err) { console.warn('jadwal tampilan sheet gagal setelah ' + aksi + ': ' + err); }
  if (!AKSI_JADWAL_[aksi]) return;
  // Jendela acara di halaman daftar selalu disegarkan. Dropdown Google Form lama (sinkronPilihan, milik Lapis) hanya bila jendelanya berubah,
  // karena memanggil Forms tiap simpan memperlambat. Pemicu tiap jam milik Lapis tetap menjadi jaring pengaman.
  var berubah = false;
  try { berubah = !!api_segarkanJendelaForm_(); } catch (err) { console.warn('jendela Form gagal setelah ' + aksi + ': ' + err); }
  try {
    if (berubah && typeof sinkronPilihan === 'function') sinkronPilihan();
  } catch (err) {
    console.warn('sinkronPilihan gagal setelah ' + aksi + ': ' + err);
  }
}
/* Pemicu satu kali (3 detik lagi) untuk menyusun tab tampilan, paling sering tiap 30 detik. Pemicu 5 menit tetap jaring pengaman. */
function api_jadwalkanTampilan_() {
  var cache = CacheService.getScriptCache();
  if (cache.get('tampilan_jadwal')) return;
  cache.put('tampilan_jadwal', '1', 30);
  ScriptApp.newTrigger('api_segarkanTampilanTunda_').timeBased().after(3000).create();
}
function api_segarkanTampilanTunda_() {
  try {
    api_segarkanTampilan_(true);
  } catch (err) {
    console.warn('api_segarkanTampilanTunda_: ' + err);
  } finally {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (t.getHandlerFunction() === 'api_segarkanTampilanTunda_') { try { ScriptApp.deleteTrigger(t); } catch (x) {} }
    });
  }
}

/* Pilihan acara di Form hanya memuat acara terdekat (BOD pagi dan Lunch Networking siang Rabu berikutnya), ditambah acara
   custom jenis Other yang dibuka untuk tamu (kolom Events.buka_tamu).
   Fungsi ini mengatur kolom Events.tampil_di_form menurut jam sekarang. Dipanggil tiap 5 menit dan setelah jadwal berubah.
   Mengembalikan true bila ada baris yang berubah. Acara jenis lain disembunyikan dari Form. */
function api_segarkanJendelaForm_() {
  var db = api_adaptor_({ paksa: true });
  var ev = db.baca('Events');
  var buka = Inti.jendelaForm(ev, new Date());
  var berubah = false;
  ev.forEach(function (e) {
    // Hanya acara yang boleh dibuka untuk tamu (BOD, Lunch Networking, atau Other dengan buka_tamu TRUE) yang bisa tampil.
    var mau = Inti.bukaTamu(e) && !!buka[String(e.id_event).trim()];
    var kini = e.tampil_di_form === true || String(e.tampil_di_form).toUpperCase() === 'TRUE';
    if (mau !== kini) { db.ubah('Events', e, { tampil_di_form: mau ? 'TRUE' : 'FALSE' }); berubah = true; }
  });
  return berubah;
}

function api_json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* Tab dan kolom yang ditambahkan setelah KONTRAK versi awal. Dibuat otomatis kalau belum ada. */
var TAB_BARU_ = {
  Pengumuman: ['id_pengumuman', 'tanggal_tayang', 'tanggal_berakhir', 'judul', 'isi', 'poster', 'dibuat_oleh', 'status']
};
var KOLOM_BARU_ = {
  Events: ['pembicara', 'poster', 'pembuka', 'judul_topik', 'biaya', 'tautan_lokasi', 'buka_tamu', 'deskripsi'],
  Master: ['driver', 'tim', 'kode_ajak', 'sponsor_rencana'],
  Undangan: ['konfirmasi_oleh', 'konfirmasi_waktu', 'konfirmasi_acara', 'kode_bayar', 'bukti_bayar', 'bayar_status', 'bayar_waktu', 'bayar_oleh']
};

/* Simpanan sementara hasil baca tab (CacheService), supaya permintaan beruntun tidak membaca sheet berulang.
   - Kunci memuat nomor versi per tab. Setiap tulisan lewat app menaikkan versi tab itu, jadi data lama tidak terpakai lagi.
   - Isi hidup 10 menit sebagai pengaman. Perubahan di luar app dibersihkan lewat: pemicu onEdit (edit tangan di sheet),
     api_bersihkanCache_() yang dipanggil kode Lapis setelah menulis (Form, otomasi), dan tulisan app sendiri.
     Edit lewat API Sheets atau skrip tidak memicu onEdit, jadi baru terlihat setelah paling lama 10 menit atau setelah api_bersihkanCache_().
   - Pemicu waktu api_panaskan_ (tiap 5 menit) memuat ulang semua tab, jadi simpanan selalu hangat dan tidak ada permintaan pertama yang lambat.
     Pasang kedua pemicu sekali dengan menjalankan api_pasangPemicu_() dari editor.
   - Spreadsheet baru dibuka bila ada tab yang belum tersimpan atau ada tulisan. Bila semua tab ada di simpanan, tidak ada panggilan ke sheet. */
var CACHE_DETIK_ = 600;
var CACHE_VERSI_DETIK_ = 21600;
var TANPA_CACHE_ = { Log: true, Responses: true };
/* Kolom yang harus tersimpan sebagai teks (Sheets suka mengubah '07:00' dan '2027-05-24' menjadi waktu atau tanggal). */
var KOLOM_TEKS_ = { Events: ['tanggal', 'jam_mulai', 'jam_selesai'], Jadwal_CS: ['jam'] };
var TAB_CACHE_ = ['Pengaturan', 'Klasifikasi', 'Master', 'Undangan', 'Hadir', 'Events', 'Butuh', 'Wawancara', 'Jadwal_CS', 'Akses', 'Lencana', 'Pengumuman'];

function api_kemas_(baris) {
  return JSON.stringify(baris.map(function (o) { return { b: o._baris, o: o }; }), function (k, v) {
    var mentah = this[k];
    return mentah instanceof Date ? { __d: mentah.getTime() } : v;
  });
}
function api_pulihkan_(teks) {
  return JSON.parse(teks, function (k, v) {
    return v && typeof v === 'object' && !Array.isArray(v) && v.__d !== undefined && Object.keys(v).length === 1 ? new Date(v.__d) : v;
  }).map(function (x) {
    Object.defineProperty(x.o, '_baris', { value: x.b, writable: true, enumerable: false });
    return x.o;
  });
}
/* Dipanggil dari kode lain di proyek ini setelah menulis ke sheet di luar app, supaya app tidak memakai simpanan lama. */
function api_bersihkanCache_() {
  var cache = CacheService.getScriptCache();
  var nama = TAB_CACHE_;
  var baru = String(Date.now()) + Math.floor(Math.random() * 1000);
  nama.forEach(function (n) { cache.put('v_' + n, baru, CACHE_VERSI_DETIK_); });
}

/* Pemicu waktu: muat ulang semua tab ke simpanan supaya selalu hangat. */
function api_panaskan_() {
  var db = api_adaptor_({ paksa: true });
  TAB_CACHE_.forEach(function (n) {
    try { db.baca(n); } catch (err) { console.warn('api_panaskan_ ' + n + ': ' + err); }
  });
  try {
    if (api_segarkanJendelaForm_() && typeof sinkronPilihan === 'function') sinkronPilihan();
  } catch (err) { console.warn('api_panaskan_ jendela Form: ' + err); }
  try { api_segarkanTampilan_(true); } catch (err) { console.warn('api_panaskan_ tampilan sheet: ' + err); }
}

/* Tab baca-saja yang disusun dari Master: Tim Peluncuran (LDC dan LT), Member, dan Visitor (calon dan tamu), dengan nama lengkap,
   bisnis, bidang, WhatsApp, email, sponsor atau pengundang, dan status sekarang. Master tetap satu-satunya sumber data. */
function api_segarkanTampilan_(paksa) {
  var cache = CacheService.getScriptCache();
  if (!paksa && cache.get('tampilan_ts')) return false;
  cache.put('tampilan_ts', '1', 20);
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('DATA_SHEET_ID');
  if (!id) return false;
  var db = api_adaptor_({ paksa: !!paksa });
  var t = Inti.tampilanSheet(db, new Date());
  var ss = SpreadsheetApp.openById(id);
  [['tim', '#1F6FEB'], ['member', '#C8102E'], ['visitor', '#D99A00']].forEach(function (x) { api_tulisTampilan_(ss, t[x[0]], x[1]); });
  return true;
}
function api_tulisTampilan_(ss, t, warna) {
  var sh = ss.getSheetByName(t.tab), baru = !sh;
  if (!sh) sh = ss.insertSheet(t.tab);
  var lebar = t.kolom.length, tinggi = t.baris.length + 1;
  sh.clear();
  var data = [t.kolom].concat(t.baris.map(function (r) { return r.map(function (v) { return v == null ? '' : String(v); }); }));
  var lama = sh.getFilter(); if (lama) lama.remove();
  var area = sh.getRange(1, 1, tinggi, lebar);
  area.setNumberFormat('@');
  area.setValues(data);
  var kepala = sh.getRange(1, 1, 1, lebar);
  kepala.setFontWeight('bold').setFontColor('#FFFFFF').setBackground('#C8102E');
  kepala.setNote('Tab ini disusun otomatis dari data app (tab Master). Jangan diedit di sini, perubahan akan tertimpa.');
  sh.setFrozenRows(1);
  sh.setFrozenColumns(1);
  sh.setTabColor(warna);
  if (baru) { try { sh.autoResizeColumns(1, lebar); } catch (e) {} }
  if (tinggi > 1) { try { area.createFilter(); } catch (e) {} }
}
/* Pemicu onEdit terpasang: edit tangan di sheet langsung membersihkan simpanan. */
function api_saatEdit_() { api_bersihkanCache_(); }
/* Jalankan sekali dari editor Apps Script (aman diulang): memasang pemicu waktu 5 menit dan pemicu onEdit. */
function api_pasangPemicu_() {
  var id = PropertiesService.getScriptProperties().getProperty('DATA_SHEET_ID');
  if (!id) throw new Error('DATA_SHEET_ID belum diisi di Script Properties');
  var ada = {};
  ScriptApp.getProjectTriggers().forEach(function (t) { ada[t.getHandlerFunction()] = true; });
  if (!ada.api_panaskan_) ScriptApp.newTrigger('api_panaskan_').timeBased().everyMinutes(5).create();
  if (!ada.api_saatEdit_) ScriptApp.newTrigger('api_saatEdit_').forSpreadsheet(id).onEdit().create();
  api_panaskan_();
  console.log('Pemicu api_panaskan_ (5 menit) dan api_saatEdit_ (onEdit) terpasang.');
}

/* Adaptor sheet: baca tab (dengan simpanan sementara), tulis per baris. opsi.paksa: lewati simpanan dan isi ulang. */
function api_adaptor_(opsi) {
  opsi = opsi || {};
  var props = PropertiesService.getScriptProperties();
  var idSheet = props.getProperty('DATA_SHEET_ID');
  if (!idSheet) throw new Error('DATA_SHEET_ID belum diisi di Script Properties');
  var ss = null;
  function buka() { if (!ss) ss = SpreadsheetApp.openById(idSheet); return ss; }
  var cache = CacheService.getScriptCache();
  var info = {}; // nama tab -> {sheet, kepala}
  var versi = {}; // nama tab -> nomor versi simpanan

  function versiTab(nama) {
    if (versi[nama]) return versi[nama];
    var v = cache.get('v_' + nama);
    if (!v) { v = String(Date.now()) + Math.floor(Math.random() * 1000); cache.put('v_' + nama, v, CACHE_VERSI_DETIK_); }
    versi[nama] = v;
    return v;
  }
  function naikkanVersi(nama) {
    var v = String(Date.now()) + Math.floor(Math.random() * 1000);
    cache.put('v_' + nama, v, CACHE_VERSI_DETIK_);
    versi[nama] = v;
  }

  function siapkan(nama) {
    if (info[nama]) return info[nama];
    var buku = buka();
    var sh = buku.getSheetByName(nama);
    if (!sh && TAB_BARU_[nama]) {
      // tab yang ditambahkan setelah sheet dibuat: dibuat otomatis supaya deploy tidak menunggu pekerjaan manual
      sh = buku.insertSheet(nama);
      sh.getRange(1, 1, 1, TAB_BARU_[nama].length).setValues([TAB_BARU_[nama]]);
      sh.getRange(2, 1, sh.getMaxRows() - 1, TAB_BARU_[nama].length).setNumberFormat('@');
    }
    if (!sh) throw new Error('Tab tidak ada: ' + nama);
    var lebar = sh.getLastColumn();
    var kepala = lebar ? sh.getRange(1, 1, 1, lebar).getValues()[0].map(function (h) { return String(h).trim(); }) : [];
    (KOLOM_BARU_[nama] || []).forEach(function (h) {
      if (kepala.indexOf(h) < 0) { sh.getRange(1, kepala.length + 1).setValue(h); kepala.push(h); }
    });
    info[nama] = { sheet: sh, kepala: kepala };
    return info[nama];
  }

  return {
    baca: function (nama) {
      var kunci = null;
      if (!TANPA_CACHE_[nama]) {
        kunci = 'd_' + nama + '_' + versiTab(nama);
        var isi = opsi.paksa ? null : cache.get(kunci);
        if (isi) { try { return api_pulihkan_(isi); } catch (err) { /* simpanan rusak, baca ulang dari sheet */ } }
      }
      var t = siapkan(nama);
      var akhir = t.sheet.getLastRow();
      var hasil = [];
      if (akhir >= 2 && t.kepala.length) {
        var nilai = t.sheet.getRange(2, 1, akhir - 1, t.kepala.length).getValues();
        nilai.forEach(function (baris, i) {
          if (baris.every(function (v) { return v === '' || v === null; })) return;
          var o = {};
          t.kepala.forEach(function (h, j) { if (h) o[h] = baris[j]; });
          Object.defineProperty(o, '_baris', { value: i + 2, writable: true, enumerable: false });
          hasil.push(o);
        });
      }
      if (kunci) { try { cache.put(kunci, api_kemas_(hasil), CACHE_DETIK_); } catch (err) { /* terlalu besar untuk simpanan: dilewati */ } }
      return hasil;
    },
    tambah: function (nama, obj) {
      var t = siapkan(nama);
      var baris = t.kepala.map(function (h) { return obj[h] === undefined ? '' : obj[h]; });
      t.sheet.appendRow(baris);
      var nomor = t.sheet.getLastRow();
      (KOLOM_TEKS_[nama] || []).forEach(function (h) {
        var j = t.kepala.indexOf(h);
        if (j >= 0 && obj[h] !== undefined && obj[h] !== '') t.sheet.getRange(nomor, j + 1).setNumberFormat('@').setValue(String(obj[h]));
      });
      if (nama === 'Pengaturan' && obj.kunci === 'rekening_nomor') t.sheet.getRange(nomor, t.kepala.indexOf('nilai') + 1).setNumberFormat('@').setValue(String(obj.nilai));
      Object.defineProperty(obj, '_baris', { value: nomor, writable: true, enumerable: false });
      naikkanVersi(nama);
    },
    ubah: function (nama, obj, perubahan) {
      var t = siapkan(nama);
      if (!obj._baris) throw new Error('Baris tidak diketahui di ' + nama);
      Object.keys(perubahan).forEach(function (k) {
        var j = t.kepala.indexOf(k);
        if (j < 0) return;
        var sel = t.sheet.getRange(obj._baris, j + 1);
        if ((KOLOM_TEKS_[nama] || []).indexOf(k) >= 0 && perubahan[k] !== '') sel.setNumberFormat('@').setValue(String(perubahan[k]));
        else if (nama === 'Pengaturan' && obj.kunci === 'rekening_nomor') sel.setNumberFormat('@').setValue(String(perubahan[k]));   // nol di depan jangan hilang
        else sel.setValue(perubahan[k]);
      });
      naikkanVersi(nama);
    },
    hapus: function (nama, obj) {
      var t = siapkan(nama);
      if (obj._baris) t.sheet.deleteRow(obj._baris);
      naikkanVersi(nama);
    },
    /* Pembatas laju untuk aksi publik: true bila masih boleh, false bila sudah melewati batas dalam jendela waktunya. */
    batasi: function (kunci, maks, detik) {
      var kk = 'optima_bts_' + kunci, n = Number(cache.get(kk) || 0);
      if (n >= maks) return false;
      cache.put(kk, String(n + 1), detik);
      return true;
    },
    /* Bukti pembayaran: berkas privat di Drive pemilik app. Yang disimpan di sheet hanya tautannya. */
    simpanBukti: function (namaBerkas, mime, b64) {
      return folderBukti_().createFile(Utilities.newBlob(Utilities.base64Decode(b64), mime, namaBerkas)).getUrl();
    },
    bacaBukti: function (url) {
      var m = String(url).match(/\/d\/([\w-]{20,})/) || String(url).match(/[?&]id=([\w-]{20,})/);
      if (!m) throw new Error('Tautan bukti tidak dikenali');
      var blob = DriveApp.getFileById(m[1]).getBlob();
      return { jenis: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
    },
    terkunci: function () {
      return cache.get('optima_kunci_masuk') === '1';
    },
    catatGagal: function () {
      var n = Number(cache.get('optima_gagal') || 0) + 1;
      cache.put('optima_gagal', String(n), 600);
      if (n >= 20) {
        cache.put('optima_kunci_masuk', '1', 600);
        cache.remove('optima_gagal');
        var surel = props.getProperty('EMAIL_PERINGATAN');
        if (surel) MailApp.sendEmail(surel, 'Optima: masuk dikunci 10 menit', '20 percobaan kode akses salah dalam 10 menit. Semua masuk dikunci 10 menit.');
      }
    },
    simpan: function () { if (ss) SpreadsheetApp.flush(); }
  };
}

function folderBukti_() {
  var props = PropertiesService.getScriptProperties(), id = props.getProperty('BUKTI_FOLDER_ID');
  if (id) return DriveApp.getFolderById(id);
  var f = DriveApp.createFolder('BNI Optima - Bukti Pembayaran');
  props.setProperty('BUKTI_FOLDER_ID', f.getId());
  return f;
}
/* Jalankan SEKALI dari editor sebelum deploy versi 2027-01-01.2: meminta izin Drive dan membuat folder bukti pembayaran.
   Tanpa izin ini, seluruh API berhenti menjawab setelah deploy. */
function siapkanFolderBukti() { console.log('Folder bukti: ' + folderBukti_().getUrl()); }

/* Uji cepat dari editor: isi kode akses LDC lalu jalankan. */
function api_ujiMasuk() {
  var kode = PropertiesService.getScriptProperties().getProperty('UJI_KODE');
  var hasil = Inti.jalankan(api_adaptor_(), { action: 'beranda', kode: kode }, new Date());
  console.log(JSON.stringify(hasil, null, 2));
}

/* Pembungkus publik: fungsi berakhiran garis bawah tidak muncul di menu Run editor, jadi jalankan ini sekali dari editor. */
function pasangPemicu() { api_pasangPemicu_(); }
