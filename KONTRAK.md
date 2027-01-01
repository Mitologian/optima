# Kontrak Data dan API · BNI Optima

Versi 1, 4 Oktober 2026. Disusun Claude dari keputusan Coach Dedy Dahlan, konsep Lapis
(`konsep-tulang-punggung-data-optima.md`, 3 Oktober) dan peta fungsi Lapis (4 Oktober).

Dokumen ini satu-satunya titik temu Claude dan Lapis. Nama tab, nama kolom, urutan kolom, dan nama aksi
adalah kontrak. Perubahan harus disetujui Coach Dedy, lalu ditulis di bagian **Riwayat** paling bawah.

`Optima` masih nama kerja. Nama chapter diambil dari `Pengaturan.nama_chapter`, jangan ditulis keras di kode.

---

## 1. Pembagian wilayah

| Wilayah | Pemilik |
|---|---|
| `web/` · PWA (semua layar) | Claude |
| `apps-script/Api.js` · endpoint JSON di bagian 6 | Claude |
| `apps-script/` lainnya · normalisasi Form, laporan, pintu Telegram, trigger | Lapis |
| Spreadsheet `Optima - Data Chapter`, Google Form, Script Properties | Lapis |
| `clasp push` dan `clasp deploy -i <id>` (alamat API tidak boleh berubah) | Lapis |
| `KONTRAK.md` | Bersama, disetujui Coach Dedy |

Aturan main:
1. Setiap pihak hanya menyunting berkas miliknya.
2. Perubahan lewat branch, masuk `main` setelah disetujui Coach Dedy.
3. Tidak ada rahasia di repo (repo publik). PIN, ID sheet, dan token disimpan di Script Properties.
4. Tampilan lama (`Main.html`, `Admin.html`, `Member.html`, `Dashboard_v2.html`, `Code.js`) tetap jalan
   sampai app baru dipakai, lalu dipensiunkan.

## 2. Fase chapter

Fase aktif disimpan di `Pengaturan.fase`. Hanya Coach Dedy yang mengubahnya.

| Fase | Isi | Siapa memakai app | Target bilah Misi |
|---|---|---|---|
| `Pembentukan` | Mengumpulkan founding member, oleh LDC dan LT | LDC dan LT | `target_founding` (20) |
| `BOD` | Dimulai hari ESM. BOD pagi dan Lunch Networking setiap Rabu | Semua | `target_cgt` (40) |
| `CGT` | Mulai saat 40 anggota (target 21 April 2027). Rabu diisi Core Group Training | Semua | `target_launch` (51) |
| `Soft Launch` | Uji coba rangkaian | Semua | `target_launch` |
| `Grand Launch` | Chapter resmi | Semua | `target_launch` |

ESM adalah acara di tab `Events`, bukan fase. Saat ESM selesai, Coach Dedy mengubah fase ke `BOD`.
Anggota yang bergabung saat fase `Pembentukan` otomatis `Founding`. Sesudahnya `Core Group`.

## 3. Aturan BNI yang dijaga sistem

Sumber: BNI Indonesia Official Handbook.

1. **Satu kursi satu klasifikasi** (2.15). Kursi yang sudah terisi anggota tidak menerima calon baru.
2. **Visitor diundang paling banyak dua kali** (4.5.3). Undangan ketiga untuk orang yang sama ditolak.
3. **Sponsor** (8.2). Pengundang tidak otomatis sponsor. LT mengisi sponsor saat orang bergabung:
   member pengundang kalau calon mengenalnya secara pribadi, selain itu `BNI` kecuali calon menunjuk
   member tertentu.
4. **Guest dan Observer** (4.5.4, 4.5.5) dicatat di `Master.kategori` dan tidak dihitung sebagai calon.
5. Istilah **referral** tidak dipakai di app. Referral adalah potensi bisnis antar member dan dicatat di
   BNI Connect.
6. Bahasa tampilan app adalah Inggris. Pesan galat dari API (`pesan`) juga Inggris. Nilai data di sheet (tahap, status, jenis) tetap seperti tertulis di kontrak ini.

## 4. Spreadsheet `Optima - Data Chapter`

Akun `dedydahlan@gmail.com`, privat. Editor hanya Coach Dedy dan Lapis. LT dan member tidak membuka sheet.
Baris pertama setiap tab adalah nama kolom persis seperti di bawah.

Format sel **Plain text** wajib untuk kolom yang berisi kode atau nomor, supaya angka nol di depan tidak hilang:
`Akses.kode_akses`, `Master.whatsapp_norm`, semua kolom `id_...`, kolom berisi `id_orang` (`PIC`,
`diajukan_oleh`, `dipesan_oleh`, `pendamping`, `dicatat_oleh`), `Events.jam_mulai`, `Events.jam_selesai`,
`Jadwal_CS.tanggal`, `Jadwal_CS.jam`.

Identitas orang: `id_orang` berbentuk `P0001`, `P0002`, dan seterusnya. Kunci penggabung adalah
`whatsapp_norm`: hanya angka, diawali `62` (contoh `0812-3456` dan `+62 812 3456` menjadi `628123456`).

### `Pengaturan`
Dua kolom: `kunci` · `nilai`.

| kunci | contoh nilai |
|---|---|
| `nama_chapter` | Optima |
| `fase` | Pembentukan |
| `target_founding` | 20 |
| `target_cgt` | 40 |
| `target_launch` | 51 |
| `target_nama_min` | 20 (nama minimal per orang, berlaku untuk LDC, LT, dan anggota) |
| `target_nama_maks` | 40 (sasaran nama per orang) |
| `target_gold` | 6 (jumlah member baru untuk jalur Gold, dihitung dari `id_sponsor`) |
| `target_driver` | 5 (jumlah driver minimal, peringatan menyala bila kurang) |
| `driver_ronde_min` | 4 (minggu sejak bergabung sebelum seseorang dinilai) |
| `driver_hadir_bod` · `driver_undang` · `driver_tamu_hadir` · `driver_konversi` · `driver_lunch` | 80 · 60 · 60 · 20 · 50 (persen) |
| `driver_aktif_ronde` | 2 (dari 4 minggu terakhir ada aksi di app) |
| `hari_bod` | Rabu |
| `tanggal_mulai` | 2027-01-13 |
| `tanggal_esm` | 2027-03-24 |
| `tanggal_core_group` | 2027-04-21 |
| `tanggal_grand_launch` | 2027-06-09 |
| `tautan_form` | https://forms.gle/... |
| `tautan_zoom_cs` | tautan Zoom tetap untuk coffee session, ikut di pesan konfirmasi |

