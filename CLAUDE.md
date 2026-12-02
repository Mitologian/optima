# BNI Optima · catatan kerja untuk Claude

App pendamping peluncuran chapter BNI yang dipimpin Coach Dedy Dahlan sebagai Launch Director Consultant
(LDC). `Optima` masih nama kerja, menunggu konfirmasi National Director.

**Baca `KONTRAK.md` lebih dulu.** Itu sumber kebenaran untuk sheet, API, fase, dan aturan permainan.

## Keputusan yang sudah diambil (4 Oktober 2026)

- Arsitektur dominan di repo: PWA di `web/`, Apps Script hanya API dan otomasi.
- Claude memegang `web/` dan `apps-script/Api.js`. Lapis (agen di mesin kantor Coach Dedy) memegang sheet,
  Form, Telegram, otomasi lain, dan `clasp push/deploy`. Claude tidak bisa menaikkan ke Apps Script.
- **Jadwal peluncuran 2027 (3 Desember 2026, Coach Dedy, dokumen BNI-Optima-Launch-Schedule-2027).** Day 1 Rabu 13 Januari 2027. Fase 1 Coffee Session (M1 sampai M8, target **20+ Founding**), libur Lebaran 10 dan 17 Maret, **ESM 24 Maret** (transfer ownership), Fase 2 BOD tiap Rabu 31 Maret sampai 21 April (target **40+ Core Group** pada 21 April), Fase 3 Core Group Training 28 April, 5 dan 12 Mei (Letter Campaign, penunjukan dan training Leadership Team), libur Waisak 19 Mei, Mock Launch Selasa 25 Mei, **Soft Launch 26 Mei**, follow up 2 Juni, **Grand Launch 9 Juni 2027 (51+ members)**. Di Settings: `tanggal_esm` 2027-03-24, `tanggal_core_group` 2027-04-21, `tanggal_grand_launch` 2027-06-09, `target_founding` 20, `target_cgt` 40, `target_launch` 51. Grafik Chapter Mission memakai tiga titik rencana: ESM, Core Group, Launch.
- **Arti milestone (16 Oktober 2026, Coach Dedy).** ESM: kickoff awal, saat member masuk app untuk pertama kali dan mulai bisa mengundang; wajib bagi semua member yang sudah bergabung, jadi bukan acara tamu dan tidak tampil di halaman daftar. Core Group (40 anggota, 21 April): jumlah member cukup untuk memulai Core Group Training. Grand Launch (51): peluncuran final.
- Tampilan app dibedakan menurut **peran** (LDC, LT, anggota), bukan menurut fase. Sebelum ESM hanya LDC dan LT yang punya kode, jadi otomatis hanya mereka yang memakai. Kode anggota dibagikan setelah ESM. `Pengaturan.fase` tetap ada, tetapi hanya untuk target Misi Chapter (20, 40, 51) dan label Founding atau Core Group. Setiap orang mengisi **20 sampai 40
  nama**, terikat ke kursi atau "bidang belum pasti".
