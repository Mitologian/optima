/* BNI Optima · PWA
   Satu berkas, tanpa build. Semua data lewat Api.panggil (lihat KONTRAK.md bagian 6).
   Aturan teks: bahasa app Inggris, tanpa em dash. */
(function () {
  'use strict';

  var S = { kode: '', profil: null, atur: null, cache: {} };
  var $app = document.getElementById('app');
  var $lembar = document.getElementById('lembar');
  var $lembarIsi = $lembar.querySelector('.lembar-isi');
  var $toast = document.getElementById('toast');

  /* ---------- alat ---------- */
  /* Bahasa app: teks di berkas ini tetap Inggris, terjemahannya di bahasa.js (baca keterangan di sana).
     Isi tulisan orang diberi translate="no" supaya tidak ikut diterjemahkan. */
  function confirm(s) { return window.confirm(Bahasa.t(s)); }
  function tombolBahasa() {
    var b = Bahasa.kini();
    return '<button type="button" class="ganti-bahasa" data-bahasa translate="no" aria-label="' + (b === 'id' ? 'Bahasa Indonesia. Switch to English' : 'English. Ganti ke Bahasa Indonesia') + '"><span' + (b === 'id' ? ' class="kini"' : '') + '>ID</span><span' + (b === 'en' ? ' class="kini"' : '') + '>EN</span></button>';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-bahasa]');
    if (!t) return;
    Bahasa.pilih(Bahasa.kini() === 'id' ? 'en' : 'id');
    if (S.profil) rute(); else layarMasuk();
  });
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function simpan(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function ambil(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var HARI = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  /* Label tampilan untuk nilai data. Nilai di sheet tidak berubah. */
  var TAHAP_LABEL = { 'Listed': 'Listed', 'Invited': 'Invited', 'Coffee_Scheduled': 'To interview', 'Attended': 'Present', 'Coffee_Session': 'Interviewed', 'Applied': 'Applied', 'Anggota': 'Joined', 'Joined_Other': 'Joined other chapter', 'Declined': 'Declined', 'Rejected': 'Rejected' };
  var STATUS_UNDANGAN_LABEL = { 'Diundang': 'Invited', 'Terdaftar': 'Registered', 'Hadir': 'Present', 'Bergabung': 'Joined', 'Batal': 'Cancelled' };
  var JENIS_ANGGOTA_LABEL = { 'Founding': 'Founding', 'Core Group': 'Core Group', 'Anggota': 'Member' };
  var PERAN_LABEL = { 'Visitor': 'Visitor', 'Anggota': 'Member', 'LT': 'LT', 'LDC': 'LDC' };
  function lblTahap(t) { return TAHAP_LABEL[t] || t; }
  function lblStatus(t) { return STATUS_UNDANGAN_LABEL[t] || t; }
  function wib(iso) {
    var d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00+07:00') : new Date(iso);
    return new Date(d.getTime() + 7 * 36e5);
  }
  function tglPendek(iso) { if (!iso) return ''; var w = wib(iso); return w.getUTCDate() + ' ' + BULAN[w.getUTCMonth()]; }
  function tglHari(iso) { if (!iso) return ''; var w = wib(iso); return HARI[w.getUTCDay()] + ', ' + w.getUTCDate() + ' ' + BULAN[w.getUTCMonth()]; }
  function lalu(iso) {
    var m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (m < 2) return 'just now';
    if (m < 60) return m + ' min ago';
    var j = Math.floor(m / 60);
    if (j < 24) return j + ' h ago';
    var h = Math.floor(j / 24);
    return h === 1 ? 'yesterday' : h + ' days ago';
  }
  function inisial(n) { return esc(String(n || '?').trim().charAt(0).toUpperCase()); }
  function jamCS(iso) {
    var w = wib(iso);
    var jam = String(w.getUTCHours()).padStart(2, '0') + ':' + String(w.getUTCMinutes()).padStart(2, '0');
    return { jam: jam, hari: HARI[w.getUTCDay()].slice(0, 3) + ' ' + w.getUTCDate() + ' ' + BULAN[w.getUTCMonth()], pendek: w.getUTCDate() + ' ' + BULAN[w.getUTCMonth()] + ' ' + jam };
  }
  function nilaiLokal(iso) {
    if (!iso) return '';
    var w = wib(iso);
    return w.toISOString().slice(0, 16);
  }
  /* Isian seat baru: dipakai saat menjadikan member, menambah member langsung, mengubah seat member, dan tombol + seat. */
  function barisSeat() {
    return (S.cache.kursi || []).filter(function (b) { return b.nomor <= 9; });
  }
  function isianKursiBaru(opsi) {
    opsi = opsi || {};
    return '<div class="kursi-baru"' + (opsi.tampil ? '' : ' hidden') + '>' +
      '<label class="isian"><span>New classification</span><input name="kb_bidang" maxlength="60" autocomplete="off" value="' + esc(opsi.bidang || '') + '" placeholder="Example: Halal catering"></label>' +
      '<label class="isian"><span>Short name on the seat tile (optional)</span><input name="kb_singkat" maxlength="16" autocomplete="off" placeholder="Up to 16 characters"></label>' +
      '<label class="isian"><span>Contact sphere (row)</span><select name="kb_baris">' + barisSeat().map(function (b) {
        return '<option value="' + b.nomor + '"' + (opsi.baris === b.nomor ? ' selected' : '') + '>' + b.nomor + '. ' + esc(b.sphere) + '</option>';
      }).join('') + '</select></label></div>';
  }
  function bacaKursiBaru(f) { return { bidang: f.kb_bidang.value, singkat: f.kb_singkat.value, baris: f.kb_baris.value }; }
  /* Pilihan seat untuk member: seat kosong, atau "seat baru" bila bisnisnya belum ada di daftar. */
  function pilihKursiAnggota(nama, pilih, bidangUsulan) {
    var opsi = '<option value="">Choose a seat</option>';
    barisSeat().forEach(function (b) { b.kursi.forEach(function (x) { if (x.status !== 'terisi' || x.id_kursi === pilih) opsi += '<option value="' + esc(x.id_kursi) + '"' + (x.id_kursi === pilih ? ' selected' : '') + '>' + esc(x.bidang) + '</option>'; }); });
    opsi += '<option value="__baru">+ New classification (not on the list)</option>';
    return '<label class="isian"><span>Classification seat</span><select name="' + nama + '" data-pilih-seat required>' + opsi + '</select></label>' +
      isianKursiBaru({ bidang: bidangUsulan });
  }
  function pasangKursiBaru(el) {
    var sel = el.querySelector('select[data-pilih-seat]');
    var kotak = el.querySelector('.kursi-baru');
    if (!sel || !kotak) return;
    sel.onchange = function () {
      var baru = sel.value === '__baru';
      kotak.hidden = !baru;
      el.querySelector('[name=kb_bidang]').required = baru;
    };
  }
  /* Bagian seat pada data yang dikirim: id_kursi biasa, atau kursi_baru bila memilih seat baru. */
  function dataSeat(f, namaSelect) {
    var v = f[namaSelect].value;
    return v === '__baru' ? { kursi_baru: bacaKursiBaru(f) } : { id_kursi: v };
  }

  /* Isian klasifikasi dengan saran saat mengetik: mencocokkan seat yang masih kosong. Memilih saran mengisi teks dan seat sekaligus;
     mengubah teks sesudahnya melepas seat. Teks bebas tetap boleh bila bidangnya belum ada di daftar. */
  function isianKlasifikasi(o) {
    return '<div class="kombo" data-kombo><label class="isian"><span>' + esc(o.label) + '</span>' +
      '<input name="' + o.nama + '" data-kombo-teks autocomplete="off" placeholder="' + esc(o.placeholder || '') + '"' + (o.wajib ? ' required' : '') + '></label>' +
      '<input type="hidden" name="id_kursi" value=""><ul class="saran" hidden></ul>' +
      (o.baru === false ? '' : '<div class="kursi-baru-mini" data-kombo-baru hidden><p class="kecil" style="margin:0">A new seat will be added for this classification. The launch team places it in the right group later.</p></div>') +
      '</div>';
  }
  /* Seat baru yang dipilih lewat isian klasifikasi: null bila tidak dipakai. */
  function bacaKlasifikasiBaru(f, namaTeks) {
    var w = f.querySelector('[data-kombo]'), p = w && w.querySelector('[data-kombo-baru]');
    if (!p || p.hidden) return null;
    return { bidang: f[namaTeks].value, baris: '' };
  }
  function pasangKlasifikasi(el) {
    el.querySelectorAll('[data-kombo]').forEach(function (w) {
      var inp = w.querySelector('[data-kombo-teks]'), idk = w.querySelector('input[type=hidden]'), ul = w.querySelector('.saran');
      var terpilih = '', panel = w.querySelector('[data-kombo-baru]');
      function modeBaru(on) { if (panel) panel.hidden = !on; }
      function semua() {
        var o = [];
        (S.cache.kursi || []).forEach(function (b) { b.kursi.forEach(function (x) { o.push({ id_kursi: x.id_kursi, bidang: x.bidang, singkat: x.singkat || '', status: x.status, sphere: b.sphere || '' }); }); });
        return o;
      }
      function cocok(q) {
        q = q.toLowerCase().trim();
        if (!q) return [];
        var kata = q.split(/\s+/);
        var semuaSeat = semua();
        // utamakan awal kata ("ca" cocok Catering, Car dealer); bila kosong, cocokkan di tengah kata
        function saring(awalKata) {
          return semuaSeat.filter(function (x) {
            var h = ' ' + (x.bidang + ' ' + x.singkat).toLowerCase().replace(/[^a-z0-9]+/g, ' ');
            return kata.every(function (k) { return h.indexOf(awalKata ? ' ' + k : k) >= 0; });
          });
        }
        var hasil = saring(true);
        if (!hasil.length) hasil = saring(false);
        return hasil.sort(function (a, b) {
          var pa = a.status === 'terisi' ? 1 : 0, pb = b.status === 'terisi' ? 1 : 0;
          if (pa !== pb) return pa - pb;
          var sa = a.bidang.toLowerCase().indexOf(q) === 0 ? 0 : 1, sb = b.bidang.toLowerCase().indexOf(q) === 0 ? 0 : 1;
          return sa - sb || (a.bidang < b.bidang ? -1 : 1);
        }).slice(0, 6);
      }
      function gambar() {
        var h = cocok(inp.value), q = inp.value.trim();
        if (idk.value && inp.value === terpilih) { ul.hidden = true; ul.innerHTML = ''; return; }
        // baris "seat baru" hanya bila belum ada seat (kosong atau penuh) dengan nama yang persis sama
        var adaPersis = semua().some(function (x) { return x.bidang.toLowerCase() === q.toLowerCase(); });
        var tawarBaru = panel && q.length >= 3 && !adaPersis && panel.hidden;
        if (!h.length && !tawarBaru) { ul.hidden = true; ul.innerHTML = ''; return; }
        ul.innerHTML = h.map(function (x) {
          var penuh = x.status === 'terisi';
          return '<li><button type="button" data-id="' + esc(x.id_kursi) + '"' + (penuh ? ' disabled' : '') + '><b>' + esc(x.bidang) + '</b><span class="kecil">' + (penuh ? 'Seat taken' : esc(x.sphere)) + '</span></button></li>';
        }).join('') + (tawarBaru ? '<li><button type="button" data-baru class="baru"><b>+ Add "' + esc(q) + '" as a new seat</b></button></li>' : '');
        ul.hidden = false;
      }
      function pilih(x) { inp.value = x.bidang; terpilih = x.bidang; idk.value = x.id_kursi; modeBaru(false); ul.hidden = true; ul.innerHTML = ''; }
      inp.addEventListener('input', function () {
        if (inp.value !== terpilih) { idk.value = ''; terpilih = ''; }
        if (!inp.value.trim()) modeBaru(false);
        // nama yang persis sama dengan seat kosong langsung tersambung
        var q = inp.value.trim().toLowerCase();
        var persis = q && semua().filter(function (x) { return x.status !== 'terisi' && x.bidang.toLowerCase() === q; })[0];
        if (persis) { pilih(persis); return; }
        gambar();
      });
      ul.addEventListener('click', function (e) {
        if (e.target.closest('button[data-baru]')) { modeBaru(true); idk.value = ''; terpilih = ''; ul.hidden = true; ul.innerHTML = ''; return; }
        var b = e.target.closest('button[data-id]');
        if (!b) return;
        var x = semua().filter(function (z) { return z.id_kursi === b.dataset.id; })[0];
        if (x) pilih(x);
      });
    });
  }
  function waLink(nomor, teks) { return 'https://wa.me/' + (nomor || '') + (teks ? '?text=' + encodeURIComponent(teks) : ''); }

  /* Nomor yang bisa diketuk: langsung membuka chat WhatsApp ke nomor itu. */
  function nomorWa(no) {
    var n = String(no || '').replace(/\D/g, '');
    return n ? '<a class="nomor-wa" href="' + esc(waLink(n)) + '" target="_blank" rel="noopener">+' + esc(n) + '</a>' : '<span class="kecil">No number yet</span>';
  }
  function ikonWa(no, nama) {
    var n = String(no || '').replace(/\D/g, '');
    return n ? '<a class="wa-ikon" href="' + esc(waLink(n)) + '" target="_blank" rel="noopener" aria-label="WhatsApp ' + esc(nama || '') + '">WA</a>' : '';
  }

  function toast(pesan, rayakan) {
    $toast.textContent = pesan;
    $toast.className = 'toast tampil' + (rayakan ? ' rayakan' : '');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { $toast.className = 'toast'; }, rayakan ? 4200 : 2800);
  }

  function bukaLembar(html, siap) {
    $lembarIsi.innerHTML = html;
    $lembar.hidden = false;
    document.body.style.overflow = 'hidden';
    if (siap) siap($lembarIsi);
  }
  function tutupLembar() { $lembar.hidden = true; document.body.style.overflow = ''; }
  $lembar.addEventListener('click', function (e) { if (e.target.hasAttribute('data-tutup')) tutupLembar(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') tutupLembar(); });

  /* Cepat dibuka: jawaban bacaan terakhir langsung dipakai, lalu diperbarui diam-diam di belakang.
     Bila isinya berubah, layar yang sedang terbuka digambar ulang. Aksi tulis mengosongkan simpanan. */
  var BACA_CEPAT = { beranda: 1, kursi: 1, kursiDetail: 1, papan: 1, pengumuman: 1, undanganSaya: 1, calonSaya: 1, usulanSaya: 1, daftarAnggota: 1, riwayatRonde: 1, acara: 1, perluCek: 1, anggota: 1, tamuPekanIni: 1, jadwalCS: 1, slotCS: 1, regroup: 1, kontak: 1, orangSemua: 1, orangDetail: 1, bacaPengaturan: 1, ringkas: 1, kandidatDriver: 1, daftarHadir: 1, lihatTab: 1, acaraCheckin: 1, timPapan: 1, timDaftar: 1 };
  var SEGAR_DETIK = 8, BASI_MENIT = 720;
  var simpanan = {}, sedangMuat = {}, tundaSimpan = 0;
  /* Simpanan juga disimpan di HP supaya app yang dibuka ulang langsung menampilkan data terakhir, lalu diperbarui di belakang. */
  function simpanSimpanan() {
    clearTimeout(tundaSimpan);
    tundaSimpan = setTimeout(function () {
      if (!S.kode) return;
      var teksSimpan = JSON.stringify({ kode: S.kode, data: simpanan });
      if (teksSimpan.length < 1500000) simpan('optima_cache', teksSimpan);
    }, 600);
  }
  function muatSimpanan(kode) {
    try {
      var c = JSON.parse(ambil('optima_cache') || 'null');
      if (c && c.kode === kode && c.data) simpanan = c.data;
    } catch (e) {}
  }
  function bersihkanLokal() { simpan('optima_cache', null); simpan('optima_awal', null); }
  function kosongkanSimpanan() { simpanan = {}; sedangMuat = {}; kosongVersi++; simpan('optima_cache', null); }
  function layarSibuk() {
    var a = document.activeElement;
    return !$lembar.hidden || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  /* Umpan balik tiap simpan: pil "Saving..." langsung muncul saat data dikirim, lalu "Saved" atau "Not saved".
     Selama menyimpan, tombol redup dan tidak bisa ditekan dua kali. Garis tipis di atas menandai bacaan yang sedang dimuat. */
  var $simpan = document.getElementById('simpan'), $garis = document.getElementById('muat-garis');
  var sedangSimpan = 0, sedangBaca = 0, tundaSimpan = null, tundaLama = null, tundaGaris = null;
  function ikonSimpan(jenis) {
    return jenis === 'ok' ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
      : jenis === 'gagal' ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>' : '<i class="putar-simpan"></i>';
  }
  function tampilSimpan(jenis, teks) {
    clearTimeout(tundaSimpan);
    $simpan.className = 'simpan tampil ' + jenis;
    $simpan.innerHTML = ikonSimpan(jenis) + '<span>' + esc(teks) + '</span>';
    if (jenis !== 'proses') tundaSimpan = setTimeout(function () { $simpan.className = 'simpan'; }, jenis === 'ok' ? 1400 : 4500);
  }
  // Tombol yang baru saja diketuk ikut berubah: "Saving..." lalu hijau "Saved" (bila masih ada di layar). Pil di atas tetap tampil.
  var tombolAktif = null, tombolWaktu = 0, tombolAsli = null;
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button.tombol, .lembar-isi button[type=submit]');
    if (b && !b.classList.contains('sedang-simpan')) { tombolAktif = b; tombolWaktu = Date.now(); }
  }, true);
  function tombolMulai() {
    if (!tombolAktif || Date.now() - tombolWaktu > 2000 || !document.body.contains(tombolAktif) || tombolAsli) return;
    tombolAsli = { el: tombolAktif, html: tombolAktif.innerHTML };
    tombolAktif.classList.add('sedang-simpan');
    tombolAktif.innerHTML = '<i class="putar-simpan"></i><span>Saving...</span>';
  }
  function tombolSelesai(ok) {
    var t = tombolAsli; tombolAsli = null; tombolAktif = null;
    if (!t || !document.body.contains(t.el)) return;
    if (!ok) { t.el.classList.remove('sedang-simpan'); t.el.innerHTML = t.html; return; }
    t.el.classList.remove('sedang-simpan'); t.el.classList.add('tersimpan');
    t.el.innerHTML = '<svg viewBox="0 0 20 20" class="ikon-simpan" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Saved</span>';
    setTimeout(function () { if (document.body.contains(t.el)) { t.el.classList.remove('tersimpan'); t.el.innerHTML = t.html; } }, 1100);
  }
  function mulaiSimpan() {
    sedangSimpan++;
    document.body.classList.add('menyimpan');
    tombolMulai();
    tampilSimpan('proses', 'Saving...');
    clearTimeout(tundaLama);
    tundaLama = setTimeout(function () { if (sedangSimpan) tampilSimpan('proses', 'Still saving, please wait...'); }, 7000);
  }
  function selesaiSimpan(ok) {
    sedangSimpan = Math.max(0, sedangSimpan - 1);
    if (sedangSimpan) return;
    clearTimeout(tundaLama);
    document.body.classList.remove('menyimpan');
    tombolSelesai(ok);
    tampilSimpan(ok ? 'ok' : 'gagal', ok ? 'Saved' : 'Not saved');
  }
  function mulaiBaca() {
    sedangBaca++;
    clearTimeout(tundaGaris);
    tundaGaris = setTimeout(function () { if (sedangBaca) $garis.className = 'muat-garis aktif'; }, 350);
  }
  function selesaiBaca() {
    sedangBaca = Math.max(0, sedangBaca - 1);
    if (!sedangBaca) { clearTimeout(tundaGaris); $garis.className = 'muat-garis'; }
  }
  async function api(aksi, data) {
    if (!BACA_CEPAT[aksi]) {
      var catat = aksi !== 'masuk';
      if (catat) mulaiSimpan();
      var w, berhasil = false;
      try { w = await Api.panggil(aksi, data); berhasil = !!(w && w.ok); } finally { if (catat) selesaiSimpan(berhasil); }
      if (!w.ok && /Access code not recognized/.test(w.pesan || '') && aksi !== 'masuk') keluar();
      if (w.ok && aksi !== 'masuk') kosongkanSimpanan();
      return w;
    }
    var kunci = aksi + '|' + JSON.stringify(data || {});
    var c = simpanan[kunci], umur = c ? (Date.now() - c.t) / 1000 : Infinity;
    if (c && umur < BASI_MENIT * 60) {
      if (umur > SEGAR_DETIK && !sedangMuat[kunci]) {
        sedangMuat[kunci] = true;
        var versi = kosongVersi;
        Api.panggil(aksi, data).then(function (baru) {
          delete sedangMuat[kunci];
          if (versi !== kosongVersi || !baru.ok) return;
          var beda = JSON.stringify(baru) !== JSON.stringify(c.r);
          simpanan[kunci] = { r: baru, t: Date.now() };
          simpanSimpanan();
          if (beda && S.aktif && !layarSibuk()) S.aktif.fn(S.aktif.isi, S.aktif.sub);
        });
      }
      return JSON.parse(JSON.stringify(c.r));
    }
    mulaiBaca();
    var r;
    try { r = await Api.panggil(aksi, data); } finally { selesaiBaca(); }
    if (!r.ok && /Access code not recognized/.test(r.pesan || '')) keluar();
    if (r.ok) { simpanan[kunci] = { r: JSON.parse(JSON.stringify(r)), t: Date.now() }; simpanSimpanan(); }
    return r;
  }
  var kosongVersi = 0;

  var isLT = function () { return S.profil && (S.profil.peran === 'LT' || S.profil.peran === 'LDC'); };
  var isLDC = function () { return S.profil && S.profil.peran === 'LDC'; };

  /* ---------- ikon ---------- */
  var IK = {
    misi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>',
    kursi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5" fill="currentColor"/></svg>',
    undang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4z"/></svg>',
    papan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 21V11M16 21V7M12 21V3M4 21h16"/></svg>',
    minggu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="2"/><path d="M16 2.5v4M8 2.5v4M3 10h18"/></svg>',
    tim: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .8 3.2 2.5 3.6 5.2"/></svg>',
    L_UNDANGAN_PERTAMA: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4z"/></svg>',
    L_TAMU_DATANG: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21V4a1 1 0 0 1 1-1h9v18"/><path d="M13 3h4a1 1 0 0 1 1 1v17"/><path d="M10 12h.01"/><path d="M2 21h20"/></svg>',
    L_SPONSOR_PERTAMA: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/></svg>',
    L_TIGA_KURSI: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="9" width="6" height="6" rx="1" fill="currentColor"/><rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor"/><rect x="16" y="9" width="6" height="6" rx="1" fill="currentColor"/></svg>',
    L_RABU_5: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>'
  };

  /* ---------- kerangka ---------- */
  function menu() {
    var m = [{ id: 'misi', label: 'Home' }];
    m.push({ id: 'undang', label: 'My list' });
    m.push({ id: 'minggu', label: 'Event' });
    m.push({ id: 'kursi', label: 'Seats' });
    if (!isLT()) m.push({ id: 'papan', label: 'Board' });
    if (isLT()) m.push({ id: 'tim', label: 'Team' });
    return m;
  }

  function kerangka(aktif) {
    var nav = menu().map(function (x) {
      return '<a href="#' + x.id + '"' + (x.id === aktif ? ' aria-current="page"' : '') + '>' + IK[x.id] + '<span>' + x.label + '</span></a>';
    }).join('');
    $app.innerHTML =
      '<header class="kepala"><div class="kepala-dalam">' +
        '<div class="merek"><b>BNI</b><span>' + esc(S.atur.nama_chapter) + '</span></div>' +
        '<span class="fase" translate="no">' + esc(S.profil.nama_depan || S.profil.nama || '') + '</span>' + tombolBahasa() +
        '<button type="button" class="bulat" id="b-tur" aria-label="App tour">?</button>' +
        '<button type="button" class="bulat" id="keluar" aria-label="Log out"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9"/></svg></button>' +
      '</div></header>' +
      '<main class="wadah" id="isi"><div class="muat" style="margin-top:22px"></div><div class="muat"></div></main>' +
      '<nav class="nav" aria-label="Main menu">' + nav + '</nav>';
    document.getElementById('b-tur').onclick = function () { mulaiTur(false); };
    document.getElementById('keluar').onclick = function () {
      bukaLembar('<h2>Log out of the app?</h2><p class="kecil" style="margin:6px 0 14px">The access code must be entered again to log in.</p><button class="tombol" id="ya-keluar">Log out</button><div class="baris-tombol"><button class="tombol kedua" data-tutup>Cancel</button></div>', function (el) {
        el.querySelector('#ya-keluar').onclick = function () { tutupLembar(); keluar(); };
        el.querySelector('[data-tutup]').onclick = tutupLembar;
      });
    };
    return document.getElementById('isi');
  }

  function keluar() {
    tutupTur(false);
    simpan('optima_kode', null); bersihkanLokal();
    S.kode = ''; S.profil = null; S.atur = null; S.aktif = null; kosongkanSimpanan();
    Api.setKode('');
    location.hash = '';
    layarMasuk();
  }

  /* ---------- masuk ---------- */
  function layarMasuk(pesan) {
    var hias = '';
    // 32 kotak: sebagian terisi (merah), beberapa diundang (merah muda), sisanya kursi kosong
    var pola = [0, 1, 3, 6, 9, 10, 12, 15, 17, 18, 22, 27, 28, 31];
    var diundang = [2, 13, 21, 25];
    for (var i = 0; i < 32; i++) hias += '<i class="' + (pola.indexOf(i) >= 0 ? 'isi' : (diundang.indexOf(i) >= 0 ? 'undang' : '')) + '" style="animation-delay:' + (i * 18) + 'ms"></i>';
    $app.innerHTML =
      '<div class="masuk"><div class="masuk-bahasa">' + tombolBahasa() + '</div>' +
        '<div class="merek-besar"><small>BNI CHAPTER</small><span>OPTIMA</span></div>' +
        '<p class="tagline-masuk">Optimal Network, Optimal Profits</p>' +
        '<p class="kecil" style="margin-top:6px">One classification per seat. Fill them together.</p>' +
        '<div class="kisi-hias">' + hias + '</div>' +
        '<form id="f-masuk">' +
          '<label class="isian"><span>Access code</span><input class="kode" name="kode" maxlength="8" autocomplete="one-time-code" autocapitalize="characters" required></label>' +
          (pesan ? '<p class="pesan-salah">' + esc(pesan) + '</p>' : '') +
          '<button class="tombol" type="submit">Log in</button>' +
        '</form>' +
        '<p class="kecil redup" style="margin-top:14px">The access code is shared by Coach Dedy or the launch team.</p>' +
        (Api.tiruan ? '<div class="petunjuk-tiruan"><b>Sample mode.</b> Mock data, not connected to the sheet. Try code <b>LDC001</b> (Coach Dedy), <b>LT0001</b> (launch team), or <b>AGT001</b> (member).</div>' : '') +
      '</div>';
    var f = document.getElementById('f-masuk');
    f.onsubmit = async function (e) {
      e.preventDefault();
      var tombol = f.querySelector('button');
      tombol.disabled = true; tombol.textContent = 'Checking...';
      var ok = await coba(f.kode.value.trim().toUpperCase());
      if (!ok.ok) layarMasuk(ok.pesan);
    };
  }

  /* Memanaskan simpanan: layar lain yang mungkin dibuka berikutnya dimuat diam-diam. */
  function panaskan() {
    if (!S.profil) return;
    ['kursi', 'pengumuman', 'undanganSaya'].concat(isLT() ? ['calonSaya', 'acara', 'anggota'].concat(isLDC() ? ['orangSemua', 'timDaftar'] : []) : ['papan', 'timPapan']).forEach(function (a) { api(a, a === 'calonSaya' ? {} : undefined); });
  }

  async function coba(kode) {
    Api.setKode(kode);
    var r = await Api.panggil('masuk');
    if (!r.ok) { Api.setKode(''); return r; }
    S.kode = kode; S.profil = r.profil; S.atur = r.pengaturan;
    simpan('optima_kode', kode);
    simpan('optima_awal', JSON.stringify({ kode: kode, profil: r.profil, atur: r.pengaturan }));
    if (!location.hash) location.hash = '#misi'; else rute();
    setTimeout(panaskan, 1500);
    return r;
  }

  /* ---------- rute ---------- */
  function rute() {
    if (tur && !turPindah) tutupTur(false);
    if (!S.profil) return;
    var h = (location.hash || '#misi').slice(1).split('-');
    var ada = menu().map(function (x) { return x.id; }).concat(['skrip']);
    var layar = ada.indexOf(h[0]) >= 0 ? h[0] : 'misi';
    tutupLembar();
    var isi = kerangka(layar === 'skrip' ? 'undang' : layar);
    window.scrollTo(0, 0);
    var fn = ({ misi: layarMisi, kursi: layarKursi, undang: layarUndang, minggu: layarMinggu, papan: layarPapan, tim: layarTim, skrip: layarSkrip })[layar];
    S.aktif = { fn: fn, isi: isi, sub: h[1] };
    fn(isi, h[1]);
    if (!tur && !turSudah()) setTimeout(function () { if (S.profil && !tur && !turSudah() && $lembar.hidden) mulaiTur(!(turData()[S.profil.id_orang] >= 2)); }, 500);
  }
  window.addEventListener('hashchange', rute);

  /* ---------- MISI ---------- */
  /* Grafik pertumbuhan: sumbu waktu tetap dari awal chapter sampai Grand Launch. Garis anggota tumbuh ke kanan seiring waktu dan naik seiring
     anggota baru, dibandingkan dengan jalur rencana (putus-putus) menuju gerbang ESM dan Grand Launch. */
  function grafikMisi(m) {
    var W = 320, H = 132, kiri = 8, kanan = 84, atas = 18, bawah = 28;
    var t = function (iso) { var d = new Date(iso).getTime(); return isNaN(d) ? null : d; };
    var tNow = t(m.sekarang) || Date.now();
    var t0 = t(m.mulai) || (tNow - 7 * 864e5);
    var tEsm = m.tanggal_esm ? t(m.tanggal_esm + 'T00:00:00+07:00') : null;
    var tLaunch = m.tanggal_launch ? t(m.tanggal_launch + 'T00:00:00+07:00') : null;
    var t1 = Math.max(tLaunch || 0, tNow + 14 * 864e5);
    var ymax = Math.max(m.gerbang[2], m.anggota) * 1.08;
    var x = function (ms) { return kiri + Math.min(1, Math.max(0, (ms - t0) / (t1 - t0))) * (W - kiri - kanan); };
    var y = function (v) { return atas + (H - atas - bawah) * (1 - v / ymax); };
    var nama = ['ESM', 'Core Group', 'Launch'];
    var garis = m.gerbang.map(function (g, i) {
      var lewat = m.anggota >= g;
      return '<line x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(g) + '" y2="' + y(g) + '" class="g-gerbang' + (lewat ? ' lewat' : '') + '"/>' +
        '<text x="' + (W - kanan + 6) + '" y="' + (y(g) + 4) + '" class="g-label' + (lewat ? ' lewat' : '') + '">' + g + ' ' + nama[i] + '</text>';
    }).join('');
    // titik anggota: awal chapter (0), akhir tiap ronde yang sudah lewat, dan hari ini
    var data = (m.riwayat || []).filter(function (d) { return t(d.selesai) !== null; });
    var tHari = Math.max(tNow, t0);   // sebelum Day 1: titik hari ini ditaruh di awal sumbu
    var pts = [[t0, 0]];
    data.forEach(function (d) { var ms = t(d.selesai); if (ms < tNow && ms > t0) pts.push([ms, d.jumlah]); });
    pts.push([tHari, m.anggota]);
    var titik = pts.map(function (q) { return x(q[0]).toFixed(1) + ',' + y(q[1]).toFixed(1); });
    var area = '<path class="g-area" d="M' + x(pts[0][0]).toFixed(1) + ',' + y(0).toFixed(1) + ' L' + titik.join(' L') + ' L' + x(tHari).toFixed(1) + ',' + y(0).toFixed(1) + ' Z"/>';
    var jalur = '<polyline class="g-garis" points="' + titik.join(' ') + '"/>';
    // jalur rencana: 0 di awal, gerbang ESM pada tanggal ESM, gerbang Core Group pada tanggalnya (akhir fase BOD), gerbang Launch pada tanggal Grand Launch
    var tCore = m.tanggal_core_group ? t(m.tanggal_core_group + 'T00:00:00+07:00') : null;
    var tDay1 = m.tanggal_mulai ? t(m.tanggal_mulai + 'T00:00:00+07:00') : null;
    var rencana = [[tDay1 && tDay1 > t0 && tDay1 < t1 ? tDay1 : t0, 0]];
    if (tEsm && tEsm > t0 && tEsm < t1) rencana.push([tEsm, m.gerbang[0]]);
    if (tCore && tCore > (tEsm || t0) && tCore < t1) rencana.push([tCore, m.gerbang[1]]);
    if (tLaunch && tLaunch > t0) rencana.push([tLaunch, m.gerbang[2]]);
    var jalurRencana = rencana.length > 1 ? '<polyline class="g-rencana" points="' + rencana.map(function (q) { return x(q[0]).toFixed(1) + ',' + y(q[1]).toFixed(1); }).join(' ') + '"/>' : '';
    var penandaEsm = tEsm && tEsm > t0 && tEsm < t1 ? '<line class="g-esm" x1="' + x(tEsm).toFixed(1) + '" x2="' + x(tEsm).toFixed(1) + '" y1="' + atas + '" y2="' + y(0).toFixed(1) + '"/>' +
      '<text class="g-tgl" text-anchor="middle" x="' + x(tEsm).toFixed(1) + '" y="' + (atas - 4) + '">ESM ' + esc(tglPendek(m.tanggal_esm)) + '</text>' : '';
    // penanda official start (Day 1): garis putus-putus dengan label; label rata kiri bila terlalu dekat tepi
    var penandaDay1 = tDay1 && tDay1 >= t0 && tDay1 < t1 ? '<line class="g-esm" x1="' + x(tDay1).toFixed(1) + '" x2="' + x(tDay1).toFixed(1) + '" y1="' + atas + '" y2="' + y(0).toFixed(1) + '"/>' +
      '<text class="g-tgl" text-anchor="' + (x(tDay1) < 40 ? 'start' : 'middle') + '" x="' + x(tDay1).toFixed(1) + '" y="' + (atas - 4) + '">Day 1 ' + esc(tglPendek(m.tanggal_mulai)) + '</text>' : '';
    var penandaLaunch = tLaunch ? '<text class="g-tgl" text-anchor="end" x="' + (W - kanan) + '" y="' + (H - 6) + '">Launch ' + esc(tglPendek(m.tanggal_launch)) + '</text>' : '';
    // sentuh: satu kolom per ronde yang sudah lewat, ditambah hari ini
    var sentuhData = data.filter(function (d) { return t(d.selesai) < tNow; }).map(function (d) { return { selesai: d.selesai, jumlah: d.jumlah }; });
    sentuhData.push({ selesai: m.sekarang, jumlah: m.anggota, kini: true });
    var lebarMin = 10;
    var sentuh = sentuhData.map(function (d, i) {
      var cx = x(t(d.selesai) || tNow);
      return '<rect class="g-sentuh" x="' + (cx - lebarMin / 2).toFixed(1) + '" y="0" width="' + lebarMin + '" height="' + H + '" data-i="' + i + '"/>';
    }).join('');
    var ujung = '<circle class="g-ujung" cx="' + x(tHari).toFixed(1) + '" cy="' + y(m.anggota).toFixed(1) + '" r="5"/>';
    return '<div class="grafik" data-titik="' + esc(JSON.stringify(sentuhData)) + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Member growth over time, now ' + m.anggota + ' members">' +
        '<line x1="' + kiri + '" x2="' + (W - kanan) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="g-dasar"/>' +
        garis + penandaDay1 + penandaEsm + jalurRencana + area + jalur +
        '<line class="g-silang" x1="0" x2="0" y1="' + atas + '" y2="' + y(0) + '" style="display:none"/>' +
        ujung +
        '<text class="g-tgl" x="' + kiri + '" y="' + (H - 6) + '">' + esc(tglPendek(m.mulai)) + '</text>' +
        penandaLaunch +
        sentuh +
      '</svg><p class="g-info">Solid line: members so far. Dashed: plan from Day 1 to Grand Launch. Tap for weekly totals.</p></div>';
  }

  function pasangGrafik(akar) {
    var g = akar.querySelector('.grafik');
    if (!g) return;
    var data = JSON.parse(g.dataset.titik);
    var info = g.querySelector('.g-info');
    var awalInfo = info.textContent;
    var silang = g.querySelector('.g-silang');
    g.querySelectorAll('.g-sentuh').forEach(function (r) {
      var tunjuk = function () {
        var d = data[Number(r.dataset.i)];
        var cx = Number(r.getAttribute('x')) + Number(r.getAttribute('width')) / 2;
        silang.setAttribute('x1', cx); silang.setAttribute('x2', cx); silang.style.display = '';
        info.textContent = d.kini ? 'Today: ' + d.jumlah + ' members' : 'Week ending ' + tglHari(d.selesai) + ': ' + d.jumlah + ' members';
      };
      r.addEventListener('click', tunjuk);
      r.addEventListener('mouseenter', tunjuk);
    });
  }

  function kartuMisi(m, st) {
    var sisa = Math.max(0, m.target - m.anggota);
    var sub = sisa ? sisa + ' more members to reach ' + (m.target === m.gerbang[0] ? 'ESM' : m.target === m.gerbang[1] ? 'the Core Group' : 'Grand Launch')
                   : 'Target for this phase reached. On to the next gate.';
    var hari = m.hari_ke_esm ? [m.hari_ke_esm, 'days to ESM'] : m.hari_ke_launch ? [m.hari_ke_launch, 'days to Grand Launch'] : null;
    var gold = st ? goldBaris(st) : '';
    return '<section class="kartu misi">' +
      '<div class="label">Chapter Mission</div>' +
      '<div class="angka">' + m.anggota + ' <small>/ ' + m.target + ' members</small></div>' +
      '<div class="sub">' + esc(sub) + '.</div>' +
      '<div class="ubin-misi">' +
        (hari ? '<div><b>' + hari[0] + '</b><span>' + hari[1] + '</span></div>' : '') +
        '<div><b>' + m.anggota_baru_pekan + '</b><span>new members this week</span></div>' +
      '</div>' +
      grafikMisi(m) + gold +
    '</section>';
  }
  function goldBaris(st) {
    var n = st.sponsor, maks = st.target_gold || 6;
    return '<div class="gold-baris"><span>Gold path</span><div class="bilah' + (n >= maks ? ' emas' : '') + '"><i style="width:' + Math.min(100, n / maks * 100) + '%"></i></div><b>' + n + ' / ' + maks + '</b></div>';
  }

  /* ---------- pengumuman, poster, gold ---------- */
  function urlPoster(u) {
    u = String(u || '');
    var m = u.match(/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/) || u.match(/^https:\/\/drive\.google\.com\/open\?id=([\w-]+)/);
    return m ? 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w800' : u;
  }
  /* Poster sebagai file untuk dibagikan bersama teks (lembar berbagi HP, lalu pilih WhatsApp).
     Gambar diambil lebih dulu saat layar dibuka, karena berbagi harus terjadi langsung saat diketuk.
     Bila HP atau sumber gambar tidak mengizinkan, kembali ke teks saja. */
  var POSTER_FILE = {};
  function siapkanPoster(u) {
    if (!u || POSTER_FILE[u] !== undefined || !navigator.canShare) return;
    POSTER_FILE[u] = null;
    fetch(urlPoster(u), { mode: 'cors' }).then(function (r) { return r.ok ? r.blob() : null; }).then(function (b) {
      if (!b || !/^image\//.test(b.type)) return;
      var f = new File([b], 'poster.' + (b.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg'), { type: b.type });
      if (navigator.canShare({ files: [f] })) POSTER_FILE[u] = f;
    }).catch(function () {});
  }
  function bisaBagiPoster(u) { return !!(u && POSTER_FILE[u]); }
  // true bila lembar berbagi terbuka (atau dibatalkan pengguna), false bila harus kembali ke teks saja
  async function bagiPoster(u, teks) {
    var f = POSTER_FILE[u];
    if (!f) return false;
    salinTeks(teks);   // cadangan: sebagian HP membuang teks saat ada gambar, jadi teks juga ada di papan klip
    try { await navigator.share({ files: [f], text: teks }); return true; }
    catch (e) { return e && e.name === 'AbortError'; }
  }

  function kartuPoster(u) {
    if (!u) return '';
    var ok = /^https:\/\//i.test(u) || /^data:image\//i.test(u);
    if (!ok) return '';
    return '<a class="poster" href="' + esc(u) + '" target="_blank" rel="noopener"><img class="poster-img" src="' + esc(urlPoster(u)) + '" alt="Poster" loading="lazy"><span class="poster-tautan">Open poster</span></a>';
  }
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('poster-img')) { t.remove(); }
  }, true);

  function kartuPengumuman(daftar) {
    if (!daftar.length) return '';
    function satu(a, buka) {
      return '<details class="pengumuman"' + (buka ? ' open' : '') + '><summary><b translate="no">' + esc(a.judul) + '</b><em>' + esc(lalu(a.tanggal_tayang)) + '</em></summary>' +
        '<p translate="no">' + esc(a.isi).replace(/\n/g, '<br>') + '</p>' + kartuPoster(a.poster) +
        '<p class="kecil redup">By ' + esc(a.oleh) + (a.tanggal_berakhir ? ' · until ' + esc(tglPendek(a.tanggal_berakhir)) : '') + '</p></details>';
    }
    var lama = daftar.slice(1, 4);
    return '<section class="kartu sorotan-info"><div class="langkah-atas"><span class="chip merah">Announcement</span></div>' + satu(daftar[0], true) +
      (lama.length ? '<details class="lipat-kecil"><summary>' + lama.length + ' earlier</summary>' + lama.map(function (a) { return satu(a, false); }).join('') + '</details>' : '') + '</section>';
  }

  function kartuLangkah(b, pipa, cek) {
    var st = b.saya, min = st.target_nama_min, maks = st.target_nama_maks, n = st.nama_daftar;
    var judul, isi, tombol, href;
    var tunggu = pipa ? pipa.filter(function (c) { return ['Listed', 'Invited', 'Attended'].indexOf(c.tahap) >= 0; }).length : 0;
    var cs = pipa ? pipa.filter(function (c) { return c.tahap === 'Coffee_Scheduled'; }).length : 0;
    if (isLT() && cek) {
      judul = 'Check sign-ups'; href = '#tim'; tombol = 'Open interviews';
      isi = cek + ' sign-up' + (cek > 1 ? 's' : '') + ' need a decision, so guests are matched to the right inviter.';
    } else if (b.ronde.acara_berikut && st.undangan_ronde < 1 && st.siap_undang > 0) {
      // Mengundang lebih penting daripada menambah nama: satu undangan sebelum Rabu malam.
      judul = 'Invite one Visitor'; href = '#undang'; tombol = 'Open my list';
      isi = st.siap_undang + ' name' + (st.siap_undang > 1 ? 's' : '') + ' ready to invite. Send one invitation on WhatsApp before Wednesday night.';
    } else if (n < min) {
      judul = 'Add prospect names'; href = '#undang-tambah'; tombol = 'Add a name';
      isi = (min - n) + ' more names to reach the minimum of ' + min + '. Type their business and the app suggests the seat.';
    } else if (isLT() && tunggu) {
      judul = 'Set coffee sessions'; href = '#tim'; tombol = 'Open interviews';
      isi = tunggu + ' prospect' + (tunggu > 1 ? 's' : '') + ' waiting for a coffee session date.';
    } else if (isLT() && cs) {
      judul = 'Follow up interviews'; href = '#tim'; tombol = 'Open interviews';
      isi = cs + ' interview' + (cs > 1 ? 's' : '') + ' scheduled. After each one, tap Applied when the prospect is accepted.';
    } else if (n < maks) {
      judul = 'Keep building the name list'; href = '#undang-tambah'; tombol = 'Add a name';
      isi = 'Minimum of ' + min + ' reached. Goal is ' + maks + ' names.';
    } else {
      var adaAcara = !!b.ronde.acara_berikut;
      judul = 'All steps done'; href = adaAcara ? '#minggu' : '#kursi'; tombol = adaAcara ? 'See events' : 'View seats';
      isi = 'Goal of ' + maks + ' names reached' + (adaAcara ? ' and this Wednesday mission is done.' : '.');
    }
    var api = b.saya.rabu_beruntun > 0 ? '<span class="chip emas">' + b.saya.rabu_beruntun + ' Wednesday streak</span>' : '';
    return '<section class="kartu langkah"><div class="langkah-atas"><span class="chip merah">Next step</span>' + api + '</div>' +
      '<h2>' + esc(judul) + '</h2><p class="kecil">' + esc(isi) + '</p>' +
      '<div class="bilah-ganda"><div class="bilah' + (n >= min ? ' emas' : '') + '"><i style="width:' + Math.min(100, n / maks * 100) + '%"></i></div><span class="tanda-min" style="left:' + (min / maks * 100) + '%"></span></div>' +
      '<p class="kecil redup" style="margin:6px 0 12px">' + n + ' of ' + maks + ' names (minimum ' + min + ')</p>' +
      '<div class="baris-tombol"><a class="tombol" href="' + href + '">' + esc(tombol) + '</a></div></section>';
  }

  function lipat(judul, info, isi, buka) {
    return '<details class="lipat"' + (buka ? ' open' : '') + '><summary><span>' + judul + '</span><em>' + info + '</em></summary>' + isi + '</details>';
  }

  function sorotan(undangan) {
    var dilihat = {};
    try { dilihat = JSON.parse(ambil('optima_dilihat') || '{}'); } catch (e) {}
    return undangan.filter(function (u) {
      return (u.status === 'Hadir' || u.status === 'Bergabung') && !dilihat[u.id_undangan + u.status];
    });
  }
  function tandaiDilihat(daftar) {
    var dilihat = {};
    try { dilihat = JSON.parse(ambil('optima_dilihat') || '{}'); } catch (e) {}
    daftar.forEach(function (u) { dilihat[u.id_undangan + u.status] = 1; });
    simpan('optima_dilihat', JSON.stringify(dilihat));
  }

  async function layarMisi(isi) {
    var tugas = [api('beranda'), isLT() ? api('calonSaya', {}) : Promise.resolve(null), api('pengumuman'), api('undanganSaya'), isLT() ? api('perluCek') : Promise.resolve(null), isLT() ? Promise.resolve(null) : api('timPapan'), api('usulanSaya')];
    var h = await Promise.all(tugas);
    var b = h[0], pipa = h[1] && h[1].ok ? h[1].calon : null, pg = h[2], ud = h[3], pcek = h[4] && h[4].ok ? h[4].jumlah : 0, tm = h[5];
    if (!b.ok) { isi.innerHTML = '<p class="kosong-isi">' + esc(b.pesan) + '</p>'; return; }
    // nama yang siap diundang (belum pernah diundang), supaya langkah berikutnya tidak menyuruh mengundang dari daftar kosong
    b.saya.siap_undang = h[6] && h[6].ok ? h[6].usulan.filter(function (u) { return !u.status_undangan && u.tahap === 'Listed'; }).length : 0;
    var html = '<div class="sapa"><h1>Hello, ' + esc(S.profil.nama_depan) + '</h1>' +
      (tm && tm.ok && tm.aktif && tm.saya ? '<p class="kecil"><a class="tautan" href="#papan">You are in ' + esc(tm.saya.nama) + ', ' + urutan(tm.saya.peringkat) + ' of ' + tm.saya.dari + ' this round</a></p>' : '') +
      '</div>';

    var sorot = ud && ud.ok ? sorotan(ud.undangan) : [];
    if (sorot.length) {
      html += '<section class="kartu sorotan"><h3>News from invitations</h3><ul class="kabar">' + sorot.slice(0, 3).map(function (u) {
        return '<li class="k-' + (u.status === 'Bergabung' ? 'baris' : 'anggota') + '"><span class="titik"></span><div>' + esc(u.nama_depan) + (u.status === 'Bergabung' ? ' has joined the chapter. Congratulations, this came from an invitation.' : ' attended ' + esc(u.acara) + ' ' + esc(tglPendek(u.tanggal)) + '.') + '</div></li>';
      }).join('') + '</ul>' + (sorot.length > 3 ? '<p class="kecil redup">and ' + (sorot.length - 3) + ' more</p>' : '') + '<div class="baris-tombol"><button class="tombol kecil kedua" id="b-sorot">Mark as read</button></div></section>';
    }

    html += kartuPengumuman(pg && pg.ok ? pg.pengumuman : []);
    html += kartuLangkah(b, pipa, pcek);
    html += kartuMisi(b.misi, isLT() ? null : b.saya);

    var dapat = b.lencana.filter(function (l) { return l.didapat; }).length;
    if (!isLT()) html += lipat('My badges', dapat + ' of 5',
      '<div class="lencana-baris">' + b.lencana.map(function (l) {
        return '<div class="lencana' + (l.didapat ? ' dapat' : '') + (l.baru ? ' baru' : '') + '" title="' + esc(l.ket) + '"><div class="koin">' + IK['L_' + l.kode] + '</div>' + esc(l.nama) + '</div>';
      }).join('') + '</div><p class="catatan-main">A game to cheer each other on, not a ranking.</p>', b.lencana.some(function (l) { return l.baru; }));
    html += lipat('Chapter news', b.kabar.length ? b.kabar.length + ' latest' : 'none yet',
      b.kabar.length ? '<ul class="kabar">' + b.kabar.map(function (k) {
        return '<li class="k-' + esc(k.jenis) + '"><span class="titik"></span><div>' + esc(k.teks) + '<time>' + esc(lalu(k.waktu)) + '</time></div></li>';
      }).join('') + '</ul>' : '<p class="kosong-isi">No news yet. The first good news is coming.</p>', false);

    isi.innerHTML = html;
    pasangGrafik(isi);
    var bs = isi.querySelector('#b-sorot');
    if (bs) bs.onclick = function () { tandaiDilihat(sorot); isi.querySelector('.sorotan').remove(); };
    if (sorot.some(function (u) { return u.status === 'Bergabung'; })) toast('An invitation brought in a new member', true);
    var baru = b.lencana.filter(function (l) { return l.baru; })[0];
    if (baru) setTimeout(function () { toast('New badge: ' + baru.nama, true); }, sorot.length ? 4400 : 0);
  }

  /* ---------- KURSI ---------- */
  var saringKursi = 'semua';
  var tabKursi = 'papan';
  async function layarKursi(isi) {
    var tabs = '<div class="tab" role="tablist" style="margin-top:18px"><button role="tab" data-tk="papan" aria-selected="' + (tabKursi === 'papan') + '">Seat Board</button><button role="tab" data-tk="anggota" aria-selected="' + (tabKursi === 'anggota') + '">Member list</button></div>';
    if (tabKursi === 'anggota') return layarAnggota(isi, tabs);
    var r = await api('kursi');
    if (!r.ok) { isi.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    S.cache.kursi = r.baris;
    var n = { terisi: 0, ada_calon: 0, kosong: 0 };
    r.baris.forEach(function (b) { b.kursi.forEach(function (x) { n[x.status]++; }); });
    var lengkap = r.baris.filter(function (b) { return b.lengkap; }).length;
    var saring = [['semua', 'All'], ['kosong', 'Empty']];
    if (saringKursi !== 'kosong') saringKursi = 'semua';
    function lolos(x) { return saringKursi === 'semua' || x.status === 'kosong'; }
    isi.innerHTML = tabs +
      '<div class="sapa" style="margin-top:4px"><h1>' + r.baris.reduce(function (a, b) { return a + b.kursi.length; }, 0) + ' Seat Board</h1><p class="kecil">Tap a seat, then add a prospect from that classification.</p></div>' +
      '<div class="ringkas-kursi">' +
        '<span><i style="background:var(--merah)"></i>' + n.terisi + ' filled</span>' +
        '<span><i style="background:var(--merah-muda);border:1.5px solid var(--merah)"></i>' + n.ada_calon + ' with prospects</span>' +
        '<span><i style="border:1.5px dashed var(--abu)"></i>' + n.kosong + ' empty</span>' +
        (lengkap ? '<span><i style="background:var(--emas)"></i>' + lengkap + ' rows complete</span>' : '') +
      '</div>' +
      '<div class="saring" role="group" aria-label="Filter seats">' + saring.map(function (s) {
        return '<button data-saring="' + s[0] + '" aria-pressed="' + (saringKursi === s[0]) + '">' + s[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="papan-kursi">' + r.baris.map(function (b) {
        return '<section class="baris-kursi' + (b.lengkap ? ' lengkap' : '') + '">' +
          '<header><span class="no">' + (b.nomor > 9 ? '+' : b.nomor) + '</span><h3>' + esc(b.sphere) + '</h3><span class="hitung">' + b.terisi + '/' + b.kursi.length + '</span>' + (isLT() && b.nomor <= 9 ? '<button type="button" class="chip tambah-kursi" data-tambah-baris="' + b.nomor + '" aria-label="Add a seat to ' + esc(b.sphere) + '">+ seat</button>' : '') + '</header>' +
          [b.kursi.slice(0, 4), b.kursi.slice(4)].map(function (sep) { return '<div class="kisi">' + sep.map(function (x) {
            var redam = !lolos(x);
            return '<button class="kursi ' + x.status + (redam ? ' redam' : '') + (x.saya_calon ? ' milik' : '') + '" data-kursi="' + esc(x.id_kursi) + '" aria-label="' + esc(x.bidang) + ', ' + (x.status === 'terisi' ? 'filled by ' + x.pemilik : x.status === 'ada_calon' ? x.jumlah_calon + ' prospects' : 'empty') + (x.saya_calon ? ', ' + x.saya_calon + ' from my list' : '') + '">' +
              (x.jumlah_butuh && x.status !== 'terisi' ? '<span class="dicari"></span>' : '') +
              (x.status === 'ada_calon' ? '<span class="badge">' + x.jumlah_calon + '</span>' : '') +
              '<span class="t">' + esc(x.singkat || x.bidang) + '</span></button>';
          }).join('') + '</div>'; }).join('') + '</section>';
      }).join('') + '</div>' +
      '<p class="catatan-main"><span class="titik-emas"></span> member wanted &nbsp; <span class="cincin-saya"></span> from my list</p>' +
      (isLT() && r.tanpa_kursi && r.tanpa_kursi.length ? '<div class="judul-bagian"><h2>Prospects without a seat</h2><span class="kecil">classification not on the list yet</span></div><section class="kartu"><p>' + r.tanpa_kursi.map(function (x) { return '<span class="chip" style="margin:0 6px 6px 0">' + esc(x.bisnis) + ' · ' + x.jumlah + '</span>'; }).join('') + '</p><p class="catatan-main">When one of them joins, the seat can be created while making them a member.</p></section>' : '') +
      '<button class="tombol kedua" id="b-tanpa-kursi" style="margin-top:6px">Name with a classification not on the list</button>';
    isi.querySelectorAll('[data-tk]').forEach(function (t) { t.onclick = function () { tabKursi = t.dataset.tk; layarKursi(isi); }; });
    isi.querySelectorAll('[data-saring]').forEach(function (t) {
      t.onclick = function () { saringKursi = t.dataset.saring; layarKursi(isi); };
    });
    isi.querySelectorAll('[data-kursi]').forEach(function (t) {
      t.onclick = function () { bukaKursi(t.dataset.kursi, function () { layarKursi(isi); }); };
    });
    isi.querySelector('#b-tanpa-kursi').onclick = function () { bukaKursi('', function () { layarKursi(isi); }); };
    isi.querySelectorAll('[data-tambah-baris]').forEach(function (t) {
      t.onclick = function (e) { e.stopPropagation(); lembarTambahKursi(Number(t.dataset.tambahBaris), function () { layarKursi(isi); }); };
    });
  }

  async function layarAnggota(isi, tabs) {
    isi.innerHTML = tabs + '<div class="muat"></div>';
    var r = await api('daftarAnggota');
    if (!r.ok) { isi.innerHTML = tabs + '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    var per = {};
    r.anggota.forEach(function (a) { var s = a.sphere || 'Other'; (per[s] = per[s] || []).push(a); });
    isi.innerHTML = tabs +
      '<div class="sapa" style="margin-top:4px"><h1>' + r.anggota.length + ' members</h1><p class="kecil">Each member holds one classification. The classifications below are locked.</p></div>' +
      '<input class="cari" id="cari" placeholder="Search name or classification" type="search">' +
      Object.keys(per).map(function (s) {
        return '<div class="judul-bagian"><h2>' + esc(s) + '</h2><span class="kecil">' + per[s].length + '</span></div><section class="kartu"><ul class="daftar">' + per[s].map(function (a) {
          return '<li data-cari="' + esc((a.nama + ' ' + a.bidang).toLowerCase()) + '"><span class="lambang">' + inisial(a.nama) + '</span><div class="utama"><b>' + esc(a.nama) + '</b><span>' + esc(a.bidang) + (a.sponsor ? ' · sponsor ' + esc(a.sponsor) : '') + '</span></div>' +
            (a.total_bod !== undefined && a.total_bod > 0 ? '<span class="chip' + (a.hadir_bod < a.total_bod ? ' merah' : ' hijau') + '" title="BODs attended">' + a.hadir_bod + '/' + a.total_bod + ' BOD</span>' : '') + '</li>';
        }).join('') + '</ul></section>';
      }).join('');
    isi.querySelectorAll('[data-tk]').forEach(function (t) { t.onclick = function () { tabKursi = t.dataset.tk; layarKursi(isi); }; });
    isi.querySelector('#cari').oninput = function (e) {
      var q = e.target.value.toLowerCase();
      isi.querySelectorAll('[data-cari]').forEach(function (li) { li.hidden = q && li.dataset.cari.indexOf(q) < 0; });
    };
  }

  function ubinKursi(x) { return '<span class="kursi ' + x.status + '"><span class="t">' + esc(x.singkat) + '</span></span>'; }

  async function bukaKursi(id, segarkan) {
    bukaLembar('<div class="muat"></div>');
    var tugas = [id ? api('kursiDetail', { id_kursi: id }) : Promise.resolve({ ok: true, kursi: { id_kursi: '', bidang: 'Undecided classification', singkat: '?', sphere: 'No seat', status: 'kosong', jumlah_calon: 0, jumlah_butuh: 0, saya_butuh: false }, calon: [], calon_saya: [] })];
    tugas.push(api('acara'));
    if (isLT()) tugas.push(api('anggota'));
    var h = await Promise.all(tugas);
    var d = h[0], ac = h[1], dataSponsor = isLT() && h[2] && h[2].ok ? h[2] : null;
    if (!d.ok) { bukaLembar('<p class="kosong-isi">' + esc(d.pesan) + '</p>'); return; }
    var x = d.kursi;
    var html = '<div class="tajuk">' + ubinKursi(x) + '<div><p class="kecil">' + esc(x.sphere) + '</p><h2>' + esc(x.bidang) + '</h2></div></div>';

    if (x.status === 'terisi') {
      html += '<section class="kartu" style="box-shadow:none"><p>This seat belongs to <b>' + esc(x.pemilik) + '</b>.</p><p class="kecil" style="margin-top:6px">Per BNI rules, one classification is for one member only. Prospects from this classification cannot join the chapter.</p></section>';
      if (isLDC() && id) html += '<p class="edit-seat"><button type="button" id="b-edit-seat">Edit seat</button></p>';
      bukaLembar(html, function (el) { var be = el.querySelector('#b-edit-seat'); if (be) be.onclick = function () { lembarEditKursi(x, segarkan); }; });
      return;
    }

    var info = [];
    if (x.jumlah_calon) info.push('<span class="chip merah">' + x.jumlah_calon + ' prospects</span>');
    if (x.jumlah_butuh) info.push('<span class="chip emas">' + x.jumlah_butuh + ' members want this</span>');
    if (info.length) html += '<p style="display:flex;gap:6px;margin:-4px 0 14px">' + info.join('') + '</p>';

    if (!id) html += '<p class="kecil" style="margin:-4px 0 14px">For names with an unclear classification. The launch team will match them to the right seat.</p>';
    if (!isLT() && d.calon_saya && d.calon_saya.length) {
      html += '<section class="kartu" style="box-shadow:none"><h3>From my list</h3><ul class="daftar">' + d.calon_saya.map(function (c) {
        return '<li><div class="utama"><b>' + esc(c.nama) + '</b></div><span class="chip">' + esc(lblTahap(c.tahap)) + '</span></li>';
      }).join('') + '</ul></section>';
    }
    if (d.calon && d.calon.length) {
      html += '<section class="kartu" style="box-shadow:none"><h3>Prospects for this seat</h3><ul class="daftar">' + d.calon.map(function (c) {
        return '<li><div class="utama"><b>' + esc(c.nama) + '</b><span>PIC ' + esc(c.pic || 'none yet') + (c.diajukan && c.diajukan !== c.pic ? ' · added by ' + esc(c.diajukan) : '') + '</span></div><span class="chip">' + esc(lblTahap(c.tahap)) + '</span></li>';
      }).join('') + '</ul></section>';
    }

    if (!id && !S.cache.kursi) { var kr0 = await api('kursi'); if (kr0.ok) S.cache.kursi = kr0.baris; }
    var pilihanAcara = acaraUndang(ac && ac.ok ? ac.acara : []);
    html += '<form id="f-calon">' +
      '<h3 style="margin:4px 0 10px">' + (id ? 'Add a prospect for ' + esc(x.bidang) : 'Add a name') + '</h3>' +
      '<label class="isian"><span>Full name</span><input name="nama" required autocomplete="off"></label>' +
      (id ? '<label class="isian"><span>Business name or type</span><input name="bisnis" required autocomplete="off"></label>'
        : isianKlasifikasi({ label: 'Classification (their type of business)', nama: 'bisnis', wajib: true, placeholder: 'Start typing, example: Halal catering' }) +
          '<p class="kecil" style="margin:-6px 0 12px">Pick a matching open seat. Not on the list? Choose "+ Add as a new seat" and it is created with this name.</p>') +
      '<label class="isian"><span>WhatsApp' + (isLT() ? '' : ' (can be added later)') + '</span><input name="whatsapp" inputmode="tel" autocomplete="off" placeholder="08..."' + (isLT() ? ' required' : '') + '></label>' +
      (dataSponsor ? blokSponsorLDC(dataSponsor, '') : '') +
      '<label class="saklar"><input type="checkbox" name="undang"><span>Invite right away<br><span class="kecil">Choose BOD, Lunch Networking or a coffee session after adding. WhatsApp number is required.</span></span></label>' +
      '<p class="pesan-salah" id="salah" hidden></p>' +
      '<button class="tombol" type="submit">Save</button>' +
    '</form>';
    if (id) {
      html += '<div class="baris-tombol"><button class="tombol kedua" id="b-butuh" aria-pressed="' + x.saya_butuh + '">' + (x.saya_butuh ? 'Remove "I need this" mark' : 'I need this classification in the chapter') + '</button></div>';
    }
    if (isLDC() && id) html += '<p class="edit-seat"><button type="button" id="b-edit-seat">Edit seat</button></p>';

    bukaLembar(html, function (el) {
      var f = el.querySelector('#f-calon');
      var cek = f.querySelector('[name=undang]');
      if (cek) cek.onchange = function () { f.whatsapp.required = cek.checked || isLT(); };
      pasangBlokSponsor(el);
      pasangKlasifikasi(el);
      f.onsubmit = async function (e) {
        e.preventDefault();
        var tombol = f.querySelector('[type=submit]');
        tombol.disabled = true;
        var langsung = !!(cek && cek.checked);
        var data = { id_kursi: x.id_kursi || (f.id_kursi ? f.id_kursi.value : ''), nama: f.nama.value, bisnis: f.bisnis.value, whatsapp: f.whatsapp.value };
        var kbaru = id ? null : bacaKlasifikasiBaru(f, 'bisnis');
        if (kbaru) data.kursi_baru = kbaru;
        var salah = el.querySelector('#salah');
        var spBeda = ambilBlokSponsor(f);
        if (spBeda === null) { tombol.disabled = false; salah.textContent = 'Choose the sponsor, or type a name.'; salah.hidden = false; return; }
        if (spBeda) data.sponsor_rencana = spBeda;
        var r = await api('tambahCalon', data);
        tombol.disabled = false;
        if (!r.ok) {
          var t = r.pesan;
          if (r.duplikat) t += ' (' + r.duplikat.nama_depan + (r.duplikat.tahap ? ', stage ' + lblTahap(r.duplikat.tahap) + ', PIC ' + (r.duplikat.pic || 'none yet') : '') + ')';
          salah.textContent = t; salah.hidden = false; return;
        }
        if (langsung) {
          // Langsung ke pilihan undangan. Undangan baru tercatat saat pesan dikirim.
          lembarPilihUndang({ id_orang: r.id_orang, nama: f.nama.value.trim(), whatsapp: String(f.whatsapp.value || ''), bidang: id ? x.bidang : '', bisnis: f.bisnis.value, tahap: 'Listed', status_undangan: '' }, pilihanAcara, segarkan);
        } else {
          tutupLembar();
          toast(!id ? 'Name added to the list' : x.status === 'kosong' ? 'The ' + x.bidang + ' seat now has a prospect' : 'Name added to the ' + x.bidang + ' seat', !!id && x.status === 'kosong');
        }
        if (kbaru) S.cache.kursi = null;
        if (segarkan) segarkan();
      };
      var be2 = el.querySelector('#b-edit-seat');
      if (be2) be2.onclick = function () { lembarEditKursi(x, segarkan); };
      var bb = el.querySelector('#b-butuh');
      if (bb) bb.onclick = async function () {
        var r = await api('butuh', { id_kursi: x.id_kursi });
        if (!r.ok) return toast(r.pesan);
        tutupLembar();
        toast(r.saya_butuh ? 'Mark added. Other members will see a gold dot.' : 'Mark removed.');
        if (segarkan) segarkan();
      };
    });
  }

  /* ---------- kalender pilih (acara Rabu dan jam coffee session) ----------
     items: [{key, tanggal 'YYYY-MM-DD', judul, sub}]. opsi: {pilih, onPick(key), gaya 'kartu'|'chip'} */
  var BULAN_PANJANG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function kalender(wadah, items, opsi) {
    var perTgl = {};
    items.forEach(function (i) { (perTgl[i.tanggal] = perTgl[i.tanggal] || []).push(i); });
    var daftarTgl = Object.keys(perTgl).sort();
    var hariIni = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    var pilihKey = opsi.pilih || '';
    var awal = items.filter(function (i) { return i.key === pilihKey; })[0];
    var pilihTgl = awal ? awal.tanggal : (daftarTgl[0] || '');
    var bulan = (pilihTgl || hariIni).slice(0, 7);
    var bulanAkhir = (daftarTgl[daftarTgl.length - 1] || hariIni).slice(0, 7);
    function geserBulan(b, n) { var y = Number(b.slice(0, 4)), m = Number(b.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + String(m + 1).padStart(2, '0'); }
    function gambar() {
      var y = Number(bulan.slice(0, 4)), m = Number(bulan.slice(5, 7)) - 1;
      var mulai = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
      var jumlah = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      var sel = '';
      for (var i = 0; i < mulai; i++) sel += '<span></span>';
      for (var d = 1; d <= jumlah; d++) {
        var t = bulan + '-' + String(d).padStart(2, '0'), ada = perTgl[t];
        var kelas = (ada ? 'ada' : '') + (t === pilihTgl ? ' pilih' : '') + (t === hariIni ? ' hari-ini' : '') + (perTgl[t] && perTgl[t].some(function (x) { return x.key === pilihKey; }) ? ' terpilih' : '');
        sel += '<button type="button" class="' + kelas + '" data-tgl="' + t + '"' + (ada ? '' : ' disabled') + ' aria-label="' + esc(tglHari(t)) + (ada ? ', ' + ada.length + ' option' + (ada.length > 1 ? 's' : '') : '') + '">' + d + (ada ? '<i>' + ada.slice(0, 3).map(function () { return '<em></em>'; }).join('') + '</i>' : '') + '</button>';
      }
      var opsiHari = perTgl[pilihTgl] || [];
      wadah.innerHTML = '<div class="kal">' +
        '<div class="kal-kepala"><button type="button" data-geser="-1" aria-label="Previous month"' + (bulan <= hariIni.slice(0, 7) ? ' disabled' : '') + '>&#8249;</button><b>' + BULAN_PANJANG[m] + ' ' + y + '</b><button type="button" data-geser="1" aria-label="Next month"' + (bulan >= bulanAkhir ? ' disabled' : '') + '>&#8250;</button></div>' +
        '<div class="kal-grid">' + ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(function (h) { return '<abbr>' + h.charAt(0) + '</abbr>'; }).join('') + sel + '</div>' +
        (pilihTgl && pilihTgl.slice(0, 7) === bulan ? '<p class="kal-tgl">' + esc(tglHari(pilihTgl)) + '</p><div class="' + (opsi.gaya === 'chip' ? 'pilihan slot-pilih' : 'kal-opsi') + '">' + opsiHari.map(function (i) {
          return '<button type="button" data-key="' + esc(i.key) + '" aria-pressed="' + (i.key === pilihKey) + '"><b>' + esc(i.judul) + '</b><small>' + esc(i.sub || '') + '</small></button>';
        }).join('') + '</div>' : '<p class="kal-tgl redup">Tap a marked date.</p>') +
        '</div>';
      wadah.querySelectorAll('[data-geser]').forEach(function (b) { b.onclick = function () { bulan = geserBulan(bulan, Number(b.dataset.geser)); var adaDi = daftarTgl.filter(function (t) { return t.slice(0, 7) === bulan; })[0]; if (adaDi && pilihTgl.slice(0, 7) !== bulan) pilihTgl = adaDi; gambar(); }; });
      wadah.querySelectorAll('[data-tgl]').forEach(function (b) { b.onclick = function () { pilihTgl = b.dataset.tgl; if (perTgl[pilihTgl].length === 1) { pilihKey = perTgl[pilihTgl][0].key; if (opsi.onPick) opsi.onPick(pilihKey); } gambar(); }; });
      wadah.querySelectorAll('[data-key]').forEach(function (b) { b.onclick = function () { pilihKey = b.dataset.key; if (opsi.onPick) opsi.onPick(pilihKey); gambar(); }; });
    }
    gambar();
    return { set: function (k) { pilihKey = k; gambar(); } };
  }
  /* Nama acara untuk tampilan: BOD dan Lunch Networking memakai namanya sendiri, acara custom memakai nama_acara. */
  function namaAcara(e) { return e.jenis === 'BOD' ? 'BOD' : (e.jenis === 'Lunch Networking' ? 'Lunch Networking' : (e.nama_acara || 'Event')); }
  function namaAcaraPendek(e) { return e.jenis === 'BOD' ? 'BOD' : (e.jenis === 'Lunch Networking' ? 'Lunch' : (e.nama_acara || 'Event')); }
  function itemAcara(e) {
    return { key: e.id_event, tanggal: e.tanggal, judul: namaAcara(e) + ' ' + e.jam_mulai,
      sub: (e.jam_selesai ? e.jam_mulai + ' to ' + e.jam_selesai + ' · ' : '') + (e.mode === 'Online' ? 'Online, ' + (e.lokasi || 'Zoom') : (e.lokasi || 'Onsite')) };
  }

  /* ---------- templat pesan undangan ----------
     Sapaan pembuka (dari panduan "Let's Invite Visitor") ada di daftar calon, dan balasan untuk keraguan.
     Undangan BOD dan Lunch Networking memakai templat tetap yang diisi dari detail acara. */
  var HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function tglID(iso) { var w = wib(iso); return HARI_ID[w.getUTCDay()] + ', ' + w.getUTCDate() + ' ' + BULAN_ID[w.getUTCMonth()]; }
  var KEDEKATAN = [['dekat', 'Close friend'], ['teman', 'Friend'], ['kenal', 'Acquaintance']];
  var PRONOMINA = { dekat: { aku: 'gue', kamu: 'lu' }, teman: { aku: 'aku', kamu: 'kamu' }, kenal: { aku: 'saya', kamu: 'Anda' } };
  var PESAN_ID = {
    dekat: [
      function (d) { return 'Halo ' + d.tamu + ', lu bisnisnya di bidang ' + d.bidang + ' kan ya?\n\nGue mau ngajak lu ketemu teman-teman pebisnis gue, sesama owner, yang menurut gue cocok banget buat bisnis lu. Kita lagi cari pebisnis di bidang ' + d.bidang + ' kayak lu, gue rasa lu bakal nemu banyak peluang di sana. Ikut yuk, gue kenalin.'; }
    ],
    teman: [
      function (d) { return 'Halo ' + d.tamu + ', bisnismu di bidang ' + d.bidang + ' kan ya?\n\nAku mau kenalin kamu sama teman-teman pebisnisku. Mereka circle business owners yang saling support satu sama lain. Kayaknya bisa ada peluang kolaborasi sama kamu.'; }
    ],
    kenal: [
      function (d) { return 'Selamat ' + d.salam + ' ' + d.tamu + ', bisnis Anda di bidang ' + d.bidang + ', benar?\n\nSaya ingin memperkenalkan Anda dengan rekan-rekan pemilik bisnis lintas industri yang saling mendukung. Kami sedang mencari pebisnis di bidang ' + d.bidang + ', dan menurut saya Anda cocok bergabung dalam pertemuan kami.'; }
    ]
  };
  var PESAN_EN = {
    santai: [
      function (d) { return 'Hi ' + d.tamu + ', your business is in ' + d.bidang + ', right?\n\nI would love to introduce you to my circle of business owners. We support each other, and I think there is real potential to work together.'; }
    ],
    formal: [
      function (d) { return 'Good ' + (d.salamEn) + ' ' + d.tamu + ', your business is in ' + d.bidang + ', correct?\n\nI would like to introduce you to a community of business owners across industries who support one another. We are looking for ' + d.bidang + ' professionals, and I believe you would be a good fit.'; }
    ]
  };
  var BALASAN = [
    ['"What is BNI?"',
      'Jadi ini komunitas pemilik bisnis yang isinya pengusaha saling kasih peluang bisnis.\n\n{Aku} bukan orang yang paling tepat jelasin detailnya, takut kurang lengkap. {Aku} kenalin {kamu} langsung ke Coach Dedy Dahlan ya, dia Launch Director yang handle ini dan jauh lebih ngerti. Lebih enak dengar langsung dari dia. {Aku} set waktu ngobrol ya?',
      'Ini komunitas pemilik bisnis tempat para pengusaha saling memberi peluang bisnis.\n\nSaya bukan orang yang paling tepat untuk menjelaskan detailnya, khawatir kurang lengkap. Saya perkenalkan Anda langsung dengan Coach Dedy Dahlan, Launch Director yang menangani ini. Lebih baik mendengar langsung dari beliau. Boleh saya atur waktunya?'],
    ['"Let me think about it"',
      'Santai, nggak ada keharusan apa-apa kok. Ngobrol dulu aja sama dia, dengerin penjelasannya, baru {kamu} putuskan. Nggak cocok ya nggak apa-apa. {Aku} cuma nggak mau {kamu} kelewatan kalau ternyata cocok.\n\n{Aku} kenalin ya, 15 menit aja paling ngobrolnya.',
      'Tidak ada keharusan apa pun. Silakan berbincang dulu dengan beliau, dengarkan penjelasannya, lalu Anda putuskan. Jika tidak cocok, tidak apa-apa. Saya hanya tidak ingin Anda melewatkannya jika ternyata cocok.\n\nBoleh saya perkenalkan? Sekitar 15 menit saja.'],
    ['"I am busy"',
      'Paham, makanya nggak usah lama. Cukup 15 menit ngobrol sama Coach Dedy Dahlan lewat Zoom, kapan {kamu} sempat. {Aku} bantu carikan slot yang paling pas. Lebih enak awal minggu atau akhir minggu?',
      'Mengerti, karena itu tidak perlu lama. Cukup 15 menit berbincang dengan Coach Dedy Dahlan lewat Zoom, kapan pun Anda sempat. Saya bantu carikan slot yang pas. Awal minggu atau akhir minggu lebih nyaman?'],
    ['"Is this MLM?"',
      'Bukan, ini bukan MLM dan nggak ada jual-jualan produk.\n\nIni murni komunitas bisnis buat tukar peluang dan kolaborasi antar pengusaha. Tapi biar {kamu} dapat gambaran yang benar dan lengkap, mending dengar langsung dari Coach Dedy Dahlan ya, dia yang paling ngerti. {Aku} set waktu singkat aja.',
      'Bukan, ini bukan MLM dan tidak ada penjualan produk.\n\nIni murni komunitas bisnis untuk bertukar peluang dan berkolaborasi antar pengusaha. Agar Anda mendapat gambaran yang benar dan lengkap, sebaiknya mendengar langsung dari Coach Dedy Dahlan. Saya atur waktu singkat saja.'],
    ['Asks about fees, commitment, schedule',
      'Pertanyaan bagus, dan justru itu yang paling pas dijawab langsung sama Coach Dedy Dahlan, biar {kamu} dapat info yang akurat, bukan setengah-setengah dari {aku}.\n\n{Aku} set di [waktu] bisa?',
      'Pertanyaan yang baik, dan paling tepat dijawab langsung oleh Coach Dedy Dahlan agar informasinya akurat, bukan setengah-setengah dari saya.\n\nBisakah saya atur di [waktu]?'],
    ['Interested and ready to continue',
      'Sip! {Aku} kenalin {kamu} sama Coach Dedy Dahlan ya. {Aku} kasih kontak {kamu} ke dia sekarang, nanti dia yang follow up.',
      'Baik. Saya perkenalkan Anda dengan Coach Dedy Dahlan. Saya berikan kontak Anda kepada beliau sekarang, nanti beliau yang menindaklanjuti.']
  ];
  function balasanTeks(b, kedekatan) {
    if (kedekatan === 'kenal') return b[2];
    var p = PRONOMINA[kedekatan];
    return b[1].replace(/\{Aku\}/g, p.aku.charAt(0).toUpperCase() + p.aku.slice(1)).replace(/\{aku\}/g, p.aku).replace(/\{kamu\}/g, p.kamu);
  }
  /* Acara yang bisa dipilih untuk mengundang: BOD, Lunch Networking, dan acara custom (jenis Other) yang dibuka untuk tamu,
     yang sedang tampil di halaman pendaftaran (terdekat). Bila tidak ada yang bertanda, semuanya. */
  function acaraUndang(daftar) {
    var semua = (daftar || []).filter(function (e) { return e.jenis === 'BOD' || e.jenis === 'Lunch Networking' || (e.jenis === 'Other' && (e.buka_tamu || e.di_form)); });
    var buka = semua.filter(function (e) { return e.di_form; });
    return buka.length ? buka : semua;
  }
  /* Tautan pendaftaran pribadi member: satu pintu ke database yang sama. Pengundang sudah terbawa di tautan. */
  function urlFormUndangan(umum) {
    var kode = umum ? '' : S.profil && S.profil.kode_ajak;
    if (!kode && !umum) return S.atur.tautan_form || '(registration link)';
    var u = new URL('../daftar/', location.href);
    if (kode) u.searchParams.set('m', kode);
    if (Api.tiruan) u.searchParams.set('tiruan', '1');
    return u.href;
  }
  function buatSapaan(bahasa, kedekatan, namaTamu, bidang) {
    var sl = salamSekarang();
    var d = { tamu: namaTamu, bidang: bidang || (bahasa === 'en' ? 'business' : 'bisnis'), salam: sl.id, salamEn: sl.en };
    return bahasa === 'id' ? PESAN_ID[kedekatan][0](d) : PESAN_EN[kedekatan === 'kenal' ? 'formal' : 'santai'][0](d);
  }
  function salinTeks(teksnya, ta) {
    function cadangan() { var x = document.createElement('textarea'); x.value = teksnya; x.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(x); x.select(); try { document.execCommand('copy'); } catch (e) {} x.remove(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(teksnya).catch(cadangan); else cadangan();
  }

  /* Link yang sering dibagikan, bisa disalin kapan saja. */
  function infoZoomRabu() {
    var A = S.atur;
    if (!A.tautan_zoom_bod) return '';
    return A.tautan_zoom_bod + (A.zoom_bod_id ? '\n\nMeeting ID: ' + A.zoom_bod_id : '') + (A.zoom_bod_kode ? '\nPasscode: ' + A.zoom_bod_kode : '');
  }
  var ACARA_BAGI = [];
  function linkAcara(e) { var u = urlFormUndangan(); return u + (u.indexOf('?') > 0 ? '&' : '?') + 'e=' + encodeURIComponent(e.id_event); }
  function kartuLinkBagi(tanpaAcara) {
    var zoom = infoZoomRabu();
    function baris(judul, ket, ada, id) {
      return '<li><div class="utama"><b>' + judul + '</b><span>' + (ada ? ket : 'Not set yet. The LDC adds it in Settings.') + '</span></div>' + (ada ? '<button class="tombol kecil kedua" type="button" data-salin-link="' + esc(id) + '">Copy</button>' : '') + '</li>';
    }
    var pesanAcara = tanpaAcara ? '' : acaraUndang(ACARA_BAGI).slice(0, 4).map(function (e) {
      return baris(namaAcara(e) + ' invitation, ' + esc(tglPendek(e.tanggal)), 'Ready to paste under the poster you forward.', true, 'ev:' + e.id_event);
    }).join('');
    return '<div class="judul-bagian"><h2>Links to share</h2></div><section class="kartu"><ul class="daftar">' +
      pesanAcara +
      baris('My registration link', 'Personal. Guests who register here appear in your list.', true, 'form') +
      (isLT() ? baris('General link', 'No name attached. Guests type who invited them. For group broadcasts.', true, 'umum') : '') +
      (zoom || isLT() ? baris('Wednesday Zoom', 'Link, ID and passcode for registered guests.', zoom, 'zoom') : '') +
      '</ul></section>';
  }
  function pasangLinkBagi(el) {
    el.querySelectorAll('[data-salin-link]').forEach(function (b) {
      b.onclick = function () {
        var j = b.dataset.salinLink, ev = j.indexOf('ev:') === 0 ? ACARA_BAGI.filter(function (e) { return e.id_event === j.slice(3); })[0] : null;
        salinTeks(ev ? pesanUndanganAcara(ev, linkAcara(ev)) : j === 'form' ? urlFormUndangan() : j === 'umum' ? urlFormUndangan(true) : infoZoomRabu());
        toast(ev ? 'Invitation text copied.' : j === 'zoom' ? 'Zoom details copied.' : 'Registration link copied.');
      };
    });
  }

  /* ---------- templat undangan BOD dan Lunch Networking ----------
     Struktur tetap, isinya dari detail acara: kalimat pembuka, judul topik, pembicara, jam, tempat, biaya (hanya bila diisi), tautan peta. */
  var HARI_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var BULAN_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function tglEnPenuh(iso) { var w = wib(iso); return HARI_EN[w.getUTCDay()] + ', ' + w.getUTCDate() + ' ' + BULAN_EN[w.getUTCMonth()] + ' ' + w.getUTCFullYear(); }
  function jamEn(j) {
    var p = String(j || '').split(/[:.]/), h = Number(p[0]) || 0, m = p[1] || '00';
    return { t: (h % 12 || 12) + '.' + m, ap: h >= 12 ? 'PM' : 'AM' };
  }
  function rentangJamEn(mulai, selesai) {
    var a = jamEn(mulai);
    if (!selesai) return a.t + ' ' + a.ap;
    var z = jamEn(selesai);
    return a.ap === z.ap ? a.t + ' - ' + z.t + ' ' + z.ap : a.t + ' ' + a.ap + ' - ' + z.t + ' ' + z.ap;
  }
  var PEMBUKA_BOD = "Great networking isn't luck. It's built with purpose. Come and see how.";
  var PEMBUKA_LUNCH = "Hello business owners!\n\nWe're inviting business owners, professionals, and decision makers around Jabodetabek to join our casual networking session.\n\nExchange insights, opportunities, and collaboration potential with business leaders across industries.\n\nSeats are limited, and attendance is by invitation.";
  /* Acara online gratis dengan kursi terbatas; acara onsite memakai biaya yang diisi di Edit acara. */
  var ONLINE_GRATIS = 'Free, Limited Seat, Invitation Only';
  function biayaAcara(e) { return e.biaya || (e.mode === 'Online' ? ONLINE_GRATIS : ''); }
  /* Judul khusus acara Lunch Networking, bila namanya bukan nama umum. */
  function judulLunch(e) { return e.jenis === 'Lunch Networking' && e.nama_acara && !/^lunch networking$/i.test(e.nama_acara) ? e.nama_acara : ''; }
  /* Batas bayar acara onsite: H-2. Kosong bila sudah lewat, karena pendaftar terakhir diminta membayar segera. */
  function batasBayar(iso) {
    var b = new Date(Date.parse(iso + 'T00:00:00Z') - 2 * 864e5).toISOString().slice(0, 10);
    return b >= new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10) ? b : '';
  }
  function pesanUndanganAcara(e, tautan) {
    var online = e.mode === 'Online';
    var biaya = biayaAcara(e) + (e.perlu_bayar ? '\n💳 Pay by bank transfer after registering, then upload the transfer proof on the same page. Your seat is secured once payment is received' + (batasBayar(e.tanggal) ? ', by ' + tglEnPenuh(batasBayar(e.tanggal)) : '') + '.' : '');
    var tempat = online ? 'Online via ' + (e.lokasi || 'Zoom') : (e.lokasi || 'Venue to be announced');
    var pembicara = String(e.pembicara || '').split(/[\n;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var peta = !online && e.tautan_lokasi ? '\n' + e.tautan_lokasi : '';
    if (e.jenis === 'BOD') {
      return (e.pembuka || PEMBUKA_BOD) + '\n\n' +
        (e.judul_topik ? '*' + e.judul_topik + '*\n' : '') + tautan + '\n\n' +
        (pembicara.length ? 'Listen to insights for business owners, with:\n\n' + pembicara.map(function (x) { return '- *' + x + '*'; }).join('\n') + '\n\n' : '') +
        '🗓️ ' + tglEnPenuh(e.tanggal).replace(/, (\d+ \w+ \d+)$/, ', *$1*') + ', at ' + rentangJamEn(e.jam_mulai, e.jam_selesai) + ' (WIB)\n\n' +
        '📍 *' + tempat + '*' + peta + '\n\n' +
        (biaya ? '🏷️ ' + biaya + '\n\n' : '') +
        (online ? '' : '*Limited seat. You must be invited to join.*\n') + 'Get yours from the person sharing this information with you, or go to the link above to see if invites are still available for you.';
    }
    /* Acara custom (jenis Other) yang dibuka untuk tamu: nama acaranya tampil di judul pesan, bukan "Lunch Networking". */
    if (e.jenis !== 'Lunch Networking') {
      return (e.pembuka || PEMBUKA_LUNCH) + '\n\n' +
        '*📣 ' + namaAcara(e) + '*\n\n' +
        (pembicara.length ? 'Listen to insights for business owners, with:\n\n' + pembicara.map(function (x) { return '- *' + x + '*'; }).join('\n') + '\n\n' : '') +
        '🗓️ ' + tglEnPenuh(e.tanggal) + ', at ' + rentangJamEn(e.jam_mulai, e.jam_selesai) + ' (WIB)\n\n' +
        '📍 *' + tempat + '*' + peta + '\n\n' +
        (biaya ? '🏷️ ' + biaya + '\n\n' : '') +
        'Register here: ' + tautan + '\n\n' +
        "Great networking isn't luck, it's built with purpose. Come see for yourself!";
    }
    return (e.pembuka || PEMBUKA_LUNCH) + '\n\n' +
      (judulLunch(e) ? '*📣 ' + judulLunch(e) + '*\n\n' : '') +
      '📅 ' + tglEnPenuh(e.tanggal) + '\n' +
      '⏰ ' + rentangJamEn(e.jam_mulai, e.jam_selesai) + '\n' +
      '📍 ' + tempat + peta + '\n' +
      (biaya ? '🏷️ ' + biaya + '\n' : '') + '\n' +
      'Register here: ' + tautan + '\n\n' +
      "Great networking isn't luck, it's built with purpose. Come see for yourself!";
  }

  /* Lembar undangan ke BOD atau Lunch Networking: pilih tanggal, satu pesan dengan tautan pribadi, kirim lewat WhatsApp.
     Undangan tercatat saat pesan dikirim atau disalin. opsi: {id, nama, wa, bidang, bisnis, acara[], idEv, tercatat, segarkan} */
  function lembarUndangan(o) {
    var depan = o.nama.split(/\s+/)[0];
    var st = { idEv: o.idEv || (o.acara[0] && o.acara[0].id_event), tercatat: !!o.tercatat, wa: o.wa || '' };
    var jenisNama = o.acara[0] ? namaAcara(o.acara[0]) : 'the event';
    function acaraDipilih() { return o.acara.filter(function (z) { return z.id_event === st.idEv; })[0]; }
    bukaLembar(
      '<h2>Invite ' + esc(depan) + ' to ' + esc(jenisNama) + '</h2>' +
      '<p class="kecil" id="u-info" style="margin:4px 0 12px">' + (st.tercatat ? 'Invitation recorded. The message can be sent again if needed.' : 'Pick the date, then send the message. The invitation is recorded when it is sent.') + '</p>' +
      '<div id="u-ev" style="margin-bottom:12px"></div>' +
      (st.wa ? '' : '<label class="isian"><span>WhatsApp ' + esc(depan) + '</span><input id="u-wa" inputmode="tel" placeholder="08..." autocomplete="off"></label>') +
      '<div id="u-poster"></div>' +
      '<textarea id="u-pesan" class="pesan-undangan" rows="12"></textarea>' +
      '<p class="kecil redup" style="margin:6px 2px 0">The text can be edited. The link is personal: ' + esc(depan) + ' shows up in My list as soon as the registration is filled in.</p>' +
      '<p class="pesan-salah" id="salah" hidden></p>' +
      '<div class="baris-tombol" style="margin-top:10px" id="u-poster-bag" hidden><button class="tombol" id="u-poster-kirim">Send with poster</button></div>' +
      '<div class="baris-tombol" style="margin-top:10px"><button class="tombol" id="u-wa-buka">Open WhatsApp</button><button class="tombol kedua" id="u-salin">Copy message</button></div>' +
      '<p class="kecil redup" id="u-manual-bag" style="margin:10px 2px 0"' + (st.tercatat ? ' hidden' : '') + '>Sent your own message with the link? <button type="button" id="u-manual" class="tautan-tombol">Mark as invited</button>' +
      ' · <button type="button" id="u-sapa" class="tautan-tombol">Need an opener? Say hi first</button></p>',
      function (el) {
        var ta = el.querySelector('#u-pesan');
        function segarPesan() {
          var e = acaraDipilih(); if (!e) return;
          ta.value = pesanUndanganAcara(e, linkAcara(e));
          el.querySelector('#u-poster').innerHTML = kartuPoster(e.poster);
          siapkanPoster(e.poster);
          var bag = el.querySelector('#u-poster-bag');
          bag.hidden = !e.poster || !navigator.canShare;
          el.querySelector('#u-wa-buka').className = bag.hidden ? 'tombol' : 'tombol kedua';
        }
        function gambarAcara() {
          var w = el.querySelector('#u-ev');
          if (st.tercatat) { var e = acaraDipilih(), it = e ? itemAcara(e) : null; w.innerHTML = it ? '<div class="kal-tetap"><b>' + esc(tglHari(e.tanggal)) + ' · ' + esc(it.judul) + '</b><small>' + esc(it.sub) + '</small></div>' : ''; return; }
          kalender(w, o.acara.map(itemAcara), { pilih: st.idEv, onPick: function (k) { st.idEv = k; segarPesan(); } });
        }
        gambarAcara();
        segarPesan();
        async function catat() {
          var kolom = el.querySelector('#u-wa'), wa = kolom ? kolom.value : st.wa;
          var s = el.querySelector('#salah');
          if (st.tercatat) return true;
          if (!wa) { s.textContent = 'Enter the WhatsApp number first.'; s.hidden = false; return false; }
          var r = await api('undang', { id_orang: o.id, id_event: st.idEv, whatsapp: kolom ? wa : '', catat: true });
          if (!r.ok) { s.textContent = r.pesan; s.hidden = false; return false; }
          s.hidden = true; st.wa = wa; st.tercatat = true;
          if (kolom) { var k0 = kolom.closest('label'); if (k0) k0.hidden = true; }
          el.querySelector('#u-info').textContent = 'Invitation recorded. The message can be sent again if needed.';
          el.querySelector('#u-manual-bag').hidden = true;
          gambarAcara();
          if (o.segarkan) o.segarkan();
          return true;
        }
        el.querySelector('#u-manual').onclick = async function () { if (await catat()) toast('Marked as invited.'); };
        el.querySelector('#u-sapa').onclick = function () { lembarSapa({ id: o.id, nama: o.nama, wa: st.wa, bidang: o.bidang, bisnis: o.bisnis, segarkan: o.segarkan }); };
        el.querySelector('#u-salin').onclick = async function () {
          if (!(await catat())) return;
          salinTeks(ta.value, ta); toast('Message copied. Paste it in WhatsApp.');
        };
        // Kirim dengan poster: lembar berbagi dibuka langsung saat diketuk (lalu pilih WhatsApp dan orangnya), undangan dicatat sesudahnya.
        el.querySelector('#u-poster-kirim').onclick = async function () {
          var e = acaraDipilih(), s = el.querySelector('#salah'), kolom = el.querySelector('#u-wa');
          if (!st.tercatat && !(kolom ? kolom.value : st.wa)) { s.textContent = 'Enter the WhatsApp number first.'; s.hidden = false; return; }
          if (!bisaBagiPoster(e.poster)) { s.textContent = 'The poster is still loading, or this device cannot attach it. Try again in a moment, or use Open WhatsApp.'; s.hidden = false; return; }
          s.hidden = true;
          var dibagi = await bagiPoster(e.poster, ta.value);
          if (!dibagi) { s.textContent = 'Sharing was not available. Use Open WhatsApp instead.'; s.hidden = false; return; }
          if (await catat()) toast('Choose ' + depan + ' in WhatsApp. The text is also copied, paste it if it does not appear.');
        };
        el.querySelector('#u-wa-buka').onclick = async function () {
          // Jendela dibuka sekarang, saat ketukan masih dihitung. Membuka sesudah menunggu server sering diblokir browser HP.
          var jendela = window.open('about:blank', '_blank');
          if (!(await catat())) { if (jendela) jendela.close(); return; }
          var nomor = String(st.wa).replace(/\D/g, '').replace(/^620/, '62').replace(/^0/, '62');
          var url = waLink(nomor, ta.value);
          if (jendela) jendela.location.href = url; else location.href = url;
        };
      });
  }

  /* Sapaan pembuka untuk calon: dibuka dari daftar nama, belum mengundang ke acara apa pun. opsi: {id, nama, wa, bidang, bisnis, segarkan} */
  function lembarSapa(o) {
    var depan = o.nama.split(/\s+/)[0];
    var bidang = o.bidang && !/^Undecided/.test(o.bidang) ? o.bidang : (o.bisnis || '');
    var st = { dekat: 'teman', bahasa: 'id', wa: o.wa || '' };
    bukaLembar(
      '<h2>Say hi to ' + esc(depan) + '</h2>' +
      '<p class="kecil" style="margin:4px 0 12px">A friendly opener to start the conversation. Nothing is recorded. Invite ' + esc(depan) + ' when the time is right.</p>' +
      (st.wa ? '' : '<label class="isian"><span>WhatsApp ' + esc(depan) + '</span><input id="s-wa" inputmode="tel" placeholder="08..." autocomplete="off"></label>') +
      '<p class="kecil" style="margin-bottom:6px">How close are you to ' + esc(depan) + '?</p><div class="pilihan" id="s-dekat" style="margin-bottom:12px">' + KEDEKATAN.map(function (g) {
        return '<button type="button" data-dekat="' + g[0] + '" aria-pressed="' + (g[0] === st.dekat) + '">' + g[1] + '</button>';
      }).join('') + '<button type="button" id="s-bhs" class="bahasa" aria-label="Switch message language">ID | EN</button></div>' +
      '<textarea id="s-pesan" class="pesan-undangan" rows="7"></textarea>' +
      '<p class="pesan-salah" id="salah" hidden></p>' +
      '<div class="baris-tombol" style="margin-top:10px"><button class="tombol" id="s-wa-buka">Open WhatsApp</button><button class="tombol kedua" id="s-salin">Copy message</button></div>' +
      '<details class="lipat" id="s-balasan" style="margin-top:14px"><summary><span>If they hesitate or ask</span><em>replies</em></summary><div id="s-balasan-isi"></div></details>',
      function (el) {
        var ta = el.querySelector('#s-pesan');
        function segar() {
          ta.value = buatSapaan(st.bahasa, st.dekat, depan, bidang);
          el.querySelector('#s-balasan').hidden = st.bahasa !== 'id';
          el.querySelector('#s-balasan-isi').innerHTML = BALASAN.map(function (b, i) {
            return '<div class="balasan"><b>' + esc(b[0]) + '</b><p translate="no">' + esc(balasanTeks(b, st.dekat)).replace(/\n/g, '<br>') + '</p><button type="button" class="tombol kecil kedua" data-salin-balasan="' + i + '">Copy</button></div>';
          }).join('');
          el.querySelectorAll('[data-salin-balasan]').forEach(function (b) { b.onclick = function () { salinTeks(balasanTeks(BALASAN[Number(b.dataset.salinBalasan)], st.dekat), ta); toast('Reply copied.'); }; });
        }
        segar();
        el.querySelectorAll('[data-dekat]').forEach(function (b) {
          b.onclick = function () { st.dekat = b.dataset.dekat; el.querySelectorAll('[data-dekat]').forEach(function (z) { z.setAttribute('aria-pressed', z === b); }); segar(); };
        });
        el.querySelector('#s-bhs').onclick = function () { st.bahasa = st.bahasa === 'id' ? 'en' : 'id'; this.textContent = st.bahasa === 'id' ? 'ID | EN' : 'EN | ID'; segar(); };
        el.querySelector('#s-salin').onclick = function () { salinTeks(ta.value, ta); toast('Message copied. Paste it in WhatsApp.'); };
        el.querySelector('#s-wa-buka').onclick = async function () {
          var kolom = el.querySelector('#s-wa'), wa = kolom ? kolom.value : st.wa;
          var s = el.querySelector('#salah');
          var nomor = String(wa).replace(/\D/g, '').replace(/^620/, '62').replace(/^0/, '62');
          if (!nomor) { s.textContent = 'Enter the WhatsApp number first.'; s.hidden = false; return; }
          var jendela = window.open('about:blank', '_blank');
          if (kolom && o.id) {
            var r = await api('undang', { id_orang: o.id, whatsapp: wa, catat: false });
            if (!r.ok) { if (jendela) jendela.close(); s.textContent = r.pesan; s.hidden = false; return; }
            st.wa = wa; var k0 = kolom.closest('label'); if (k0) k0.hidden = true;
            if (o.segarkan) o.segarkan();
          }
          var url = waLink(nomor, ta.value);
          if (jendela) jendela.location.href = url; else location.href = url;
        };
      });
  }

  /* ---------- coffee session: templat dan lembar pemesanan ----------
     Dari panduan "Let's Invite Visitor" bagian Coffee Session: 3 pesan (pembuka, ajak waktu, konfirmasi).
     "lain" = pengirim memperkenalkan pewawancara, "diri" = pengirim sendiri yang mewawancara. */
  var LANGKAH_KOPI = [['1', 'Opener'], ['2', 'Ask a time'], ['3', 'Confirm'], ['4', 'Short form']];
  var KOPI_ID = {
    dekat: {
      pasca: 'Halo {tamu}, makasih ya udah dateng ke pertemuan kemarin! Gimana kesan lu? Kalau tertarik gabung, langkah berikutnya ngobrol santai sekitar 30 menit sama {rekanPendek} biar lu dapet gambaran lengkapnya. Kira-kira kapan lu ada waktu? Nanti gue atur.',
      rekanLdc: 'rekan gue, Coach Dedy Dahlan. Dia Launch Director Consultant untuk BNI, organisasi pemilik bisnis internasional',
      rekanLt: 'rekan gue, {pic}, dari tim peluncuran chapter BNI baru (organisasi pemilik bisnis internasional)',
      lain: ['Halo {tamu}, lu bisnisnya masih di bidang {bidang} kan?\n\nGue mau ngenalin lu sama {rekan}. Kita lagi ngumpulin pebisnis kredibel lintas industri di Jakarta buat komunitas pengusaha, dan lagi nyari pebisnis {bidang} kayak lu.',
        'Ada waktu nggak kita ngobrol {tempat} sebentar, paling 30 menitan, {hari} jam {jam}? Gue kenalin langsung sama dia.'],
      diri: ['Halo {tamu}, lu bisnisnya masih di bidang {bidang} kan?\n\nGue lagi ngumpulin pebisnis kredibel lintas industri di Jakarta buat chapter BNI baru, organisasi pemilik bisnis internasional. Kita lagi nyari pebisnis {bidang}, dan gue langsung kepikiran lu.',
        'Ada waktu nggak ngobrol sama gue {tempat} sebentar, paling 30 menitan, {hari} jam {jam}? Gue ceritain langsung.'],
      konfirmasi: 'Sip, sampai ketemu {hari} jam {jam} ya! Semoga bermanfaat, nambah network buat bisnis lu.{zoom}'
    },
    teman: {
      pasca: 'Halo {tamu}, terima kasih sudah hadir di pertemuan kemarin! Gimana kesannya? Kalau kamu tertarik bergabung, langkah berikutnya ngobrol santai sekitar 30 menit dengan {rekanPendek} supaya kamu dapat gambaran lengkapnya. Kira-kira kapan kamu ada waktu? Nanti aku bantu atur.',
      rekanLdc: 'Coach Dedy Dahlan, Launch Director Consultant BNI, organisasi pemilik bisnis internasional',
      rekanLt: '{pic}, dari tim peluncuran chapter BNI baru',
      lain: ['Halo {tamu}, kita lagi ngumpulin business owners kredibel lintas industri di Jakarta dan Jabodetabek nih. Aku jadi ingat kamu. Bisnismu masih di bidang {bidang} kan?\n\nAku kenalin sama {rekan} ya, aku rasa kamu cocok.',
        'Ada waktu nggak kita ngobrol {tempat} sebentar, sekitar 30 menit, {hari} pukul {jam}? Aku kenalin langsung.'],
      diri: ['Halo {tamu}, aku lagi ngumpulin business owners kredibel lintas industri di Jakarta dan Jabodetabek untuk chapter BNI baru, organisasi pemilik bisnis internasional. Aku jadi ingat kamu. Bisnismu masih di bidang {bidang} kan? Kayaknya kamu cocok.',
        'Ada waktu nggak kita ngobrol {tempat} sebentar, sekitar 30 menit, {hari} pukul {jam}? Aku ceritakan langsung.'],
      konfirmasi: 'Sip, sampai ketemu {hari} pukul {jam} ya! Semoga bermanfaat dan nambah network buat bisnismu.{zoom}'
    },
    kenal: {
      pasca: 'Selamat {salam} {tamu}, terima kasih telah hadir di pertemuan kami. Bagaimana kesan Anda? Bila Anda tertarik untuk bergabung, langkah berikutnya adalah berbincang sekitar 30 menit dengan {rekanPendek} agar Anda mendapat gambaran yang lengkap. Kapan kira-kira Anda memiliki waktu? Kami akan mengaturnya.',
      rekanLdc: 'rekan saya, Coach Dedy Dahlan, Launch Director Consultant BNI, organisasi pemilik bisnis internasional',
      rekanLt: 'rekan saya, {pic}, dari tim peluncuran chapter BNI baru',
      lain: ['Selamat {salam} {tamu}, bisnis Anda di bidang {bidang}, benar?\n\nSaya ingin memperkenalkan Anda dengan {rekan}. Kami sedang mengumpulkan pemilik bisnis kredibel lintas industri di Jakarta, dan sedang mencari pebisnis di bidang {bidang}. Menurut saya Anda cocok.',
        'Apakah Anda ada waktu untuk berbincang {tempat} sekitar 30 menit, {hari} pukul {jam}? Saya akan memperkenalkan Anda langsung kepada beliau.'],
      diri: ['Selamat {salam} {tamu}, bisnis Anda di bidang {bidang}, benar?\n\nSaya sedang mengumpulkan pemilik bisnis kredibel lintas industri di Jakarta untuk chapter BNI baru, organisasi pemilik bisnis internasional. Kami sedang mencari pebisnis di bidang {bidang}, dan menurut saya Anda cocok.',
        'Apakah Anda ada waktu untuk berbincang {tempat} sekitar 30 menit, {hari} pukul {jam}? Saya akan menjelaskan langsung.'],
      konfirmasi: 'Terima kasih, sampai bertemu {hari} pukul {jam}. Semoga perbincangan ini bermanfaat dan menambah jaringan bisnis Anda.{zoom}'
    }
  };
  var KOPI_EN = {
    santai: {
      pasca: 'Hi {tamu}, thanks for coming to the meeting! What did you think? If you are interested in joining, the next step is a relaxed 30 minute chat with {rekanPendek} so you get the full picture. When would you have time? I will set it up.',
      rekanLdc: 'Coach Dedy Dahlan, Launch Director Consultant for BNI, an international business owners organization',
      rekanLt: '{pic} from the launch team of a new BNI chapter',
      lain: ['Hi {tamu}, your business is still in {bidang}, right?\n\nI would love to introduce you to {rekan}. We are gathering credible business owners across industries in Jakarta, and we are looking for someone in {bidang} like you.',
        'Do you have time for a quick chat {tempat}, about 30 minutes, on {hari} at {jam}? I will introduce you directly.'],
      diri: ['Hi {tamu}, your business is still in {bidang}, right?\n\nI am gathering credible business owners across industries in Jakarta for a new BNI chapter, an international business owners organization. We are looking for someone in {bidang}, and you came to mind.',
        'Do you have time for a quick chat {tempat}, about 30 minutes, on {hari} at {jam}? I will tell you more then.'],
      konfirmasi: 'Great, see you {hari} at {jam}! Hope it is useful and grows your network.{zoom}'
    },
    formal: {
      pasca: 'Good {salamEn} {tamu}, thank you for attending our meeting. We hope you found it valuable. If you are interested in joining, the next step is a 30 minute conversation with {rekanPendek} to give you the full picture. When would you be available? We will arrange it.',
      rekanLdc: 'my colleague, Coach Dedy Dahlan, Launch Director Consultant for BNI, an international business owners organization',
      rekanLt: 'my colleague, {pic}, from the launch team of a new BNI chapter',
      lain: ['Good {salamEn} {tamu}, your business is in {bidang}, correct?\n\nI would like to introduce you to {rekan}. We are bringing together credible business owners across industries in Jakarta and are looking for a {bidang} professional. I believe you would be a good fit.',
        'Would you be available for a 30 minute conversation {tempat} on {hari} at {jam}? I will introduce you personally.'],
      diri: ['Good {salamEn} {tamu}, your business is in {bidang}, correct?\n\nI am bringing together credible business owners across industries in Jakarta for a new BNI chapter, an international business owners organization. We are looking for a {bidang} professional, and I believe you would be a good fit.',
        'Would you be available for a 30 minute conversation {tempat} on {hari} at {jam}? I would be glad to explain more.'],
      konfirmasi: 'Thank you. I look forward to speaking with you on {hari} at {jam}. I hope it will be valuable for your business.{zoom}'
    }
  };
  function isiToken(t, d) { return t.replace(/\{(\w+)\}/g, function (m, k) { return d[k] !== undefined ? d[k] : m; }); }
  function salamSekarang() { var j = wib(new Date().toISOString()).getUTCHours(); return { id: j < 11 ? 'pagi' : j < 15 ? 'siang' : j < 18 ? 'sore' : 'malam', en: j < 12 ? 'morning' : j < 18 ? 'afternoon' : 'evening' }; }
  // w = {waktu, tempat, pic, pic_id, pic_ldc} atau null bila belum ada jam
  function buatPesanKopi(bahasa, kedekatan, langkah, namaTamu, bidang, w) {   // langkah: 0, 1, 2 atau 'pasca'
    var set = bahasa === 'id' ? KOPI_ID[kedekatan] : KOPI_EN[kedekatan === 'kenal' ? 'formal' : 'santai'];
    var diri = w ? w.pic_id === S.profil.id_orang : isLDC();
    var ldc = w ? w.pic_ldc : true;
    // Link Zoom coffee session mengikuti Zoom Rabu bila tidak diisi sendiri. Bila sama dengan Zoom Rabu, Meeting ID dan Passcode ikut.
    var zoomUrl = S.atur.tautan_zoom_cs || S.atur.tautan_zoom_bod;
    var zoomRinci = zoomUrl && zoomUrl === S.atur.tautan_zoom_bod ? (S.atur.zoom_bod_id ? '\nMeeting ID: ' + S.atur.zoom_bod_id : '') + (S.atur.zoom_bod_kode ? '\nPasscode: ' + S.atur.zoom_bod_kode : '') : '';
    var zoom = w && w.tempat === 'Zoom' && zoomUrl ? (bahasa === 'id' ? '\n\nLink Zoom: ' : '\n\nZoom link: ') + zoomUrl + zoomRinci : '';
    var s = salamSekarang();
    var d = {
      tamu: namaTamu, bidang: bidang || (bahasa === 'id' ? 'bisnis' : 'business'), pic: w ? w.pic : '', salam: s.id, salamEn: s.en, zoom: zoom,
      hari: w ? (bahasa === 'id' ? tglID(w.waktu) : tglHari(w.waktu)) : (bahasa === 'id' ? '[hari]' : '[day]'),
      jam: w ? jamCS(w.waktu).jam : (bahasa === 'id' ? '[jam]' : '[time]'),
      tempat: !w || w.tempat === 'Zoom' ? (bahasa === 'id' ? (kedekatan === 'kenal' ? 'melalui Zoom' : 'lewat Zoom') : 'over Zoom') : (bahasa === 'id' ? 'di ' : 'at ') + w.tempat
    };
    d.rekan = isiToken(ldc ? set.rekanLdc : set.rekanLt, d);
    d.rekanPendek = ldc ? 'Coach Dedy Dahlan' : (w && w.pic ? w.pic : 'Coach Dedy Dahlan');
    if (langkah === 'pasca') return isiToken(set.pasca, d);
    if (langkah === 2) return isiToken(set.konfirmasi, d);
    return isiToken(set[diri ? 'diri' : 'lain'][langkah], d);
  }

  /* Pesan data singkat untuk proses membership, dikirim saat mengundang coffee session atau interview. */
  function pesanDataSingkat(bahasa, namaTamu) {
    var sl = salamSekarang();
    if (bahasa === 'en') return 'Good ' + sl.en + ' ' + namaTamu + ',\n\nAs part of the BNI Optima membership process, please fill in this short form 🙏🏻\n\nFull name :\nWhatsApp number :\nEmail :\nCompany name :\nBusiness field / classification :\nYears in operation :\nAre you one of the owners, or named in the company deed? Yes / No';
    return 'Selamat ' + sl.id + ' ' + namaTamu + ',\n\nSebagai bagian dari proses membership BNI Optima, mohon mengisi data singkat ini 🙏🏻\n\nNama lengkap :\nNo. WA :\nEmail :\nNama perusahaan :\nBidang usaha/ klasifikasi bisnis :\nLama beroperasi :\nApakah Anda salah satu pemilik atau ada di akte perusahaan? Ya/ Tidak';
  }
  /* Pesan diterima sebagai Core Member (khusus LDC). Kurs KMK dan due date diisi manual setiap kali.
     Total = USD 920 (application, membership, PPN) x kurs KMK + Rp 500.000 (training bundle). Masa kurs: Rabu sampai Selasa minggu ini. */
  var BIAYA_USD = 920, BIAYA_TRAINING = 500000;
  function rupiah(n) { return 'Rp. ' + Math.round(n).toLocaleString('id-ID') + ',-'; }
  // Masa berlaku kurs KMK minggu ini (Rabu sampai Selasa), sebagai isian awal yang bisa diubah.
  function masaKursAwal() {
    var w = wib(new Date().toISOString()), mundur = (w.getUTCDay() - 3 + 7) % 7;
    var a = new Date(w.getTime() - mundur * 864e5), z = new Date(a.getTime() + 6 * 864e5);
    return [a.toISOString().slice(0, 10), z.toISOString().slice(0, 10)];
  }
  function teksMasaKurs(dari, sampai) {
    if (!dari || !sampai) return '[rate valid from] - [to]';
    var a = new Date(dari + 'T00:00:00Z'), z = new Date(sampai + 'T00:00:00Z');
    function t(d) { return d.getUTCDate() + ' ' + BULAN_ID[d.getUTCMonth()] + (d.getUTCFullYear() !== z.getUTCFullYear() ? ' ' + d.getUTCFullYear() : ''); }
    return t(a) + ' - ' + t(z) + ' ' + z.getUTCFullYear();
  }
  function tglIDTanpaHari(iso) { if (!iso) return '[due date]'; var d = new Date(iso + 'T00:00:00Z'); return d.getUTCDate() + ' ' + BULAN_ID[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function pesanDiterima(d) {
    var kurs = Number(String(d.kurs || '').replace(/[^\d]/g, ''));
    var total = kurs ? rupiah(BIAYA_USD * kurs + BIAYA_TRAINING) : '[total]';
    return 'Selamat ' + salamSekarang().id + ' ' + d.sapaan + ' ' + d.nama + ',\n\n' +
      'Saya ingin mengucapkan selamat, ' + d.sapaan + ' ' + d.nama + ' telah diterima untuk bergabung sebagai Core Member di BNI Optima!\n\n' +
      'Business classification:\n' + (d.klasifikasi || '[classification]') + '\n\n' +
      'Business Name:\n' + (d.usaha || '[business name]') + '\n\n' +
      'Sponsor: ' + (d.sponsor || '[sponsor]') + '\n\n' +
      'Beberapa dokumen member yang dibutuhkan adalah sbb:\n\n- Application form\n- Copy KTP member\n- Copy NPWP\n- NIB Perusahaan\n- Website / Company Profile\n- Foto profile dengan work attire (Jas/ Blazer)\n- Bukti Transfer membership\n\n' +
      'Membership Fee and Members Training Annual Bundle mengikuti Rate KMK sbb:\n\n' + teksMasaKurs(d.kursDari, d.kursSampai) + '\n1 USD = ' + (kurs ? rupiah(kurs) : '[kurs KMK]') + '\n\n' +
      'Total ' + total + '\n\n' +
      'PT Inapola Tata Niaga Nusantara\n2885998168\nBank BCA\n\nTransfer Message:\nOptima_nama Member\n\n' +
      'Due date pembayaran:\n' + tglIDTanpaHari(d.jatuhTempo) + '\n\n' +
      'Meeting BNI Optima adalah via zoom setiap hari Rabu, jam 7:30-9:30 WIB.\n\n' +
      'Catatan:\nChapter fund sebesar Rp 1.200.000 rupiah (100 ribu / bulan) yang perlu dibayarkan kepada bendahara chapter setelah chapter launch. Dana tersebut digunakan untuk aktifitas member untuk networking onsite, retreat dan pengiriman tanda kasih kepada member yang berulang tahun, berduka atau peresmian bisnis.\n\n' +
      'Terima kasih.\n\nRegards,\n' + (S.profil.nama || 'Dedy Dahlan') + '\nLaunch Director Consultant\nBNI Optima - Jakarta Barat';
  }
  function tambahHari(n) { return new Date(Date.now() + 7 * 36e5 + n * 864e5).toISOString().slice(0, 10); }
  /* Lembar pesan diterima: dibuka LDC dari tombol Applied. Mengirim lewat WhatsApp juga menandai Applied. */
  function lembarDiterima(c, sudahApplied, selesai) {
    var bidangKursi = c.bidang && !/^Undecided/.test(c.bidang) ? c.bidang : '';
    var masa = masaKursAwal();
    var st = { kursDari: masa[0], kursSampai: masa[1], sapaan: 'Pak', nama: c.nama.split(/\s+/)[0], klasifikasi: bidangKursi || c.bisnis || '', usaha: bidangKursi ? (c.bisnis || '') : '', sponsor: c.sponsor_nama || '', kurs: '', jatuhTempo: tambahHari(4) };
    bukaLembar('<h2>Accepted: ' + esc(c.nama) + '</h2><p class="kecil" style="margin:4px 0 12px">The acceptance message with fees and documents. Fill in this week\'s KMK rate, the dates it is valid, and the payment due date.</p>' +
      '<div class="pilihan" style="margin-bottom:10px">' + ['Pak', 'Bu'].map(function (x) { return '<button type="button" data-sapa="' + x + '" aria-pressed="' + (x === st.sapaan) + '">' + x + '</button>'; }).join('') + '</div>' +
      '<div class="dua-isian"><label class="isian"><span>KMK rate (1 USD in Rp)</span><input id="d-kurs" inputmode="numeric" placeholder="18155" autocomplete="off"></label>' +
      '<label class="isian"><span>Payment due date</span><input id="d-tempo" type="date" value="' + esc(st.jatuhTempo) + '"></label></div>' +
      '<div class="dua-isian"><label class="isian"><span>Rate valid from</span><input id="d-kurs-dari" type="date" value="' + esc(st.kursDari) + '"></label>' +
      '<label class="isian"><span>Rate valid until</span><input id="d-kurs-sampai" type="date" value="' + esc(st.kursSampai) + '"></label></div>' +
      '<p class="kecil" style="margin:-6px 2px 10px">Rate: <a class="tautan" href="https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak" target="_blank" rel="noopener">Kurs Pajak, Kemenkeu</a>. Total = USD ' + BIAYA_USD + ' x rate + Rp 500.000 training. <b id="d-total"></b></p>' +
      '<details class="lipat" style="margin-bottom:10px"><summary><span>Name, classification, business, sponsor</span><em>edit</em></summary>' +
        '<label class="isian"><span>Name in the greeting</span><input id="d-nama" value="' + esc(st.nama) + '"></label>' +
        '<label class="isian"><span>Business classification</span><input id="d-klas" value="' + esc(st.klasifikasi) + '"></label>' +
        '<label class="isian"><span>Business name</span><input id="d-usaha" value="' + esc(st.usaha) + '"></label>' +
        '<label class="isian"><span>Sponsor</span><input id="d-sponsor" value="' + esc(st.sponsor) + '" placeholder="Example: BNI Indonesia"></label></details>' +
      '<textarea id="d-pesan" class="pesan-undangan" rows="12"></textarea>' +
      '<p class="sorot-kecil">Attach the Application Form PDF in WhatsApp before sending.</p>' +
      '<p class="pesan-salah" id="salah" hidden></p>' +
      '<div class="baris-tombol" style="margin-top:10px"><button class="tombol" id="d-wa">Open WhatsApp' + (sudahApplied ? '' : ' and mark Applied') + '</button><button class="tombol kedua" id="d-salin">Copy</button></div>',
      function (el) {
        var ta = el.querySelector('#d-pesan');
        function segar() {
          st.kurs = el.querySelector('#d-kurs').value; st.jatuhTempo = el.querySelector('#d-tempo').value;
          st.kursDari = el.querySelector('#d-kurs-dari').value; st.kursSampai = el.querySelector('#d-kurs-sampai').value;
          st.nama = el.querySelector('#d-nama').value.trim(); st.klasifikasi = el.querySelector('#d-klas').value.trim();
          st.usaha = el.querySelector('#d-usaha').value.trim(); st.sponsor = el.querySelector('#d-sponsor').value.trim();
          var k = Number(String(st.kurs).replace(/[^\d]/g, ''));
          el.querySelector('#d-total').textContent = k ? 'Total ' + rupiah(BIAYA_USD * k + BIAYA_TRAINING) + '.' : '';
          ta.value = pesanDiterima(st);
          el.querySelector('#salah').hidden = true;
        }
        segar();
        ['#d-kurs', '#d-tempo', '#d-kurs-dari', '#d-kurs-sampai', '#d-nama', '#d-klas', '#d-usaha', '#d-sponsor'].forEach(function (q) { el.querySelector(q).oninput = segar; });
        el.querySelectorAll('[data-sapa]').forEach(function (b) { b.onclick = function () { st.sapaan = b.dataset.sapa; el.querySelectorAll('[data-sapa]').forEach(function (z) { z.setAttribute('aria-pressed', z === b); }); segar(); }; });
        function cek() {
          var s = el.querySelector('#salah'), k = Number(String(st.kurs).replace(/[^\d]/g, ''));
          if (!k) { s.textContent = 'Fill in this week\'s KMK rate first.'; s.hidden = false; return false; }
          if (!st.kursDari || !st.kursSampai) { s.textContent = 'Fill in the dates the KMK rate is valid.'; s.hidden = false; return false; }
          if (!st.jatuhTempo) { s.textContent = 'Fill in the payment due date first.'; s.hidden = false; return false; }
          s.hidden = true; return true;
        }
        el.querySelector('#d-salin').onclick = function () { if (!cek()) return; salinTeks(ta.value, ta); toast('Message copied. Attach the form PDF.'); };
        el.querySelector('#d-wa').onclick = async function () {
          if (!cek()) return;
          var jendela = window.open(waLink(c.whatsapp, ta.value), '_blank');
          if (!sudahApplied) {
            var h = await api('tindakLanjut', { id_orang: c.id_orang, tahap: 'Applied' });
            if (!h.ok) { toast(h.pesan); return; }
            sudahApplied = true;
            toast(c.nama.split(/\s+/)[0] + ' marked Applied. Tap Joined once payment is in.');
          }
          if (!jendela) location.href = waLink(c.whatsapp, ta.value);
          if (selesai) selesai();
        };
      });
  }

  function timSlot(z) { return (z.pic_ldc ? 'Coach Dedy' : z.pic) + (z.pendamping && z.pendamping.length ? ' + ' + z.pendamping.join(', ') : ''); }

  /* o: {id_orang, nama, whatsapp, bidang, bisnis, tahap, idSlot?, segarkan} */
  async function lembarKopi(o) {
    bukaLembar('<div class="muat"></div>');
    var r = await api('slotCS');
    if (!r.ok) { bukaLembar('<p class="kosong-isi">' + esc(r.pesan) + '</p>'); return; }
    var depan = o.nama.split(/\s+/)[0];
    var bidang = o.bidang && !/^Undecided/.test(o.bidang) ? o.bidang : (o.bisnis || '');
    var sekarang = Date.now();
    var dipesan = r.slot.filter(function (s) { return s.id_orang === o.id_orang && s.status === 'Terisi' && new Date(s.waktu).getTime() > sekarang; })[0] || null;
    var kosong = r.slot.filter(function (s) { return s.status === 'Kosong' && new Date(s.waktu).getTime() > sekarang; });
    var pasca = o.tahap === 'Attended';   // sudah hadir di Rabu: pesan setelah kunjungan, bukan pembuka dingin
    var LANGKAH_PAKAI = pasca ? [['1', 'After visit'], ['2', 'Confirm'], ['3', 'Short form']] : LANGKAH_KOPI;
    var st = { dekat: 'teman', bahasa: 'id', langkah: dipesan ? LANGKAH_PAKAI.length - 2 : 0, pilih: o.idSlot || (dipesan ? '' : ''), lain: '', wa: o.whatsapp || '' };
    if (!st.pilih && !dipesan && kosong.length) st.pilih = kosong[0].id_slot;
    function waktuDipilih() {
      if (st.pilih === 'lain') return st.lain ? { waktu: new Date(st.lain + ':00+07:00').toISOString(), tempat: 'Zoom', pic: isLT() ? S.profil.nama_depan : 'Coach Dedy', pic_id: isLT() ? S.profil.id_orang : '', pic_ldc: isLT() ? isLDC() : true } : null;
      var s = kosong.filter(function (z) { return z.id_slot === st.pilih; })[0];
      return s || dipesan;
    }
    var jd = dipesan ? jamCS(dipesan.waktu) : null;
    bukaLembar(
      '<h2>' + (pasca ? 'Interview with ' : 'Coffee session with ') + esc(depan) + '</h2>' +
      '<p class="kecil" id="k-info" style="margin:4px 0 12px">' + (dipesan
        ? 'Booked: <b>' + esc(jd.hari + ' ' + jd.jam) + '</b> · ' + esc(dipesan.tempat) + ' · with ' + esc(timSlot(dipesan)) + '. Send message 3 to confirm.'
        : (pasca ? esc(depan) + ' came to a Wednesday meeting. Send the after-visit message, agree on a time, book it, then send the confirmation with the Zoom link.' : 'A 30 minute chat with Coach Dedy, supported by the launch team. No Wednesday visit needed first. Book the time once ' + esc(depan) + ' says yes.')) + '</p>' +
      (dipesan ? '<details class="lipat" style="margin-bottom:12px"><summary><span>Change time</span><em>' + kosong.length + ' open</em></summary>' : '<p class="kecil" style="margin-bottom:6px">Open times</p>') +
      '<div id="k-slot" style="margin-bottom:10px"></div>' +
      '<div class="pilihan" style="margin-bottom:12px"><button type="button" id="k-lain-tombol" aria-pressed="' + (st.pilih === 'lain') + '">Another time (already agreed with ' + esc(depan) + ')</button></div>' +
      (kosong.length ? '' : '<p class="kecil redup" style="margin:-6px 0 12px">No open times. Use "Another time" once ' + esc(depan) + ' has agreed on a time with Coach Dedy.</p>') +
      '<label class="isian" id="k-lain" hidden><span>Date and time (WIB)</span><input type="datetime-local" id="k-lain-in"></label>' +
      (dipesan ? '<button class="tombol" id="k-pesan-slot">Move booking to this time</button><button class="tombol kedua" id="k-batal" style="margin-top:8px">Cancel booking</button></details>' : '') +
      (st.wa ? '' : '<label class="isian"><span>WhatsApp ' + esc(depan) + '</span><input id="k-wa" inputmode="tel" placeholder="08..." autocomplete="off"></label>') +
      '<p class="kecil" style="margin-bottom:6px">How close are you to ' + esc(depan) + '?</p><div class="pilihan" id="k-dekat" style="margin-bottom:12px">' + KEDEKATAN.map(function (g) {
        return '<button type="button" data-dekat="' + g[0] + '" aria-pressed="' + (g[0] === st.dekat) + '">' + g[1] + '</button>';
      }).join('') + '<button type="button" id="k-bhs" class="bahasa" aria-label="Switch message language">ID | EN</button></div>' +
      '<div class="seg langkah-seg ' + (pasca ? 'tiga' : 'empat') + '" id="k-langkah">' + LANGKAH_PAKAI.map(function (g, i) {
        return '<button type="button" data-langkah="' + i + '" aria-selected="' + (i === st.langkah) + '"><b>' + g[0] + '</b><span>' + g[1] + '</span></button>';
      }).join('') + '</div>' +
      '<p class="kecil redup" id="k-petunjuk" style="margin:8px 2px"></p>' +
      '<textarea id="k-pesan" class="pesan-undangan" rows="7"></textarea>' +
      '<p class="pesan-salah" id="salah" hidden></p>' +
      '<div class="baris-tombol" style="margin-top:10px"><button class="tombol kedua" id="k-wa-buka">Open WhatsApp</button><button class="tombol kedua" id="k-salin">Copy message</button></div>' +
      (dipesan ? '' : '<div class="baris-tombol" style="margin-top:8px"><button class="tombol" id="k-pesan-slot">They said yes: book this time</button></div>') +
      '<details class="lipat" style="margin-top:14px"><summary><span>If they hesitate or ask</span><em>replies</em></summary><div id="k-balasan"></div></details>',
      function (el) {
        var ta = el.querySelector('#k-pesan');
        var petunjuk = pasca ? ['Thank them for coming and ask when they have time for the interview.', 'Send this after the time is booked. It carries the time and the Zoom link.', 'Ask for their short data before the interview.'] : ['Start the conversation. Wait for a reply before the next one.', 'Offer the time you picked above.', 'Send this after the time is booked.', 'Ask for their short data before the coffee session.'];
        function segar() {
          ta.value = st.langkah === LANGKAH_PAKAI.length - 1 ? pesanDataSingkat(st.bahasa, depan) : buatPesanKopi(st.bahasa, st.dekat, pasca ? (st.langkah === 0 ? 'pasca' : 2) : st.langkah, depan, bidang, waktuDipilih());
          el.querySelector('#k-petunjuk').textContent = 'Message ' + (st.langkah + 1) + ' of ' + LANGKAH_PAKAI.length + '. ' + petunjuk[st.langkah];
          el.querySelector('#k-lain').hidden = st.pilih !== 'lain';
          var tb = el.querySelector('#k-pesan-slot');
          tb.disabled = !st.pilih || (st.pilih === 'lain' && !st.lain);
          el.querySelector('#k-balasan').innerHTML = BALASAN.map(function (b, i) {
            return '<div class="balasan"><b>' + esc(b[0]) + '</b><p translate="no">' + esc(balasanTeks(b, st.dekat)).replace(/\n/g, '<br>') + '</p><button type="button" class="tombol kecil kedua" data-balas="' + i + '">Copy</button></div>';
          }).join('');
          el.querySelectorAll('[data-balas]').forEach(function (b) { b.onclick = function () { salinTeks(balasanTeks(BALASAN[Number(b.dataset.balas)], st.dekat), ta); toast('Reply copied.'); }; });
        }
        function tanda(sel, atr, nilai) { el.querySelectorAll(sel + ' [' + atr + ']').forEach(function (b) { var a = b.hasAttribute('aria-selected') ? 'aria-selected' : 'aria-pressed'; b.setAttribute(a, b.getAttribute(atr) === String(nilai)); }); }
        var kal = kosong.length ? kalender(el.querySelector('#k-slot'), kosong.map(function (z) { return { key: z.id_slot, tanggal: z.tanggal, judul: jamCS(z.waktu).jam, sub: timSlot(z) + (z.tempat !== 'Zoom' ? ', ' + z.tempat : '') }; }), {
          pilih: st.pilih, gaya: 'chip', onPick: function (k) { st.pilih = k; var lt = el.querySelector('#k-lain-tombol'); if (lt) lt.setAttribute('aria-pressed', 'false'); segar(); } }) : null;
        var tl = el.querySelector('#k-lain-tombol');
        if (tl) tl.onclick = function () { st.pilih = 'lain'; tl.setAttribute('aria-pressed', 'true'); if (kal) kal.set(''); segar(); };
        el.querySelector('#k-lain-in').oninput = function () { st.lain = this.value; segar(); };
        el.querySelectorAll('[data-dekat]').forEach(function (b) { b.onclick = function () { st.dekat = b.dataset.dekat; tanda('#k-dekat', 'data-dekat', st.dekat); segar(); }; });
        el.querySelectorAll('[data-langkah]').forEach(function (b) { b.onclick = function () { st.langkah = Number(b.dataset.langkah); tanda('#k-langkah', 'data-langkah', st.langkah); segar(); }; });
        el.querySelector('#k-bhs').onclick = function () { st.bahasa = st.bahasa === 'id' ? 'en' : 'id'; this.textContent = st.bahasa === 'id' ? 'ID | EN' : 'EN | ID'; segar(); };
        segar();
        function salah(p) { var s = el.querySelector('#salah'); s.textContent = p; s.hidden = !p; }
        function nomor() { var k = el.querySelector('#k-wa'); return k ? k.value : st.wa; }
        el.querySelector('#k-salin').onclick = function () { salinTeks(ta.value, ta); toast('Message copied. Paste it in WhatsApp.'); };
        el.querySelector('#k-wa-buka').onclick = function () {
          var n = String(nomor()).replace(/\D/g, '').replace(/^620/, '62').replace(/^0/, '62');
          if (!n) return salah('Enter the WhatsApp number first.');
          window.open(waLink(n, ta.value), '_blank', 'noopener');
        };
        el.querySelector('#k-pesan-slot').onclick = async function () {
          var badan = { id_orang: o.id_orang, whatsapp: el.querySelector('#k-wa') ? nomor() : '' };
          if (st.pilih === 'lain') badan.waktu = new Date(st.lain + ':00+07:00').toISOString(); else badan.id_slot = st.pilih;
          var h = await api('pesanSlot', badan);
          if (!h.ok) return salah(h.pesan);
          if (o.segarkan) o.segarkan();
          toast('Coffee session booked for ' + depan + '. Send message 3.', true);
          lembarKopi({ id_orang: o.id_orang, nama: o.nama, whatsapp: nomor(), bidang: o.bidang, bisnis: o.bisnis, segarkan: o.segarkan });
        };
        var bb = el.querySelector('#k-batal');
        if (bb) bb.onclick = async function () {
          var h = await api('batalSlot', { id_orang: o.id_orang });
          if (!h.ok) return salah(h.pesan);
          tutupLembar(); toast('Booking cancelled. The time is open again.'); if (o.segarkan) o.segarkan();
        };
      });
  }

  /* ---------- Team: Schedule ---------- */
  var JAM_UMUM = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '19:00', '20:00'];
  async function subJadwal(w) {
    var r = await api('slotCS');
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    var sekarang = Date.now();
    var depan = r.slot.filter(function (s) { return new Date(s.waktu).getTime() > sekarang - 36e5 && s.status !== 'Batal'; });
    var perHari = {};
    depan.forEach(function (s) { (perHari[s.tanggal] = perHari[s.tanggal] || []).push(s); });
    var nTerisi = depan.filter(function (s) { return s.status === 'Terisi'; }).length, nKosong = depan.length - nTerisi;
    function siapa(s) { return timSlot(s); }
    function tombolDampingi(s) {
      if (s.pic_id === S.profil.id_orang) return '';
      return s.saya_dampingi ? '<button class="tombol kecil kedua" data-dampingi="0" data-id="' + esc(s.id_slot) + '" aria-label="Stop supporting">Joined &#10003;</button>'
                             : '<button class="tombol kecil kedua" data-dampingi="1" data-id="' + esc(s.id_slot) + '">Join</button>';
    }
    function baris(s) {
      var j = jamCS(s.waktu).jam;
      if (s.status === 'Terisi') return '<li><button class="ketuk" data-pesanan="' + esc(s.id_slot) + '" style="flex:1;min-width:0"><span class="jam-slot">' + j + '</span><div class="utama"><b>' + esc(s.nama || '') + '</b><span>' + esc(s.bidang || '') + ' · via ' + esc(s.pengundang || '-') + ' · ' + esc(siapa(s)) + ', ' + esc(s.tempat) + '</span></div></button>' + (tombolDampingi(s) || '<span class="chip hijau">Booked</span>') + '</li>';
      return '<li><span class="jam-slot redup">' + j + '</span><div class="utama"><b class="redup">Open</b><span>' + esc(siapa(s)) + ', ' + esc(s.tempat) + '</span></div><button class="tombol kecil" data-isi="' + esc(s.id_slot) + '">Book</button>' + (s.boleh_hapus ? '<button class="tombol kecil kedua" data-hapus="' + esc(s.id_slot) + '" aria-label="Remove this time">&#10005;</button>' : tombolDampingi(s)) + '</li>';
    }
    var hasil = (r.perlu_hasil || []);
    w.innerHTML = '<p class="kecil" style="margin:10px 2px">' + (isLDC() ? 'Open the times you can interview. Members and the team book them for their prospects. LT members tap Join to support.' : 'Coach Dedy leads the interviews. Tap Join on a time to support him, or open a time for an LT pair interview.') + '</p>' +
      '<div class="baris-tombol" style="margin:0 0 12px"><button class="tombol" id="b-buka-jam">' + (isLDC() ? 'Open times' : 'Open an LT pair time') + '</button></div>' +
      (hasil.length ? '<div class="judul-bagian"><h2>Needs an outcome</h2><span class="kecil">' + hasil.length + '</span></div><section class="kartu"><ul class="daftar">' + hasil.map(function (c) {
        var j = jamCS(c.waktu);
        return '<li><div class="utama"><b>' + esc(c.nama) + '</b><span>' + esc(j.hari + ' ' + j.jam) + ' · PIC ' + esc(c.pic || '-') + '</span></div><button class="tombol kecil" data-selesai="' + esc(c.id_orang) + '">Done</button><button class="tombol kecil kedua" data-absen="' + esc(c.id_orang) + '">No show</button></li>';
      }).join('') + '</ul></section>' : '') +
      '<div class="judul-bagian"><h2>Next 4 weeks</h2><span class="kecil">' + nTerisi + ' booked · ' + nKosong + ' open</span></div>' +
      (Object.keys(perHari).length ? Object.keys(perHari).sort().map(function (t) {
        return '<p class="hari-slot">' + esc(tglHari(t)) + '</p><section class="kartu"><ul class="daftar">' + perHari[t].map(baris).join('') + '</ul></section>';
      }).join('') : '<section class="kartu"><p class="kosong-isi">No times yet. Tap "Open times" to add when Coach Dedy or the team can do a coffee session.</p></section>');
    var segar = function () { subJadwal(w); };
    w.querySelector('#b-buka-jam').onclick = function () { lembarBukaJam(r.pewawancara || [], segar); };
    function slot(id) { return r.slot.filter(function (s) { return s.id_slot === id; })[0]; }
    w.querySelectorAll('[data-pesanan]').forEach(function (b) {
      b.onclick = function () { var s = slot(b.dataset.pesanan); lembarKopi({ id_orang: s.id_orang, nama: s.nama, whatsapp: s.whatsapp, bidang: s.bidang, bisnis: s.bisnis, segarkan: segar }); };
    });
    w.querySelectorAll('[data-isi]').forEach(function (b) { b.onclick = function () { lembarPilihCalon(slot(b.dataset.isi), segar); }; });
    w.querySelectorAll('[data-hapus]').forEach(function (b) {
      b.onclick = async function () { var h = await api('hapusSlot', { id_slot: b.dataset.hapus }); if (!h.ok) return toast(h.pesan); toast('Time removed.'); segar(); };
    });
    w.querySelectorAll('[data-dampingi]').forEach(function (b) {
      b.onclick = async function () { var ikut = b.dataset.dampingi === '1'; var h = await api('dampingiSlot', { id_slot: b.dataset.id, ikut: ikut }); if (!h.ok) return toast(h.pesan); toast(ikut ? 'You are supporting this coffee session.' : 'You are no longer supporting this time.'); segar(); };
    });
    w.querySelectorAll('[data-selesai]').forEach(function (b) {
      b.onclick = async function () { var h = await api('tindakLanjut', { id_orang: b.dataset.selesai, tahap: 'Coffee_Session' }); if (!h.ok) return toast(h.pesan); toast('Moved to Interviewed. Record Applied or Declined in Interviews.'); segar(); };
    });
    w.querySelectorAll('[data-absen]').forEach(function (b) {
      b.onclick = async function () { var h = await api('batalSlot', { id_orang: b.dataset.absen }); if (!h.ok) return toast(h.pesan); toast('Back to Present. Set a new interview time.'); segar(); };
    });
  }

  function lembarBukaJam(pewawancara, segarkan) {
    var besok = new Date(Date.now() + 864e5 + 7 * 36e5).toISOString().slice(0, 10);
    var dipilih = {}, dampingi = {};
    var ldc = isLDC();
    var ltLain = pewawancara.filter(function (p) { return p.peran === 'LT' && p.id_orang !== S.profil.id_orang; });
    bukaLembar(
      '<h2>' + (ldc ? 'Open coffee session times' : 'Open an LT pair time') + '</h2><p class="kecil" style="margin:6px 0 14px">' +
        (ldc ? 'Pick a date and the times you are free. Members can then book them for their prospects.' : 'For an interview by two LT members without Coach Dedy. Coach Dedy opens his own times, and you can Join those to support.') + '</p>' +
      '<form id="f-jam"><label class="isian"><span>Date</span><input type="date" name="tanggal" value="' + besok + '" required></label>' +
      '<p class="kecil" style="margin-bottom:6px">Times (WIB)</p><div class="pilihan" id="j-jam" style="margin-bottom:10px">' + JAM_UMUM.map(function (j) { return '<button type="button" data-jam="' + j + '" aria-pressed="false">' + j + '</button>'; }).join('') + '</div>' +
      '<label class="isian"><span>Another time (optional)</span><input type="time" name="lain" step="900"></label>' +
      (ltLain.length ? '<p class="kecil" style="margin-bottom:6px">' + (ldc ? 'LT support (optional, others can Join later)' : 'Interview partner') + '</p><div class="pilihan" id="j-damping" style="margin-bottom:12px">' + ltLain.map(function (p) {
        return '<button type="button" data-damping="' + esc(p.id_orang) + '" aria-pressed="false">' + esc(p.nama_depan) + '</button>';
      }).join('') + '</div>' : '') +
      '<label class="isian"><span>Place</span><input name="tempat" value="Zoom" placeholder="Zoom or a meeting place"></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Save times</button></form>',
      function (el) {
        el.querySelectorAll('[data-jam]').forEach(function (b) { b.onclick = function () { dipilih[b.dataset.jam] = !dipilih[b.dataset.jam]; b.setAttribute('aria-pressed', !!dipilih[b.dataset.jam]); }; });
        el.querySelectorAll('[data-damping]').forEach(function (b) { b.onclick = function () { dampingi[b.dataset.damping] = !dampingi[b.dataset.damping]; b.setAttribute('aria-pressed', !!dampingi[b.dataset.damping]); }; });
        el.querySelector('#f-jam').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target, jam = Object.keys(dipilih).filter(function (k) { return dipilih[k]; });
          var pd = Object.keys(dampingi).filter(function (k) { return dampingi[k]; });
          var sl = el.querySelector('#salah');
          if (!ldc && !pd.length) { sl.textContent = 'Choose your interview partner.'; sl.hidden = false; return; }
          if (f.lain.value) jam.push(f.lain.value.slice(0, 5));
          var h = await api('tambahSlot', { tanggal: f.tanggal.value, jam: jam, pendamping: pd, tempat: f.tempat.value.trim() || 'Zoom' });
          if (!h.ok) { sl.textContent = h.pesan; sl.hidden = false; return; }
          tutupLembar(); toast(h.dibuat + (h.dibuat === 1 ? ' time' : ' times') + ' opened.'); segarkan();
        };
      });
  }

  async function lembarPilihCalon(s, segarkan) {
    bukaLembar('<div class="muat"></div>');
    var r = await api('calonSaya', { semua: isLDC() });
    var calon = (r.calon || []).filter(function (c) { return ['Listed', 'Invited', 'Attended'].indexOf(c.tahap) >= 0; });
    var j = jamCS(s.waktu);
    bukaLembar('<h2>Book ' + esc(j.hari + ' ' + j.jam) + '</h2><p class="kecil" style="margin:6px 0 12px">Choose the prospect. Next you can send the invitation messages.</p>' +
      (calon.length ? '<section class="kartu"><ul class="daftar">' + calon.map(function (c) {
        return '<li><button class="ketuk" data-c="' + esc(c.id_orang) + '" style="flex:1;min-width:0"><span class="lambang">' + inisial(c.nama) + '</span><div class="utama"><b>' + esc(c.nama) + '</b><span>' + esc(c.bidang) + ' · ' + esc(lblTahap(c.tahap)) + '</span></div></button></li>';
      }).join('') + '</ul></section>' : '<p class="kosong-isi">No prospects waiting for a coffee session.</p>'),
      function (el) {
        el.querySelectorAll('[data-c]').forEach(function (b) {
          b.onclick = function () { var c = calon.filter(function (x) { return x.id_orang === b.dataset.c; })[0]; lembarKopi({ id_orang: c.id_orang, nama: c.nama, whatsapp: c.whatsapp, bidang: c.bidang, bisnis: c.bisnis, idSlot: s.id_slot, segarkan: segarkan }); };
        });
      });
  }

  /* Pilihan undang untuk anggota: BOD, Lunch Networking, acara custom yang dibuka untuk tamu, atau langsung coffee session */
  function lembarPilihUndang(u, acara, segarkan) {
    var bod = acara.filter(function (e) { return e.jenis === 'BOD'; }), lunch = acara.filter(function (e) { return e.jenis === 'Lunch Networking'; });
    var custom = acara.filter(function (e) { return e.jenis === 'Other' && (e.buka_tamu || e.di_form); });
    var belum = !u.status_undangan && u.tahap === 'Listed';
    var bisaKopi = ['Listed', 'Invited', 'Attended', 'Coffee_Scheduled'].indexOf(u.tahap) >= 0;
    var ulang = ['Diundang', 'Terdaftar'].indexOf(u.status_undangan) >= 0 && ['Listed', 'Invited'].indexOf(u.tahap) >= 0 && u.acara_detail;
    var depan = u.nama.split(/\s+/)[0];
    function ringkas(l) { return l.length === 1 ? tglHari(l[0].tanggal) + ' ' + l[0].jam_mulai : l.length + ' dates open'; }
    bukaLembar('<h2>Invite ' + esc(depan) + '</h2><p class="kecil" style="margin:6px 0 14px">' + esc(u.bidang) + '</p>' +
      '<div class="pilihan kolom">' +
      (ulang ? '<button type="button" id="p-lanjut"><b>Send the invitation again</b><small>' + esc(namaAcara(u.acara_detail) + ' ' + tglPendek(u.acara_detail.tanggal) + ' · ' + (u.status_undangan === 'Terdaftar' ? 'registered' : 'not registered yet')) + '</small></button>' : '') +
      (belum && bod.length ? '<button type="button" id="p-bod"><b>BOD</b><small>Wednesday morning · ' + esc(ringkas(bod)) + '</small></button>' : '') +
      (belum && lunch.length ? '<button type="button" id="p-lunch"><b>Lunch Networking</b><small>Wednesday lunch · ' + esc(ringkas(lunch)) + '</small></button>' : '') +
      (belum ? custom.map(function (e, i) { return '<button type="button" data-custom="' + i + '"><b>' + esc(namaAcara(e)) + '</b><small>' + esc(tglHari(e.tanggal) + ' ' + e.jam_mulai + (e.lokasi ? ' · ' + e.lokasi : '')) + '</small></button>'; }).join('') : '') +
      (bisaKopi ? '<button type="button" id="p-kopi"><b>' + (u.tahap === 'Coffee_Scheduled' ? 'Coffee session booked' : 'Coffee session') + '</b><small>' + (u.tahap === 'Coffee_Scheduled' ? 'See the time, confirm, or change it' : '30 minutes 1 on 1 with Coach Dedy or the launch team') + '</small></button>' : '') +
      '</div>' +
      (belum && !bod.length && !lunch.length && !custom.length ? '<p class="kecil redup" style="margin:10px 2px 0">No Wednesday events are open yet. A coffee session works for now.</p>' : '') +
      '<div class="baris-tombol" style="margin-top:12px"><button type="button" class="tombol kedua" id="p-sapa">Say hi first</button></div>' +
      '<p class="kecil redup" style="margin:12px 2px 0"><button type="button" class="tautan-tombol" id="p-ubah">Edit name or number</button>' +
      (u.status_undangan === 'Diundang' ? ' · <button type="button" class="tautan-tombol" id="p-ganti">Change event</button> · <button type="button" class="tautan-tombol" id="p-batal">Cancel invitation</button>' : '') + '</p>',
      function (el) {
        var dasar = { id: u.id_orang, nama: u.nama, wa: u.whatsapp, bidang: u.bidang, bisnis: u.bisnis, segarkan: segarkan };
        el.querySelector('#p-sapa').onclick = function () { lembarSapa(dasar); };
        el.querySelector('#p-ubah').onclick = function () { lembarUbahCalon(u, segarkan); };
        var pg = el.querySelector('#p-ganti'), pb = el.querySelector('#p-batal');
        if (pg) pg.onclick = function () { u.id_event_undangan = u.id_event_undangan || (u.acara_detail && u.acara_detail.id_event); lembarGantiAcara(u, acara, segarkan); };
        if (pb) pb.onclick = async function () {
          if (!confirm('Cancel the invitation for ' + u.nama.split(/\s+/)[0] + '? They go back to Ready to invite.')) return;
          var h = await api('ubahUndangan', { id_orang: u.id_orang, aksi: 'batal' });
          if (!h.ok) return toast(h.pesan);
          tutupLembar(); toast('Invitation cancelled.'); if (segarkan) segarkan();
        };
        function buka(id, daftar, tercatat) { return function () { lembarUndangan(Object.assign({}, dasar, { acara: daftar, idEv: id, tercatat: tercatat })); }; }
        var lj = el.querySelector('#p-lanjut');
        if (lj) {
          var ed = acara.filter(function (e) { return e.id_event === u.acara_detail.id_event; })[0] || u.acara_detail;
          lj.onclick = buka(ed.id_event, [ed], true);
        }
        var kb = el.querySelector('#p-bod'); if (kb) kb.onclick = buka(bod[0].id_event, bod, false);
        var kl = el.querySelector('#p-lunch'); if (kl) kl.onclick = buka(lunch[0].id_event, lunch, false);
        el.querySelectorAll('[data-custom]').forEach(function (bt) {
          bt.onclick = buka(custom[Number(bt.dataset.custom)].id_event, custom, false);
        });
        var c = el.querySelector('#p-kopi');
        if (c) c.onclick = function () { lembarKopi({ id_orang: u.id_orang, nama: u.nama, whatsapp: u.whatsapp, bidang: u.bidang, bisnis: u.bisnis, tahap: u.tahap, segarkan: segarkan }); };
      });
  }

  /* ---------- UNDANG ---------- */
  function chipUndangan(u) {
    var st = u.status_undangan;
    if (u.tahap === 'Anggota') return '<span class="chip emas">Joined</span>';
    if (u.tahap === 'Coffee_Scheduled') return '<span class="chip hijau">To interview</span>';
    if (u.tahap === 'Coffee_Session' || u.tahap === 'Applied') return '<span class="chip hijau">' + esc(lblTahap(u.tahap)) + '</span>';
    if (['Joined_Other', 'Declined', 'Rejected'].indexOf(u.tahap) >= 0) return '<span class="chip">Closed</span>';
    if (st === 'Hadir') return '<span class="chip hijau">Present</span>';
    if (st === 'Terdaftar') return '<span class="chip hijau">Registered</span>';
    if (st === 'Diundang') return '<span class="chip merah">Invited, not registered yet</span>';
    return '';
  }

  async function layarUndang(isi, sub) {
    var h = await Promise.all([api('beranda'), api('usulanSaya'), api('acara')]);
    var b = h[0], us = h[1], ac = h[2];
    if (!b.ok) { isi.innerHTML = '<p class="kosong-isi">' + esc(b.pesan) + '</p>'; return; }
    var acara = acaraUndang(ac.acara);
    var st = b.saya;
    var baru = us.usulan.filter(function (u) { return !u.status_undangan && u.tahap === 'Listed'; });
    var sudah = us.usulan.filter(function (u) { return u.status_undangan || u.tahap !== 'Listed'; });
    function baris(u) {
      var bisa = !u.status_undangan && u.tahap === 'Listed';
      var ketuk = !bisa && ['Invited', 'Attended', 'Coffee_Scheduled'].indexOf(u.tahap) >= 0;
      var info = u.tahap === 'Coffee_Scheduled' && u.jadwal_cs ? ' · Coffee ' + jamCS(u.jadwal_cs).hari + ' ' + jamCS(u.jadwal_cs).jam : (u.tanggal_undangan ? ' · ' + esc(u.acara_undangan) + ', ' + esc(tglPendek(u.tanggal_undangan)) : '');
      var isiBaris = '<div class="utama"><b>' + esc(u.nama) + '</b><span>' + esc(u.bidang) + info + (isLT() && u.sponsor_nama ? ' · Sponsor ' + esc(u.sponsor_nama) : '') + '</span></div>';
      return '<li>' + (ketuk ? '<button class="ketuk" data-buka="' + esc(u.id_orang) + '" style="flex:1;min-width:0">' + isiBaris + '</button>' : isiBaris) + ikonWa(u.whatsapp, u.nama) +
        (bisa ? '<button class="tombol kecil" data-undang="' + esc(u.id_orang) + '">' + 'Invite' + '</button>' : chipUndangan(u)) + '</li>';
    }
    function cariU(id) { return us.usulan.filter(function (u) { return u.id_orang === id; })[0]; }
    isi.innerHTML = '<div class="sapa"><h1>My list</h1><p class="kecil">Names I want to invite. ' + st.nama_daftar + ' of ' + st.target_nama_maks + ' (minimum ' + st.target_nama_min + ').</p></div>' +
      '<div class="baris-tombol" style="margin:0 0 14px"><button class="tombol" id="b-tambah">Add a name</button><a class="tombol kedua" href="#skrip">Scripts</a></div>' +
      '<div class="judul-bagian"><h2>Ready to invite</h2><span class="kecil">' + baru.length + '</span></div>' +
      '<section class="kartu">' + (baru.length ? '<ul class="daftar">' + baru.map(baris).join('') + '</ul>' : '<p class="kosong-isi">No names waiting. Tap "Add a name" to start.</p>') + '</section>' +
      '<div class="judul-bagian"><h2>Invited</h2><span class="kecil">' + sudah.length + '</span></div>' +
      '<section class="kartu">' + (sudah.length ? '<ul class="daftar">' + sudah.map(baris).join('') + '</ul><p class="catatan-main">A Visitor shows as Registered once the sign-up form is filled in. Tap a name to book or check a coffee session.</p>' : '<p class="kosong-isi">No invitations yet.</p>') + '</section>';
    isi.querySelector('#b-tambah').onclick = function () { bukaKursi('', function () { layarUndang(isi); }); };
    if (sub === 'tambah') { history.replaceState(null, '', '#undang'); S.aktif.sub = ''; bukaKursi('', function () { layarUndang(isi); }); }
    isi.querySelectorAll('[data-undang], [data-buka]').forEach(function (t) {
      t.onclick = function () { lembarPilihUndang(cariU(t.dataset.undang || t.dataset.buka), acara, function () { layarUndang(isi); }); };
    });
  }

  /* ---------- EVENT: dua tab. This week = data ronde ini (program, visitor terdaftar dan hadir).
     Next event = acara berikutnya, rinciannya, dan pesan undangannya siap salin, supaya semua orang selalu siap mengundang.
     LT dan LDC juga mengatur acara di tab Next event (tambah, ubah, geser tanggal). ---------- */
  var tabEvent = 'pekan';
  async function layarMinggu(isi, sub) {
    if (sub === 'next' || sub === 'pekan') tabEvent = sub;
    var tabs = [['pekan', 'This week'], ['next', 'Next event']];
    isi.innerHTML = '<div class="sapa"><h1>Event</h1></div><div class="tab" role="tablist">' + tabs.map(function (t) {
      return '<button role="tab" data-ev="' + t[0] + '" aria-selected="' + (t[0] === tabEvent) + '">' + t[1] + '</button>';
    }).join('') + '</div><div id="isi-ev"><div class="muat"></div></div>';
    isi.querySelectorAll('[data-ev]').forEach(function (t) { t.onclick = function () { location.hash = '#minggu-' + t.dataset.ev; }; });
    var w = isi.querySelector('#isi-ev');
    if (tabEvent === 'next') return tabNextEvent(w);
    return tabPekanIni(w);
  }

  async function tabPekanIni(w) {
    var tm = await api('tamuPekanIni');
    if (!tm.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(tm.pesan) + '</p>'; return; }
    function baris(g) {
      var chip = g.bergabung ? '<span class="chip emas">Joined</span>' : g.status === 'Hadir' ? '<span class="chip hijau">Present</span>' : '<span class="chip">Registered</span>';
      return '<li><span class="lambang">' + inisial(g.nama) + '</span><div class="utama"><b>' + esc(g.nama) + '</b><span>' + esc(g.bidang) + ' · ' + esc(g.jenis === 'BOD' ? 'BOD' : g.jenis === 'Lunch Networking' ? 'Lunch' : (g.acara || 'Event')) + ' ' + esc(g.jam_mulai) + ' · invited by ' + esc(g.saya ? 'me' : (g.pengundang || 'the chapter')) + '</span></div>' + chip + '</li>';
    }
    var prog = (tm.acara_ronde || []).map(function (e) {
      return '<li class="program"><div class="utama"><b>' + esc(e.jenis === 'BOD' ? 'BOD' : e.nama_acara) + ' · ' + esc(tglPendek(e.tanggal)) + ' ' + esc(e.jam_mulai) + (e.jam_selesai ? ' to ' + esc(e.jam_selesai) : '') + '</b>' +
        '<span>' + esc(e.mode === 'Online' ? 'Online, ' + (e.lokasi || 'Zoom') : (e.lokasi || 'Onsite')) + '</span>' +
        '<span>' + (e.judul_topik || e.pembicara ? esc([e.judul_topik, e.pembicara ? 'with ' + e.pembicara.replace(/[\n;]+/g, ', ') : ''].filter(Boolean).join(' · ')) : 'Speaker to be announced') + '</span></div></li>';
    }).join('');
    var perAcara = {};
    tm.tamu.forEach(function (g) { var kunci = g.tanggal + '|' + g.jam_mulai + '|' + g.jenis; (perAcara[kunci] = perAcara[kunci] || []).push(g); });
    var hadir = tm.tamu.filter(function (g) { return g.status === 'Hadir' || g.bergabung; }).length;
    var daftarTamuPerAcara = Object.keys(perAcara).sort().map(function (kunci) {
      var l = perAcara[kunci], g0 = l[0], milikku = l.filter(function (g) { return g.saya; }).length;
      return '<div class="judul-bagian"><h2>' + esc((g0.jenis === 'BOD' ? 'BOD' : g0.jenis === 'Lunch Networking' ? 'Lunch Networking' : (g0.acara || 'Event')) + ' · ' + tglPendek(g0.tanggal) + ' ' + g0.jam_mulai) + '</h2><span class="kecil">' + l.length + ' visitor' + (l.length > 1 ? 's' : '') + (milikku ? ' · ' + milikku + ' mine' : '') + '</span></div>' +
        '<section class="kartu"><ul class="daftar">' + l.map(baris).join('') + '</ul></section>';
    }).join('') || '<div class="judul-bagian"><h2>Visitors</h2><span class="kecil">0</span></div><section class="kartu"><p class="kosong-isi">No visitors registered yet. Guests show up here as soon as they sign up through a member link.</p></section>';
    w.innerHTML = '<p class="kecil" style="margin:0 2px 12px">' + ((tm.acara_ronde || []).length ? 'This round, Thursday to Wednesday. Visitors with their classification, phone numbers are not shown.' : 'No Wednesday meetings this round yet. See Next event to get ready.') + '</p>' +
      (tm.tamu.length ? '<div class="ringkas-absen"><span><b>' + tm.tamu.length + '</b> registered</span><span><b>' + hadir + '</b> present</span><span><b>' + tm.tamu.filter(function (g) { return g.saya; }).length + '</b> mine</span></div>' : '') +
      (prog ? '<div class="judul-bagian"><h2>Program</h2><span class="kecil">' + tm.acara_ronde.length + ' sessions</span></div><section class="kartu"><ul class="daftar">' + prog + '</ul></section>' : '') +
      daftarTamuPerAcara;
  }

  /* Rincian satu acara untuk kartu Next event. */
  function rinciAcara(e) {
    var online = e.mode === 'Online';
    var pembicara = String(e.pembicara || '').split(/[\n;]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var baris = [
      ['When', tglHari(e.tanggal) + ', ' + e.jam_mulai + (e.jam_selesai ? ' to ' + e.jam_selesai : '') + ' WIB'],
      ['Where', online ? 'Online, ' + (e.lokasi || 'Zoom') : (e.lokasi || 'Venue to be announced')],
      e.judul_topik || judulLunch(e) ? ['Topic', e.judul_topik || judulLunch(e)] : null,
      pembicara.length ? ['Speaker', pembicara.join(', ')] : null,
      biayaAcara(e) ? ['Fee', biayaAcara(e)] : null
    ].filter(Boolean);
    return (e.deskripsi ? '<p class="deskripsi-acara" translate="no">' + esc(e.deskripsi).replace(/\n/g, '<br>') + '</p>' : '') +
      '<dl class="rinci">' + baris.map(function (b) { return '<dt>' + b[0] + '</dt><dd>' + esc(b[1]) + '</dd>'; }).join('') +
      (!online && e.tautan_lokasi ? '<dt>Map</dt><dd><a class="tautan" href="' + esc(e.tautan_lokasi) + '" target="_blank" rel="noopener">Open map</a></dd>' : '') + '</dl>';
  }

  async function tabNextEvent(w) {
    var ac = await api('acara');
    if (!ac.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(ac.pesan) + '</p>'; return; }
    ACARA_BAGI = ac.acara || [];
    var berikut = acaraUndang(ACARA_BAGI).slice(0, 2);
    var kartu = berikut.map(function (e) {
      var teks = pesanUndanganAcara(e, linkAcara(e));
      return '<div class="judul-bagian"><h2>' + esc(namaAcara(e) + ' · ' + tglPendek(e.tanggal)) + '</h2>' + (isLT() ? '<button class="tombol kecil kedua" data-acara="' + esc(e.id_event) + '">Edit</button>' : '') + '</div>' +
        '<section class="kartu">' + rinciAcara(e) + kartuPoster(e.poster) +
        '<p class="kecil" style="margin:12px 0 6px"><b>Invitation to forward</b> (with my registration link)</p>' +
        '<div class="pesan-pratinjau">' + esc(teks).replace(/\n/g, '<br>') + '</div>' +
        '<div class="baris-tombol"><button class="tombol" data-salin-link="ev:' + esc(e.id_event) + '">Copy invitation</button><button class="tombol kedua" data-bagi="' + esc(e.id_event) + '">' + (e.poster ? 'Share with poster' : 'Share on WhatsApp') + '</button></div>' +
        '</section>';
    }).join('') || '<section class="kartu"><p class="kosong-isi">No upcoming BOD or Lunch Networking yet.' + (isLT() ? ' Add one below.' : ' The launch team adds them here.') + '</p></section>';
    var kelola = isLDC() ? '<p class="catatan-main"><a class="tautan" href="#tim-kalender">Launch calendar</a>: add events, shift dates, and milestones.</p>' : '';
    w.innerHTML = '<p class="kecil" style="margin:0 2px 12px">Get ready for the next Wednesday: the details, and an invitation ready to forward under the poster. Guests who register through it are recorded under my name.</p>' +
      kartu + kartuLinkBagi(true) +
      '<p class="catatan-main"><a class="tautan" href="#skrip">All scripts</a>: say hi, coffee session, after the visit, and more.</p>' + kelola;
    pasangLinkBagi(w);
    berikut.forEach(function (e) { siapkanPoster(e.poster); });
    w.querySelectorAll('[data-bagi]').forEach(function (b) {
      b.onclick = async function () {
        var e = berikut.filter(function (z) { return z.id_event === b.dataset.bagi; })[0], teks = pesanUndanganAcara(e, linkAcara(e));
        if (await bagiPoster(e.poster, teks)) return;
        if (e.poster) toast('The poster could not be attached on this device. Sending the text only.');
        window.open(waLink('', teks), '_blank');
      };
    });
    var segar = function () { tabNextEvent(w); };
    w.querySelectorAll('[data-acara]').forEach(function (b) { b.onclick = function () { lembarAcara(ACARA_BAGI.filter(function (e) { return e.id_event === b.dataset.acara; })[0], segar); }; });
  }

  /* ---------- SCRIPTS: semua pesan dalam urutan perjalanan calon, untuk dibaca dan disalin.
     Tidak mencatat apa pun. Mencatat undangan tetap lewat Invite pada nama calon di My list.
     Isi mengikuti peran: H-1 untuk LT dan LDC, pesan kode akses untuk LDC. ---------- */
  var skripBahasa = 'id', skripDekat = 'teman', skripNama = '', skripBidang = '';
  async function layarSkrip(isi) {
    isi.innerHTML = '<div class="muat" style="margin-top:22px"></div>';
    var ac = await api('acara');
    var acara = acaraUndang(ac && ac.ok ? ac.acara : []).slice(0, 2);
    ACARA_BAGI = ac && ac.ok ? ac.acara : ACARA_BAGI;
    gambarSkrip(isi, acara);
  }
  function gambarSkrip(isi, acara) {
    var id = skripBahasa === 'id';
    var nama = skripNama.trim() || (id ? '[Nama]' : '[Name]');
    var bidang = skripBidang.trim() || (id ? '[bidang]' : '[classification]');
    var teksAll = [];
    function blok(judul, kapan, teks, catatan) {
      var i = teksAll.push(teks) - 1;
      return '<div class="skrip"><b>' + esc(judul) + '</b>' + (kapan ? '<span class="kecil">' + esc(kapan) + '</span>' : '') +
        '<div class="pesan-pratinjau">' + esc(teks).replace(/\n/g, '<br>') + '</div>' +
        (catatan ? '<p class="kecil redup" style="margin:6px 0 0">' + esc(catatan) + '</p>' : '') +
        '<div class="baris-tombol"><button class="tombol kecil" data-salin-skrip="' + i + '">Copy</button><a class="tombol kecil kedua" target="_blank" rel="noopener" href="' + esc(waLink('', teks)) + '">WhatsApp</a></div></div>';
    }
    function langkah(no, judul, sub, isiBlok, buka) {
      return '<details class="langkah-skrip"' + (buka ? ' open' : '') + '><summary><span class="no">' + no + '</span><span><b>' + esc(judul) + '</b><small>' + esc(sub) + '</small></span></summary>' + isiBlok + '</details>';
    }
    // Zoom untuk konfirmasi interview: sama dengan pesan Confirm di coffee session
    var zoomUrl = S.atur.tautan_zoom_cs || S.atur.tautan_zoom_bod;
    var zoomRinci = zoomUrl && zoomUrl === S.atur.tautan_zoom_bod ? (S.atur.zoom_bod_id ? '\nMeeting ID: ' + S.atur.zoom_bod_id : '') + (S.atur.zoom_bod_kode ? '\nPasscode: ' + S.atur.zoom_bod_kode : '') : '';
    var zoom = zoomUrl ? (id ? '\n\nLink Zoom: ' : '\n\nZoom link: ') + zoomUrl + zoomRinci : '';
    var kopi = function (l) { return buatPesanKopi(skripBahasa, skripDekat, l, nama, bidang, null); };
    var no = 0, html = '';

    html += langkah(++no, 'Say hi', 'First contact, before inviting anything', blok('Opener', 'A warm first message. Nothing is recorded.', buatSapaan(skripBahasa, skripDekat, nama, bidang)), true);
    html += langkah(++no, 'When they reply', 'Answers to common questions and doubts', BALASAN.map(function (b) {
      return blok(b[0].replace(/"/g, ''), '', balasanTeks(b, skripDekat), id ? '' : 'Available in Bahasa Indonesia only.');
    }).join(''));
    html += langkah(++no, 'Invite to a coffee session', '30 minutes with Coach Dedy, before or instead of Wednesday',
      blok('1. Opener', 'Introduce the chapter and Coach Dedy.', kopi(0)) +
      blok('2. Ask a time', 'Offer a day and time. Replace [day] and [time].', kopi(1)) +
      blok('3. Confirm', 'Once the time is agreed. Book the slot through Invite so it shows in Schedule.', kopi(2) + zoom) +
      blok('4. Short form', 'Ask for their short data before the coffee session.', pesanDataSingkat(skripBahasa, nama)));
    html += langkah(++no, 'Invite to BOD or Lunch Networking', 'Forward under the poster, with my registration link',
      acara.length ? acara.map(function (e) {
        return blok(namaAcara(e) + ', ' + tglPendek(e.tanggal), 'Guests who register through this link appear under my name.', pesanUndanganAcara(e, linkAcara(e)), id ? 'This invitation is in English.' : '');
      }).join('') : '<p class="kosong-isi">No upcoming Wednesday event yet. It appears here once the launch team adds it.</p>');
    if (isLT()) {
      var e0 = acara[0];
      html += langkah(++no, 'Day-before reminder', 'Launch team: confirm registered guests, with the Zoom link or the venue',
        e0 ? blok('Confirm attendance', 'Send the day before. In the app: Team, Check-in, Confirm on the guest.', pesanKonfirmasi({ nama: nama, pengundang_lengkap: id ? '[pengundang]' : '[inviter]' }, e0), id ? '' : 'Available in Bahasa Indonesia only.')
           : '<p class="kosong-isi">Appears once there is an upcoming Wednesday event.</p>');
    }
    html += langkah(++no, 'Invite to the interview', 'After they visited: thank them, then set the interview',
      blok('1. After visit', 'Thank them and ask if they are ready for the next step.', kopi('pasca')) +
      blok('2. Confirm the time', 'Once the time is agreed. In the app: Team, Interviews, Present, Set interview.', kopi(2) + zoom) +
      blok('3. Short form', 'Ask for their short data before the interview.', pesanDataSingkat(skripBahasa, nama)));
    if (isLDC()) html += langkah(++no, 'Accepted', 'LDC: after the interview, with fees and documents', blok('Acceptance', 'In the app: Team, Interviews, To interview, Applied. There the KMK rate and due date are filled in. Attach the Application Form PDF.', pesanDiterima({ sapaan: 'Pak', nama: nama, klasifikasi: '', usaha: '', sponsor: '', kurs: '', jatuhTempo: '', kursDari: '', kursSampai: '' }), id ? '' : 'Available in Bahasa Indonesia only.'));
    if (isLDC()) html += langkah(++no, 'Access code', 'LDC: send the app code to a member or launch team', blok('Code message', 'In the app: More, People, Send. The real code is filled in there.', pesanKode(nama, 'ABC123')));

    isi.innerHTML = '<a class="kembali" href="#undang">&#8249; My list</a>' +
      '<div class="sapa"><h1>Scripts</h1><p class="kecil">Every message in order, from the first hello to joining. Read and copy. To record an invitation, use Invite on the name in My list.</p></div>' +
      '<section class="kartu skrip-atur">' +
        '<div class="pilihan" style="margin-bottom:10px">' + [['id', 'Bahasa Indonesia'], ['en', 'English']].map(function (b) { return '<button type="button" data-bhs="' + b[0] + '" aria-pressed="' + (b[0] === skripBahasa) + '">' + b[1] + '</button>'; }).join('') + '</div>' +
        '<div class="pilihan" style="margin-bottom:10px">' + KEDEKATAN.map(function (g) { return '<button type="button" data-dkt="' + g[0] + '" aria-pressed="' + (g[0] === skripDekat) + '">' + g[1] + '</button>'; }).join('') + '</div>' +
        '<div class="dua-isian"><label class="isian"><span>Guest name (optional)</span><input id="sk-nama" autocomplete="off" value="' + esc(skripNama) + '" placeholder="' + (id ? '[Nama]' : '[Name]') + '"></label>' +
        '<label class="isian"><span>Classification (optional)</span><input id="sk-bidang" autocomplete="off" value="' + esc(skripBidang) + '" placeholder="' + (id ? '[bidang]' : '[classification]') + '"></label></div>' +
      '</section>' + html;

    isi.querySelectorAll('[data-bhs]').forEach(function (b) { b.onclick = function () { skripBahasa = b.dataset.bhs; gambarSkrip(isi, acara); }; });
    isi.querySelectorAll('[data-dkt]').forEach(function (b) { b.onclick = function () { skripDekat = b.dataset.dkt; gambarSkrip(isi, acara); }; });
    // nama dan bidang: gambar ulang setelah berhenti mengetik, fokus dikembalikan
    var tunda = null;
    ['sk-nama', 'sk-bidang'].forEach(function (idIn) {
      var inp = isi.querySelector('#' + idIn);
      inp.oninput = function () {
        if (idIn === 'sk-nama') skripNama = inp.value; else skripBidang = inp.value;
        clearTimeout(tunda);
        tunda = setTimeout(function () {
          var terbuka = [].map.call(isi.querySelectorAll('details.langkah-skrip'), function (d) { return d.open; });
          var pos = inp.selectionStart;
          gambarSkrip(isi, acara);
          isi.querySelectorAll('details.langkah-skrip').forEach(function (d, i) { d.open = !!terbuka[i]; });
          var baru = isi.querySelector('#' + idIn); baru.focus(); try { baru.setSelectionRange(pos, pos); } catch (e) {}
        }, 400);
      };
    });
    isi.querySelectorAll('[data-salin-skrip]').forEach(function (b) { b.onclick = function () { salinTeks(teksAll[Number(b.dataset.salinSkrip)]); toast('Message copied.'); }; });
  }

  /* ---------- PAPAN ---------- */
  var tabPapan = 'pengundang';
  var urutDampak = 'bergabung';
  /* ---------- Impact Board: undangan, hadir, bergabung per orang ---------- */
  /* ---------- Tim: satu kartu di Board (ronde ini dan sepanjang waktu) ---------- */
  function urutan(n) { return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'); }
  function kartuTim(t, semua) {
    if (!t || !t.ok || !t.aktif) return '';
    var rows = semua ? t.total : t.ronde.tim;
    function sel(x, kunci, nilai) { return '<b class="' + (x.unggul.indexOf(kunci) >= 0 ? 'unggul' : '') + '">' + nilai + '</b>'; }
    var ada = rows.some(function (x) { return x.tamu || x.gabung || x.hadir; });
    return '<div class="judul-bagian"><h2>Teams</h2><span class="kecil">' + (semua ? 'since ' + esc(tglPendek(t.mulai)) : 'this round') + '</span></div>' +
      '<section class="kartu"><div class="dampak"><div class="dampak-baris dampak-judul"><span>Team</span><span class="tengah">Guests</span><span class="tengah">Joined</span><span class="tengah">Present</span></div>' +
      rows.map(function (x) {
        var sub = x.anggota + ' members' + (semua && x.menang ? ' · won ' + x.menang + (x.menang > 1 ? ' rounds' : ' round') : '');
        return '<div class="dampak-baris' + (t.saya && t.saya.tim === x.tim ? ' saya' : '') + '"><span class="dampak-nama">' + esc(x.nama) + '<small class="sub">' + esc(sub) + '</small></span>' +
          sel(x, 'tamu', x.tamu) + sel(x, 'gabung', x.gabung) + sel(x, 'hadir', x.jatah ? x.persen + '%' : '-') + '</div>';
      }).join('') + '</div></section>' +
      '<p class="catatan-main">' + (ada ? 'Red means the team leads that measure. ' : '') + 'Guests who came and members who joined are compared per member, so team size does not decide. Present is BOD attendance.' +
      (!semua && t.riwayat.length && t.riwayat[0].juara ? ' Last round: ' + esc(t.riwayat[0].nama) + '.' : '') + '</p>';
  }

  function tabelDampak(rows) {
    if (!rows || !rows.length) return '<section class="kartu"><p class="kosong-isi">No invitations yet. The first invitation starts the board.</p></section>';
    var urut = rows.slice().sort(function (a, b) {
      return b[urutDampak] - a[urutDampak] || b.bergabung - a.bergabung || b.hadir - a.hadir || b.undangan - a.undangan || (a.nama_depan < b.nama_depan ? -1 : 1);
    });
    function kepala(kunci, label) {
      return '<button class="dampak-kepala' + (urutDampak === kunci ? ' aktif' : '') + '" data-urut="' + kunci + '" aria-pressed="' + (urutDampak === kunci) + '">' + label + '</button>';
    }
    return '<section class="kartu"><div class="dampak"><div class="dampak-baris dampak-judul"><span>Name</span>' + kepala('undangan', 'Invites') + kepala('hadir', 'Present') + kepala('bergabung', 'Joined') + '</div>' +
      urut.map(function (d) {
        return '<div class="dampak-baris' + (d.saya ? ' saya' : '') + '"><span class="dampak-nama">' + esc(d.nama_depan) + (d.saya ? ' <span class="chip merah">me</span>' : '') + '</span><b>' + d.undangan + '</b><b>' + d.hadir + '</b><b>' + d.bergabung + '</b></div>';
      }).join('') + '</div></section>' +
      '<p class="catatan-main">Since the start. Joined counts members sponsored. Tap a heading to sort.</p>';
  }
  function kartuBelum(nama) {
    if (!nama) return '';
    return '<div class="judul-bagian"><h2>No invitation yet this round</h2><span class="kecil">' + nama.length + '</span></div>' +
      '<section class="kartu">' + (nama.length ? '<p>' + nama.map(esc).join(', ') + '</p><p class="catatan-main">Visible to the launch team only, for a friendly reminder before Wednesday.</p>' : '<p class="kosong-isi">Every member has invited someone this round.</p>') + '</section>';
  }

  /* ---------- Riwayat per ronde ---------- */
  function daftarRiwayat(rw) {
    if (!rw || !rw.ok) return '<p class="kosong-isi">' + esc(rw ? rw.pesan : 'Could not load the history.') + '</p>';
    if (!rw.ronde.length) return '<section class="kartu"><p class="kosong-isi">No history yet.</p></section>';
    function sel(angka, label, rinci) {
      return '<div class="stat"><b>' + angka + '</b><span>' + label + '</span>' + (rinci ? '<small>' + rinci + '</small>' : '') + '</div>';
    }
    return rw.ronde.map(function (r) {
      var daftar = r.pengundang.length ? '<ul class="daftar">' + r.pengundang.map(function (x) {
        return '<li><div class="utama"><b>' + esc(x.nama_depan) + (x.saya ? ' <span class="chip merah">me</span>' : '') + '</b></div><span class="nilai">' + x.jumlah + '</span><span class="kecil">invited</span></li>';
      }).join('') + '</ul>' : '<p class="kosong-isi">No invitations in this round.</p>';
      return '<section class="kartu ronde-riwayat"><div class="langkah-atas"><h3>' + esc(tglPendek(r.mulai)) + ' to ' + esc(tglPendek(r.selesai)) + '</h3>' + (r.berjalan ? '<span class="chip merah">Now</span>' : '') + '</div>' +
        '<div class="statistik riwayat">' +
          sel(r.undangan, 'invited') +
          sel(r.tamu_bod + r.tamu_lunch, 'registered', 'BOD ' + r.tamu_bod + '<br>Lunch ' + r.tamu_lunch) +
          sel(r.hadir_bod + r.hadir_lunch, 'attended', 'BOD ' + r.hadir_bod + '<br>Lunch ' + r.hadir_lunch) +
          sel(r.bergabung, 'joined') +
        '</div>' +
        '<details class="lipat-kecil"><summary>Who invited</summary>' + daftar + '</details></section>';
    }).join('') + '<p class="catatan-main">Rounds run Thursday to Wednesday. Nothing is erased when a round ends.</p>';
  }

  async function layarPapan(isi) {
    var h = await Promise.all([api('papan'), api('beranda'), api('timPapan')]);
    var p = h[0], b = h[1], tm = h[2];
    if (!p.ok) { isi.innerHTML = '<p class="kosong-isi">' + esc(p.pesan) + '</p>'; return; }
    function daftar(rows, satuan, kosong) {
      if (!rows.length) return '<p class="kosong-isi">' + kosong + '</p>';
      return '<ul class="daftar">' + rows.map(function (r, i) {
        return '<li class="peringkat-' + (i + 1) + (r.saya ? ' saya' : '') + '"><span class="lambang">' + (i + 1) + '</span><div class="utama"><b>' + esc(r.nama_depan) + (r.saya ? ' <span class="chip merah">me</span>' : '') + '</b></div><span class="nilai">' + r.jumlah + '</span><span class="kecil">' + satuan + '</span></li>';
      }).join('') + '</ul>';
    }
    isi.innerHTML = '<div class="sapa"><h1>Board</h1><p class="kecil">A game, not a ranking.</p></div>' +
      '<div class="tab" role="tablist"><button role="tab" data-tab="pengundang" aria-selected="' + (tabPapan !== 'dampak') + '">This round</button><button role="tab" data-tab="dampak" aria-selected="' + (tabPapan === 'dampak') + '">All time</button></div>' +
      (tabPapan === 'pengundang'
        ? kartuTim(tm, false) + '<div class="judul-bagian"><h2>Invitations</h2></div><section class="kartu">' + daftar(p.pengundang, 'invitations', 'No invitations this round yet. Be the first.') + '</section><p class="catatan-main">Round ends ' + esc(tglHari(b.ronde.selesai)) + ' at 23:59. The board resets every Thursday.</p>' + kartuBelum(p.belum_ronde)
        : kartuTim(tm, true) + '<div class="judul-bagian"><h2>Individuals</h2></div>' + tabelDampak(p.dampak));
    isi.querySelectorAll('[data-tab]').forEach(function (t) { t.onclick = function () { tabPapan = t.dataset.tab; layarPapan(isi); }; });
    isi.querySelectorAll('[data-urut]').forEach(function (t) { t.onclick = function () { urutDampak = t.dataset.urut; layarPapan(isi); }; });
  }

  /* ---------- TIM (LT dan LDC) ---------- */
  function layarTim(isi, sub) {
    var tabs = [['calon', 'Interviews'], ['jadwal', 'Schedule'], ['rabu', 'Check-in'], ['lainnya', 'More']];
    var dalamMore = ['info', 'wawasan', 'kontak', 'orang', 'atur', 'data', 'kalender'];
    var subAktif = ['calon', 'jadwal', 'rabu', 'lainnya'].concat(dalamMore).indexOf(sub) >= 0 && (['orang', 'atur', 'data', 'kalender'].indexOf(sub) < 0 || isLDC()) ? sub : 'calon';
    var aktif = dalamMore.indexOf(subAktif) >= 0 ? 'lainnya' : subAktif;
    isi.innerHTML = '<div class="tab" role="tablist">' + tabs.map(function (t) {
      return '<button role="tab" data-sub="' + t[0] + '" aria-selected="' + (t[0] === aktif) + '">' + t[1] + '</button>';
    }).join('') + '</div><div id="sub"><div class="muat"></div></div>';
    isi.querySelectorAll('[data-sub]').forEach(function (t) { t.onclick = function () { location.hash = '#tim-' + t.dataset.sub; }; });
    var wadah = isi.querySelector('#sub');
    if (dalamMore.indexOf(subAktif) >= 0) wadah.insertAdjacentHTML('beforebegin', '<a class="kembali" href="#tim-lainnya">&#8249; More</a>');
    ({ calon: subCalon, jadwal: subJadwal, rabu: subRabu, lainnya: subLainnya, info: subInfo, wawasan: subWawasan, kontak: subKontak, orang: subOrang, atur: subAtur, data: subData, kalender: subKalender })[subAktif](wadah);
  }

  /* ---------- pendaftar Form yang perlu diputuskan ---------- */
  function kartuCek(pc) {
    if (!pc || !pc.ok || !pc.jumlah) return '';
    var bagian = [];
    if (pc.perlu_cek.length) bagian.push(pc.perlu_cek.length + ' to match');
    if (pc.tanpa_pengundang.length) bagian.push(pc.tanpa_pengundang.length + ' without inviter');
    return '<section class="kartu sorotan"><div class="langkah-atas"><span class="chip merah">Guest sign-ups</span></div>' +
      '<h3>' + pc.jumlah + ' sign-up' + (pc.jumlah > 1 ? 's' : '') + ' need a decision</h3><p class="kecil">' + esc(bagian.join(', ')) + '.</p>' +
      '<div class="baris-tombol"><button class="tombol" id="b-cek">Review</button></div></section>';
  }
  function labelAcaraCek(a) {
    return a ? (a.jenis === 'BOD' ? 'BOD' : 'Lunch') + ' ' + tglPendek(a.tanggal) + ' ' + a.jam_mulai : 'event not found';
  }
  async function lembarCek(segarkan) {
    bukaLembar('<div class="muat"></div>');
    var h = await Promise.all([api('perluCek'), api('anggota')]);
    var pc = h[0], ang = h[1];
    if (!pc.ok) { bukaLembar('<p class="kosong-isi">' + esc(pc.pesan) + '</p>'); return; }
    var semuaPeng = (ang.anggota || []).concat(ang.pendiri || []).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
    function opsiPeng(pilih) { return semuaPeng.map(function (a) { return '<option value="' + esc(a.id_orang) + '"' + (a.id_orang === pilih ? ' selected' : '') + '>' + esc(a.nama) + '</option>'; }).join(''); }
    var html = '<h2>Guest sign-ups</h2><p class="kecil" style="margin:6px 0 12px">Decide each one to keep the guest list accurate.</p>';
    if (!pc.jumlah) html += '<p class="kosong-isi">All sign-ups are handled.</p>';
    if (pc.perlu_cek.length) {
      html += '<div class="judul-bagian"><h2>Is it the same person?</h2><span class="kecil">' + pc.perlu_cek.length + '</span></div>' + pc.perlu_cek.map(function (c) {
        var k = c.kandidat;
        return '<section class="kartu" data-resp="' + esc(c.id_response) + '" style="box-shadow:none"><h3>' + esc(c.nama) + '</h3>' +
          '<p class="kecil">Signed up for ' + esc(labelAcaraCek(c.acara)) + (c.pengundang ? ' · invited by ' + esc(c.pengundang) : ' · no inviter chosen') + '</p>' +
          '<p class="kecil redup">Sign-up: ' + esc(c.whatsapp || 'no number') + (c.bisnis ? ' · ' + esc(c.bisnis) : '') + '</p>' +
          (k ? '<p class="kecil" style="margin-top:8px"><b>Possible match</b> on the list: ' + esc(k.nama) + (k.bidang ? ' · ' + esc(k.bidang) : '') + ' · ' + esc(lblTahap(k.tahap)) + '</p>'
             : '<p class="kecil" style="margin-top:8px">No suggested match.</p>') +
          '<p class="pesan-salah" hidden></p>' +
          '<div class="baris-tombol">' + (k ? '<button class="tombol kecil" data-k="sama">Same person</button>' : '') + '<button class="tombol kecil kedua" data-k="beda">Different person</button></div>' +
          '<p class="kecil redup" style="margin-top:6px">' + (k ? 'Same person saves the new number on ' + esc(k.nama.split(/\s+/)[0]) + ' and registers them. ' : '') + 'Different person adds ' + esc(c.nama.split(/\s+/)[0]) + ' as a new prospect.</p></section>';
      }).join('');
    }
    if (pc.tanpa_pengundang.length) {
      html += '<div class="judul-bagian"><h2>No inviter</h2><span class="kecil">' + pc.tanpa_pengundang.length + '</span></div>' + pc.tanpa_pengundang.map(function (t) {
        return '<section class="kartu" data-und="' + esc(t.id_undangan) + '" style="box-shadow:none"><h3>' + esc(t.nama) + '</h3>' +
          '<p class="kecil">' + (t.bidang ? esc(t.bidang) + ' · ' : '') + esc(labelAcaraCek(t.acara)) + ' · signed up with "No one" as inviter</p>' +
          '<label class="isian"><span>Who invited them?</span><select name="peng"><option value="">Choose a person</option>' + opsiPeng(t.saran ? t.saran.id_orang : '') + '</select></label>' +
          (t.saran ? '<p class="kecil redup" style="margin-top:-6px">Suggested ' + (t.saran.alasan === 'list' ? 'because ' + esc(t.saran.nama) + ' added this name to their list' : 'from an earlier invitation') + ': ' + esc(t.saran.nama) + '.</p>' : '') +
          '<p class="pesan-salah" hidden></p>' +
          '<div class="baris-tombol"><button class="tombol kecil" data-p="set">Set inviter</button><button class="tombol kecil kedua" data-p="walkin">Walk-in, no inviter</button></div></section>';
      }).join('');
    }
    bukaLembar(html, function (el) {
      async function selesai(r, kartu, pesan) {
        if (!r.ok) { var sl = kartu.querySelector('.pesan-salah'); sl.textContent = r.pesan; sl.hidden = false; return; }
        toast(pesan); segarkan(); lembarCek(segarkan);
      }
      el.querySelectorAll('[data-resp] [data-k]').forEach(function (b) {
        b.onclick = async function () {
          var kartu = b.closest('[data-resp]');
          b.disabled = true;
          var r = await api('selesaikanCek', { id_response: kartu.dataset.resp, keputusan: b.dataset.k });
          b.disabled = false;
          selesai(r, kartu, b.dataset.k === 'sama' ? 'Matched and registered.' : 'Added as a new prospect.');
        };
      });
      el.querySelectorAll('[data-und] [data-p]').forEach(function (b) {
        b.onclick = async function () {
          var kartu = b.closest('[data-und]');
          var sl = kartu.querySelector('.pesan-salah');
          var id = b.dataset.p === 'walkin' ? 'Walk-in' : kartu.querySelector('[name=peng]').value;
          if (!id) { sl.textContent = 'Choose who invited them.'; sl.hidden = false; return; }
          b.disabled = true;
          var r = await api('tetapkanPengundang', { id_undangan: kartu.dataset.und, id_pengundang: id });
          b.disabled = false;
          selesai(r, kartu, id === 'Walk-in' ? 'Marked as walk-in.' : 'Inviter set.');
        };
      });
    });
  }

  var semuaCalon = false;
  var segCalon = 'todo';
  var SEG = { todo: ['Prospect', ['Listed', 'Invited']], hadir: ['Present', ['Attended']], cs: ['To interview', ['Coffee_Scheduled', 'Coffee_Session']], done: ['Applied', ['Applied']], hold: ['Closed', ['Joined_Other', 'Declined', 'Rejected']] };
  async function subCalon(w) {
    var hh = await Promise.all([api('calonSaya', { semua: semuaCalon }), api('perluCek')]);
    var r = hh[0], pc = hh[1];
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    var per = { todo: [], hadir: [], cs: [], done: [], hold: [] };
    r.calon.forEach(function (c) { Object.keys(SEG).forEach(function (k) { if (SEG[k][1].indexOf(c.tahap) >= 0) per[k].push(c); }); });
    per.cs.sort(function (a, b) { return (a.jadwal_cs || '') < (b.jadwal_cs || '') ? -1 : 1; });
    var info = {
      todo: 'Invited or registered, not here yet. Mark them Present in Check-in on Wednesday. A prospect who wants to skip the visit can go straight to an interview: tap Set interview.',
      hadir: 'Came to a Wednesday meeting. Tap Set interview: send the after-visit message, agree on a time, then confirm it with the Zoom link.',
      cs: 'Interview is set. After the interview, accepted and the registration form is sent: tap Applied. Not a fit: open the name and mark Declined or Rejected.',
      done: 'Applied and waiting for payment. Paid and in the group: tap Joined. The sponsoring member sees every step on their list.',
      hold: 'Joined another chapter, declined, or rejected. Reopen anyone who is ready again.'
    };
    function aksi(c) {
      if (segCalon === 'todo' || segCalon === 'hadir') return '<button class="tombol kecil" data-aksi="jadwal" data-id="' + esc(c.id_orang) + '">Set interview</button>';
      if (segCalon === 'cs') return '<button class="tombol kecil" data-aksi="apply" data-id="' + esc(c.id_orang) + '">Applied</button>';
      if (segCalon === 'done') return '<button class="tombol kecil" data-aksi="terima" data-id="' + esc(c.id_orang) + '">Joined</button>';
      return '<button class="tombol kecil kedua" data-aksi="buka" data-id="' + esc(c.id_orang) + '">Reopen</button>';
    }
    function sub(c) { return isLT() && c.sponsor_nama ? sub0(c) + ' · Sponsor ' + c.sponsor_nama : sub0(c); }
    function sub0(c) {
      var diam = c.hari_diam ? c.hari_diam + ' days idle' : 'today';
      if (segCalon === 'cs') return (c.tahap === 'Coffee_Session' ? 'Interviewed' : (c.jadwal_cs ? jamCS(c.jadwal_cs).hari + ' ' + jamCS(c.jadwal_cs).jam : 'time not set'));
      if (segCalon === 'done') return 'Waiting for payment';
      if (segCalon === 'hold') return lblTahap(c.tahap) + (c.alasan ? ': ' + c.alasan : '');
      if (segCalon === 'hadir') return 'Present' + (c.acara_undangan ? ' at ' + c.acara_undangan : '') + ' · ' + diam;
      var st = c.status_undangan === 'Terdaftar' ? 'Registered for ' + c.acara_undangan : c.status_undangan === 'Diundang' ? 'Invited to ' + c.acara_undangan + ', not registered' : 'Not invited yet';
      return st + ' · ' + diam + (semuaCalon ? ' · PIC ' + c.pic : '');
    }
    var daftar = per[segCalon];
    w.innerHTML = kartuCek(pc) + '<div class="seg lima" role="tablist">' + Object.keys(SEG).map(function (k, i) {
        return '<button role="tab" data-seg="' + k + '" aria-selected="' + (k === segCalon) + '"><b>' + per[k].length + '</b><span>' + SEG[k][0] + '</span></button>';
      }).join('') + '</div>' +
      '<p class="kecil" style="margin:10px 2px">' + info[segCalon] + '</p>' +
      '<div class="baris-tombol" style="margin:0 0 10px"><button class="tombol kedua" id="b-tambah">Add a prospect</button>' + (isLDC() ? '<button class="tombol kedua" id="b-semua">' + (semuaCalon ? 'Only mine' : 'Show everyone') + '</button>' : '') + '</div>' +
      '<section class="kartu">' + (daftar.length ? '<ul class="daftar">' + daftar.map(function (c) {
        return '<li><button class="ketuk" data-calon="' + esc(c.id_orang) + '" style="flex:1;min-width:0"><span class="lambang">' + inisial(c.nama) + '</span><div class="utama"><b>' + esc(c.nama) + '</b><span>' + esc(c.bidang) + ' · ' + esc(sub(c)) + '</span></div></button>' + ikonWa(c.whatsapp, c.nama) + aksi(c) + '</li>';
      }).join('') + '</ul>' : '<p class="kosong-isi">Nothing here.</p>') + '</section>';
    w.querySelectorAll('[data-seg]').forEach(function (t) { t.onclick = function () { segCalon = t.dataset.seg; subCalon(w); }; });
    var bc = w.querySelector('#b-cek');
    if (bc) bc.onclick = function () { lembarCek(function () { subCalon(w); }); };
    var bs = w.querySelector('#b-semua');
    if (bs) bs.onclick = function () { semuaCalon = !semuaCalon; subCalon(w); };
    w.querySelector('#b-tambah').onclick = function () { bukaKursi('', function () { subCalon(w); }); };
    function cari(id) { return r.calon.filter(function (c) { return c.id_orang === id; })[0]; }
    w.querySelectorAll('[data-calon]').forEach(function (t) {
      t.onclick = function () { lembarCalon(cari(t.dataset.calon), function () { subCalon(w); }); };
    });
    w.querySelectorAll('[data-aksi]').forEach(function (t) {
      t.onclick = async function () {
        var c = cari(t.dataset.id);
        if (t.dataset.aksi === 'jadwal') return lembarKopi({ id_orang: c.id_orang, nama: c.nama, whatsapp: c.whatsapp, bidang: c.bidang, bisnis: c.bisnis, tahap: c.tahap, segarkan: function () { segCalon = 'cs'; subCalon(w); } });
        if (t.dataset.aksi === 'apply' && isLDC()) return lembarDiterima(c, false, function () { segCalon = 'done'; subCalon(w); });
        if (t.dataset.aksi === 'apply') {
          var ha = await api('tindakLanjut', { id_orang: c.id_orang, tahap: 'Applied' });
          if (!ha.ok) return toast(ha.pesan);
          toast(c.nama.split(/\s+/)[0] + ' applied. Tap Joined once payment is in.'); segCalon = 'done'; return subCalon(w);
        }
        if (t.dataset.aksi === 'terima') return lembarAnggota(c, function () { subCalon(w); });
        var tujuan = t.dataset.aksi === 'selesai' ? 'Coffee_Session' : 'Invited';
        var h = await api('tindakLanjut', { id_orang: c.id_orang, tahap: tujuan });
        if (!h.ok) return toast(h.pesan);
        segCalon = tujuan === 'Coffee_Session' ? 'cs' : 'todo';
        toast(c.nama.split(/\s+/)[0] + (tujuan === 'Coffee_Session' ? ' moved to Interviewed' : ' is back in Prospect')); subCalon(w);
      };
    });
  }

  async function lembarCalon(c, segarkan) {
    var tahap = ['Invited', 'Coffee_Scheduled', 'Attended', 'Coffee_Session', 'Applied', 'Joined_Other', 'Declined', 'Rejected'];
    if (!c.id_kursi && !S.cache.kursi) { var kr = await api('kursi'); if (kr.ok) S.cache.kursi = kr.baris; }
    bukaLembar(
      '<div class="tajuk"><span class="lambang" style="width:52px;height:52px;font-size:20px">' + inisial(c.nama) + '</span><div><p class="kecil">' + esc(c.bidang) + '</p><h2>' + esc(c.nama) + '</h2>' + (c.bisnis ? '<p class="kecil">' + esc(c.bisnis) + '</p>' : '') + '</div></div>' +
      (c.whatsapp ? '<a class="tombol kedua" target="_blank" rel="noopener" href="' + esc(waLink(c.whatsapp)) + '" style="margin-bottom:14px">Chat on WhatsApp</a>' : '') +
      '<p class="kecil redup" style="margin:-4px 2px 12px"><button type="button" class="tautan-tombol" id="c-ubah">Edit name or number</button></p>' +
      '<form id="f-tl"><p class="kecil" style="margin-bottom:4px">Current stage: <b>' + esc(lblTahap(c.tahap)) + '</b>. Change to:</p><p class="kecil redup" style="margin-bottom:8px">Flow: Invited, Present, To interview, Applied, Joined. Exit: Declined, Rejected.</p>' +
      '<div class="pilihan" style="margin-bottom:14px">' + tahap.map(function (t) {
        return '<button type="button" data-tahap="' + t + '" aria-pressed="' + (t === c.tahap) + '">' + esc(lblTahap(t)) + '</button>';
      }).join('') + '</div>' +
      '<label class="isian" id="isi-cs"' + (c.tahap === 'Coffee_Scheduled' ? '' : ' hidden') + '><span>Coffee session schedule</span><input type="datetime-local" name="jadwal_cs" value="' + esc(nilaiLokal(c.jadwal_cs)) + '"></label>' +
      (c.id_kursi ? '' : isianKlasifikasi({ label: 'Pick a seat if one fits (optional)', nama: 'kursi_cari', placeholder: 'Start typing a classification', baru: false })) +
      '<label class="isian"><span>Short note or reason (optional)</span><textarea name="catatan" placeholder="Example: asked to be contacted after the 15th"></textarea></label>' +
      '<p class="pesan-salah" id="salah" hidden></p>' +
      '<button class="tombol" type="submit">Save follow-up</button></form>' +
      '<div class="baris-tombol"><button class="tombol kedua" id="b-anggota">Make a member</button></div>',
      function (el) {
        var pilih = c.tahap;
        pasangKlasifikasi(el);
        el.querySelectorAll('[data-tahap]').forEach(function (b) {
          b.onclick = function () {
            pilih = b.dataset.tahap;
            el.querySelectorAll('[data-tahap]').forEach(function (z) { z.setAttribute('aria-pressed', z === b); });
            el.querySelector('#isi-cs').hidden = pilih !== 'Coffee_Scheduled';
          };
        });
        el.querySelector('#f-tl').onsubmit = async function (e) {
          e.preventDefault();
          if (TAHAP_VALID.indexOf(pilih) < 0) { var s0 = el.querySelector('#salah'); s0.textContent = 'Choose the new stage.'; s0.hidden = false; return; }
          var jcs = e.target.jadwal_cs.value;
          var r = await api('tindakLanjut', { id_orang: c.id_orang, tahap: pilih, catatan: e.target.catatan.value, jadwal_cs: jcs ? new Date(jcs).toISOString() : '', id_kursi: e.target.id_kursi ? e.target.id_kursi.value : '' });
          if (!r.ok) { var s = el.querySelector('#salah'); s.textContent = r.pesan; s.hidden = false; return; }
          tutupLembar(); toast(c.nama.split(/\s+/)[0] + ' is now ' + lblTahap(r.tahap)); S.cache.kursi = null; segarkan();
        };
        el.querySelector('#b-anggota').onclick = function () { lembarAnggota(c, segarkan); };
        el.querySelector('#c-ubah').onclick = function () { lembarUbahCalon(c, function () { S.cache.kursi = null; segarkan(); }); };
      });
  }
  var TAHAP_VALID = ['Listed', 'Invited', 'Coffee_Scheduled', 'Attended', 'Coffee_Session', 'Applied', 'Joined_Other', 'Declined', 'Rejected'];

  /* ---------- pilihan sponsor: member, LDC dan LT, BNI Indonesia, atau nama bebas ---------- */
  function pilihSponsor(r, nilai, opsi) {
    opsi = opsi || {};
    var manual = /^Luar: /.test(nilai || '');
    var mentah = manual ? nilai.replace(/^Luar: /, '') : '';
    var cocok = mentah.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    var namaLuar = cocok ? cocok[1] : mentah, chapterLuar = cocok ? cocok[2] : '';
    function o(v, t) { return '<option value="' + esc(v) + '"' + (v === (manual ? '__manual' : nilai) ? ' selected' : '') + '>' + esc(t) + '</option>'; }
    var anggota = (r.anggota || []).filter(function (m) { return m.id_orang !== opsi.kecuali; });
    return '<label class="isian"><span>Sponsor</span><select name="id_sponsor" data-sponsor>' +
      (opsi.kosong ? '<option value="">' + esc(opsi.kosong) + '</option>' : '') +
      (anggota.length ? '<optgroup label="Members">' + anggota.map(function (m) { return o(m.id_orang, m.nama); }).join('') + '</optgroup>' : '') +
      ((r.pendiri || []).length ? '<optgroup label="LDC and launch team">' + r.pendiri.filter(function (m) { return m.id_orang !== opsi.kecuali; }).map(function (m) { return o(m.id_orang, m.nama); }).join('') + '</optgroup>' : '') +
      '<optgroup label="Other">' + o('BNI', 'BNI Indonesia (no one known personally)') + o('__manual', 'Someone else (other chapter)') + '</optgroup>' +
      '</select></label>' +
      '<div data-sponsor-manual' + (manual ? '' : ' hidden') + '>' +
        '<label class="isian"><span>Sponsor name</span><input name="sponsor_manual" maxlength="60" autocomplete="off" placeholder="Full name" value="' + esc(namaLuar) + '"></label>' +
        '<label class="isian"><span>Chapter</span><input name="sponsor_chapter" maxlength="36" autocomplete="off" placeholder="Example: BNI Garuda (leave empty if none)" value="' + esc(chapterLuar) + '"></label>' +
      '</div>';
  }
  function pasangSponsor(el) {
    var sel = el.querySelector('[data-sponsor]'), box = el.querySelector('[data-sponsor-manual]');
    if (!sel) return;
    sel.onchange = function () { box.hidden = sel.value !== '__manual'; if (!box.hidden) box.querySelector('input').focus(); };
  }
  /* Nilai yang dikirim ke server, atau null bila nama bebas masih kosong. Orang luar ditulis "Luar: Nama (Chapter)". */
  function ambilSponsor(f) {
    if (f.id_sponsor.value !== '__manual') return f.id_sponsor.value;
    var t = f.sponsor_manual.value.trim(), ch = f.sponsor_chapter ? f.sponsor_chapter.value.trim() : '';
    return t.length >= 2 ? 'Luar: ' + t + (ch ? ' (' + ch + ')' : '') : null;
  }
  /* Khusus LDC dan LT: pengundang tetap yang menambah nama, sponsor bisa orang lain (member chapter lain, BNI Indonesia, atau orang luar).
     Kosong berarti sponsor mengikuti pengundang. Sponsor inilah yang mendapat kredit saat calon bergabung. */
  function blokSponsorLDC(r, nilai) {
    var aktif = !!nilai;
    return '<div class="blok-sponsor"><label class="saklar"><input type="checkbox" name="sponsor_beda"' + (aktif ? ' checked' : '') + '><span>Sponsor is not me<br><span class="kecil">Tick when someone else gets the credit: a member of this or another chapter, or BNI Indonesia.</span></span></label>' +
      '<div data-bag-sponsor' + (aktif ? '' : ' hidden') + '>' + pilihSponsor(r, nilai || '', { kosong: 'Choose a sponsor' }) + '</div></div>';
  }
  function pasangBlokSponsor(el) {
    var cek = el.querySelector('[name=sponsor_beda]'), bag = el.querySelector('[data-bag-sponsor]');
    if (!cek) return;
    pasangSponsor(el);
    cek.onchange = function () { bag.hidden = !cek.checked; };
  }
  /* '' bila tidak dicentang, nilai sponsor bila dicentang, null bila dicentang tetapi belum diisi. */
  function ambilBlokSponsor(f) {
    if (!f.sponsor_beda) return '';
    if (!f.sponsor_beda.checked) return '';
    var v = ambilSponsor(f);
    return v || null;
  }

  async function lembarAnggota(c, segarkan) {
    bukaLembar('<div class="muat"></div>');
    var r = await api('anggota');
    if (!S.cache.kursi) { var kr = await api('kursi'); if (kr.ok) S.cache.kursi = kr.baris; }
    bukaLembar(
      '<h2>' + esc(c.nama.split(/\s+/)[0]) + ' joined</h2><p class="kecil" style="margin:4px 0 0">Confirm once the membership payment is in.</p><p class="kecil" style="margin:6px 0 14px">Seat: <b>' + esc(c.bidang) + '</b>. Type: ' + (S.atur.fase === 'Pembentukan' ? 'Founding' : 'Core Group') + '.</p>' +
      '<form id="f-ang">' + pilihKursiAnggota('id_kursi', c.id_kursi, c.bisnis) + '' + pilihSponsor(r, c.sponsor_default || '', { kosong: 'Choose a sponsor' }) +
      '<p class="kecil" style="margin:-4px 0 14px">BNI rule: the sponsor is the member who invited the prospect and is known to them personally. If there is none, choose BNI Indonesia, unless the prospect names a specific person. Someone outside the list can be typed in.</p>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Confirm</button></form>',
      function (el) {
        pasangKursiBaru(el); pasangSponsor(el);
        el.querySelector('#f-ang').onsubmit = async function (e) {
          e.preventDefault();
          var sp = ambilSponsor(e.target);
          if (!sp) { var s1 = el.querySelector('#salah'); s1.textContent = 'Choose the sponsor, or type a name.'; s1.hidden = false; return; }
          var h = await api('jadikanAnggota', Object.assign({ id_orang: c.id_orang, id_sponsor: sp }, dataSeat(e.target, 'id_kursi')));
          if (!h.ok) { var s = el.querySelector('#salah'); s.textContent = h.pesan; s.hidden = false; return; }
          S.cache.kursi = null; segarkan();
          var nd = c.nama.split(/\s+/)[0];
          bukaLembar('<h2>' + esc(nd) + ' officially took the ' + esc(h.kursi) + ' seat</h2><p class="kecil" style="margin:4px 0 12px">' + esc(h.jenis_anggota) + ' member.</p>' +
            kartuKode(nd, h.whatsapp, h.akses, h.akses.aktif ? 'Send it now. The code works right away.' : 'Active after ESM. The LDC turns on member codes then.') +
            '<div class="baris-tombol"><button class="tombol kedua" id="t-tutup">Done</button></div>', function (el2) { pasangSalinKode(el2); el2.querySelector('#t-tutup').onclick = tutupLembar; });
          toast(nd + ' officially took the ' + h.kursi + ' seat', true);
        };
      });
  }

  var acaraRabu = '', saringAbsen = 'semua';
  function labelAbsen(e) { return (e.jenis === 'BOD' ? 'BOD' : e.jenis === 'Lunch Networking' ? 'Lunch' : e.nama_acara) + ' · ' + tglHari(e.tanggal) + ' ' + e.jam_mulai; }
  async function subRabu(w) {
    var ac = await api('acaraCheckin');
    if (!ac.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(ac.pesan) + '</p>'; return; }
    // Coffee session diadakan sewaktu-waktu mengikuti calon, jadi tanpa absen
    var daftarAc = (ac.acara || []).filter(function (e) { return e.jenis !== 'CS' && !/^coffee session/i.test(e.nama_acara); });
    if (!daftarAc.length) { w.innerHTML = '<p class="kosong-isi">No events in the last three weeks or the next two. Add them in Event, Next event, Add event.</p>'; return; }
    if (!daftarAc.some(function (e) { return e.id_event === acaraRabu; })) {
      // acara hari ini, kalau tidak ada yang terdekat berikutnya, kalau tidak ada yang terakhir
      var pilihan = daftarAc.filter(function (e) { return e.tanggal === ac.hari_ini; })[0] || daftarAc.filter(function (e) { return e.tanggal > ac.hari_ini; })[0] || daftarAc[daftarAc.length - 1];
      acaraRabu = pilihan.id_event;
    }
    var dua = await Promise.all([api('daftarHadir', { id_event: acaraRabu }), api('acara')]), r = dua[0];
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    var rinciAc = (dua[1].acara || []).filter(function (e) { return e.id_event === acaraRabu; })[0];
    if (rinciAc) r.acara.judul_topik = rinciAc.judul_topik;
    var urut = { Visitor: 0, Anggota: 1, LT: 2, LDC: 2 };
    r.orang.sort(function (a, b) { return urut[a.peran] - urut[b.peran] || (a.nama < b.nama ? -1 : 1); });
    var hadirN = r.orang.filter(function (o) { return o.hadir; }).length;
    var anggotaOrang = r.orang.filter(function (o) { return o.peran === 'Anggota'; });
    var anggotaHadir = anggotaOrang.filter(function (o) { return o.hadir; }).length;
    var lampau = daftarAc.filter(function (e) { return e.id_event === acaraRabu; })[0].tanggal < ac.hari_ini;
    w.innerHTML = '<label class="isian"><span>Event</span><select id="pil-ev">' + daftarAc.map(function (e) {
        return '<option value="' + esc(e.id_event) + '"' + (e.id_event === acaraRabu ? ' selected' : '') + '>' + esc(labelAbsen(e)) + (e.tanggal < ac.hari_ini ? ' (past)' : '') + '</option>';
      }).join('') + '</select></label>' +
      '<div class="ringkas-absen"><span><b id="jml">' + hadirN + '</b> present</span><span><b id="jml-ang">' + anggotaHadir + '</b> of ' + anggotaOrang.length + ' members</span><span><b id="jml-absen">' + (anggotaOrang.length - anggotaHadir) + '</b> members absent</span></div>' +
      (r.acara.perlu_bayar ? ringkasBayar(r) : '') +
      (lampau ? '<p class="kecil" style="margin:0 2px 8px">This event is over. Late entries are still saved.</p>' : '') +
      '<div class="saring" role="group" aria-label="Filter">' + [['semua', 'Everyone'], ['absen', 'Not present'], ['hadir', 'Present']].map(function (f) {
        return '<button data-saring-absen="' + f[0] + '" aria-pressed="' + (saringAbsen === f[0]) + '">' + f[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="baris-tombol" style="margin:0 0 10px"><button class="tombol kecil kedua" id="b-langsung" type="button">Add a guest who came without registering</button></div>' +
      '<input class="cari" id="cari" placeholder="Search name" type="search">' +
      '<section class="kartu"><ul class="daftar">' + r.orang.map(function (o) {
        return '<li data-cari="' + esc(o.nama.toLowerCase()) + '" data-hadir="' + o.hadir + '" data-peran="' + esc(o.peran) + '"><div class="utama"><b>' + esc(o.nama) + '</b><span>' + esc(o.peran === 'Visitor' ? 'Visitor' + (o.pengundang ? ', invited by ' + o.pengundang : '') + (o.konfirmasi ? (o.konfirmasi.lama ? ' · date or time changed, resend' : ' · confirmed by ' + o.konfirmasi.oleh) : '') : (PERAN_LABEL[o.peran] || o.peran)) + '</span>' + (o.bayar ? '<button type="button" class="tautan-tombol sisip" data-bayar="' + esc(o.id_orang) + '">' + labelBayar(o.bayar) + '</button>' : '') + '</div>' + (o.peran === 'Visitor' && o.status === 'Terdaftar' && o.whatsapp ? '<button class="tombol kecil kedua" data-konfirm="' + esc(o.id_orang) + '" type="button">' + (o.konfirmasi ? (o.konfirmasi.lama ? 'Resend' : 'Sent') : 'Confirm') + '</button>' : '') + '<button class="hadir-saklar" data-o="' + esc(o.id_orang) + '" aria-pressed="' + o.hadir + '" aria-label="Present: ' + esc(o.nama) + '"></button></li>';
      }).join('') + '</ul></section>';
    function terapkan() {
      var q = w.querySelector('#cari').value.toLowerCase();
      w.querySelectorAll('[data-cari]').forEach(function (li) {
        var h = li.dataset.hadir === 'true';
        li.hidden = (q && li.dataset.cari.indexOf(q) < 0) || (saringAbsen === 'absen' && h) || (saringAbsen === 'hadir' && !h);
      });
    }
    function hitung() {
      var lis = w.querySelectorAll('[data-cari]');
      var h = 0, a = 0, ang = 0;
      lis.forEach(function (li) { var ya = li.dataset.hadir === 'true'; if (ya) h++; if (li.dataset.peran === 'Anggota') { ang++; if (ya) a++; } });
      w.querySelector('#jml').textContent = h; w.querySelector('#jml-ang').textContent = a; w.querySelector('#jml-absen').textContent = ang - a;
    }
    terapkan();
    w.querySelector('#pil-ev').onchange = function (e) { acaraRabu = e.target.value; subRabu(w); };
    w.querySelector('#cari').oninput = terapkan;
    w.querySelectorAll('[data-saring-absen]').forEach(function (t) {
      t.onclick = function () { saringAbsen = t.dataset.saringAbsen; w.querySelectorAll('[data-saring-absen]').forEach(function (z) { z.setAttribute('aria-pressed', z === t); }); terapkan(); };
    });
    w.querySelector('#b-langsung').onclick = function () { lembarTamuLangsung(r.acara, function () { subRabu(w); }); };
    w.querySelectorAll('[data-bayar]').forEach(function (b) {
      b.onclick = function () { lembarBayar(r.orang.filter(function (z) { return z.id_orang === b.dataset.bayar; })[0], r.acara, function () { subRabu(w); }); };
    });
    w.querySelectorAll('[data-konfirm]').forEach(function (b) {
      b.onclick = function () {
        var o = r.orang.filter(function (z) { return z.id_orang === b.dataset.konfirm; })[0];
        lembarKonfirmasi(o, r.acara, function () { subRabu(w); });
      };
    });
    w.querySelectorAll('[data-o]').forEach(function (t) {
      t.onclick = async function () {
        var jadi = t.getAttribute('aria-pressed') !== 'true';
        var li = t.closest('li');
        t.setAttribute('aria-pressed', jadi); li.dataset.hadir = String(jadi); hitung();
        var h = await api('checkin', { id_event: acaraRabu, id_orang: t.dataset.o, hadir: jadi });
        if (!h.ok) { t.setAttribute('aria-pressed', !jadi); li.dataset.hadir = String(!jadi); hitung(); return toast(h.pesan); }
      };
    });
  }

  /* ---------- Pembayaran tamu acara onsite: cek bukti transfer, tandai lunas, kirim pengingat (LT dan LDC) ---------- */
  function labelBayar(b) { return b.status === 'Lunas' ? 'Paid' : b.status === 'Menunggu' ? 'Check payment proof' : b.status === 'Ditolak' ? 'Proof rejected' : 'Not paid yet'; }
  function ringkasBayar(r) {
    var t = r.orang.filter(function (o) { return o.bayar; }), n = function (s) { return t.filter(function (o) { return o.bayar.status === s; }).length; };
    return '<div class="ringkas-absen"><span><b>' + n('Lunas') + '</b> paid</span><span><b>' + n('Menunggu') + '</b> to check</span><span><b>' + (n('') + n('Ditolak')) + '</b> not paid</span></div>' +
      (r.acara.rekening && r.acara.rekening.nomor ? '' : '<p class="pesan-salah">The bank account for payments is not set yet.' + (isLDC() ? ' Add it in More, Settings.' : ' Ask Coach Dedy to add it in Settings.') + '</p>');
  }
  function tautanBayar(kode) {
    var u = new URL('../daftar/', location.href);
    u.searchParams.set('b', kode);
    if (Api.tiruan) u.searchParams.set('tiruan', '1');
    return u.href;
  }
  function caraBayar(o, e) {
    var R = e.rekening || {};
    return 'Biaya: *' + e.biaya + '*\n' + (R.nomor ? 'Transfer ke: *' + [R.bank, R.nomor].filter(Boolean).join(' ') + '*' + (R.nama ? ' a.n. ' + R.nama : '') + '\n' : '') +
      (o.bayar && o.bayar.kode ? 'Unggah bukti transfer di sini: ' + tautanBayar(o.bayar.kode) : 'Mohon kirim bukti transfer ke nomor ini.');
  }
  /* Judul acara di pesan tamu acara berbayar: topiknya bila diisi, selain itu nama acaranya. */
  function judulTamu(e) { return e.judul_topik || (e.jenis === 'BOD' ? 'Exclusive Business Opportunity Day' : (e.nama_acara || 'acara')); }
  function pesanBayar(o, e) {
    return 'Selamat ' + salamSekarang().id + ' Bapak/Ibu ' + o.nama + ',\n\nTerima kasih sudah mendaftar di acara *' + judulTamu(e) + '*, ' + tglIDPenuh(e.tanggal) + '.\n\n' +
      (o.bayar.status === 'Ditolak' ? 'Bukti transfer yang kami terima belum bisa dikonfirmasi. Mohon unggah kembali buktinya.\n\n' : 'Untuk mengamankan kursi, mohon selesaikan pembayaran berikut' + (batasBayar(e.tanggal) ? ' paling lambat *' + tglIDPenuh(batasBayar(e.tanggal)) + '*' : ' segera') + '.\n\n') + caraBayar(o, e) + '\n\nTerima kasih 🙏🏻\n' + S.profil.nama;
  }
  async function lembarBayar(o, e, segarkan) {
    var b = o.bayar;
    bukaLembar('<h2>Payment</h2><p class="kecil" style="margin:4px 0 12px"><span translate="no">' + esc(o.nama) + ' · ' + esc(e.biaya) + '</span></p>' +
      '<p><b>' + labelBayar(b) + '</b>' + (b.oleh ? ' <span class="kecil" translate="no">(' + esc(b.oleh) + ')</span>' : '') + '</p>' +
      (b.bukti ? '<div id="by-bukti" class="bukti"><div class="muat"></div></div>' : '<p class="kecil" style="margin:6px 0 0">No transfer proof uploaded yet.</p>') +
      '<div class="baris-tombol" style="margin-top:12px">' +
      (b.status === 'Lunas' ? '<button class="tombol kedua" type="button" data-st="">Undo paid</button>' : '<button class="tombol" type="button" data-st="Lunas">Mark as paid</button>') +
      (b.status === 'Menunggu' ? '<button class="tombol kedua" type="button" data-st="Ditolak">Reject proof</button>' : '') + '</div>' +
      (b.status === '' || b.status === 'Ditolak' ? '<div class="baris-tombol" style="margin-top:10px">' + (o.whatsapp ? '<a class="tombol kedua" target="_blank" rel="noopener" href="' + esc(waLink(String(o.whatsapp), pesanBayar(o, e))) + '">Send payment reminder</a>' : '') + '<button class="tombol kedua" type="button" id="by-salin">Copy reminder</button></div>' : ''),
      function (el) {
        el.querySelectorAll('[data-st]').forEach(function (t) {
          t.onclick = async function () {
            var h = await api('tandaiBayar', { id_event: e.id_event, id_orang: o.id_orang, status: t.dataset.st });
            if (!h.ok) return toast(h.pesan);
            tutupLembar(); segarkan();
          };
        });
        var s = el.querySelector('#by-salin');
        if (s) s.onclick = function () { salinTeks(pesanBayar(o, e)); toast('Message copied. Paste it in WhatsApp.'); };
        var w = el.querySelector('#by-bukti');
        // langsung lewat Api: bukti tidak ikut disimpan di HP
        if (w) Api.panggil('lihatBukti', { id_event: e.id_event, id_orang: o.id_orang }).then(function (h) {
          if (!document.body.contains(w)) return;
          if (!h || !h.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(h && h.pesan || 'The proof could not be opened. Try again.') + '</p>'; return; }
          var biner = atob(h.data), larik = new Uint8Array(biner.length);
          for (var i = 0; i < biner.length; i++) larik[i] = biner.charCodeAt(i);
          var url = URL.createObjectURL(new Blob([larik], { type: h.jenis }));
          w.innerHTML = (/^image\//.test(h.jenis) ? '<img alt="Transfer proof" src="' + url + '">' : '') + '<a class="tautan" target="_blank" rel="noopener" href="' + url + '">Open full size</a>';
        }, function () { w.innerHTML = '<p class="kosong-isi">The proof could not be opened. Try again.</p>'; });
      });
  }

  /* ---------- Perbaikan alur undangan: ubah data calon, ganti acara, batalkan, tamu tanpa daftar ---------- */
  async function lembarUbahCalon(c, segarkan) {
    var dataSponsor = null;
    if (isLT()) { bukaLembar('<div class="muat"></div>'); var ra = await api('anggota'); if (ra.ok) dataSponsor = ra; }
    bukaLembar('<h2>Edit details</h2><p class="kecil" style="margin:4px 0 12px">Fix a typo in the name, number, or business. The number must not belong to someone else on the list.</p>' +
      '<form id="f-ubah"><label class="isian"><span>Full name</span><input name="nama" required value="' + esc(c.nama) + '"></label>' +
      '<label class="isian"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" value="' + esc(c.whatsapp || '') + '" placeholder="08..."></label>' +
      '<label class="isian"><span>Business</span><input name="bisnis" value="' + esc(c.bisnis || '') + '"></label>' +
      (dataSponsor ? blokSponsorLDC(dataSponsor, c.sponsor_rencana || '') : '') +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Save</button></form>',
      function (el) {
        pasangBlokSponsor(el);
        el.querySelector('#f-ubah').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target;
          var badan = { id_orang: c.id_orang, nama: f.nama.value, whatsapp: f.whatsapp.value, bisnis: f.bisnis.value };
          if (dataSponsor) {
            var sp = ambilBlokSponsor(f);
            if (sp === null) { var s1 = el.querySelector('#salah'); s1.textContent = 'Choose the sponsor, or type a name.'; s1.hidden = false; return; }
            badan.sponsor_rencana = sp;
          }
          var h = await api('ubahCalonSaya', badan);
          if (!h.ok) { var s0 = el.querySelector('#salah'); s0.textContent = h.pesan; s0.hidden = false; return; }
          tutupLembar(); toast('Saved.'); if (segarkan) segarkan();
        };
      });
  }
  function lembarGantiAcara(u, acara, segarkan) {
    var opsi = acara.filter(function (e) { return e.id_event !== u.id_event_undangan; });
    bukaLembar('<h2>Change the event</h2><p class="kecil" style="margin:4px 0 12px">Pick another Wednesday event for ' + esc(u.nama.split(/\s+/)[0]) + '. Only possible until the guest signs up on the Form.</p>' +
      (opsi.length ? '<label class="isian"><span>Event</span><select id="g-acara">' + opsi.map(function (e) { return '<option value="' + esc(e.id_event) + '">' + esc(tglHari(e.tanggal) + ' · ' + namaAcaraPendek(e) + ' ' + e.jam_mulai) + '</option>'; }).join('') + '</select></label>' +
        '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" id="g-simpan" type="button">Change event</button>' : '<p class="kosong-isi">No other Wednesday event is open yet.</p>'),
      function (el) {
        var b = el.querySelector('#g-simpan');
        if (b) b.onclick = async function () {
          var h = await api('ubahUndangan', { id_orang: u.id_orang, aksi: 'ganti', id_event: el.querySelector('#g-acara').value });
          if (!h.ok) { var s0 = el.querySelector('#salah'); s0.textContent = h.pesan; s0.hidden = false; return; }
          tutupLembar(); toast('Event changed. Send the Form link again if needed.'); if (segarkan) segarkan();
        };
      });
  }
  async function lembarTamuLangsung(e, segarkan) {
    bukaLembar('<div class="muat"></div>');
    var ang = await api('anggota');
    var peng = (ang.anggota || []).concat(ang.pendiri || []).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
    bukaLembar('<h2>Guest without sign-up</h2><p class="kecil" style="margin:4px 0 12px">For someone who joined ' + esc((e.jenis === 'BOD' ? 'BOD' : e.nama_acara) + ' ' + tglPendek(e.tanggal)) + ' without registering on the Form. They are marked present right away. If the number is already on the list, that person is used.</p>' +
      '<form id="f-langsung"><label class="isian"><span>Full name</span><input name="nama" required></label>' +
      '<label class="isian"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" placeholder="08..."></label>' +
      '<label class="isian"><span>Business</span><input name="bisnis"></label>' +
      '<label class="isian"><span>Who invited them?</span><select name="peng"><option value="Walk-in">No one, came on their own</option>' + peng.map(function (a) { return '<option value="' + esc(a.id_orang) + '">' + esc(a.nama) + '</option>'; }).join('') + '</select></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Add and mark present</button></form>',
      function (el) {
        el.querySelector('#f-langsung').onsubmit = async function (ev) {
          ev.preventDefault();
          var f = ev.target;
          var h = await api('tambahTamuHadir', { id_event: e.id_event, nama: f.nama.value, whatsapp: f.whatsapp.value, bisnis: f.bisnis.value, id_pengundang: f.peng.value });
          if (!h.ok) { var s0 = el.querySelector('#salah'); s0.textContent = h.pesan; s0.hidden = false; return; }
          tutupLembar(); toast(h.nama + ' is marked present.'); if (segarkan) segarkan();
        };
      });
  }

  /* ---------- Konfirmasi H-1 untuk visitor yang sudah mendaftar (LT dan LDC) ---------- */
  function tglIDPenuh(iso) { var d = wib(iso); return HARI_ID[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BULAN_ID[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function selisihHari(iso) {
    var n = wib(new Date().toISOString());
    return Math.round((Date.parse(iso + 'T00:00:00Z') - Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())) / 864e5);
  }
  function pesanKonfirmasi(o, e) {
    var A = S.atur, P = S.profil, depan = o.nama.split(/\s+/)[0];
    var judul = e.jenis === 'BOD' ? 'Exclusive Business Opportunity Day' : (e.nama_acara || 'acara');
    var sel = selisihHari(e.tanggal), rel = sel === 1 ? 'besok' : sel === 0 ? 'hari ini' : 'pada ' + tglID(e.tanggal);
    var jam = e.jam_mulai + (e.jam_selesai ? ' - ' + e.jam_selesai : '');
    var online = e.mode === 'Online';
    var zoom = '';
    if (online) {
      zoom = '\n\n' + (A.tautan_zoom_bod || '[link Zoom belum diisi di Settings]');
      if (A.zoom_bod_id) zoom += '\n\nMeeting ID: ' + A.zoom_bod_id;
      if (A.zoom_bod_kode) zoom += '\nPasscode: ' + A.zoom_bod_kode;
    }
    var chapter = 'BNI ' + (A.nama_chapter || 'Optima');
    // Onsite: nama tempat dan tautan peta bila diisi, tanpa Zoom. Online: link Zoom seperti sebelumnya.
    var peta = !online && e.tautan_lokasi ? '\n' + e.tautan_lokasi : '';
    var lunas = e.perlu_bayar && o.bayar && o.bayar.status === 'Lunas';
    return 'Selamat ' + salamSekarang().id + ' Bapak/Ibu ' + o.nama + ',\n\n' +
      (lunas ? 'Pendaftaran Anda untuk acara *' + judulTamu(e) + '* sudah terkonfirmasi dan pembayaran sudah kami terima. Terima kasih.' + (o.pengundang_lengkap ? '\n\nAnda diundang oleh teman Anda, *' + o.pengundang_lengkap + '*.' : '') :
      o.pengundang_lengkap ? 'Anda diundang oleh teman Anda, *' + o.pengundang_lengkap + '* untuk acara *' + judul + '*.' : 'Anda diundang untuk acara *' + judul + '*.') + '\n\n' +
      (online ? 'Berikut adalah link Zoom untuk mengikuti acara Business Owners Meeting and Networking bersama ' + chapter + ' ' + rel + ':' : 'Berikut adalah detail acara Business Owners Meeting and Networking bersama ' + chapter + ' ' + rel + ':') + '\n\n' +
      'Tanggal *' + tglIDPenuh(e.tanggal) + '*\nPukul *' + jam + '* WIB ' + (online ? 'via ' + (e.lokasi || 'Zoom') : 'di ' + (e.lokasi || 'lokasi yang akan dikabari') + peta) + '\n\n' +
      (e.perlu_bayar && o.bayar && o.bayar.status !== 'Lunas' && o.bayar.status !== 'Menunggu' ? 'Pembayaran Anda belum kami terima.\n' + caraBayar(o, e) + '\n\n' : '') +
      'Mohon datang tepat waktu supaya Anda bisa mendapatkan experience networking optimal, dalam acara networking antar founders, serta sesi sharing tentang bisnis Anda, bersama member kami dan visitor lainnya.\n\n' +
      'Sampai ketemu ' + rel + ' Bapak/Ibu ' + depan + ' 🙏🏻' + zoom + '\n\nSalam Hangat,\n\n' + P.nama + '\n' +
      (P.usaha ? 'CEO ' + P.usaha + ',\n' : '') + (isLDC() ? 'Director Consultant' : 'Launch Team') + ' ' + chapter + '.';
  }
  function lembarKonfirmasi(o, e, tandai) {
    var A = S.atur, kurang = e.mode === 'Online' && !A.tautan_zoom_bod;
    bukaLembar('<h2>Confirm ' + esc(o.nama.split(/\s+/)[0]) + '</h2><p class="kecil" style="margin:4px 0 12px">' + (e.mode === 'Online' ? 'Send this the day before, with the Zoom details. You can edit the text first.' : 'Send this the day before, with the time, venue and map link. You can edit the text first.') + '</p>' +
      (kurang ? '<p class="pesan-salah">The Wednesday Zoom link is not set yet.' + (isLDC() ? ' Add it in More, Settings.' : ' Ask Coach Dedy to add it in Settings.') + '</p>' : '') +
      '<textarea id="k-pesan" class="pesan-undangan" rows="14"></textarea>' +
      '<div class="baris-tombol" style="margin-top:10px"><button class="tombol" id="k-wa" type="button">Open WhatsApp</button><button class="tombol kedua" id="k-salin" type="button">Copy message</button></div>',
      function (el) {
        var ta = el.querySelector('#k-pesan');
        ta.value = pesanKonfirmasi(o, e);
        function catat() { api('catatKonfirmasi', { id_event: e.id_event, id_orang: o.id_orang }).then(function (h) { if (h.ok && tandai) tandai(); }); }
        el.querySelector('#k-salin').onclick = function () { salinTeks(ta.value, ta); catat(); toast('Message copied. Paste it in WhatsApp.'); };
        el.querySelector('#k-wa').onclick = function () {
          var url = waLink(String(o.whatsapp).replace(/\D/g, '').replace(/^620/, '62').replace(/^0/, '62'), ta.value);
          var j = window.open(url, '_blank');
          if (!j) location.href = url;
          catat();
        };
      });
  }

  /* ---------- Announce: pengumuman dan info acara ---------- */
  async function subInfo(w) {
    var pg = await api('pengumuman');
    if (!pg.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(pg.pesan) + '</p>'; return; }
    w.innerHTML =
      '<div class="judul-bagian"><h2>Announcements</h2><button class="tombol kecil" id="p-baru">New</button></div>' +
      '<section class="kartu">' + (pg.pengumuman.length ? '<ul class="daftar">' + pg.pengumuman.map(function (a) {
        return '<li><div class="utama"><b translate="no">' + esc(a.judul) + '</b><span>' + esc(lalu(a.tanggal_tayang)) + ' · by ' + esc(a.oleh) + (a.tanggal_berakhir ? ' · until ' + esc(tglPendek(a.tanggal_berakhir)) : '') + '</span></div>' +
          '<button class="tombol kecil kedua" data-ubah="' + esc(a.id_pengumuman) + '">Edit</button><button class="tombol kecil kedua" data-hapus="' + esc(a.id_pengumuman) + '">Remove</button></li>';
      }).join('') + '</ul>' : '<p class="kosong-isi">No active announcements. Members see announcements on Home.</p>') + '</section>' +
      '<p class="catatan-main">Wednesday events, speakers and posters are set in <a class="tautan" href="#minggu-next">Event, Next event</a>.</p>';
    var segar = function () { subInfo(w); };
    w.querySelector('#p-baru').onclick = function () { lembarPengumuman(null, segar); };
    w.querySelectorAll('[data-ubah]').forEach(function (b) { b.onclick = function () { lembarPengumuman(pg.pengumuman.filter(function (a) { return a.id_pengumuman === b.dataset.ubah; })[0], segar); }; });
    w.querySelectorAll('[data-hapus]').forEach(function (b) {
      b.onclick = async function () {
        if (!confirm('Remove this announcement for everyone?')) return;
        var r = await api('hapusPengumuman', { id_pengumuman: b.dataset.hapus });
        if (!r.ok) return toast(r.pesan);
        toast('Announcement removed.'); segar();
      };
    });
  }

  function lembarPengumuman(a, segarkan) {
    var hariIni = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    bukaLembar('<h2>' + (a ? 'Edit announcement' : 'New announcement') + '</h2><p class="kecil" style="margin:6px 0 14px">Everyone with the app sees it on Home until the end date.</p>' +
      '<form id="f-p"><label class="isian"><span>Title</span><input name="judul" maxlength="80" required value="' + esc(a ? a.judul : '') + '"></label>' +
      '<label class="isian"><span>Text</span><textarea name="isi" rows="5" maxlength="1000" required>' + esc(a ? a.isi : '') + '</textarea></label>' +
      '<label class="isian"><span>Poster link (optional)</span><input name="poster" type="url" placeholder="https://" value="' + esc(a ? a.poster : '') + '"></label>' +
      '<label class="isian"><span>Show until (optional)</span><input type="date" name="akhir" min="' + hariIni + '" value="' + esc(a ? a.tanggal_berakhir : '') + '"></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">' + (a ? 'Save changes' : 'Publish') + '</button></form>',
      function (el) {
        el.querySelector('#f-p').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target, sl = el.querySelector('#salah');
          var r = await api('tulisPengumuman', { id_pengumuman: a ? a.id_pengumuman : '', judul: f.judul.value, isi: f.isi.value, poster: f.poster.value.trim(), tanggal_berakhir: f.akhir.value });
          if (!r.ok) { sl.textContent = r.pesan; sl.hidden = false; return; }
          tutupLembar(); toast(a ? 'Announcement updated.' : 'Announcement published.'); segarkan();
        };
      });
  }

  function lembarAcara(e, segarkan) {
    var ldc = isLDC();
    bukaLembar('<h2>' + esc(e.nama_acara) + '</h2><p class="kecil" style="margin:6px 0 14px">' + esc(tglHari(e.tanggal)) + ' · ' + esc(e.jam_mulai) + (ldc ? '' : '. Date, time and place are set by Coach Dedy.') + '</p>' +
      '<form id="f-a"><div' + (ldc ? '' : ' hidden') + '><label class="isian"><span>Date</span><input name="tanggal" type="date" required value="' + esc(e.tanggal) + '"></label>' +
      '<div class="dua-kolom"><label class="isian"><span>Start</span><input name="jam_mulai" type="time" required value="' + esc(e.jam_mulai) + '"></label>' +
      '<label class="isian"><span>End</span><input name="jam_selesai" type="time" value="' + esc(e.jam_selesai) + '"></label></div>' +
      '<label class="isian"><span>Format</span><select name="mode"><option' + (e.mode !== 'Online' ? ' selected' : '') + '>Onsite</option><option' + (e.mode === 'Online' ? ' selected' : '') + '>Online</option></select></label>' +
      '<label class="isian"><span>Location or link</span><input name="lokasi" maxlength="120" value="' + esc(e.lokasi) + '" placeholder="Venue name or Zoom"></label></div>' +
      /* Server lama belum mengenal kolom deskripsi: isian baru tampil setelah server mengirimnya. */
      (e.deskripsi !== undefined ? '<label class="isian"><span>Short description (sign-up page and app)</span><textarea name="deskripsi" rows="4" maxlength="600" placeholder="What is this event about? Two or three sentences.">' + esc(e.deskripsi) + '</textarea></label>' : '') +
      (e.jenis === 'BOD' || e.jenis === 'Lunch Networking' || e.jenis === 'Other' ? '<p class="kecil" style="margin:6px 0 8px">Used in the invitation text members send. Leave a field empty to skip it.</p>' +
        '<label class="isian"><span>Opening sentences' + (e.jenis === 'BOD' ? ' (above the topic)' : ' (replaces the default intro)') + '</span><textarea name="pembuka" rows="4" maxlength="700" placeholder="' + esc(e.jenis === 'BOD' ? PEMBUKA_BOD : 'Default intro is used when empty') + '">' + esc(e.pembuka) + '</textarea></label>' +
        (e.jenis === 'BOD' ? '<label class="isian"><span>Topic title</span><input name="judul_topik" maxlength="120" value="' + esc(e.judul_topik) + '" placeholder="The Speed of Trust in Challenging Times"></label>' : '') : '') +
      (ldc && e.jenis === 'Other' ? '<label class="saklar"><input type="checkbox" name="buka_tamu"' + (e.buka_tamu ? ' checked' : '') + '><span>Open for guest registration<br><span class="kecil">Shows on the sign-up page and can be chosen when members invite. Only the LDC can change this. Coffee session and Core Group Training are never opened.</span></span></label>' : '') +
      '<label class="isian"><span>Speakers (one per line, with title)</span><textarea name="pembicara" rows="2" maxlength="240" placeholder="Grace Hakim, National Director BNI Indonesia">' + esc(e.pembicara) + '</textarea></label>' +
      '<label class="isian"><span>Fee (onsite events, leave empty if free)</span><input name="biaya" maxlength="120" value="' + esc(e.biaya) + '" placeholder="Rp. 175.000,-"></label>' +
      '<label class="isian"><span>Map link (optional)</span><input name="tautan_lokasi" type="url" placeholder="https://maps.app.goo.gl/..." value="' + esc(e.tautan_lokasi) + '"></label>' +
      '<label class="isian"><span>Poster link (optional)</span><input name="poster" type="url" placeholder="https://" value="' + esc(e.poster) + '"></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Save</button></form>' +
      (ldc ? '<div class="baris-tombol"><button class="tombol kedua" id="a-batal">Cancel this event</button></div>' : ''),
      function (el) {
        el.querySelector('#f-a').onsubmit = async function (ev) {
          ev.preventDefault();
          var f = ev.target, sl = el.querySelector('#salah');
          var data = { id_event: e.id_event, pembicara: f.pembicara.value, biaya: f.biaya.value, tautan_lokasi: f.tautan_lokasi.value.trim() };
          if (f.poster.value.trim() !== (e.poster || '')) data.poster = f.poster.value.trim();
          if (f.deskripsi) data.deskripsi = f.deskripsi.value;
          if (f.pembuka) data.pembuka = f.pembuka.value;
          if (f.judul_topik) data.judul_topik = f.judul_topik.value;
          if (ldc && f.buka_tamu) data.buka_tamu = f.buka_tamu.checked;
          if (ldc) { data.tanggal = f.tanggal.value; data.jam_mulai = f.jam_mulai.value; data.jam_selesai = f.jam_selesai.value; data.mode = f.mode.value; data.lokasi = f.lokasi.value; }
          var r = await api('ubahAcara', data);
          if (!r.ok) { sl.textContent = r.pesan; sl.hidden = false; return; }
          tutupLembar(); toast('Event saved.'); segarkan();
        };
        var ab = el.querySelector('#a-batal');
        if (ab) ab.onclick = async function () {
          if (!confirm('Cancel this event? It disappears for everyone, and registered guests are not notified.')) return;
          var r = await api('ubahAcara', { id_event: e.id_event, status: 'Batal' });
          if (!r.ok) return toast(r.pesan);
          tutupLembar(); toast('Event cancelled.'); segarkan();
        };
      });
  }

  /* Tambah jadwal: BOD, Lunch Networking, ESM, atau lainnya; bisa diulang tiap pekan. */
  /* LDC: geser semua acara yang belum lewat, mis. saat ESM maju atau mundur. */
  function lembarGeserAcara(segarkan) {
    var hariIni = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    bukaLembar('<h2>Shift dates</h2><p class="kecil" style="margin:4px 0 12px">Moves every event on or after the chosen date by the same number of days. The ESM, Core Group and Grand Launch dates in Settings follow when they fall on or after that date. Guests who already signed up stay attached to their event, so send them a new confirmation.</p>' +
      '<form id="f-geser"><label class="isian"><span>From this date</span><input type="date" name="dari" value="' + hariIni + '" required></label>' +
      '<label class="isian"><span>Move by how many days (negative moves earlier, 7 = one week later)</span><input name="hari" inputmode="numeric" required placeholder="7"></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Shift dates</button></form>',
      function (el) {
        el.querySelector('#f-geser').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target, n = parseInt(f.hari.value, 10);
          if (!confirm('Move all events from ' + f.dari.value + ' by ' + n + ' days?')) return;
          var h = await api('geserAcara', { dari: f.dari.value, hari: n });
          if (!h.ok) { var s = el.querySelector('#salah'); s.textContent = h.pesan; s.hidden = false; return; }
          var m = await api('masuk'); if (m.ok) S.atur = m.pengaturan;
          tutupLembar(); toast(h.digeser + ' events moved.' + (h.tanggal_core_group ? ' Core Group ' + tglPendek(h.tanggal_core_group) + '.' : '') + (h.tanggal_grand_launch ? ' Grand Launch ' + tglPendek(h.tanggal_grand_launch) + '.' : '')); if (segarkan) segarkan();
        };
      });
  }

  function lembarTambahAcara(segarkan) {
    var PRESET = { 'BOD': ['07:00', '09:00', 'Online', 'Zoom'], 'Lunch Networking': ['12:00', '14:00', 'Onsite', ''], 'ESM': ['', '', 'Onsite', ''], 'Other': ['', '', 'Onsite', ''] };
    var jenis = 'BOD';
    var hariIni = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    bukaLembar('<h2>Add an event</h2><p class="kecil" style="margin:4px 0 12px">Add the BOD and Lunch Networking for the coming weeks in one go. Members can invite guests to any event that appears here.</p>' +
      '<div class="pilihan" style="margin-bottom:12px">' + Object.keys(PRESET).map(function (j) { return '<button type="button" data-j="' + j + '" aria-pressed="' + (j === jenis) + '">' + (j === 'Other' ? 'Other' : j) + '</button>'; }).join('') + '</div>' +
      '<form id="f-ta"><label class="isian" id="l-nama" hidden><span>Event name</span><input name="nama_acara" maxlength="80"></label>' +
      '<label class="isian"><span>First date</span><input name="tanggal" type="date" required min="' + hariIni + '"></label>' +
      '<div class="dua-kolom"><label class="isian"><span>Start</span><input name="jam_mulai" type="time" required></label><label class="isian"><span>End</span><input name="jam_selesai" type="time"></label></div>' +
      '<label class="isian"><span>Format</span><select name="mode"><option>Onsite</option><option>Online</option></select></label>' +
      '<label class="isian"><span>Location or link</span><input name="lokasi" maxlength="120" placeholder="Venue name or Zoom"></label>' +
      '<label class="saklar" id="l-buka" hidden><input type="checkbox" name="buka_tamu"><span>Open for guest registration<br><span class="kecil">Shows on the sign-up page and can be chosen when members invite.</span></span></label>' +
      '<label class="isian"><span>Repeat every week for</span><select name="ulang"><option value="1">Just this date</option><option value="4">4 weeks</option><option value="8">8 weeks</option><option value="12">12 weeks</option></select></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Add</button></form>',
      function (el) {
        var f = el.querySelector('#f-ta');
        function isiPreset() {
          var p = PRESET[jenis];
          f.jam_mulai.value = p[0]; f.jam_selesai.value = p[1]; f.mode.value = p[2]; f.lokasi.value = p[3];
          el.querySelector('#l-nama').hidden = jenis !== 'Other';
          el.querySelector('#l-buka').hidden = jenis !== 'Other';
          if (jenis !== 'Other') f.buka_tamu.checked = false;
          f.nama_acara.required = jenis === 'Other';
        }
        isiPreset();
        el.querySelectorAll('[data-j]').forEach(function (b) {
          b.onclick = function () { jenis = b.dataset.j; el.querySelectorAll('[data-j]').forEach(function (z) { z.setAttribute('aria-pressed', z === b); }); isiPreset(); };
        });
        f.onsubmit = async function (e) {
          e.preventDefault();
          var sl = el.querySelector('#salah');
          var r = await api('tambahAcara', { jenis: jenis, nama_acara: f.nama_acara.value, tanggal: f.tanggal.value, jam_mulai: f.jam_mulai.value, jam_selesai: f.jam_selesai.value, mode: f.mode.value, lokasi: f.lokasi.value, ulang: f.ulang.value, buka_tamu: jenis === 'Other' ? f.buka_tamu.checked : false });
          if (!r.ok) { sl.textContent = r.pesan; sl.hidden = false; return; }
          tutupLembar();
          toast(r.dibuat + ' event' + (r.dibuat === 1 ? '' : 's') + ' added' + (r.dilewati ? ', ' + r.dilewati + ' already existed' : '') + '.', r.dibuat > 0);
          segarkan();
        };
      });
  }

  /* Launch calendar (khusus LDC): semua acara mendatang per bulan dengan tonggak ESM, Core Group, dan Grand Launch.
     Tambah acara, geser semua tanggal, ubah satu acara. Tanggal tonggak diatur di Settings dan ikut bergeser saat Shift dates. */
  async function subKalender(w) {
    w.innerHTML = '<div class="muat"></div>';
    var h = await Promise.all([api('acara'), api('bacaPengaturan')]);
    var ac = h[0], pg = h[1];
    if (!ac.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(ac.pesan) + '</p>'; return; }
    var atur = {}; (pg.ok ? pg.pengaturan : []).forEach(function (x) { atur[x.kunci] = x.nilai; });
    var acara = ac.acara || [];
    var tonggak = [['tanggal_esm', 'ESM'], ['tanggal_core_group', 'Core Group target'], ['tanggal_grand_launch', 'Grand Launch']]
      .filter(function (t) { return /^\d{4}-\d{2}-\d{2}/.test(atur[t[0]] || ''); })
      .map(function (t) { return { tanggal: atur[t[0]].slice(0, 10), judul: t[1], tonggak: true }; });
    var semua = acara.map(function (e) { return { tanggal: e.tanggal, e: e }; }).concat(tonggak).sort(function (a, b) {
      return a.tanggal < b.tanggal ? -1 : a.tanggal > b.tanggal ? 1 : (a.tonggak ? -1 : 1);
    });
    var bulan = '', html = '', tglSudah = {};
    semua.forEach(function (x) {
      var d = wib(x.tanggal + 'T00:00:00+07:00'), b = BULAN_EN[d.getUTCMonth()] + ' ' + d.getUTCFullYear();
      if (b !== bulan) { html += (bulan ? '</ul></section>' : '') + '<div class="judul-bagian"><h2>' + b + '</h2></div><section class="kartu"><ul class="daftar">'; bulan = b; }
      if (x.tonggak) { html += '<li class="tonggak"><div class="utama"><b>' + esc(tglHari(x.tanggal)) + ' · ' + esc(x.judul) + '</b><span>Milestone, set in Settings</span></div></li>'; return; }
      var e = x.e, jenis = e.jenis === 'Lunch Networking' ? 'Lunch' : e.jenis === 'Other' ? e.nama_acara : e.jenis;
      var pertama = !tglSudah[e.tanggal]; tglSudah[e.tanggal] = true;
      html += '<li><div class="utama"><b>' + esc(tglHari(e.tanggal)) + ' · ' + esc(jenis) + ' ' + esc(e.jam_mulai) + '</b><span>' + esc(e.mode === 'Online' ? 'Online' : (e.lokasi || 'Onsite')) + (e.pembicara ? ' · ' + esc(e.pembicara.replace(/[\n;]+/g, ', ')) : '') + (e.di_form ? ' · on the sign-up page' : '') + '</span>' +
        (pertama ? '<button type="button" class="tautan-tombol sisip" data-sisip="' + esc(e.tanggal) + '">+ Insert a week here</button>' : '') + '</div>' +
        '<button class="tombol kecil kedua" data-acara="' + esc(e.id_event) + '">Edit</button></li>';
    });
    if (bulan) html += '</ul></section>';
    w.innerHTML = '<p class="kecil" style="margin:0 2px 10px">The launch schedule. Add BOD weeks when needed, then shift the later events and milestones together.</p>' +
      '<div class="baris-tombol" style="margin:0 0 12px"><button class="tombol" id="a-baru">Add event</button><button class="tombol kedua" id="a-geser">Shift dates</button></div>' +
      (html || '<section class="kartu"><p class="kosong-isi">No upcoming events yet.</p></section>') +
      '<p class="catatan-main">Shift dates moves every event from a chosen date, and the Core Group and Grand Launch milestones after it. Milestone dates can also be changed in <a class="tautan" href="#tim-atur">Settings</a>.</p>';
    var segar = function () { subKalender(w); };
    w.querySelector('#a-baru').onclick = function () { lembarTambahAcara(segar); };
    w.querySelector('#a-geser').onclick = function () { lembarGeserAcara(segar); };
    w.querySelectorAll('[data-acara]').forEach(function (b) { b.onclick = function () { lembarAcara(acara.filter(function (e) { return e.id_event === b.dataset.acara; })[0], segar); }; });
    w.querySelectorAll('[data-sisip]').forEach(function (b) { b.onclick = function () { lembarSisipMinggu(b.dataset.sisip, acara, segar); }; });
  }

  /* Sisipkan satu minggu: semua acara mulai tanggal ini (dan tonggak sesudahnya) mundur 7 hari, lalu acara baru dibuat di tanggal yang kosong.
     Jam, format, dan tempat diambil dari acara sejenis di tanggal itu, atau BOD 07:30 sampai 09:30 lewat Zoom. */
  function lembarSisipMinggu(tanggal, acara, segarkan) {
    var diTanggal = acara.filter(function (e) { return e.tanggal === tanggal; });
    function contoh(jenis) { return diTanggal.filter(function (e) { return e.jenis === jenis; })[0] || acara.filter(function (e) { return e.jenis === jenis; })[0] || null; }
    var awal = contoh('BOD') || { jam_mulai: '07:30', jam_selesai: '09:30', mode: 'Online', lokasi: 'Zoom' };
    bukaLembar('<h2>Insert a week on ' + esc(tglHari(tanggal)) + '</h2>' +
      '<p class="kecil" style="margin:4px 0 12px">Every event from ' + esc(tglPendek(tanggal)) + ' onward moves one week later' + (diTanggal.length ? ' (' + diTanggal.length + ' on this day)' : '') + ', together with the Core Group and Grand Launch dates after it. The new event takes this date.</p>' +
      '<form id="f-sisip"><label class="isian"><span>New event</span><select name="jenis"><option>BOD</option><option>Lunch Networking</option><option value="Other">Other (name it)</option></select></label>' +
      '<label class="isian" id="s-nama" hidden><span>Event name</span><input name="nama_acara" maxlength="80" placeholder="Core Group Training 4"></label>' +
      '<div class="dua-kolom"><label class="isian"><span>Start</span><input name="jam_mulai" type="time" required value="' + esc(awal.jam_mulai) + '"></label>' +
      '<label class="isian"><span>End</span><input name="jam_selesai" type="time" value="' + esc(awal.jam_selesai || '') + '"></label></div>' +
      '<label class="isian"><span>Format</span><select name="mode"><option' + (awal.mode !== 'Online' ? ' selected' : '') + '>Onsite</option><option' + (awal.mode === 'Online' ? ' selected' : '') + '>Online</option></select></label>' +
      '<label class="isian"><span>Location or link</span><input name="lokasi" maxlength="120" value="' + esc(awal.lokasi || '') + '"></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Insert the week</button></form>',
      function (el) {
        var f = el.querySelector('#f-sisip');
        f.jenis.onchange = function () {
          var j = f.jenis.value, c = j === 'Other' ? null : contoh(j);
          el.querySelector('#s-nama').hidden = j !== 'Other';
          f.nama_acara.required = j === 'Other';
          if (c) { f.jam_mulai.value = c.jam_mulai; f.jam_selesai.value = c.jam_selesai || ''; f.mode.value = c.mode === 'Online' ? 'Online' : 'Onsite'; f.lokasi.value = c.lokasi || ''; }
        };
        f.onsubmit = async function (ev) {
          ev.preventDefault();
          var sl = el.querySelector('#salah');
          if (!confirm('Move every event from ' + tglPendek(tanggal) + ' one week later, and add the new event on ' + tglPendek(tanggal) + '?')) return;
          var g = await api('geserAcara', { dari: tanggal, hari: 7 });
          if (!g.ok) { sl.textContent = g.pesan; sl.hidden = false; return; }
          var t = await api('tambahAcara', { jenis: f.jenis.value, nama_acara: f.nama_acara.value, tanggal: tanggal, jam_mulai: f.jam_mulai.value, jam_selesai: f.jam_selesai.value, mode: f.mode.value, lokasi: f.lokasi.value, ulang: 1 });
          var m = await api('masuk'); if (m.ok) S.atur = m.pengaturan;
          if (!t.ok) { tutupLembar(); toast('The events moved one week, but the new event was not added: ' + t.pesan + ' Use Add event for ' + tglPendek(tanggal) + '.'); segarkan(); return; }
          tutupLembar(); toast('Week inserted. ' + g.digeser + ' events moved one week later.'); segarkan();
        };
      });
  }

  /* More: dikelompokkan. Chapter (orang dan pengumuman), Review (Insights), Admin (khusus LDC). */
  function subLainnya(w) {
    var grup = [
      ['Chapter', [
        isLDC() ? ['orang', 'People', 'Everyone since the start, access codes, teams, add launch team or a member'] : ['kontak', 'People', 'Name, classification and phone of members and prospects'],
        ['info', 'Announcements', 'Shown on everyone\'s Home']
      ]],
      ['Review', [
        ['wawasan', 'Insights', isLDC() ? 'Summary, regroup, round history' : 'Regroup and round history']
      ]]
    ];
    if (isLDC()) grup.push(['Admin', [['kalender', 'Launch calendar', 'All events and milestones: add, edit, shift dates'], ['atur', 'Settings', 'Phase, dates, Zoom, targets, teams, driver rules'], ['data', 'Sheet data', 'Read-only view of the sheet tabs']]]);
    w.innerHTML = grup.map(function (g) {
      return '<div class="judul-bagian"><h2>' + g[0] + '</h2></div><section class="kartu"><ul class="daftar">' + g[1].map(function (x) {
        return '<li><a class="ketuk" href="#tim-' + x[0] + '" style="flex:1;min-width:0;display:block"><div class="utama"><b>' + x[1] + '</b><span>' + x[2] + '</span></div></a></li>';
      }).join('') + '</ul></section>';
    }).join('') +
    '<p class="catatan-main">Event details and invitation texts are in <a class="tautan" href="#minggu-next">Event</a>. All message scripts are in <a class="tautan" href="#skrip">Scripts</a>.</p>';
  }
  /* ---------- Insights: Summary (LDC), Regroup, Rounds dalam satu tempat ---------- */
  var tabWawasan = 'regroup';
  function subWawasan(w) {
    var tabs = (isLDC() ? [['ringkas', 'Summary']] : []).concat([['regroup', 'Regroup'], ['riwayat', 'Rounds']]);
    if (!tabs.some(function (t) { return t[0] === tabWawasan; })) tabWawasan = tabs[0][0];
    w.innerHTML = '<div class="tab" role="tablist" style="margin-top:0">' + tabs.map(function (t) {
      return '<button role="tab" data-w="' + t[0] + '" aria-selected="' + (t[0] === tabWawasan) + '">' + t[1] + '</button>';
    }).join('') + '</div><div id="isi-wawasan"><div class="muat"></div></div>';
    w.querySelectorAll('[data-w]').forEach(function (t) { t.onclick = function () { tabWawasan = t.dataset.w; subWawasan(w); }; });
    ({ ringkas: subRingkas, regroup: subRegroup, riwayat: subRiwayat })[tabWawasan](w.querySelector('#isi-wawasan'));
  }

  /* ---------- Contacts: nama, klasifikasi, nomor (hanya LT dan LDC) ---------- */
  async function subKontak(w) {
    w.innerHTML = '<div class="muat"></div>';
    var r = await api('kontak');
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    function baris(o) {
      var no = o.whatsapp;
      return '<li data-nama="' + esc((o.nama + ' ' + o.bidang).toLowerCase()) + '"><div class="utama"><b>' + esc(o.nama) + '</b><span>' + esc(o.bidang || 'Undecided classification') + (o.jenis === 'Prospect' ? ' · ' + esc(lblTahap(o.tahap)) : '') + '</span>' +
        '<span>' + nomorWa(no) + '</span></div>' +
        (no ? '<a class="tombol kecil kedua" href="' + esc(waLink(no)) + '" target="_blank" rel="noopener">WhatsApp</a>' : '') + '</li>';
    }
    function bagian(judul, daftar, kosong) {
      return '<div class="judul-bagian"><h2>' + judul + '</h2><span class="kecil">' + daftar.length + '</span></div><section class="kartu">' +
        (daftar.length ? '<ul class="daftar">' + daftar.map(baris).join('') + '</ul>' : '<p class="kosong-isi">' + kosong + '</p>') + '</section>';
    }
    w.innerHTML = '<label class="isian"><span>Search by name or classification</span><input id="cari-kontak" autocomplete="off"></label>' +
      bagian('Members', r.anggota, 'No members yet.') + bagian('Prospects', r.calon, 'No active prospects.') +
      '<p class="catatan-main">Visible to the launch team only. Please use these numbers only for chapter business.</p>';
    var cari = w.querySelector('#cari-kontak');
    cari.oninput = function () {
      var q = cari.value.trim().toLowerCase();
      w.querySelectorAll('li[data-nama]').forEach(function (li) { li.hidden = q && li.dataset.nama.indexOf(q) < 0; });
    };
  }

  /* ---------- Tim (LDC): mulai, seimbangkan, tukar anggota ---------- */
  function kartuKelolaTim(t) {
    if (!t || !t.ok) return '';
    var ukuran = t.tim.map(function (x) { return x.anggota.length; });
    var ket = t.aktif ? t.tim.length + ' teams: ' + ukuran.join(', ') + ' members' + (t.belum.length ? '. ' + t.belum.length + ' without a team' : '') : (t.jumlah_anggota ? t.jumlah_anggota + ' members can be split into teams' : 'Teams start once there are members');
    return '<section class="kartu" style="margin-bottom:10px"><div class="langkah-atas"><span class="chip merah">Teams</span></div><p class="kecil">' + esc(ket) + '</p>' +
      '<div class="baris-tombol"><button class="tombol kecil' + (t.aktif ? ' kedua' : '') + '" id="b-tim" type="button">' + (t.aktif ? 'Manage teams' : 'Set up teams') + '</button></div></section>';
  }
  async function lembarTim(segarkan) {
    bukaLembar('<div class="muat"></div>');
    var t = await api('timDaftar');
    if (!t.ok) { $lembarIsi.innerHTML = '<p class="kosong-isi">' + esc(t.pesan) + '</p>'; return; }
    var banyak = t.tim.length;
    var depan = Math.max(3, Math.ceil(t.jumlah_anggota / t.tim_maks));
    function opsi(pilih) {
      var o = '';
      for (var i = 1; i <= banyak + 1; i++) o += '<option value="' + i + '"' + (i === pilih ? ' selected' : '') + '>Team ' + i + (i > banyak ? ' (new)' : '') + '</option>';
      return o;
    }
    function barisAnggota(a, tim) {
      return '<li><div class="utama"><b>' + esc(a.nama) + '</b><span>' + esc(a.bidang || '') + '</span></div><select class="pilih-tim" data-id="' + esc(a.id_orang) + '" aria-label="Team for ' + esc(a.nama) + '">' + opsi(tim) + '</select></li>';
    }
    var html = '<h2>Teams</h2>';
    if (!t.aktif) {
      html += '<p class="kecil" style="margin:4px 0 12px">' + (t.jumlah_anggota
        ? 'Splits the ' + t.jumlah_anggota + ' members who have joined into ' + depan + ' teams of equal size, in joining order. New members join the smallest team. A new team opens when every team has ' + t.tim_maks + ' members.'
        : 'No member has joined yet. Teams are formed from members, not from the launch team.') + '</p>' +
        (t.jumlah_anggota ? '<button class="tombol" id="t-mulai" type="button">Split into ' + depan + ' teams</button>' : '');
    } else {
      html += '<p class="kecil" style="margin:4px 0 12px">Teams started ' + esc(tglPendek(t.mulai)) + '. New members join the smallest team automatically. Move someone with the menu next to the name.</p>' +
        t.tim.map(function (x) {
          return '<div class="judul-bagian"><h2>' + esc(x.nama) + '</h2><span class="kecil">' + x.anggota.length + ' members</span></div><section class="kartu">' +
            (x.anggota.length ? '<ul class="daftar">' + x.anggota.map(function (a) { return barisAnggota(a, x.tim); }).join('') + '</ul>' : '<p class="kosong-isi">Empty.</p>') + '</section>';
        }).join('') +
        (t.belum.length ? '<div class="judul-bagian"><h2>No team yet</h2></div><section class="kartu"><ul class="daftar">' + t.belum.map(function (a) { return barisAnggota(a, 0); }).join('') + '</ul></section>' : '') +
        '<div class="baris-tombol" style="margin-top:14px"><button class="tombol kedua" id="t-ulang" type="button">Rebalance everyone</button></div><p class="catatan-main">Rebalancing resets all swaps and splits members evenly again.</p>';
    }
    $lembarIsi.innerHTML = html + '<button class="tombol kedua" data-tutup type="button" style="margin-top:12px">Close</button>';
    async function atur(data, pesan) {
      var h = await api('timAtur', data);
      if (!h.ok) return toast(h.pesan);
      toast(pesan);
      lembarTim(segarkan);
      if (segarkan) segarkan();
    }
    var mulai = $lembarIsi.querySelector('#t-mulai');
    if (mulai) mulai.onclick = function () { atur({ tindakan: 'seimbangkan' }, 'Teams are set.'); };
    var ulang = $lembarIsi.querySelector('#t-ulang');
    if (ulang) ulang.onclick = function () { if (confirm('Rebalance all teams? Every swap you made is reset.')) atur({ tindakan: 'seimbangkan' }, 'Teams rebalanced.'); };
    $lembarIsi.querySelectorAll('.pilih-tim').forEach(function (sl) {
      sl.onchange = function () { atur({ tindakan: 'pindah', id_orang: sl.dataset.id, tim: sl.value }, 'Moved.'); };
    });
  }

  /* ---------- People, Settings, Data (hanya LDC) ---------- */
  function urlApp() { return location.href.split('#')[0].split('?')[0]; }
  function pesanKode(nama, kode) {
    return 'Halo ' + nama + ', ini kode akses BNI Optima Anda: ' + kode + '\n\nBuka ' + urlApp() + ' lalu masukkan kode itu di kotak masuk. Setelah itu app mengingat Anda di perangkat ini.\n\nKode ini pribadi, mohon tidak dibagikan.\n\nSalam,\nCoach Dedy';
  }
  function kartuKode(nama, wa, akses, catatan) {
    return '<section class="kartu kode-kartu"><p class="kecil">Access code' + (akses.aktif ? '' : ' (not active yet)') + '</p><p class="kode-besar">' + esc(akses.kode) + '</p>' +
      (catatan ? '<p class="kecil">' + esc(catatan) + '</p>' : '') +
      '<div class="baris-tombol">' + (wa ? '<a class="tombol" target="_blank" rel="noopener" href="' + esc(waLink(wa, pesanKode(nama, akses.kode))) + '">Send code on WhatsApp</a>' : '') +
      '<button class="tombol kedua" type="button" data-salin-kode="' + esc(akses.kode) + '">Copy code</button></div></section>';
  }
  function pasangSalinKode(el) {
    el.querySelectorAll('[data-salin-kode]').forEach(function (b) {
      b.onclick = function () { salinTeks(b.dataset.salinKode); toast('Code copied.'); };
    });
  }
  /* Edit seat (LDC): nama klasifikasi, nama kotak, baris. Tombolnya hanya ada di dalam lembar seat, bukan di papan. */
  async function lembarEditKursi(x, segarkan) {
    if (!S.cache.kursi) { var kr = await api('kursi'); if (kr.ok) S.cache.kursi = kr.baris; }
    var baris = (S.cache.kursi || []).filter(function (b) { return b.nomor <= 9; });
    var asal = baris.filter(function (b) { return b.kursi.some(function (z) { return z.id_kursi === x.id_kursi; }); })[0];
    var kosong = x.status === 'kosong';
    bukaLembar('<h2>Edit seat</h2><p class="kecil" style="margin:4px 0 12px">The name changes everywhere right away. Members and prospects keep their seat.</p>' +
      '<form id="f-eks"><label class="isian"><span>Classification</span><input name="bidang" maxlength="60" required value="' + esc(x.bidang) + '"></label>' +
      '<label class="isian"><span>Name on the seat tile (up to 16 characters)</span><input name="singkat" maxlength="16" value="' + esc(x.singkat) + '"></label>' +
      '<label class="isian"><span>Contact sphere (row)</span><select name="baris">' + (asal ? '' : '<option value="10" selected>Not placed yet (New classifications)</option>') + baris.map(function (b) { return '<option value="' + b.nomor + '"' + (asal && asal.nomor === b.nomor ? ' selected' : '') + '>' + b.nomor + '. ' + esc(b.sphere) + '</option>'; }).join('') + '</select></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Save</button></form>' +
      (kosong ? '<p class="edit-seat"><button type="button" id="b-hapus-seat">Remove this seat</button></p>' : ''),
      function (el) {
        el.querySelector('#f-eks').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target, s = el.querySelector('#salah');
          var h = await api('ubahKursi', { id_kursi: x.id_kursi, bidang: f.bidang.value, singkat: f.singkat.value, baris: f.baris.value });
          if (!h.ok) { s.textContent = h.pesan; s.hidden = false; return; }
          S.cache.kursi = null; tutupLembar(); toast('Seat saved.'); if (segarkan) segarkan();
        };
        var bh = el.querySelector('#b-hapus-seat');
        if (bh) bh.onclick = async function () {
          if (!confirm('Remove the ' + x.bidang + ' seat from the board? Only an empty seat without prospects can be removed.')) return;
          var h = await api('ubahKursi', { id_kursi: x.id_kursi, matikan: true });
          if (!h.ok) { var s = el.querySelector('#salah'); s.textContent = h.pesan; s.hidden = false; return; }
          S.cache.kursi = null; tutupLembar(); toast('Seat removed.'); if (segarkan) segarkan();
        };
      });
  }

  /* Tombol + seat di halaman Seats: untuk member atau calon aktif. Orangnya pindah ke seat baru. */
  async function lembarTambahKursi(baris, segarkan) {
    bukaLembar('<div class="muat"></div>');
    if (!S.cache.kursi) { var kr = await api('kursi'); if (kr.ok) S.cache.kursi = kr.baris; }
    var r = await api('anggota');
    if (!r.ok) { bukaLembar('<p class="kosong-isi">' + esc(r.pesan) + '</p>'); return; }
    var opsi = '<option value="">Choose a member or prospect</option>' +
      ((r.anggota || []).length ? '<optgroup label="Members">' + r.anggota.map(function (a) { return '<option value="' + esc(a.id_orang) + '">' + esc(a.nama) + '</option>'; }).join('') + '</optgroup>' : '') +
      ((r.calon || []).length ? '<optgroup label="Prospects">' + r.calon.map(function (a) { return '<option value="' + esc(a.id_orang) + '">' + esc(a.nama) + (a.bisnis ? ' (' + esc(a.bisnis) + ')' : '') + '</option>'; }).join('') + '</optgroup>' : '');
    bukaLembar(
      '<h2>Add a seat</h2><p class="kecil" style="margin:4px 0 12px">For a member or a prospect whose business is not on the list. The person moves to the new seat, and the old seat becomes empty again.</p>' +
      '<form id="f-kb"><label class="isian"><span>Member or prospect</span><select name="id_orang" required>' + opsi + '</select></label>' +
      isianKursiBaru({ tampil: true, baris: baris }).replace(' maxlength="60"', ' maxlength="60" required') +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Add seat</button></form>',
      function (el) {
        el.querySelector('#f-kb').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target;
          var h = await api('tambahKursi', { id_orang: f.id_orang.value, kursi_baru: bacaKursiBaru(f) });
          if (!h.ok) { var s = el.querySelector('#salah'); s.textContent = h.pesan; s.hidden = false; return; }
          S.cache.kursi = null; tutupLembar(); toast('Seat added: ' + h.kursi, true); segarkan();
        };
      });
  }

  var JENIS_ORANG = { LDC: 'LDC', LT: 'Launch team', Member: 'Member', Prospect: 'Prospect', Closed: 'Closed' };
  var saringOrang = 'all', cariOrang = '';


  function kodeAcak() {
    var h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = '';
    var a = new Uint32Array(8);
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < 8; i++) r += h.charAt(a[i] % h.length);
    return r;
  }
  function lembarGantiKode() {
    var saran = kodeAcak();
    bukaLembar(
      '<h2>Change my code</h2><p class="kecil" style="margin:4px 0 12px">The new code works right away on every device. Devices that are already logged in stay logged in until the next login.</p>' +
      '<form id="f-ganti"><label class="isian"><span>Current code</span><input name="lama" autocomplete="off" autocapitalize="characters" maxlength="8" required></label>' +
      '<label class="isian"><span>New code (6 to 8 letters or digits)</span><input name="baru" class="kode" autocomplete="off" autocapitalize="characters" maxlength="8" required></label>' +
      '<p class="kecil" style="margin:-6px 0 12px">8 characters is safest. <button type="button" class="tombol kecil kedua" id="g-saran">Suggest one</button></p>' +
      '<label class="isian"><span>Repeat new code</span><input name="ulang" autocomplete="off" autocapitalize="characters" maxlength="8" required></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Save new code</button></form>',
      function (el) {
        el.querySelector('#g-saran').onclick = function () { var f = el.querySelector('#f-ganti'); f.baru.value = saran; f.ulang.value = saran; toast('Suggested code filled in. Write it down before saving.'); saran = kodeAcak(); };
        el.querySelector('#f-ganti').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target, s = el.querySelector('#salah');
          var baru = f.baru.value.trim().toUpperCase();
          if (baru !== f.ulang.value.trim().toUpperCase()) { s.textContent = 'The two new codes do not match.'; s.hidden = false; return; }
          var r = await api('gantiKodeSaya', { kode_lama: f.lama.value.trim(), kode_baru: baru });
          if (!r.ok) { s.textContent = r.pesan; s.hidden = false; return; }
          Api.setKode(baru); S.kode = baru; simpan('optima_kode', baru); bersihkanLokal();
          tutupLembar(); toast('Your code was changed.');
        };
      });
  }
  function lembarUlangSemua(segarkan) {
    bukaLembar(
      '<h2>Reset all codes</h2><p class="kecil" style="margin:4px 0 12px">Every launch team and member code is replaced with a new one. All old codes stop working at once. Your own code stays. Use this only if codes were leaked or many people lost theirs. For one person, use New code on their profile.</p>' +
      '<form id="f-reset"><label class="isian"><span>Type RESET to confirm</span><input name="k" autocomplete="off" autocapitalize="characters" required></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Reset all codes</button></form>',
      function (el) {
        el.querySelector('#f-reset').onsubmit = async function (e) {
          e.preventDefault();
          var s = el.querySelector('#salah');
          var r = await api('ulangSemuaKode', { konfirmasi: e.target.k.value });
          if (!r.ok) { s.textContent = r.pesan; s.hidden = false; return; }
          segarkan();
          bukaLembar('<h2>' + r.daftar.length + ' new codes</h2><p class="kecil" style="margin:4px 0 12px">Send each person their new code. This list is not saved here, but each code also shows on the person\'s profile in People.</p>' +
            '<section class="kartu"><ul class="daftar">' + r.daftar.map(function (d) {
              return '<li><div class="utama"><b>' + esc(d.nama) + '</b><span>' + esc(PERAN_LABEL[d.peran] || d.peran) + (d.aktif ? '' : ' · code off until ESM') + ' · <span class="kode-kecil">' + esc(d.kode) + '</span></span></div>' +
                (d.whatsapp ? '<a class="tombol kecil" target="_blank" rel="noopener" href="' + esc(waLink(d.whatsapp, pesanKode(d.nama_depan || d.nama, d.kode))) + '">Send</a>' : '<span class="kecil">no number</span>') + '</li>';
            }).join('') + '</ul></section><div class="baris-tombol"><button class="tombol kedua" id="t-tutup">Done</button></div>',
            function (el2) { el2.querySelector('#t-tutup').onclick = tutupLembar; });
        };
      });
  }

  async function subOrang(w) {
    w.innerHTML = '<div class="muat"></div>';
    var dua = await Promise.all([api('orangSemua'), api('timDaftar')]);
    var r = dua[0], tmk = dua[1];
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    var orang = r.orang;
    var saring = [['all', 'All'], ['Member', 'Members'], ['Prospect', 'Prospects'], ['team', 'Launch team'], ['Closed', 'Closed']];
    var tanpaKode = orang.filter(function (o) { return o.jenis === 'Member' && o.kode !== 'aktif'; }).length;
    function cocok(o) {
      if (saringOrang === 'team' ? (o.jenis !== 'LT' && o.jenis !== 'LDC') : (saringOrang !== 'all' && o.jenis !== saringOrang)) return false;
      var q = cariOrang.trim().toLowerCase();
      return !q || (o.nama + ' ' + o.bidang + ' ' + o.whatsapp).toLowerCase().indexOf(q) >= 0;
    }
    function barisOrang(o) {
      var lencanaKode = o.kode === 'aktif' ? '' : (o.kode === 'belum' ? '<span class="chip">no code</span> ' : (o.kode === 'nonaktif' ? '<span class="chip">code off</span> ' : ''));
      var sub = (o.jenis === 'Prospect' || o.jenis === 'Closed') ? lblTahap(o.tahap) + (o.bidang ? ' · ' + o.bidang : '') : (o.bidang || JENIS_ORANG[o.jenis]);
      return '<li class="ketuk" data-o="' + esc(o.id_orang) + '"><div class="utama"><b>' + esc(o.nama) + '</b><span>' + esc(sub) + '</span></div>' + lencanaKode + '<span class="chip' + (o.jenis === 'Member' ? ' merah' : '') + '">' + esc(JENIS_ORANG[o.jenis] || o.jenis) + '</span></li>';
    }
    function gambar() {
      var tampil = orang.filter(cocok).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
      w.querySelector('#daftar-orang').innerHTML = tampil.length ? '<ul class="daftar">' + tampil.map(barisOrang).join('') + '</ul>' : '<p class="kosong-isi">No one matches.</p>';
      w.querySelectorAll('[data-o]').forEach(function (li) { li.onclick = function () { lembarOrang(li.dataset.o, function () { subOrang(w); }); }; });
      w.querySelector('#jml-orang').textContent = tampil.length;
    }
    w.innerHTML = '<div class="judul-bagian"><h2>People</h2><span class="kecil"><b id="jml-orang"></b> of ' + orang.length + '</span><button class="tombol kecil" id="o-baru">Add</button></div>' +
      (r.setelah_esm && tanpaKode ? '<section class="kartu sorotan"><h3>' + tanpaKode + ' member' + (tanpaKode > 1 ? 's' : '') + ' cannot log in yet</h3><p class="kecil">Turn on every member code, then send the codes from each profile.</p><div class="baris-tombol"><button class="tombol" id="o-aktif">Turn on member codes</button></div></section>'
        : (!r.setelah_esm && tanpaKode ? '<p class="catatan-main">Member codes stay off until ESM is done. After the phase changes in Settings, turn them on here.</p>' : '')) +
      kartuKelolaTim(tmk) +
      '<div class="pilihan" style="margin-bottom:10px">' + saring.map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (f[0] === saringOrang) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<input class="cari" id="cari-orang" placeholder="Search name, classification or number" type="search" value="' + esc(cariOrang) + '">' +
      '<section class="kartu" id="daftar-orang"></section>' +
      '<p class="catatan-main">Everyone ever recorded, from before ESM on. Nothing here is deleted when a round ends.</p>' +
      '<div class="judul-bagian"><h2>My access</h2></div><section class="kartu"><div class="baris-tombol" style="margin:0"><button class="tombol kedua" id="o-ganti">Change my code</button><button class="tombol kedua" id="o-reset">Reset all codes</button></div>' +
      '<p class="kecil" style="margin-top:10px">Someone forgot their code? Open their profile and tap New code, then send it on WhatsApp.</p></section>';
    gambar();
    w.querySelectorAll('[data-f]').forEach(function (b) {
      b.onclick = function () { saringOrang = b.dataset.f; w.querySelectorAll('[data-f]').forEach(function (z) { z.setAttribute('aria-pressed', z === b); }); gambar(); };
    });
    w.querySelector('#cari-orang').oninput = function (e) { cariOrang = e.target.value; gambar(); };
    w.querySelector('#o-baru').onclick = function () { lembarTambahOrang(function () { subOrang(w); }); };
    var bt = w.querySelector('#b-tim');
    if (bt) bt.onclick = function () { lembarTim(function () { subOrang(w); }); };
    w.querySelector('#o-ganti').onclick = lembarGantiKode;
    w.querySelector('#o-reset').onclick = function () { lembarUlangSemua(function () { subOrang(w); }); };
    var ba = w.querySelector('#o-aktif');
    if (ba) ba.onclick = async function () {
      ba.disabled = true;
      var h = await api('aktifkanKodeAnggota');
      if (!h.ok) { ba.disabled = false; return toast(h.pesan); }
      toast(h.jumlah + ' member code' + (h.jumlah === 1 ? '' : 's') + ' turned on.'); subOrang(w);
    };
  }

  async function lembarOrang(id, segarkan) {
    bukaLembar('<div class="muat"></div>');
    var d = await api('orangDetail', { id_orang: id });
    if (!d.ok) { bukaLembar('<p class="kosong-isi">' + esc(d.pesan) + '</p>'); return; }
    var o = d.orang, a = d.akses, saya = o.id_orang === S.profil.id_orang;
    if (!S.cache.kursi) { var kr = await api('kursi'); if (kr.ok) S.cache.kursi = kr.baris; }
    var anggotaR = o.jenis === 'Member' ? await api('anggota') : { anggota: [] };
    function baris(k, v) { return v ? '<li><div class="utama"><b>' + esc(k) + '</b><span>' + esc(v) + '</span></div></li>' : ''; }
    function barisHtml(k, h) { return '<li><div class="utama"><b>' + esc(k) + '</b><span>' + h + '</span></div></li>'; }
    function jejak(judul, daftar, f) {
      return daftar.length ? '<div class="judul-bagian"><h2>' + judul + '</h2><span class="kecil">' + daftar.length + '</span></div><section class="kartu"><ul class="daftar">' + daftar.map(f).join('') + '</ul></section>' : '';
    }
    var kursiOpsi = '';
    (S.cache.kursi || []).forEach(function (b) { b.kursi.forEach(function (x) { if (x.status !== 'terisi' || x.id_kursi === o.id_kursi) kursiOpsi += '<option value="' + esc(x.id_kursi) + '"' + (x.id_kursi === o.id_kursi ? ' selected' : '') + '>' + esc(x.bidang) + '</option>'; }); });
    var akun = '';
    if (d.bisa_akses && !saya) {
      akun = a.ada
        ? kartuKode(o.nama_depan, o.whatsapp, a, a.aktif ? (a.terakhir_masuk ? 'Last login ' + lalu(a.terakhir_masuk) + '.' : 'Not used yet.') : 'Login stays blocked until the code is turned on.') +
          '<div class="baris-tombol"><button class="tombol kecil kedua" data-akses="' + (a.aktif ? 'matikan' : 'hidupkan') + '">' + (a.aktif ? 'Turn off' : 'Turn on') + '</button><button class="tombol kecil kedua" data-akses="ulang">New code</button></div>'
        : '<section class="kartu"><p class="kecil">No access code yet.</p><div class="baris-tombol"><button class="tombol kecil" data-akses="buat">Create code</button></div></section>';
    }
    bukaLembar(
      '<div class="tajuk"><span class="lambang" style="width:52px;height:52px;font-size:20px">' + inisial(o.nama) + '</span><div><p class="kecil">' + esc(JENIS_ORANG[o.jenis] || o.jenis) + (o.jenis === 'Prospect' ? ' · ' + esc(lblTahap(o.tahap)) : '') + '</p><h2>' + esc(o.nama) + '</h2>' + (o.bidang || o.bisnis ? '<p class="kecil">' + esc(o.bidang || o.bisnis) + '</p>' : '') + '</div></div>' +
      (o.whatsapp ? '<a class="tombol kedua" target="_blank" rel="noopener" href="' + esc(waLink(o.whatsapp)) + '" style="margin-bottom:14px">Chat on WhatsApp</a>' : '') +
      '<section class="kartu"><ul class="daftar">' + barisHtml('WhatsApp', nomorWa(o.whatsapp)) + baris('Source', o.sumber) + baris('Added', o.masuk ? tglPendek(o.masuk) : '') +
        (o.jenis === 'Member' ? baris('Sponsor', o.sponsor) + baris('Joined', (o.bergabung ? tglPendek(o.bergabung) : '') + (o.jenis_anggota ? ' · ' + o.jenis_anggota : '')) : '') +
        baris('Registered by', o.diajukan) + baris('Handled by', o.pic) + baris('Coffee session', o.jadwal_cs ? tglPendek(o.jadwal_cs) : '') + baris('Notes', o.catatan) + baris('Why not continued', o.alasan) + '</ul></section>' +
      akun +
      (d.kehadiran ? '<section class="kartu"><p class="kecil">BOD attendance since joining: <b>' + d.kehadiran.bod + ' of ' + d.kehadiran.total_bod + '</b>' + (d.kehadiran.total_lunch ? ' · Lunch Networking: <b>' + d.kehadiran.lunch + ' of ' + d.kehadiran.total_lunch + '</b>' : '') + '</p>' +
        (d.kehadiran.absen.length ? '<p class="kecil" style="margin-top:6px">Missed BOD: ' + d.kehadiran.absen.map(function (t) { return esc(tglPendek(t)); }).join(', ') + '</p>' : '') + '</section>' : '') +
      (d.mengundang.jumlah ? '<section class="kartu"><p class="kecil">Invited <b>' + d.mengundang.jumlah + '</b> guest' + (d.mengundang.jumlah > 1 ? 's' : '') + ', <b>' + d.mengundang.tamu_hadir + '</b> attended.</p></section>' : '') +
      jejak('Invited to', d.diundang_ke, function (u) { return '<li><div class="utama"><b>' + esc(u.acara) + '</b><span>' + esc(lblStatus(u.status)) + ' · by ' + esc(u.oleh) + '</span></div></li>'; }) +
      jejak('Attended', d.hadir, function (h) { return '<li><div class="utama"><b>' + esc(h.acara) + '</b><span>' + esc(PERAN_LABEL[h.peran] || h.peran) + '</span></div></li>'; }) +
      jejak('Interviews', d.wawancara, function (x) { return '<li><div class="utama"><b>' + esc(tglPendek(x.tanggal)) + (x.kanal ? ' · ' + esc(x.kanal) : '') + '</b><span>' + esc(x.hasil || 'No result noted') + (x.pic ? ' · with ' + esc(x.pic) : '') + '</span></div></li>'; }) +
      '<div class="judul-bagian"><h2>Edit</h2></div>' +
      '<form id="f-edit"><label class="isian"><span>Name</span><input name="nama" value="' + esc(o.nama.replace(/ \(LDC\)$/, '')) + '" required></label>' +
      '<label class="isian"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" value="' + esc(o.whatsapp) + '"></label>' +
      '<label class="isian"><span>Business</span><input name="bisnis" value="' + esc(o.bisnis) + '"></label>' +
      (o.jenis === 'Member' ? '<label class="isian"><span>Classification seat</span><select name="id_kursi" data-pilih-seat>' + kursiOpsi + '<option value="__baru">+ New classification (not on the list)</option></select></label>' + isianKursiBaru({}) + pilihSponsor(anggotaR, o.id_sponsor, { kecuali: o.id_orang }) : '') +
      '<label class="isian"><span>Notes</span><textarea name="catatan">' + esc(o.catatan) + '</textarea></label>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Save changes</button></form>' +
      (o.jenis === 'Prospect' || o.jenis === 'Closed' ? '<div class="baris-tombol"><button class="tombol kedua" id="o-tahap">Update stage or make a member</button></div>' : ''),
      function (el) {
        pasangSalinKode(el);
        pasangKursiBaru(el);
        el.querySelectorAll('[data-akses]').forEach(function (b) {
          b.onclick = async function () {
            if (b.dataset.akses === 'ulang' && !confirm('Make a new code? The old code stops working right away.')) return;
            b.disabled = true;
            var h = await api('aturAkses', { id_orang: o.id_orang, tindakan: b.dataset.akses });
            if (!h.ok) { b.disabled = false; return toast(h.pesan); }
            toast('Done.'); segarkan(); lembarOrang(id, segarkan);
          };
        });
        el.querySelector('#f-edit').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target;
          var data = { id_orang: o.id_orang, nama: f.nama.value, whatsapp: f.whatsapp.value, bisnis: f.bisnis.value, catatan: f.catatan.value };
          if (f.id_kursi) {
            Object.assign(data, dataSeat(f, 'id_kursi'));
            data.id_sponsor = ambilSponsor(f);
            if (!data.id_sponsor) { var s2 = el.querySelector('#salah'); s2.textContent = 'Choose the sponsor, or type a name.'; s2.hidden = false; return; }
          }
          var h = await api('ubahOrang', data);
          if (!h.ok) { var s = el.querySelector('#salah'); s.textContent = h.pesan; s.hidden = false; return; }
          S.cache.kursi = null; toast('Saved.'); segarkan(); lembarOrang(id, segarkan);
        };
        var bt = el.querySelector('#o-tahap');
        if (bt) bt.onclick = function () {
          lembarCalon({ id_orang: o.id_orang, nama: o.nama, bidang: o.bidang || 'Undecided classification', bisnis: o.bisnis, whatsapp: o.whatsapp, tahap: o.tahap, jadwal_cs: o.jadwal_cs, id_kursi: o.id_kursi }, function () { S.cache.kursi = null; segarkan(); });
        };
      });
  }

  async function lembarTambahOrang(segarkan) {
    bukaLembar('<div class="muat"></div>');
    var h = await Promise.all([api('anggota'), S.cache.kursi ? { ok: true, baris: S.cache.kursi } : api('kursi')]);
    if (h[1].ok) S.cache.kursi = h[1].baris;
    var jenis = 'Anggota';
    bukaLembar(
      '<h2>Add a person</h2><p class="kecil" style="margin:4px 0 12px">For people who did not come through an interview: new launch team members, or a member joining from outside the chapter.</p>' +
      '<div class="pilihan" style="margin-bottom:14px"><button type="button" data-j="Anggota" aria-pressed="true">Member</button><button type="button" data-j="LT" aria-pressed="false">Launch team</button></div>' +
      '<form id="f-tambah"><label class="isian"><span>Full name</span><input name="nama" required></label><label class="isian"><span>WhatsApp</span><input name="whatsapp" inputmode="tel" required placeholder="0812..."></label>' +
      '<label class="isian"><span>Business</span><input name="bisnis"></label>' +
      '<div id="bag-member">' + pilihKursiAnggota('id_kursi', '', '') + pilihSponsor(h[0], 'BNI') +
      '<p class="kecil" style="margin:-4px 0 14px">A member from outside the chapter has no inviter here. Keep BNI Indonesia unless someone brought them in: pick a member, the LDC or a launch team member, or type a name.</p></div>' +
      '<p class="pesan-salah" id="salah" hidden></p><button class="tombol" type="submit">Add and create code</button></form>',
      function (el) {
        pasangKursiBaru(el); pasangSponsor(el);
        el.querySelectorAll('[data-j]').forEach(function (b) {
          b.onclick = function () {
            jenis = b.dataset.j;
            el.querySelectorAll('[data-j]').forEach(function (z) { z.setAttribute('aria-pressed', z === b); });
            el.querySelector('#bag-member').hidden = jenis !== 'Anggota';
            el.querySelector('select[data-pilih-seat]').required = jenis === 'Anggota';
          };
        });
        el.querySelector('#f-tambah').onsubmit = async function (e) {
          e.preventDefault();
          var f = e.target;
          if (jenis === 'Anggota' && !f.id_kursi.value) { var s0 = el.querySelector('#salah'); s0.textContent = 'Choose the classification seat.'; s0.hidden = false; return; }
          var sp = jenis === 'Anggota' ? ambilSponsor(f) : '';
          if (jenis === 'Anggota' && !sp) { var s3 = el.querySelector('#salah'); s3.textContent = 'Choose the sponsor, or type a name.'; s3.hidden = false; return; }
          var r = await api('tambahOrang', Object.assign({ jenis: jenis, nama: f.nama.value, whatsapp: f.whatsapp.value, bisnis: f.bisnis.value, id_sponsor: sp }, jenis === 'Anggota' ? dataSeat(f, 'id_kursi') : {}));
          if (!r.ok) { var s = el.querySelector('#salah'); s.textContent = r.pesan; s.hidden = false; return; }
          S.cache.kursi = null; segarkan();
          bukaLembar('<h2>' + esc(r.nama_depan) + ' added</h2><p class="kecil" style="margin:4px 0 12px">' + (jenis === 'LT' ? 'Launch team member.' : 'Member from outside the chapter.') + '</p>' +
            kartuKode(r.nama_depan, r.whatsapp, r.akses, r.akses.aktif ? 'Send it now. The code works right away.' : 'Active after ESM. Turn on member codes in People then.') +
            '<div class="baris-tombol"><button class="tombol kedua" id="t-tutup">Done</button></div>', function (el2) { pasangSalinKode(el2); el2.querySelector('#t-tutup').onclick = tutupLembar; });
        };
      });
  }

  var LABEL_ATUR = {
    fase: 'Phase', tanggal_mulai: 'Official start date (Day 1, marked on the chart)', tanggal_esm: 'ESM date', tanggal_grand_launch: 'Grand Launch date', tautan_zoom_cs: 'Coffee session Zoom link', tautan_form: 'Guest Form link (use the long docs.google.com link to prefill the inviter)', tautan_zoom_bod: 'Wednesday Zoom link', zoom_bod_id: 'Wednesday Zoom meeting ID', zoom_bod_kode: 'Wednesday Zoom passcode', form_entry_pengundang: 'Form field code for Invited by (entry.123...)',
    target_founding: 'Founding target', target_cgt: 'Core Group target', target_launch: 'Launch target', tanggal_core_group: 'Core Group date (end of BOD phase)', target_nama_min: 'Names per person, minimum', target_nama_maks: 'Names per person, maximum',
    target_gold: 'Gold path (new members)', target_driver: 'Drivers wanted', driver_ronde_min: 'Driver: rounds since joining', driver_hadir_bod: 'Driver: BOD attendance %',
    driver_undang: 'Driver: invited in % of rounds', driver_tamu_hadir: 'Driver: guests who came %', driver_konversi: 'Driver: guests who joined %', driver_lunch: 'Driver: Lunch Networking %', driver_aktif_ronde: 'Driver: active rounds', tim_maks: 'Team size, maximum members',
    rekening_bank: 'Bank name', rekening_nomor: 'Account number', rekening_nama: 'Account holder'
  };
  async function subAtur(w) {
    w.innerHTML = '<div class="muat"></div>';
    var r = await api('bacaPengaturan');
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    function kelompok(judul, kunciAwal) {
      var isi = r.pengaturan.filter(function (x) { return kunciAwal.test(x.kunci); });
      return '<div class="judul-bagian"><h2>' + judul + '</h2></div><section class="kartu"><ul class="daftar">' + isi.map(function (x) {
        var kontrol = x.kunci === 'fase'
          ? '<select name="nilai">' + r.fase_boleh.map(function (f) { return '<option' + (f === x.nilai ? ' selected' : '') + '>' + esc(f) + '</option>'; }).join('') + '</select>'
          : '<input name="nilai" value="' + esc(x.nilai) + '"' + (x.contoh ? ' placeholder="' + esc(x.contoh) + '"' : '') + (/^(target_|driver_|tim_)/.test(x.kunci) ? ' inputmode="numeric"' : '') + '>';
        return '<li><form class="atur-baris" data-kunci="' + esc(x.kunci) + '"><label class="isian" style="margin:0;flex:1"><span>' + esc(LABEL_ATUR[x.kunci] || x.kunci) + '</span>' + kontrol + '</label><button class="tombol kecil kedua" type="submit">Save</button></form></li>';
      }).join('') + '</ul></section>';
    }
    w.innerHTML = kelompok('Chapter', /^(fase|tanggal_|tautan_zoom_cs)/) + kelompok('Wednesday guests: Zoom', /^(tautan_zoom_bod|zoom_bod_)/) + (r.pengaturan.some(function (x) { return /^rekening_/.test(x.kunci); }) ? kelompok('Guest payment: bank account', /^rekening_/) : '') + kelompok('Targets', /^target_/) + kelompok('Teams', /^tim_maks$/) + kelompok('Driver recommendation', /^driver_/) +
      '<p class="catatan-main"><a href="#tim-data" class="tautan">View sheet data (read only)</a></p><p class="catatan-main">Changing the phase changes the Chapter Mission target and the Founding or Core Group label for new members. Member codes stay off until ESM: after switching the phase, turn them on in People.</p>';
    w.querySelectorAll('form.atur-baris').forEach(function (f) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        var h = await api('ubahPengaturan', { kunci: f.dataset.kunci, nilai: f.nilai.value });
        if (!h.ok) return toast(h.pesan);
        toast('Saved.');
        if (f.dataset.kunci === 'fase') { var m = await api('masuk'); if (m.ok) S.atur = m.pengaturan; }
      };
    });
  }

  var tabData = 'Undangan';
  async function subData(w) {
    w.innerHTML = '<div class="muat"></div>';
    var r = await api('lihatTab', { tab: tabData });
    var TAB = ['Undangan', 'Hadir', 'Events', 'Wawancara', 'Jadwal_CS', 'Responses', 'Butuh', 'Lencana', 'Pengumuman', 'Log'];
    var pilih = '<label class="isian"><span>Table</span><select id="pil-tab" translate="no">' + TAB.map(function (t) { return '<option' + (t === tabData ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select></label>';
    if (!r.ok) { w.innerHTML = pilih + '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; }
    else {
      w.innerHTML = pilih + '<p class="kecil" style="margin:0 2px 8px">' + r.total + ' rows' + (r.total > r.baris.length ? ', newest ' + r.baris.length + ' shown' : '') + '. Read only.</p>' +
        (r.baris.length ? '<div class="tabel-gulir"><table class="tabel-data" translate="no"><thead><tr>' + r.kolom.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          r.baris.map(function (b) { return '<tr>' + b.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>' : '<p class="kosong-isi">This table is empty.</p>') +
        '<p class="catatan-main">People and access codes are managed in People. To correct something here, ask Lapis or edit the sheet.</p>';
    }
    w.querySelector('#pil-tab').onchange = function (e) { tabData = e.target.value; subData(w); };
  }

  async function subRiwayat(w) {
    w.innerHTML = '<div class="muat"></div>';
    var h = await Promise.all([api('riwayatRonde'), api('papan')]);
    w.innerHTML = (h[1].ok ? kartuBelum(h[1].belum_ronde) : '') + daftarRiwayat(h[0]);
  }

  /* ---------- driver: hanya terlihat LT dan LDC ---------- */
  function kartuDriver(d) {
    var cukup = d.jumlah >= d.target;
    return '<section class="kartu"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3>Drivers</h3><b style="font-family:var(--huruf-judul);font-size:22px">' + d.jumlah + '<span class="redup" style="font-size:14px"> / ' + d.target + '</span></b></div>' +
      '<div class="bilah' + (cukup ? ' emas' : '') + '" style="margin:10px 0 8px"><i style="width:' + Math.min(100, d.jumlah / d.target * 100) + '%"></i></div>' +
      '<p class="kecil">People with a network, influence, activity and commitment.' + (cukup ? '' : ' At least ' + d.target + ' are needed.') + '</p>' +
      kartuRekomendasi(d) +
      (d.daftar.length ? '<ul class="daftar" style="margin-top:8px">' + d.daftar.map(function (x) {
        return '<li><div class="utama"><b>' + esc(x.nama) + '</b><span>' + esc(x.bidang) + ' · ' + esc(lblTahap(x.tahap)) + '</span></div><button class="tombol kecil kedua" data-lepas-driver="' + esc(x.id_orang) + '">Remove</button></li>';
      }).join('') + '</ul>' : '') +
      '<div class="baris-tombol"><button class="tombol kecil" id="b-driver">Add a driver</button></div></section>';
  }
  function kartuRekomendasi(d) {
    function ikon(ok) { return '<i>' + (ok === true ? '&#10003;' : ok === false ? '&#10005;' : '&ndash;') + '</i>'; }
    function kls(ok) { return ok === true ? 'ya' : ok === false ? 'tidak' : 'belum'; }
    function baris(c) {
      return '<li class="' + kls(c.ok) + '">' + ikon(c.ok) + '<div><b>' + esc(c.label) + '</b><span>' + esc(c.teks) + (c.ok === null ? ' (not enough data yet)' : '') + '</span></div></li>';
    }
    function satu(x, tombol) {
      var peta = {}; x.kriteria.forEach(function (c) { peta[c.kode] = c; });
      var chips = x.pilar.map(function (q) { return '<span class="chip ' + (q.ok ? 'hijau' : '') + '">' + (q.ok ? '&#10003; ' : '') + ({ komit: 'Committed', network: 'Network', pengaruh: 'Influence' })[q.kode] + '</span>'; }).join('');
      return '<details class="rekom"><summary><span><b>' + esc(x.nama) + '</b><em>' + esc(x.bidang) + ' · ' + x.minggu + ' weeks</em></span></summary>' +
        '<div class="pilar-chips">' + chips + '</div>' +
        x.pilar.map(function (q) {
          return '<p class="pilar-judul ' + kls(q.ok) + '">' + ikon(q.ok) + esc(q.label) + '</p><ul class="syarat">' + q.kriteria.map(function (kd) { return baris(peta[kd]); }).join('') + '</ul>';
        }).join('') +
        '<p class="pilar-judul bonus"><i>+</i>Bonus, voluntary</p><ul class="syarat">' + baris(peta.lunch) + '</ul>' +
        (tombol ? '<div class="baris-tombol"><button class="tombol kecil" data-tandai-rek="' + esc(x.id_orang) + '">Mark as driver</button></div>' : '') + '</details>';
    }
    if (!d.rekomendasi.length && !d.hampir.length) return '<p class="kecil redup" style="margin-top:8px">Suggestions appear automatically once members have a few weeks of activity.</p>';
    return '<div class="rekom-blok"><p class="kecil"><b>Suggested</b> · committed, has a network, and has influence</p>' +
      (d.rekomendasi.length ? d.rekomendasi.map(function (x) { return satu(x, true); }).join('') : '<p class="kecil redup">No one yet.</p>') +
      (d.hampir.length ? '<details class="lipat-kecil"><summary>Almost there (' + d.hampir.length + ')</summary>' + d.hampir.map(function (x) { return satu(x, false); }).join('') + '</details>' : '') +
      '<p class="kecil redup" style="margin-top:6px">A starting point for the regroup, not a verdict. Lunch Networking is voluntary and never counts as mandatory attendance.</p></div>';
  }
  async function lembarDriver(segarkan) {
    bukaLembar('<div class="muat"></div>');
    var r = await api('kandidatDriver');
    if (!r.ok) { bukaLembar('<p class="kosong-isi">' + esc(r.pesan) + '</p>'); return; }
    function baris(o) {
      return '<li data-nama="' + esc(o.nama.toLowerCase()) + '"><div class="utama"><b>' + esc(o.nama) + '</b><span>' + esc(o.bidang) + ' · ' + esc(lblTahap(o.tahap)) + '</span></div>' +
        (o.driver ? '<span class="chip emas">Driver</span>' : '<button class="tombol kecil" data-pilih="' + esc(o.id_orang) + '">Add</button>') + '</li>';
    }
    bukaLembar('<h2>Add a driver</h2><p class="kecil" style="margin:6px 0 10px">Members and active prospects. Only the launch team sees this.</p>' +
      '<label class="isian"><span>Search by name</span><input id="cari-driver" autocomplete="off"></label>' +
      '<section class="kartu" style="box-shadow:none"><ul class="daftar" id="daftar-driver">' + r.orang.map(baris).join('') + '</ul></section><p class="pesan-salah" id="salah" hidden></p>',
      function (el) {
        var cari = el.querySelector('#cari-driver');
        cari.oninput = function () {
          var q = cari.value.trim().toLowerCase();
          el.querySelectorAll('#daftar-driver li').forEach(function (li) { li.hidden = q && li.dataset.nama.indexOf(q) < 0; });
        };
        el.querySelectorAll('[data-pilih]').forEach(function (b) {
          b.onclick = async function () {
            var h = await api('tandaiDriver', { id_orang: b.dataset.pilih, driver: true });
            if (!h.ok) { var sl = el.querySelector('#salah'); sl.textContent = h.pesan; sl.hidden = false; return; }
            tutupLembar(); toast('Marked as a driver.'); segarkan();
          };
        });
      });
  }

  async function subRegroup(w) {
    var r = await api('regroup');
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    w.innerHTML =
      '<section class="kartu"><div style="display:flex;justify-content:space-between;align-items:baseline"><h3>Founding member</h3><b style="font-family:var(--huruf-judul);font-size:22px">' + r.founding.jumlah + '<span class="redup" style="font-size:14px"> / ' + r.founding.target + '</span></b></div>' +
      '<div class="bilah' + (r.founding.jumlah >= r.founding.target ? ' emas' : '') + '" style="margin-top:10px"><i style="width:' + Math.min(100, r.founding.jumlah / r.founding.target * 100) + '%"></i></div></section>' +
      (r.driver ? kartuDriver(r.driver) : '') +
      '<div class="judul-bagian"><h2>Names per launch team member</h2><span class="kecil">target ' + (r.lt[0] ? r.lt[0].target : 20) + '</span></div>' +
      '<section class="kartu">' + r.lt.map(function (x) {
        return '<div class="baris-bilah' + (x.nama_depan === S.profil.nama_depan ? ' saya' : '') + '"><span>' + esc(x.nama_depan) + '</span><div class="bilah' + (x.total >= x.target ? ' emas' : '') + '"><i style="width:' + Math.min(100, x.total / x.target * 100) + '%"></i></div><b>' + x.total + '<span class="redup" style="font-weight:400;font-size:12px"> +' + x.ronde + '</span></b></div>';
      }).join('') + '<p class="catatan-main">Small number: new names this week. Healthy threshold is at least 3 per week.</p></section>' +
      '<section class="kartu" style="display:flex;align-items:center;gap:14px"><b style="font-family:var(--huruf-judul);font-size:34px">' + r.kursi_tanpa_calon + '</b><div><h3>Seats without prospects</h3><p class="kecil">Filter by "Empty" on the Seat Board to see them.</p></div><a href="#kursi" class="tombol kecil kedua" style="margin-left:auto">Open</a></section>' +
      '<div class="judul-bagian"><h2>Prospects idle over 7 days</h2><span class="kecil">' + r.calon_diam.length + '</span></div>' +
      '<section class="kartu">' + (r.calon_diam.length ? '<ul class="daftar">' + r.calon_diam.map(function (c) {
        return '<li><div class="utama"><b>' + esc(c.nama) + '</b><span>PIC ' + esc(c.pic) + '</span></div><span class="chip merah">' + c.hari + ' days</span></li>';
      }).join('') + '</ul>' : '<p class="kosong-isi">All prospects were touched in the last week.</p>') + '</section>';
    var segar = function () { subRegroup(w); };
    w.querySelectorAll('[data-tandai-rek]').forEach(function (b) {
      b.onclick = async function () {
        var h = await api('tandaiDriver', { id_orang: b.dataset.tandaiRek, driver: true });
        if (!h.ok) return toast(h.pesan);
        toast('Marked as a driver.'); segar();
      };
    });
    var bd = w.querySelector('#b-driver');
    if (bd) bd.onclick = function () { lembarDriver(segar); };
    w.querySelectorAll('[data-lepas-driver]').forEach(function (b) {
      b.onclick = async function () {
        var h = await api('tandaiDriver', { id_orang: b.dataset.lepasDriver, driver: false });
        if (!h.ok) return toast(h.pesan);
        toast('Removed from drivers.'); segar();
      };
    });
  }

  async function subRingkas(w) {
    var r = await api('ringkas');
    if (!r.ok) { w.innerHTML = '<p class="kosong-isi">' + esc(r.pesan) + '</p>'; return; }
    var a = r.angka;
    var sel = [
      [a.anggota + '/' + a.target, 'members toward phase target'], [a.calon_aktif, 'active prospects'],
      [a.nama_baru_ronde, 'new names this week'], [a.cs_ronde, 'CS this week'],
      [a.undangan_ronde, 'invitations this week'], [a.persen_mengundang + '%', 'members who invited'],
      [a.anggota_baru_ronde, 'new members this week'], [a.kursi_tanpa_calon, 'seats without prospects']
    ];
    var nyala = r.peringatan.filter(function (p) { return p.menyala; }).length;
    w.innerHTML = '<div class="kisi-angka">' + sel.map(function (s) { return '<div class="stat"><b>' + esc(s[0]) + '</b><span>' + esc(s[1]) + '</span></div>'; }).join('') + '</div>' +
      '<div class="judul-bagian"><h2>Warning lights</h2><span class="kecil">' + nyala + ' on</span></div>' +
      '<section class="kartu"><ul class="peringatan">' + r.peringatan.map(function (p) {
        return '<li class="' + (p.menyala ? 'menyala' : '') + '"><span class="lampu"></span><span>' + esc(p.teks) + '</span></li>';
      }).join('') + '</ul><p class="catatan-main">Lights that are on are material for Regroup, not for fixing alone.</p></section>';
  }

  /* ---------- TUR: perkenalan singkat saat pertama login, satu kali per orang per perangkat (optima_tur).
     Naikkan TUR_VERSI supaya semua orang melihat tur sekali lagi; pilihan bahasa hanya untuk yang belum pernah memilih.
     Kartu pertamanya pilihan bahasa (kecuali diulang lewat tombol ?).
     Berjalan di atas layar aslinya: pindah layar, menyorot satu elemen, satu kartu teks pendek. Tidak menulis data apa pun.
     Menu bawah tetap terang selama tur: ikon halaman yang dijelaskan menyala. Saat pindah halaman hanya ikonnya yang menyala dulu, tanpa kartu (TUR_SINGGAH);
     kartu baru muncul di tempat akhirnya setelah isi halaman siap, jadi tidak naik turun.
     Elemen tidak ada (daftar masih kosong): yang disorot ikon menunya. Diulang lewat tombol ? di kanan atas.
     Bila tombol atau menu berubah, sesuaikan langkahTur(). Langkah: [hash, selector, judul, isi]. ---------- */
  function langkahTur() {
    var min = S.atur.target_nama_min || 20, maks = S.atur.target_nama_maks || 40;
    var L = [
      ['misi', '', 'Welcome, ' + (S.profil.nama_depan || S.profil.nama || ''), 'A one-minute tour: where things are and what to tap.'],
      ['misi', '.langkah', 'Start with Next step', 'This card always shows the one thing to do now. Tap the red button to go straight there.'],
      ['undang', '#b-tambah', 'Who belongs in this chapter?', 'Think of business owners worth introducing. Tap Add a name and start with three today, then build up to ' + min + ' or more.'],
      ['undang', 'a[href="#skrip"]', 'Not sure what to say?', 'Tap Scripts for ready messages, from saying hi to inviting and answering doubts. Copy, then send.'],
      ['undang', '[data-undang]', 'Invite one guest a week', 'A name only counts once invited. Tap Invite, choose an event, and the WhatsApp message is ready.'],
      ['minggu-next', '#isi-ev [data-salin-link]', 'Get guests registered', 'Tap Copy invitation, then paste it in WhatsApp. Guests sign up through the personal link inside it, then appear under This week.' + (isLT() ? ' Tap Edit to update the event.' : '')],
      ['kursi', '.baris-kursi', 'Fill the empty seats', 'Red is filled, pink has prospects, dashed is empty. Know someone for an empty seat? Tap it to add the name.'],
      ['kursi', '[data-tk="anggota"]', 'See who has joined', 'Tap Member list to see every member and the classification each one holds.']
    ];
    if (isLT()) L.push(
      ['tim-calon', '.seg', 'Move prospects forward', 'Follow each prospect from left to right: set the interview, then tap Applied, then Joined.'],
      ['tim-rabu', '[data-sub="rabu"]', 'Check in on Wednesday', 'Before the event, tap Confirm to send the reminder. On the day, switch on everyone who is present.'],
      isLDC() ? ['tim-lainnya', '[data-sub="lainnya"]', 'Everything else is in More', 'People and access codes, announcements, insights, launch calendar, and settings.']
              : ['tim-lainnya', '[data-sub="lainnya"]', 'Everything else is in More', 'Contacts of members and prospects, announcements, and insights.']);
    else L.push(['papan', '#isi .kartu', 'Follow the Board', 'Team and individual results. This round starts fresh every Thursday.']);
    L.push(['misi', '#b-tur', 'Ready to go', 'Tap ? at the top to see this again. Change the language with ID or EN.']);
    return L;
  }
  var tur = null, turPindah = false, TUR_SINGGAH = 2000, TUR_TUNGGU = 5000, TUR_VERSI = 4;
  function turData() { try { return JSON.parse(ambil('optima_tur') || '{}') || {}; } catch (e) { return {}; } }
  function turSudah() { return turData()[S.profil.id_orang] >= TUR_VERSI; }
  function mulaiTur(pilihBahasa) {
    if (tur) return;
    tutupLembar();
    tabKursi = 'papan';
    var el = document.createElement('div');
    el.className = 'tur';
    el.innerHTML = '<div class="tur-sorot"></div><div class="tur-kartu" role="dialog" aria-modal="true" aria-labelledby="tur-judul" aria-describedby="tur-isi"></div>';
    document.body.appendChild(el);
    document.body.style.overflow = 'hidden';
    document.body.classList.add('tur-jalan');
    $app.inert = true;
    tur = { el: el, sorot: el.firstChild, kartu: el.lastChild, langkah: langkahTur(), pilihBahasa: pilihBahasa, i: 0, hash: '', sasaran: null, jam: setInterval(letakTur, 150) };
    el.firstChild.onclick = function () { geserTur(1); };
    tampilTur();
  }
  function geserTur(n) {
    if (tur.i + n >= tur.langkah.length) { tutupTur(true); return; }
    tur.i = Math.max(0, tur.i + n);
    tampilTur();
  }
  /* selesai: benar bila tur tuntas atau dilewati. Pindah layar atau keluar di tengah jalan tidak dihitung. */
  function tutupTur(selesai) {
    if (!tur) return;
    clearInterval(tur.jam); clearTimeout(tur.singgah);
    document.body.classList.remove('tur-jalan');
    $app.querySelectorAll('.tur-ikon').forEach(function (a) { a.classList.remove('tur-ikon', 'singgah'); });
    tur.el.remove();
    tur = null;
    $app.inert = false;
    document.body.style.overflow = '';
    if (!selesai) return;
    var d = turData(); d[S.profil.id_orang] = TUR_VERSI; simpan('optima_tur', JSON.stringify(d));
    tabEvent = 'pekan';
    history.replaceState(null, '', '#misi');
    rute();
  }
  function bukaTur(hash) {
    if (tur.hash === hash) return;
    tur.hash = hash;
    history.replaceState(null, '', '#' + hash);
    turPindah = true;
    try { rute(); } finally { turPindah = false; }
    document.body.style.overflow = 'hidden';
  }
  /* Tanda halaman di atas kartu: ikon dan nama menunya, ditambah tab di dalamnya bila ada. */
  function tandaHalaman(hash) {
    var h = hash.split('-'), m = menu().filter(function (y) { return y.id === h[0]; })[0];
    var tab = { next: 'Next event', calon: 'Interviews', rabu: 'Check-in', lainnya: 'More' }[h[1]];
    return '<span class="tur-hal">' + IK[m.id] + '<span>' + m.label + '</span>' + (tab ? '<i>&#8250;</i><span>' + tab + '</span>' : '') + '</span>';
  }
  function tampilTur() {
    var x = tur.langkah[tur.i], awal = tur.i === 0, akhir = tur.i === tur.langkah.length - 1;
    var hal = x[0].split('-')[0], pindah = tur.hal && tur.hal !== hal;
    clearTimeout(tur.singgah); tur.singgah = 0;
    tur.sasaran = null; tur.hal = hal;
    tur.el.classList.add('menunggu'); tur.batas = Date.now() + TUR_TUNGGU;
    if (pindah) tur.singgah = setTimeout(function () { tur.singgah = 0; letakTur(); }, TUR_SINGGAH);
    bukaTur(x[0]);
    if (awal && tur.pilihBahasa) { kartuBahasa(); return; }
    tur.kartu.innerHTML = '<div class="tur-atas">' + (awal ? '<span></span>' : tandaHalaman(x[0])) + '<span class="kecil redup">' + (tur.i + 1) + '/' + tur.langkah.length + '</span></div>' +
      '<h2 id="tur-judul">' + esc(x[2]) + '</h2><p id="tur-isi">' + esc(x[3]) + '</p>' +
      '<div class="tur-bawah">' +
      (akhir ? '' : '<button type="button" class="tombol teks" data-tur="lewat">Skip</button>') +
      (awal ? '' : '<button type="button" class="tombol kecil kedua" data-tur="kembali">Back</button>') +
      '<button type="button" class="tombol kecil" data-tur="lanjut">' + (awal ? 'Start' : akhir ? 'Done' : 'Next') + '</button></div>';
    tur.kartu.querySelectorAll('[data-tur]').forEach(function (b) {
      b.onclick = function () { if (b.dataset.tur === 'lewat') tutupTur(true); else geserTur(b.dataset.tur === 'lanjut' ? 1 : -1); };
    });
    letakTur();
  }
  function kartuBahasa() {
    var n = esc(S.profil.nama_depan || S.profil.nama || '');
    tur.kartu.innerHTML = '<div translate="no"><h2 id="tur-judul">Selamat datang, ' + n + '<br>Welcome</h2>' +
      '<p id="tur-isi">Pilih bahasa untuk app ini. Bisa diganti kapan saja lewat ID atau EN di atas.<br><span class="kecil redup">Choose a language. Change it anytime with ID or EN at the top.</span></p>' +
      '<div class="tur-bahasa"><button type="button" class="tombol kedua" data-pilih="id">Bahasa Indonesia</button><button type="button" class="tombol kedua" data-pilih="en">English</button></div></div>';
    tur.kartu.querySelectorAll('[data-pilih]').forEach(function (b) {
      b.onclick = function () { Bahasa.pilih(b.dataset.pilih); tur.hash = ''; geserTur(1); };
    });
    letakTur();
  }
  /* Kartu muncul sekali, sudah di tempat akhirnya. */
  function munculkanKartu() {
    if (!tur.el.classList.contains('menunggu')) return;
    tur.el.classList.remove('menunggu');
    tur.kartu.querySelector('[data-tur="lanjut"], [data-pilih="' + Bahasa.kini() + '"]').focus({ preventScroll: true });
  }
  /* Dipanggil berkala: layar bisa selesai dimuat atau digambar ulang saat tur berjalan. */
  function letakTur() {
    if (!tur) return;
    var sel = tur.langkah[tur.i][1], tinggi = window.innerHeight, tk = tur.kartu.offsetHeight, gaya = tur.sorot.style;
    tur.el.classList.toggle('tengah', !sel);
    var ikon = $app.querySelector('.nav a[href="#' + tur.hal + '"]');
    $app.querySelectorAll('.nav a').forEach(function (a) { a.classList.toggle('tur-ikon', a === ikon && !!sel); a.classList.toggle('singgah', a === ikon && !!tur.singgah); });
    if (!sel) { tur.kartu.style.top = Math.round((tinggi - tk) / 2) + 'px'; munculkanKartu(); return; }
    var isiLayar = tur.singgah ? null : $app.querySelector(sel), t = isiLayar || ikon;
    if (!t) return;
    var atas = $app.querySelector('.kepala').offsetHeight + 12;
    if (t !== tur.sasaran) {
      tur.sasaran = t;
      if (isiLayar && !t.closest('.kepala')) window.scrollTo(0, Math.max(0, window.scrollY + t.getBoundingClientRect().top - atas - 6));
    }
    var k = t.getBoundingClientRect(), diBawah = k.top < tinggi / 2;
    var tepi = isiLayar ? 6 : -4; // di ikon menu, cincin digambar oleh menunya sendiri
    var y1 = k.top - tepi, y2 = k.bottom + tepi;
    var batas = $app.querySelector('.nav').getBoundingClientRect().top; // kartu tidak menutupi menu
    if (diBawah) y2 = Math.min(y2, batas - tk - 22); // elemen tinggi: sorot bagian atasnya, sisakan tempat untuk kartu
    gaya.top = y1 + 'px'; gaya.left = (k.left - tepi) + 'px'; gaya.width = (k.width + 2 * tepi) + 'px'; gaya.height = Math.max(24, y2 - y1) + 'px';
    tur.kartu.style.top = Math.round(diBawah ? y2 + 12 : Math.max(12, Math.min(y1, batas) - tk - 12)) + 'px';
    // tunggu singgah di ikon dan data halaman selesai dimuat, paling lama TUR_TUNGGU
    if (!tur.singgah && (isiLayar || !$app.querySelector('.muat') || Date.now() > tur.batas)) munculkanKartu();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tur) tutupTur(true); });

  /* ---------- mulai ---------- */
  (async function mulai() {
    var k = ambil('optima_kode');
    var awal = null;
    try { awal = JSON.parse(ambil('optima_awal') || 'null'); } catch (e) {}
    if (k && awal && awal.kode === k && awal.profil) {
      // Buka langsung dengan data terakhir. Kode dicek di belakang.
      Api.setKode(k); S.kode = k; S.profil = awal.profil; S.atur = awal.atur;
      muatSimpanan(k);
      if (!location.hash) location.hash = '#misi'; else rute();
      setTimeout(panaskan, 1500);
      Api.panggil('masuk').then(function (r) {
        if (r.ok) {
          var beda = JSON.stringify(r.profil) !== JSON.stringify(S.profil);
          S.profil = r.profil; S.atur = r.pengaturan;
          simpan('optima_awal', JSON.stringify({ kode: k, profil: r.profil, atur: r.pengaturan }));
          if (beda && S.aktif && !layarSibuk()) S.aktif.fn(S.aktif.isi, S.aktif.sub);
        } else if (/Access code not recognized/.test(r.pesan || '')) keluar();
      });
    } else if (k) {
      $app.innerHTML = '<div class="splash"><b>BNI OPTIMA</b><p>Optimal Network, Optimal Profits</p><i></i></div>';
      var r = await coba(k);
      if (!r.ok) { simpan('optima_kode', null); layarMasuk(); }
    } else layarMasuk();
  })();
})();