### `Klasifikasi`
`id_kursi` · `baris` · `sphere` · `bidang` · `singkat` · `aktif`

- 64 kursi awal: `K01` sampai `K64`, baris 1 sampai 8, satu baris satu contact sphere. Baris 9 (Retail & Home Services) ditambah 13 Oktober 2026
  dengan `K65` Bakery, `K66` Bedding, `K67` Sportswear, `K68` Fashion, jadi total 68 kursi. Isi awal: `data/klasifikasi-awal.csv`.
- Kursi baru untuk member dari bidang di luar daftar dibuat oleh app (`tambahKursi`, `kursi_baru`) dengan id berikutnya (`K69` dan seterusnya),
  di baris 1 sampai 9 sesuai pilihan LT atau LDC. Baris dengan nomor di atas 9 atau tanpa nomor tampil sebagai "+".
- Baris 1 sampai 8 lengkap bila 8 kursinya terisi. Baris 9 lengkap bila semua kursinya terisi.
- `singkat`: paling banyak 16 huruf, tampil di kotak kursi.
- `aktif`: TRUE atau FALSE.

### `Master`
Satu baris per orang, dari calon sampai anggota.

`id_orang` · `nama` · `nama_depan` · `whatsapp_norm` · `email` · `perusahaan` · `bisnis` · `id_kursi` ·
`kota` · `sumber` · `kategori` · `tahap` · `jenis_anggota` · `tanggal_bergabung` · `id_sponsor` · `PIC` ·
`diajukan_oleh` · `tanggal_masuk` · `tanggal_sentuh` · `alasan_tidak_lanjut` · `catatan` · `terakhir_diubah` · `jadwal_cs` · `driver`

| Kolom | Nilai |
|---|---|
| `kategori` | `Calon` · `Guest` · `Observer` · `LT` · `LDC` |
| `tahap` | `Listed` · `Invited` · `Coffee_Scheduled` · `Attended` · `Coffee_Session` · `Applied` · `Anggota` · `Joined_Other` · `Declined` · `Rejected` (alur mengikuti Ventura; `Anggota` = Joined_Optima; `jadwal_cs` wajib saat `Coffee_Scheduled`; alasan keluar disimpan di `alasan_tidak_lanjut`) |
| `jenis_anggota` | kosong · `Founding` · `Core Group` |
| `id_sponsor` | `id_orang` sponsor, atau `BNI` |
| `PIC` | `id_orang` LT atau LDC yang menindaklanjuti |
| `diajukan_oleh` | `id_orang` yang memasukkan nama ini |
| `tanggal_sentuh` | terakhir kali tahap atau catatan diubah |
| `id_kursi` | boleh kosong untuk calon yang bidangnya belum pasti; LT memasangkan kursinya kemudian |
| `driver` | `TRUE` bila ditandai LT atau LDC sebagai driver (punya jaringan, pengaruh, aktif, berkomitmen). Boleh calon aktif atau anggota. Tidak terlihat oleh anggota. Kolom dibuat otomatis oleh `Api.js` |
| `jadwal_cs` | tanggal dan jam coffee session, diisi saat tahap diubah ke `CS` |

LT dan LDC juga punya baris di `Master` (kategori `LT` atau `LDC`) supaya punya `id_orang`.
**LDC dan LT adalah pendiri, bukan member chapter** (keputusan Coach Dedy, 12 Oktober): `tahap` dikosongkan,
tanpa `id_kursi`, `jenis_anggota`, dan `tanggal_bergabung`. App tidak menghitung mereka sebagai anggota, tidak
memberi kursi, dan tidak memasukkan mereka ke daftar member, sponsor, atau kandidat driver. Mereka tetap bisa
masuk, mengundang, dan dicatat hadir di Check-in. Baris LDC atau LT dengan `tahap` = `Anggota` tetap diabaikan
sebagai member selama `kategori`-nya `LT` atau `LDC`.

### `Undangan`
`id_undangan` · `tanggal` · `id_pengundang` · `id_orang_calon` · `id_event` · `status` · `sumber`

- `status`: `Diundang` · `Terdaftar` · `Hadir` · `Batal`
- `sumber`: `app` · `form`.
- **Pencocokan registrasi Form (tanpa kode undangan).** Pesan undangan dari app meminta tamu memilih nama
  pengundang di kolom `diundang_oleh` (pilihan dropdown berisi nama anggota, LT, dan LDC, disinkronkan Lapis
  dari `Master`) dan memakai nomor WhatsApp yang diundang. Lapis mencocokkan tiap baris `Responses` begini:
  1. `whatsapp_norm` sama **dan** pengundang sama dengan `id_pengundang` di Undangan: cocok penuh.
  2. `whatsapp_norm` sama, pengundang beda atau kosong: cocok. Undangan tetap milik pengundang aslinya.
  3. Nomor tidak ada di Master, tetapi pengundang cocok dan nama tamu mirip dengan calon milik pengundang itu
     (token nama sama, urutan boleh beda): **jangan digabung otomatis.** Beri `status_cocok` = `Perlu_Cek`;
     LT mengonfirmasi, lalu nomor baru disimpan ke baris calon.
  4. Tidak ada yang cocok: buat baris Master dan Undangan baru dengan `sumber` = `form`, `id_pengundang` dari
     `diundang_oleh`. Jika `diundang_oleh` = `Tidak Ada`, `id_pengundang` dikosongkan dan LT mengisi pengundang
     bila ternyata ada (lihat di bawah).
  Pada cocok penuh atau cocok, status Undangan menjadi `Terdaftar` dan `id_event` Undangan diganti ke acara
  yang dipilih tamu di Form. **Opsi `Tidak Ada`:** dropdown `diundang_oleh` selalu memuat satu pilihan tetap
  `Tidak Ada` di urutan terakhir, untuk tamu yang tahu acara dari sumber lain. Pada aturan 1 dan 3 opsi ini
  dianggap tanpa pengundang (tidak pernah cocok). Aturan 2 tetap berlaku bila nomornya sudah ada di Master
  (pengundang asli menang). Aturan 4 membuat baris baru tanpa `id_pengundang`; baris ini tampil di layar Team
  LT sebagai "Tanpa pengundang" dan tidak masuk papan pengundang sampai LT menetapkan pengundangnya. Pada `Undangan.id_pengundang`, nilai `Walk-in` berarti LT memastikan tamu datang tanpa pengundang; baris itu juga tidak masuk papan. Kolom tambahan di `Responses`: `status_cocok` (`Cocok` · `Perlu_Cek` · `Baru`).