- **LDC dan LT adalah pendiri, bukan member BNI Optima.** Mereka tidak punya kursi, tidak masuk daftar member, Misi Chapter, sponsor, atau kandidat driver. LT dan LDC boleh melihat nama, klasifikasi, dan nomor WhatsApp semua member dan calon (More, Contacts).
- **Menu LDC (Team, More): People, Settings, Data.** Satu app, bukan app terpisah. LDC melihat semua orang sejak awal (Master) beserta riwayat, menambah LT dan member dari luar chapter, membuat dan mengirim kode akses lewat WhatsApp. Kode member dibuat otomatis saat menjadi member, aktif setelah ESM (LDC menghidupkan sekaligus). Data viewer baca saja. Tidak ada editor sel bebas, supaya aturan data tetap dijaga.
- **LDC dan LT tanpa gamifikasi.** Tidak ada lencana, Gold path, atau menu Board bagi mereka. Daftar "belum mengundang ronde ini" ada di Team, More, Round history. Chapter Mission tetap tampil sebagai kemajuan chapter.
- **Seat dan klasifikasi (diperbarui 30 November 2026, Coach Dedy).** Klasifikasi di Add a name memakai isian ketik dengan saran seat kosong. Bila bidangnya belum ada, pilih "+ Add as a new seat": semua peran (member, LT, LDC) boleh, seat dibuat bersama calonnya tanpa memilih contact sphere. Seat itu masuk baris khusus "New classifications" (baris 10, di bawah 9 contact sphere) dan LDC memindahkannya ke sphere yang benar lewat Edit seat, supaya baris 1 sampai 9 dan status "Row complete" tidak terganggu. Nama seat yang sudah ada ditolak. Tombol + seat di halaman Seats (LT dan LDC) bisa untuk member maupun calon aktif, orangnya pindah ke seat baru. Seat kosong tanpa calon dibersihkan LDC lewat Edit seat. Seat baru juga tetap bisa dibuat lewat "New classification" saat menjadikan member atau menambah member langsung.
- **Tanpa poin.** Hanya angka nyata (undangan, tamu hadir, sponsor) dan lencana.
- Semua anggota melihat nama lengkap dan bidang tamu yang terdaftar hadir Rabu itu, tanpa nomor telepon.
- Notifikasi hanya di dalam app (sorotan saat app dibuka).
- Gamifikasi: Misi Chapter (gerbang 20, 40, 51, dengan grafik garis), Papan Kursi (9 baris contact sphere: 8 baris x 8 kursi dan baris 9 Retail & Home Services dengan 4 kursi, total 68),
  Ronde Rabu (satu undangan per pekan), 5 lencana, papan pengundang ronde ini, dinding sponsor.