- **Pembayaran acara onsite (1 Januari 2027).** Kolom dibuat otomatis oleh `Api.js`: `kode_bayar` (24 huruf acak, kunci link `daftar/?b=`), `bukti_bayar` (tautan berkas di folder Drive privat), `bayar_status` (kosong · `Menunggu` · `Lunas` · `Ditolak`), `bayar_waktu`, `bayar_oleh`. Berlaku bila acara terbuka untuk tamu, `mode` = `Onsite`, dan `biaya` terisi (bukan Free atau gratis).

### `Hadir`
`id_hadir` · `id_event` · `id_orang` · `peran` · `waktu_checkin` · `dicatat_oleh`

- `peran`: `Anggota` · `Visitor` · `LT`. Satu orang satu baris per acara.

### `Events`
`id_event` · `tanggal` · `jam_mulai` · `jam_selesai` · `nama_acara` · `jenis` · `mode` · `lokasi` ·
`kapasitas` · `status` · `tampil_di_form` · `pembicara` · `poster`

- `jenis`: `CS` · `ESM` · `BOD` · `Lunch Networking` · `CGT` · `Soft Launch` · `Grand Launch`
- `mode`: `Online` · `Onsite`
- `status`: `Terbuka` · `Penuh` · `Selesai` · `Batal`
- Setiap Rabu biasanya dua baris: `BOD` pagi dan `Lunch Networking` siang.
- `pembicara`: teks bebas (nama dan topik). `poster`: tautan https (Drive atau gambar). Diisi LT lewat app (`ubahAcara`) atau langsung di sheet. Kolom ini dibuat otomatis oleh `Api.js` kalau belum ada.
- `deskripsi` (1 Januari 2027): deskripsi singkat acara, maksimal 600 karakter, diisi LT atau LDC lewat Edit acara (`ubahAcara`). Dikirim oleh `acara` dan `infoDaftar`, tampil di Next event dan halaman pendaftaran. Tidak masuk teks undangan WhatsApp (itu `pembuka`).

### `Butuh`
Member menandai bidang yang mereka butuhkan di chapter.
`id_kursi` · `id_orang` · `tanggal`. Satu pasangan satu baris; menekan lagi menghapus barisnya.

### `Wawancara`
`id_wawancara` · `tanggal` · `id_orang` · `kanal` · `PIC` · `hasil` · `keberatan` · `tindak_lanjut` ·
`tanggal_tindak_lanjut` · `tautan_bukti`

- `kanal`: `Offline` · `Online` · `Telepon` · `WhatsApp`. `hasil`: `Tertarik` · `Bimbang` · `Tidak`.
- Diisi Lapis dari pintu Telegram Coach Dedy, dan oleh aksi `tindakLanjut` kalau ada catatan.

### `Jadwal_CS`
`id_slot` · `tanggal` · `jam` · `PIC` · `tempat` · `status` · `id_orang` · `dipesan_oleh` · `pendamping`

- Satu baris = satu jam coffee session (30 menit). `tanggal` YYYY-MM-DD, `jam` HH:MM WIB, keduanya Plain text.
- `PIC` = pewawancara utama. Normalnya Coach Dedy; LT hanya membuka jam sendiri untuk wawancara berdua
  tanpa Coach Dedy (wajib memilih satu rekan LT). `pendamping` = `id_orang` LT pendamping, dipisah koma; LT
  menekan Join untuk ikut. `tempat`: `Zoom` atau nama tempat. `dipesan_oleh` = yang memesan.
- `status`: `Kosong` (dibuka LT/LDC) · `Terisi` (sudah dipesan untuk `id_orang`) · `Batal` (jam dihapus).
- Anggota hanya boleh memesan jam `Kosong` untuk calon yang ia ajukan sendiri. LT boleh untuk semua calon
  dan boleh memakai jam di luar slot (baris baru langsung `Terisi`).
- Memesan mengubah calon ke `Coffee_Scheduled` dan mengisi `jadwal_cs`. Ganti jam atau batal membebaskan
  slot lama kembali ke `Kosong`.

### `Pengumuman`
`id_pengumuman` · `tanggal_tayang` · `tanggal_berakhir` · `judul` · `isi` · `poster` · `dibuat_oleh` · `status`

- Ditulis LT dan LDC lewat app (tab Team, Announce). Semua pemegang kode melihatnya di Home.
- `status`: `Aktif` · `Dihapus` (hapus lunak, baris tidak dibuang). `tanggal_berakhir` boleh kosong (tayang terus).
- `poster`: tautan https saja. App menolak tautan lain. Tab ini dibuat otomatis oleh `Api.js` kalau belum ada.

### `Responses`
Mentah dari Google Form, tidak diubah tangan (kolom hasil Form):
`timestamp` · `nama` · `whatsapp` · `email` · `perusahaan` · `bisnis` · `kota` · `id_event` · `slot_cs` ·
`diundang_oleh` · `catatan`

Kolom tambahan di kanan, diisi Lapis saat normalisasi: `status_cocok` · `id_response` · `id_pengundang` · `id_kandidat`.
Diisi app saat LT memutuskan baris `Perlu_Cek`: `status_cocok` (menjadi `Cocok` atau `Baru`) dan `id_orang_hasil`.

- `id_response`: `R0001`, `R0002`, dan seterusnya, unik, Plain text. Tanpa kolom ini baris tidak muncul di layar LT.
- `id_pengundang`: `id_orang` hasil pemetaan `diundang_oleh`; kosong bila `Tidak Ada`.
- `id_kandidat`: hanya untuk `Perlu_Cek`, `id_orang` calon yang dicurigai orang yang sama.
- `id_orang_hasil`: `id_orang` orang yang akhirnya dikaitkan dengan baris ini.

### `Akses`
`id_orang` · `kode_akses` · `peran` · `aktif` · `terakhir_masuk`

- `peran`: `Anggota` · `LT` · `LDC`. `kode_akses`: 6 huruf atau angka, unik, huruf besar.
- LT baru menerima kode setelah surat komitmen ditandatangani.
- Mencabut akses: ubah `aktif` menjadi FALSE.

### `Lencana`
`id_orang` · `lencana` · `tanggal`. Ditulis oleh `Api.js` saat lencana pertama kali terdeteksi.

### `Log`
`waktu` · `id_orang` · `aksi` · `ringkasan`. Setiap aksi tulis dicatat di sini.

### Tab milik Lapis
`Papan` (ringkasan mingguan untuk laporan) dan tab bantu lain boleh ditambah Lapis, asal tidak mengubah
tab di atas.

## 5. Permainan

Semua dihitung `Api.js` dari data di atas. Tidak ada poin dan tidak ada tim.

**Ronde Rabu.** Satu ronde = Kamis 00.00 sampai Rabu 23.59 WIB. Misi member setiap ronde: satu undangan.

**Misi Chapter.** Jumlah `Master` dengan `tahap` = `Anggota`, dibandingkan gerbang 20, 40, 51, plus grafik
garis jumlah anggota di akhir setiap ronde.

**Jalur Gold.** Bilah "n dari 6" di Home, n = jumlah anggota dengan `id_sponsor` orang itu. Angka nyata, tanpa poin. Target dari `Pengaturan.target_gold`.

**Daftar nama.** Setiap orang (LDC, LT, anggota) mengisi 20 sampai 40 nama, masing-masing terikat ke satu
kursi atau ke "bidang belum pasti".

**Tanpa poin.** Keputusan Coach Dedy 4 Oktober: tidak ada poin. Yang dihitung hanya angka nyata (undangan,
tamu hadir, sponsor) dan lencana.

**Sorotan.** Saat app dibuka, pengundang melihat kabar bila tamunya hadir atau bergabung. Notifikasi hanya
di dalam app.

**Papan Kursi (68 kursi).** Setiap kursi punya satu keadaan:
- `terisi` · ada anggota dengan `id_kursi` ini
- `ada_calon` · ada calon aktif (tahap `Listed` sampai `Applied`; kategori `Calon`)
- `kosong`

Satu baris berisi 8 kursi terisi = **baris lengkap**, dirayakan di Kabar.

**Lencana**, masing-masing sekali:

| Kode | Nama | Syarat |
|---|---|---|
| `UNDANGAN_PERTAMA` | Undangan Pertama | punya 1 baris `Undangan` sebagai pengundang |
| `TAMU_DATANG` | Tamu Datang | 1 orang yang diundangnya tercatat `Hadir` sebagai Visitor |
| `SPONSOR_PERTAMA` | Sponsor Pertama | `id_sponsor` di 1 anggota |
| `TIGA_KURSI` | Pembuka Tiga Kursi | `id_sponsor` di 3 anggota |
| `RABU_5` | Lima Rabu Beruntun | 5 ronde berturut-turut dengan minimal 1 undangan |

**Rekomendasi driver.** Otomatis, hanya untuk LT dan LDC, tidak pernah tampil ke anggota, dan hanya bahan diskusi regroup. Seorang anggota
(bukan LDC, belum ditandai) dinilai setelah `driver_ronde_min` minggu sejak bergabung. Direkomendasikan bila ketiga pilar terpenuhi
(dua pilar = "Almost there"):
1. **Komit**: hadir di sedikitnya 80% BOD pagi (wajib), dan aktif di app (ada aksi tulis di sedikitnya 2 dari 4 minggu terakhir, dari tab `Log`).
2. **Punya network**: mengundang di sedikitnya 60% minggu sejak bergabung, dan tamu terdaftarnya hadir sedikitnya 60% (butuh 3 tamu terdaftar, sebelum itu tidak menghalangi).
3. **Punya pengaruh**: sudah memasukkan member (sponsor), dan member dibagi tamu yang hadir sedikitnya 20%.
Bonus, tidak diwajibkan: hadir di sedikitnya 50% Lunch Networking. Ini sukarela, dihitung terpisah, dan tidak pernah masuk kehadiran wajib. Hanya dipakai
sebagai penentu urutan.
Acara yang belum diabsen sama sekali tidak dihitung. Syarat BOD dan Lunch menunggu minimal 3 acara yang diabsen, sebelum itu berstatus "belum cukup data".

**Papan.** Tiga papan, hanya nama depan dan angka, tidak digabung menjadi satu skor:
- Pengundang ronde ini (direset setiap Kamis)
- Dinding sponsor (tidak direset)
- Impact Board: undangan, hadir, bergabung per orang sejak awal (tidak direset), bisa diurutkan menurut tiap kolom
- Riwayat per ronde (Board, History): angka tiap ronde yang sudah lewat tetap bisa dilihat. Papan ronde berjalan direset tiap Kamis, datanya tidak pernah dihapus.

Kehadiran tidak dilombakan. Kehadiran adalah syarat, bukan prestasi.

## 6. API

Web app Apps Script, `Execute as: Me`, `Who has access: Anyone`. Satu alamat untuk selamanya.

Semua panggilan: `POST` ke alamat web app, badan berupa teks JSON (header `Content-Type: text/plain`
supaya browser tidak mengirim preflight). Setiap badan membawa `action` dan `kode`.