- **Tim (13 Oktober 2026).** Kompetisi antar tim, dimulai LDC saat ESM (People, Teams, Set up teams): minimal 3 tim dibagi rata menurut urutan bergabung, tim baru dibuka bila semua tim penuh (`tim_maks`, default 10). Anggota baru masuk tim terkecil. Hanya LDC yang memindahkan (`timAtur`). Tiga ukuran per ronde dan sepanjang waktu: tamu hadir, anggota yang bergabung, kehadiran BOD anggota sendiri, dibandingkan per anggota. Tampil sebagai satu kartu di Board (dua tab yang sama) dan satu baris di Home anggota. LDC dan LT tidak punya tim.
- **Konfirmasi H-1 (15 Oktober 2026).** Setelah visitor mendaftar lewat Form, LDC atau LT mengirim pesan konfirmasi dengan detail Zoom: Team, Check-in, tombol Confirm pada visitor berstatus Terdaftar. Teks pesan dibuat app (nama pengundang, tanggal, jam, Zoom dari Settings) dan bisa disunting sebelum dikirim. Tanggal ESM dan jadwal Rabu berubah-ubah, jadi keduanya diatur manual oleh LDC di Settings dan Events; app tidak mengganti fase otomatis, hanya menyalakan lampu di Summary bila tanggal ESM sudah lewat dan fase masih Pembentukan.
- **Jadwal berubah (15 Oktober 2026).** Form tamu hanya menampilkan acara terdekat (BOD pagi dan Lunch Networking siang Rabu berikutnya): `Events.tampil_di_form` diatur otomatis oleh `api_segarkanJendelaForm_()` (pemicu 5 menit). LDC menggeser seluruh jadwal lewat More, Announcements, Events, Shift dates. Tanggal ESM di Settings dan acara ESM di Events saling mengikuti.
- **Alur member disederhanakan (16 Oktober 2026).** Member hanya menambah calon kapan saja, menyapa dengan template sapaan (Say hi, di daftar calon, tanpa mencatat apa pun), dan mengundang lewat satu tombol Invite: BOD, Lunch Networking, atau Coffee session. BOD dan Lunch memakai satu pesan undangan bertemplat tetap yang diisi dari detail acara (`Events.pembuka`, `judul_topik`, `pembicara`, `biaya`, `tautan_lokasi`, ditulis LT atau LDC; biaya hanya tampil bila diisi) dan memuat link pendaftaran pribadi. Undangan tercatat saat pesan dibuka atau disalin. Status Registered muncul sendiri saat tamu mengisi halaman. Coffee session: member boleh memilih slot terbuka atau membuat waktu baru yang sudah disepakati dengan Coach Dedy lewat WhatsApp (dipegang LDC, tampil di Schedule), dan mengonfirmasi jam kepada calon. Konfirmasi H-1 oleh LT dan LDC tetap. Tidak ada lagi 4 pesan berurutan.
- **Satu pintu pendaftaran tamu (15 Oktober 2026).** Google Form diganti halaman `daftar/` (publik, tanpa kode akses) dengan tautan pribadi per member: `daftar/?m=<Master.kode_ajak>`. Tamu yang mendaftar langsung tercatat sebagai Terdaftar (`sumber=daftar`) di database yang sama, atas nama pengundang pemilik tautan. Aksi publik `infoDaftar` dan `daftarTamu` (pembatas laju `db.batasi`, honeypot). Member meneruskan poster seperti biasa dengan caption dari This week, Links to share. Tautan Form lama dan sinkron dropdown Form menjadi warisan.
- **Perbaikan setelah uji coba (23 Oktober 2026).** Kanan atas app menampilkan nama depan yang sedang login, bukan peran. Halaman `daftar/` custom (bukan Google Form, jadi desain Form lama tidak perlu diubah): judul BNI Optima Chapter, hero dengan keunggulan singkat, rincian acara mengikuti pilihan (poster, topik, deskripsi, pembicara, biaya, tempat), email dan nama bisnis wajib. Foto hero opsional di `daftar/hero.jpg`. Sheet tetap satu sumber data (`Master`), ditambah tiga tab baca-saja yang disusun otomatis oleh `api_segarkanTampilan_()`: Tim Peluncuran (LDC dan LT), Member, Visitor (calon dan tamu), berisi nama lengkap, nama bisnis, bidang, WhatsApp, email, sponsor atau pengundang, dan status sekarang.
- **Jalur status visitor (24 Oktober 2026).** Satu jalur dengan nama yang sama di semua tempat: Registered (otomatis dari halaman daftar), Present (Check-in, Rabu), To interview (Interviews, tab Present, Set interview), Applied (tab To interview), Joined (tab Applied). Tab Interviews: Prospect, Present, To interview, Applied, Closed. Setelah hadir, pesan coffee session memakai varian "After visit" (terima kasih dan tanya kesiapan) lalu "Confirm" (jam dan Zoom, mengikuti Zoom Rabu bila Zoom coffee kosong). Member sponsor melihat status yang sama di My list. Event, This week mengelompokkan visitor per acara dan Rabu, terlihat semua anggota tanpa nomor.
- **Grafik pertumbuhan (3 November 2026).** Chapter Mission di Home memakai sumbu waktu tetap: dari awal chapter (kegiatan pertama di Master) sampai tanggal Grand Launch di Settings. Garis anggota tumbuh ke kanan seiring waktu (satu titik per ronde Rabu, dihitung dari tanggal bergabung) dan naik seiring anggota baru. Jalur rencana putus-putus menuju gerbang ESM pada tanggal ESM, Core Group pada `tanggal_core_group`, dan Launch pada tanggal Grand Launch, ditambah garis gerbang 20, 40, 51. Saat belum ada member, garis datar di nol dengan penanda hari ini.
- **Umpan balik simpan dan kecepatan (9 November 2026).** Setiap aksi tulis menampilkan pil "Saving..." langsung (lalu "Saved" atau "Not saved"), tombol redup selama menyimpan supaya tidak terkirim dua kali, dan garis tipis di atas menandai bacaan yang lambat. Di server, tab tampilan sheet disusun lewat pemicu satu kali di latar belakang (`api_jadwalkanTampilan_`), bukan di dalam aksi simpan, dan dropdown Google Form lama (`sinkronPilihan`) hanya dijalankan bila jendela acara berubah.
- **Pengundang berbeda dari sponsor (19 November 2026, LDC; diperluas ke seluruh Launch Team 22 November 2026).** Yang menambah nama tetap tercatat sebagai pengundang (`Master.diajukan_oleh`). Saat LDC atau LT menambah calon atau mengubah detailnya ada centang kecil "Sponsor is not me": dipilih member chapter ini, LDC atau LT, BNI Indonesia, atau orang luar dengan nama dan chapter (`Luar: Nama (Chapter)`). Disimpan di `Master.sponsor_rencana`, kosong berarti sponsor mengikuti pengundang. Saat calon Joined, isian sponsor terisi dari sponsor rencana (atau pengundang bila kosong) dan tetap bisa diubah. Kredit sponsor tetap dihitung dari `Master.id_sponsor` yang tersimpan saat Joined. Tab Visitor di sheet menampilkan kolom Sponsor.
- **Susunan menu dan Scripts (2 Desember 2026, Coach Dedy).** Tab bawah "This week" menjadi **Event** dengan dua tab: *This week* (program dan visitor ronde ini, terdaftar dan hadir) dan *Next event* (rincian BOD dan Lunch berikutnya, poster, teks undangan dengan link pribadi siap salin atau bagikan, Links to share). LT dan LDC mengatur acara di Next event (Add event, Edit, Shift dates untuk LDC); Announcements kini hanya pengumuman. Halaman **Scripts** (`#skrip`, dibuka dari My list) memuat semua pesan dalam urutan perjalanan calon: Say hi, balasan keberatan, undangan coffee session, undangan BOD atau Lunch, pengingat H-1 (LT dan LDC), undangan interview setelah hadir, pesan diterima (`PESAN_DITERIMA`, tampil setelah teksnya diisi), pesan kode akses (LDC). Hanya untuk dibaca dan disalin; mencatat undangan tetap lewat Invite pada nama. Team, More dikelompokkan: Chapter (People, Announcements), Review (Insights), Admin khusus LDC (Settings, Sheet data). LT dan LDC sama-sama melihat "People". Di lembar Invite, "Say hi first" menjadi tombol.
- **Pesan diterima dan data singkat (2 Desember 2026, Coach Dedy).** Tombol Applied (Interviews, To interview) bagi **LDC saja** membuka pesan diterima sebagai Core Member (`lembarDiterima`): sapaan Pak/Bu, kurs KMK, tanggal berlaku kurs (dari dan sampai, terisi awal Rabu sampai Selasa minggu ini), dan due date pembayaran (terisi awal +4 hari) diisi manual setiap kali, total = USD 920 x kurs + Rp 500.000 (`BIAYA_USD`, `BIAYA_TRAINING`). Klasifikasi, nama bisnis, dan sponsor bisa disunting. Open WhatsApp sekaligus menandai Applied. Form PDF dilampirkan manual (WhatsApp tidak bisa melampirkan lewat link), app mengingatkan. LT menekan Applied tanpa pesan. Pesan "data singkat" (nama, WA, email, perusahaan, bidang, lama beroperasi, pemilik atau di akte) menjadi langkah terakhir "Short form" di lembar coffee session dan interview, dan ada di Scripts.
- **Poster ikut terkirim (2 Desember 2026).** Poster acara tampil di Event, Next event dan di lembar Invite. Tombol "Share with poster" (Next event) dan "Send with poster" (lembar Invite) membuka lembar berbagi HP (Web Share API) dengan gambar poster dan teks undangan berisi link pendaftaran pribadi; pengguna memilih WhatsApp dan orangnya. Gambar diambil lebih dulu saat layar dibuka (`siapkanPoster`), teks juga disalin sebagai cadangan. Bila HP atau sumber gambar tidak mengizinkan, kembali ke teks saja. Tautan wa.me dengan nomor tidak bisa membawa gambar. Link pendaftaran: setiap orang punya link pribadi (`daftar/?m=<kode_ajak>`); LT dan LDC juga punya General link.
- Jalur Gold (6 member baru) kembali sebagai angka nyata, bukan poin (keputusan Coach Dedy, 11 Oktober). Pengumuman dan info acara (pembicara, poster) ada di app, ditulis LT.
- Dibuang dari app Ventura: poin, tim dan bonus tim, persentase konversi, member
  mengundang ke coffee session, PIN bersama, halaman terpisah. Brain jolter dan permintaan klasifikasi
  dilebur ke Papan Kursi.