Balasan selalu JSON: `{ "ok": true, ... }` atau `{ "ok": false, "pesan": "kalimat untuk pengguna" }`.

### 6.1 Untuk semua peran

| action | Masukan | Balasan |
|---|---|---|
| `masuk` | | `profil {id_orang, nama, nama_depan, peran}`, `pengaturan {...}` |
| `beranda` | | `misi {anggota, gerbang[], fase, target, riwayat [{selesai, jumlah}], hari_ke_esm, hari_ke_launch, tamu_pekan, anggota_baru_pekan}`, `ronde {mulai, selesai, acara_berikut}`, `saya {undangan_ronde, undangan_total, tamu_hadir, sponsor, rabu_beruntun, nama_daftar, target_nama_min, target_nama_maks, target_gold}`, `lencana [{kode, nama, didapat, tanggal}]`, `kabar [{jenis, teks, waktu}]` |
| `kursi` | | `baris [{nomor, sphere, terisi, kursi [{id_kursi, bidang, singkat, status, pemilik, jumlah_calon, jumlah_butuh, saya_butuh, saya_calon}]}]` |
| `kursiDetail` | `id_kursi` | `kursi {...}`, `calon [...]` (LT dan LDC saja), `calon_saya [{id_orang, nama, tahap}]` nama milik sendiri |
| `tambahCalon` | `id_kursi?` (kosong = bidang belum pasti), `nama, bisnis, whatsapp?, id_event?` | `{id_orang, id_undangan?}` atau `ok:false` dengan `duplikat {nama_depan, tahap?, pic?}` |
| `butuh` | `id_kursi` | `{saya_butuh}` (sakelar) |
| `acara` | | `acara [{id_event, tanggal, jam_mulai, jam_selesai, nama_acara, jenis, mode, lokasi, pembicara, poster}]` yang akan datang |
| `undang` | `id_orang, id_event, whatsapp?` | `{id_undangan}` atau `ok:false` kalau sudah dua kali diundang. `whatsapp` mengisi nomor calon kalau sebelumnya kosong |
| `usulanSaya` | | `usulan [{id_orang, nama, bidang, tahap, punya_wa, whatsapp, bisnis, jumlah_undangan, jadwal_cs, status_undangan, acara_undangan, tanggal_undangan}]` nama yang diajukan sendiri |
| `undanganSaya` | | `undangan [{id_undangan, nama_depan, bidang, acara, tanggal, status}]`. `status` = `Bergabung` bila tamunya sudah anggota |
| `pengumuman` | | `pengumuman [{id_pengumuman, judul, isi, poster, tanggal_tayang, tanggal_berakhir, oleh}]` yang sedang tayang, terbaru di atas |
| `papan` | | `pengundang [{nama_depan, jumlah, saya}]`, `sponsor [{nama_depan, jumlah, saya}]`, `dampak [{nama_depan, undangan, hadir, bergabung, saya}]` (Impact Board, sejak awal: tamu unik yang diundang, tamu unik yang hadir sebagai Visitor, anggota yang disponsori; hanya yang punya angka). Khusus LT dan LDC: `belum_ronde [nama_depan]` anggota yang belum mengundang di ronde ini |
| `riwayatRonde` | | `ronde [{nomor, mulai, selesai, berjalan, undangan, tamu_bod, tamu_lunch, hadir_bod, hadir_lunch, bergabung, pengundang [{nama_depan, jumlah, saya}]}]`, ronde berjalan paling atas, paling banyak 26 ronde. `undangan` dihitung menurut tanggal undangan (tamu unik). `tamu_*` (Terdaftar atau Hadir) dan `hadir_*` (Visitor di `Hadir`) menurut tanggal acara, dipisah BOD dan Lunch Networking. `bergabung` menurut `tanggal_bergabung`. Hanya membaca |
| `timPapan` | | `{aktif, mulai, tim_maks, saya {tim, nama, peringkat, dari} atau null, ronde {mulai, selesai, tim [{tim, nama, anggota, tamu, gabung, hadir, jatah, persen, unggul, skor}]}, riwayat [{mulai, juara, nama}], total [...]}`. Bila tim belum dimulai: `{aktif:false}`. Hanya membaca |
| `timDaftar` | | LDC saja. `{aktif, mulai, tim_maks, jumlah_anggota, tim [{tim, nama, anggota [{id_orang, nama, bidang}]}], belum}`. Hanya membaca |
| `timAtur` | `tindakan` (`seimbangkan` atau `pindah`), `id_orang`, `tim` | LDC saja. `seimbangkan` membagi semua anggota rata dan memulai tim bila belum. `pindah` memindahkan satu anggota ke tim 1 sampai jumlah tim + 1 |
| `tamuPekanIni` | | `acara_ronde [{id_event, tanggal, jam_mulai, jam_selesai, nama_acara, jenis, mode, lokasi, pembicara, poster}]` acara ronde ini, `tamu [{nama, bidang, sphere, pengundang, acara, jenis, tanggal, jam_mulai, status, bergabung}]` tamu berstatus `Terdaftar` atau `Hadir` di acara ronde ini. Tanpa nomor telepon |
| `daftarAnggota` | | `anggota [{nama, bidang, sphere, jenis_anggota, sponsor, tanggal_bergabung}]` tanpa kontak |
| `slotCS` | | `slot [{id_slot, waktu, tanggal, jam, tempat, pic, pic_id, pic_ldc, status, id_orang?, nama?, tahap?}]` 4 pekan ke depan. Anggota: jam `Kosong` dan pesanan calonnya sendiri. LT: semua, ditambah `bidang, whatsapp, bisnis, pengundang, saya_dampingi, boleh_hapus`; semua slot memuat `pendamping []` nama depan, `pewawancara [...]`, `perlu_hasil [{id_orang, nama, waktu, pic}]` |
| `pesanSlot` | `id_orang, id_slot` atau `waktu` (LT saja), `whatsapp?`, `pic?`, `tempat?` | `{waktu, tempat, pic}`. Calon menjadi `Coffee_Scheduled` |
| `batalSlot` | `id_orang` | `{tahap}` calon kembali ke `Attended`, `Invited`, atau `Listed` sesuai riwayatnya |

### 6.2 Khusus LT dan LDC

| action | Masukan | Balasan |
|---|---|---|
| `calonSaya` | `semua?` (LDC) | `calon [{id_orang, nama, bisnis, id_kursi, bidang, tahap, whatsapp, hari_diam, pic, jadwal_cs}]` |
| `jadwalCS` | | `cs [{id_orang, nama, bidang, pic, jadwal_cs, whatsapp}]` coffee session mendatang |
| `tindakLanjut` | `id_orang, tahap, catatan?, jadwal_cs?` (wajib bila tahap `Coffee_Scheduled`, sekaligus membuat baris `Jadwal_CS`), `id_kursi?` | `{tahap}` |
| `tambahSlot` | `tanggal, jam[]` (HH:MM), `pendamping[]?`, `tempat?`. PIC selalu yang membuka | `{dibuat}` |
| `hapusSlot` | `id_slot` (hanya yang `Kosong`, oleh PIC atau LDC) | `{ok}` |
| `dampingiSlot` | `id_slot, ikut` | `{ikut}` LT ikut atau batal mendampingi |
| `regroup` | | `founding {jumlah, target}`, `driver {jumlah, target, daftar [{id_orang, nama, tahap, bidang}], rekomendasi [...], hampir [...]}`, `lt [{nama_depan, total, ronde, target}]`, `kursi_tanpa_calon`, `calon_diam [{nama, pic, hari}]` |
| `daftarHadir` | `id_event` | `orang [{id_orang, nama, peran, hadir}]` |
| `infoBayar` | `b` (kode_bayar) | Publik. `{nama, acara, bayar {kode, biaya, rekening {bank, nomor, nama}, status}}`. `daftarTamu` mengirim `bayar` yang sama |
| `unggahBukti` | `b`, `data` (base64 JPG, PNG, WebP, PDF, maksimal 5 MB) | Publik, dibatasi lajunya. `{status: 'Menunggu'}` |
| `lihatBukti` | `id_event`, `id_orang` | LT dan LDC. `{jenis, data}` |
| `tandaiBayar` | `id_event`, `id_orang`, `status` (`Lunas`, `Ditolak`, kosong) | LT dan LDC. `{status}` |
| `checkin` | `id_event, id_orang, hadir` | `{hadir}` |
| `anggota` | | `anggota [{id_orang, nama}]` untuk pemilih sponsor |
| `tulisPengumuman` | `judul` (maks 80), `isi` (maks 1000), `poster?` (https), `tanggal_berakhir?` (YYYY-MM-DD), `id_pengumuman?` (mengubah) | `{id_pengumuman}` |
| `hapusPengumuman` | `id_pengumuman` | `{}` |
| `ubahAcara` | `id_event, pembicara?` (maks 120), `poster?` (https) | `{pembicara, poster}` |
| `perluCek` | | `perlu_cek [{id_response, nama, whatsapp, bisnis, perusahaan, acara {id_event, nama_acara, jenis, tanggal, jam_mulai}, pengundang, waktu, kandidat {id_orang, nama, bidang, tahap, punya_wa}}]`, `tanpa_pengundang [{id_undangan, id_orang, nama, bidang, acara, waktu}]`, `jumlah` |
| `selesaikanCek` | `id_response, keputusan` (`sama` atau `beda`) | `{id_orang, status_cocok}`. `sama`: nomor tersimpan di baris kandidat, undangannya menjadi `Terdaftar` di acara pilihan Form. `beda`: baris `Master` dan `Undangan` baru (`sumber` `form`). Ditolak bila nomor sudah milik orang lain |
| `tetapkanPengundang` | `id_undangan, id_pengundang` (`id_orang` anggota, LT, atau LDC; atau `Walk-in`) | `{id_pengundang}` |
| `kandidatDriver` | | `orang [{id_orang, nama, tahap, bidang, driver}]` anggota dan calon aktif, tanpa kontak |
| `tandaiDriver` | `id_orang, driver` (true atau false) | `{driver}`. Tidak bisa menandai orang yang sudah keluar (Declined, Rejected, Joined_Other) |
| `kontak` | | `anggota [{id_orang, nama, jenis, tahap, bidang, whatsapp}]` member chapter, `calon [...]` calon aktif. Tanpa email dan catatan |
| `orangSemua` | | **LDC.** `orang [{id_orang, nama, jenis (LDC/LT/Member/Prospect/Closed), tahap, bidang, whatsapp, sumber, sponsor, diajukan, pic, masuk, bergabung, undangan, hadir, kode (aktif/nonaktif/belum/'')}]`, `setelah_esm`. Semua orang di `Master` sejak awal; kode akses tidak ikut |
| `orangDetail` | `id_orang` | **LDC.** `orang {...}`, `akses {ada, kode, peran, aktif, terakhir_masuk}`, `bisa_akses`, `diundang_ke[]`, `hadir[]`, `wawancara[]`, `mengundang {jumlah, tamu_hadir}` |
| `tambahOrang` | `jenis` (`LT` atau `Anggota`), `nama`, `whatsapp`, `bisnis`, `id_kursi` dan `id_sponsor` (default `BNI`) untuk Anggota | **LDC.** LT baru (kategori `LT`, tanpa kursi) atau member yang masuk langsung dari luar chapter (`sumber` = `Luar chapter`, tahap `Anggota`). Membuat baris `Akses`. Hasil: `id_orang`, `akses {kode, aktif}`, `whatsapp` |
| `ubahOrang` | `id_orang` + salah satu dari `nama`, `whatsapp`, `bisnis`, `perusahaan`, `catatan`, `id_kursi`, `id_sponsor` | **LDC.** Kursi harus kosong, nomor tidak boleh milik orang lain |
| `aturAkses` | `id_orang`, `tindakan` (`buat`, `ulang`, `matikan`, `hidupkan`) | **LDC.** `ulang` membuat kode baru dan mematikan yang lama. Akses sendiri tidak bisa diubah |
| `tambahKursi` | `id_orang` (member yang sudah join), `kursi_baru {bidang, singkat, baris}` | **LT dan LDC.** Membuat seat baru di tab `Klasifikasi` (id `K65` dan seterusnya, `aktif` TRUE) dan memindahkan member ke sana; seat lamanya kosong kembali. Bidang tidak boleh kembar dengan seat yang ada, `baris` harus salah satu dari 1 sampai 8 |
| `tambahAcara` | `jenis` (`BOD`, `Lunch Networking`, `ESM`, `Other`), `tanggal`, `jam_mulai`, `jam_selesai`, `mode`, `lokasi`, `kapasitas`, `nama_acara` (untuk `Other`), `ulang` (1 sampai 12 pekan) | **LT dan LDC.** Menambah baris di `Events` (`id_event` berikutnya, `status` Terbuka, `tampil_di_form` TRUE). Acara yang sudah ada (jenis, tanggal, jam sama) dilewati. Hasil: `dibuat`, `dilewati`. Kolom `tanggal`, `jam_mulai`, `jam_selesai` ditulis sebagai teks |
| `acaraCheckin` | | **LT dan LDC.** Acara tiga pekan ke belakang sampai dua pekan ke depan (tanpa yang batal) untuk absen, dengan `hadir` per acara dan `hari_ini` |
| `ubahKursi` | `id_kursi` + salah satu dari `bidang`, `singkat`, `baris`, atau `matikan` (true) | **LDC.** Mengubah nama klasifikasi, nama kotak (paling banyak 16 huruf), memindahkan ke baris 1 sampai 9 (ikut `sphere` baris itu), atau mematikan seat (`aktif` FALSE) hanya bila kosong dan tanpa calon. `bidang` tidak boleh sama dengan seat aktif lain |
| `aktifkanKodeAnggota` | | **LDC.** Menghidupkan kode semua member dan membuat yang belum punya. Dipakai sesudah ESM |
| `gantiKodeSaya` | `kode_lama`, `kode_baru` | **LDC.** Mengganti kode sendiri. 6 sampai 8 huruf atau angka, unik, tidak mudah ditebak (kurang dari 4 karakter berbeda, deret angka, pola `LDC001` ditolak). Kode lama harus diketik ulang |
| `ulangSemuaKode` | `konfirmasi` (`RESET`) | **LDC.** Darurat: semua kode selain milik LDC diganti kode baru acak 6 karakter, kode lama mati, status `aktif` tidak berubah. Hasil: `daftar [{id_orang, nama, peran, whatsapp, kode, aktif}]` |
| `bacaPengaturan`, `ubahPengaturan` | `kunci`, `nilai` | **LDC.** Hanya kunci dalam daftar putih: `fase`, `tanggal_esm`, `tanggal_grand_launch`, `tautan_zoom_cs`, `tautan_form`, `target_*`, `driver_*` |
| `lihatTab` | `tab` | **LDC.** Baca saja, 150 baris terbaru. Hanya tab `Undangan`, `Hadir`, `Events`, `Wawancara`, `Jadwal_CS`, `Responses`, `Butuh`, `Lencana`, `Pengumuman`, `Log`. `Master` dan `Akses` tidak lewat sini |
| `jadikanAnggota` | `id_orang, id_kursi` (wajib bila calon belum punya kursi), `id_sponsor` | `{jenis_anggota, kursi}` |