- Referral (istilah BNI untuk potensi bisnis antar member) tidak dipakai di app. Yang dipakai: undangan
  dan sponsor.

## Prinsip tampilan

App harus tetap simpel, dilihat maupun dipakai. Menambah fitur berarti mengurangi atau menggabungkan yang lama.
Home hanya memuat satu langkah berikutnya, satu pengumuman, Chapter Mission (dengan Gold path), lencana, dan berita.
Board dua tab (This round, All time). Team empat tab (Interviews, Schedule, Check-in, More). Fitur yang jarang dipakai
masuk More.

## Kecepatan

Apps Script lambat (3 sampai 5 detik per panggilan). `web/app.js` memakai simpanan bacaan: jawaban terakhir dipakai langsung, diperbarui diam-diam di belakang, layar digambar ulang bila isinya berubah. Simpanan dan profil login juga disimpan di HP (`optima_cache`, `optima_awal`), jadi app yang dibuka ulang langsung menampilkan data terakhir sementara kode dicek di belakang. Keduanya dihapus saat keluar atau ganti kode. Aksi tulis mengosongkan simpanan. Daftar aksi bacaan ada di `BACA_CEPAT`; aksi baru yang hanya membaca harus ditambahkan di sana.

## Aturan bahasa di app dan dokumen