### 6.3 Khusus LDC

| action | Masukan | Balasan |
|---|---|---|
| `ringkas` | | `angka {...}`, `peringatan [{teks, menyala}]` sesuai `06-papan-angka.md` |

### 6.4 Aturan wajib

1. Tidak pernah mengirim WhatsApp, email, atau catatan orang lain ke peran `Anggota`. LT dan LDC boleh melihat nama,
   klasifikasi, dan nomor WhatsApp semua member dan calon aktif (aksi `kontak`), tetap tanpa email dan catatan.
2. Papan dan kursi hanya memuat nama depan. Pengecualian: LDC tampil dengan nama lengkap, "Dedy Dahlan", di semua daftar dan papan (tanpa akhiran "(LDC)", sejak 13 Oktober 2026). Pengecualian: `tamuPekanIni` dan `daftarAnggota` memuat nama
   lengkap dan bidang untuk semua anggota (keputusan Coach Dedy), tetap tanpa nomor telepon.
3. Kode salah: setelah 20 kali gagal dalam 10 menit dari semua sumber, semua `masuk` dikunci 10 menit
   dan Coach Dedy diberi tahu. (Kode yang salah tidak bisa dikaitkan ke orang tertentu.)
4. Semua aksi tulis dicatat di `Log`.
5. Script Properties yang dipakai `Api.js`: `DATA_SHEET_ID` (ID sheet `Optima - Data Chapter`).
   `ADMIN_PIN` hanya untuk tampilan lama.

## 7. Riwayat