- Bahasa app: Inggris (dipakai di app, termasuk klasifikasi). Dokumen kerja untuk Coach Dedy tetap Bahasa Indonesia.
- Tampilan: latar putih, merah sebagai warna utama. Judul Helvetica/Arial, isi Plus Jakarta Sans. Satu tema terang.
- Tanpa em dash. Tanpa kata "kamu". Sapaan ke pengguna memakai nama atau kalimat tanpa kata ganti.
- Sebut "Coach Dedy", bukan "Dedy" saja, di teks yang dibaca orang lain.
- Di daftar dan papan nama LDC tampil lengkap: "Dedy Dahlan", tanpa akhiran "(LDC)" karena perannya sudah tampil sebagai label. Sapaan di Home tetap nama depan.

## Struktur repo

- Alamat app (GitHub Pages, dari branch `main`): https://mitologian.github.io/optima/ (dikonfirmasi Coach Dedy, 12 Oktober 2026). Root meneruskan ke `web/`.

- `web/` · PWA baru (HTML, CSS, JS biasa, tanpa build). `web/config.js` memuat alamat API; kosong = mode
  tiruan dengan data contoh dari `web/tiruan.js`.
- `apps-script/Api.js` · endpoint `doPost` sesuai `KONTRAK.md` bagian 6.
- `apps-script/` lainnya · app lama Ventura yang sudah dinamai Optima. Masih jalan, jangan diubah kecuali
  untuk keamanan. Dipensiunkan setelah app baru dipakai.
- `index.html`, `manifest.json`, `sw.js` di akar · pengalih ke `web/` (peralihan 12 Oktober 2026). `sw.js` hanya
  pembersih untuk perangkat yang masih menyimpan cangkang lama, lalu mencabut dirinya.
- `lama/index.html` · cangkang lama (iframe ke app lama), disimpan sebagai jalan kembali selama `Main.html` masih
  ada di proyek Apps Script. Hapus setelah app lama dipensiunkan.
- `data/klasifikasi-awal.csv` · draf 68 kursi.
- Skrip `.sh` di akar milik Lapis.

## Menguji

Mode tiruan: buka `web/index.html` lewat server statis (`python3 -m http.server` dari akar repo), lalu
`/web/?tiruan=1` (`web/config.js` kini berisi alamat API asli, jadi tanpa `?tiruan=1` app memanggil sheet sungguhan). Kode contoh: `LDC001` (Coach Dedy), `LT0001` (LT), `AGT001` (anggota). Tambahkan `?fase=BOD`
untuk melihat target Misi dan label anggota seperti setelah ESM.