| Tanggal | Perubahan | Disetujui |
|---|---|---|
| 2026-10-04 | Versi 1 | menunggu Coach Dedy |
| 2026-10-04 | Putaran 2: target 52, daftar 20 sampai 40 nama untuk semua, tanpa poin, kolom `jadwal_cs`, aksi `tamuPekanIni`, `jadwalCS`, `daftarAnggota`, kursi boleh kosong | menunggu Coach Dedy |
| 2026-10-04 | Tambah aksi `usulanSaya`, parameter `whatsapp` di `undang`, aturan format Plain text | menunggu Coach Dedy |
| 2026-10-05 | Jadwal coffee session: kolom `tempat`, `dipesan_oleh` di `Jadwal_CS`, aksi `slotCS`, `tambahSlot`, `hapusSlot`, `pesanSlot`, `batalSlot`, pengaturan `tautan_zoom_cs`. Anggota boleh mengundang langsung ke coffee session. Opsi `Tidak Ada` di Form | menunggu Coach Dedy |
| 2026-10-05 | Coach Dedy pewawancara utama, LT pendamping (kolom `pendamping`, aksi `dampingiSlot`), LT boleh membuka jam hanya untuk wawancara berdua | menunggu Coach Dedy |
| 2026-10-11 | Jalur Gold sebagai angka nyata (`Pengaturan.target_gold`, `saya.target_gold`). Tab `Pengumuman`, kolom `pembicara` dan `poster` di `Events`, aksi `pengumuman`, `tulisPengumuman`, `hapusPengumuman`, `ubahAcara`, `tamuPekanIni.acara_ronde`. `Api.js` membuat tab dan kolom baru otomatis | Coach Dedy, 11 Oktober 2026 |
| 2026-10-11 | Layar LT untuk pendaftar Form: kolom `id_response`, `id_pengundang`, `id_kandidat`, `id_orang_hasil` di `Responses`, nilai `Walk-in` di `Undangan.id_pengundang`, aksi `perluCek`, `selesaikanCek`, `tetapkanPengundang` | Coach Dedy, 11 Oktober 2026 |
| 2026-10-11 | Impact Board: `papan` memuat `dampak`, dan `belum_ronde` untuk LT | Coach Dedy, 11 Oktober 2026 |
| 2026-10-11 | Riwayat per ronde: aksi `riwayatRonde` | Coach Dedy, 11 Oktober 2026 |
| 2026-10-13 | Kompetisi Tim: kolom `Master.tim`, kunci `tim_maks` dan `tim_mulai`, aksi `timPapan`/`timDaftar`/`timAtur`; menu More dirapikan (Insights) | Coach Dedy, 13 Oktober 2026 |
| 2026-10-15 | Pesan konfirmasi H-1 untuk visitor terdaftar (Team, Check-in, tombol Confirm), pengaturan `tautan_zoom_bod`, `zoom_bod_id`, `zoom_bod_kode`, `form_entry_pengundang`, tautan Form dengan pengundang terisi, lampu ESM lewat di Summary, sinkron pilihan Form sesudah tambah orang | Coach Dedy, 15 Oktober 2026 |
| 2026-10-15 | Pilihan acara di Form hanya yang terdekat (`Events.tampil_di_form` diatur otomatis tiap 5 menit), aksi `geserAcara` (LDC), tanggal ESM di Settings dan acara ESM di Events saling sinkron | Coach Dedy, 15 Oktober 2026 |
| 2026-10-11 | Penanda driver: kolom `Master.driver`, `Pengaturan.target_driver`, aksi `kandidatDriver`, `tandaiDriver`, `regroup.driver`, lampu peringatan driver di `ringkas` | Coach Dedy, 11 Oktober 2026 |
| 2026-10-11 | Rekomendasi driver otomatis: tiga pilar (komit, network, pengaruh), ambang di `Pengaturan` (`driver_*`), `regroup.driver.rekomendasi` dan `hampir` | Coach Dedy, 11 Oktober 2026 |
| 2026-10-12 | LDC dan LT bukan member chapter (`tahap` kosong, tanpa kursi). Aksi `kontak` untuk LT dan LDC: nama, klasifikasi, nomor WhatsApp member dan calon aktif | Coach Dedy, 12 Oktober 2026 |
| 2026-10-12 | Menu LDC (More): People, Settings, Data. Kode akses dibuat otomatis saat seseorang menjadi member (belum aktif sebelum ESM; `aktifkanKodeAnggota` menghidupkan). LT baru dan member dari luar chapter ditambah langsung oleh LDC. `jadikanAnggota` mengembalikan `akses` dan `whatsapp`. Aksi `orangSemua`, `orangDetail`, `tambahOrang`, `ubahOrang`, `aturAkses`, `aktifkanKodeAnggota`, `bacaPengaturan`, `ubahPengaturan`, `lihatTab` | Coach Dedy, 12 Oktober 2026 |
| 2026-10-12 | Aksi `gantiKodeSaya` dan `ulangSemuaKode` (LDC). Kode lupa untuk satu orang tetap lewat `aturAkses` `ulang` | Coach Dedy, 12 Oktober 2026 |
| 2026-10-12 | Seat baru hanya untuk member yang sudah join: parameter `kursi_baru` pada `jadikanAnggota`, `tambahOrang`, `ubahOrang`, dan aksi `tambahKursi`. Calon yang klasifikasinya belum ada tetap tanpa seat, bisnisnya ditulis bebas di `Master.bisnis`; LT melihatnya di `kursi.tanpa_kursi`. LT dan LDC tanpa gamifikasi: `beranda.lencana` kosong, menu Board hanya untuk member | Coach Dedy, 12 Oktober 2026 |
| 2026-10-12 | `Api.js`: simpanan sementara 45 detik per tab (`CacheService`), versi per tab dinaikkan oleh tulisan app, `api_bersihkanCache_()` untuk kode Lapis yang menulis ke sheet. Tidak ada perubahan API atau sheet | Coach Dedy, 12 Oktober 2026 |
| 2026-10-12 | `Api.js`: simpanan tab 10 menit, `api_panaskan_` (pemicu 5 menit), `api_saatEdit_` (onEdit), `api_pasangPemicu_()` untuk memasang keduanya. Tidak ada perubahan API atau sheet | Coach Dedy, 12 Oktober 2026 |
| 2026-10-13 | LT dan LDC menambah dan mengubah jadwal dari app (`tambahAcara`, `ubahAcara` untuk tanggal, jam, format, lokasi, batal), absen untuk acara tiga pekan terakhir (`acaraCheckin`), kehadiran per member di `orangDetail.kehadiran`. Nomor WhatsApp bisa diketuk di semua daftar | Coach Dedy, 13 Oktober 2026 |
| 2026-10-13 | Baris 9 Retail & Home Services (`K65` sampai `K68`); nama kotak diganti: Builder jadi Contractor, Joinery jadi Furniture, Painting jadi Artwork, Advisor jadi HR Consultant | Coach Dedy, 13 Oktober 2026 |
| 2026-10-13 | Aksi `ubahKursi` (LDC): edit nama seat, pindah baris, hapus seat kosong, lewat tombol Edit seat di dalam lembar seat (bukan di papan) | Coach Dedy, 13 Oktober 2026 |
