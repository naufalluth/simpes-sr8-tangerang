# Penyusunan User Stories & Acceptance Criteria
## Sistem Informasi Manajemen Peserta Didik & Sekolah — SR 8 Kabupaten Tangerang

Dokumen ini menjabarkan kebutuhan fungsional dari [PRD.md](./PRD.md) ke dalam daftar **Epic**, **User Stories**, **Prioritas (MoSCoW)**, dan **Acceptance Criteria** yang dapat langsung digunakan untuk perencanaan sprint, desain UI/UX, pengembangan, dan pengujian QA.

### Legenda Prioritas (MoSCoW)
- **Must Have (P0)**: Wajib ada di rilis MVP (Fase 1).
- **Should Have (P1)**: Penting dan ditargetkan pada Fase 2 (Profil 360° & Analitik).
- **Could Have (P2)**: Peningkatan lanjutan pada Fase 2 akhir / Fase 3.

---

## Epic 1: Autentikasi, Manajemen Akun & Otoritas Akses (Admin)

### US-001 — Login Aman ke Platform
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Pengguna Staf (Admin, Wali Asuh, Wali Kelas, Guru Mapel, Guru BK, Wakasek)**, saya ingin login menggunakan email/username dan kata sandi yang terverifikasi, agar hanya pihak resmi SR 8 Kabupaten Tangerang yang dapat mengakses data peserta didik.
- **Acceptance Criteria**:
  - **Given** pengguna berada di halaman login, **When** memasukkan kredensial yang valid dan akun berstatus aktif, **Then** sistem mengarahkan pengguna ke dashboard sesuai perannya.
  - **Given** akun berstatus nonaktif atau kredensial salah, **When** pengguna mencoba login, **Then** sistem menolak akses dengan pesan error generik (tanpa membocorkan apakah username ada) dan mencatat upaya gagal pada log.

### US-002 — Manajemen Akun Staf & Multi-Peran
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin membuat, mengubah, menonaktifkan akun pengguna serta menetapkan satu atau lebih peran pada satu akun, agar struktur penugasan nyata di sekolah (misalnya Guru Mapel yang merangkap Wali Kelas) dapat terakomodasi.
- **Acceptance Criteria**:
  - **Given** Admin membuka menu Manajemen Pengguna, **When** Admin membuat akun baru dan memilih peran `Guru Mapel` dan `Wali Kelas`, **Then** akun tersimpan dengan kedua peran tersebut dan langsung mewarisi izin gabungannya.
  - **Given** seorang staf berhenti bertugas, **When** Admin menonaktifkan akunnya, **Then** sesi aktif pengguna tersebut dihentikan dan akun tidak lagi bisa login, namun riwayat input/catatan sebelumnya tetap tersimpan atas namanya.

### US-003 — Pengaturan Penugasan Otoritas Data (*Data Scoping*)
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin menetapkan lingkup otoritas data untuk setiap akun (Wali Asuh ↔ Kelompok Asuh/Siswa, Wali Kelas ↔ Kelas, Guru Mapel ↔ Kelas & Mapel, Guru BK ↔ Kelas/Tingkat Binaan), agar setiap staf hanya dapat melihat data siswa yang berada di bawah tanggung jawabnya.
- **Acceptance Criteria**:
  - **Given** Admin menugaskan Ibu A sebagai Wali Kelas `VII-A` pada Tahun Ajaran aktif, **When** Ibu A membuka daftar siswa, **Then** sistem hanya menampilkan siswa yang terdaftar di kelas `VII-A`.
  - **Given** Ibu A mencoba membuka URL profil siswa kelas `VII-B` secara langsung, **When** permintaan dikirim ke server, **Then** server mengembalikan status `403 Forbidden` dan tidak menampilkan data siswa tersebut.

### US-004 — Konfigurasi Matriks Izin Dinamis (*Role & Permission Matrix*)
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Admin**, saya ingin mengatur hak akses detail (Lihat, Tambah, Ubah, Hapus, Ekspor) untuk setiap peran terhadap tiap modul data siswa, agar kebijakan privasi sekolah dapat disesuaikan sewaktu-waktu tanpa mengubah kode aplikasi.
- **Acceptance Criteria**:
  - **Given** Admin membuka halaman Matriks Izin, **When** Admin mencabut izin `Lihat Nilai Rapor` dari peran `Wali Asuh` lalu menyimpan, **Then** tab Nilai Rapor tidak lagi muncul bagi Wali Asuh dan endpoint API rapor menolak permintaan dari peran tersebut.

### US-005 — Reset Kata Sandi Pengguna oleh Admin
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin mereset kata sandi akun staf yang lupa password, agar operasional harian sekolah tidak terhambat.
- **Acceptance Criteria**:
  - **Given** seorang staf lupa kata sandi, **When** Admin menekan tombol Reset Password, **Then** sistem menghasilkan kata sandi sementara (atau tautan reset berbatas waktu) dan mewajibkan pengguna mengganti kata sandi saat login berikutnya.

### US-006 — Penentuan Tahun Ajaran & Semester Aktif
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin mengelola Tahun Ajaran dan Semester aktif serta memindahkan siswa saat kenaikan kelas, agar data historis tahun sebelumnya tetap utuh dan tidak tercampur dengan tahun berjalan.
- **Acceptance Criteria**:
  - **Given** Tahun Ajaran baru dibuka, **When** Admin mengaktifkan Tahun Ajaran `2026/2027 Semester Ganjil`, **Then** seluruh sesi absensi, penugasan kelas, dan input rapor baru otomatis terikat pada periode aktif tersebut, sementara data periode lama tetap dapat dilihat dalam mode arsip (*read-only*).

---

## Epic 2: Master Data Peserta Didik & Pengelolaan Barcode ID Unik

### US-007 — Pendaftaran Siswa & Generasi ID Unik Otomatis
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin mendaftarkan data peserta didik baru dan secara otomatis mendapatkan ID Unik permanen serta Barcode, agar setiap siswa memiliki identitas digital yang konsisten sejak hari pertama.
- **Acceptance Criteria**:
  - **Given** Admin mengisi formulir tambah siswa dengan data wajib (nama lengkap, jenis kelamin, kelas, kelompok asuh), **When** formulir disimpan, **Then** sistem membuat ID Unik yang tidak pernah digunakan sebelumnya (misal `SR8-2026-0001`) dan langsung men-generate gambar Barcode untuk siswa tersebut.

### US-008 — Impor Massal Data Peserta Didik
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin mengimpor data peserta didik secara massal menggunakan template Excel/CSV, agar proses migrasi data awal sekolah berjalan cepat dan minim kesalahan input.
- **Acceptance Criteria**:
  - **Given** Admin mengunggah berkas CSV/XLSX sesuai template, **When** berkas diproses, **Then** sistem memvalidasi setiap baris, menampilkan pratinjau error per baris (jika ada kolom wajib kosong atau duplikat NISN), dan hanya mengimpor data valid beserta generasi ID Unik & Barcode otomatis untuk masing-masing siswa.

### US-009 — Cetak Kartu Barcode Peserta Didik (Satuan & Massal)
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin mencetak kartu identitas/absensi ber-barcode secara satuan maupun massal per kelas/kelompok asuh dalam format PDF, agar kartu dapat segera dibagikan ke seluruh siswa.
- **Acceptance Criteria**:
  - **Given** Admin memilih satu kelas atau beberapa siswa, **When** Admin klik `Cetak Kartu Barcode (PDF)`, **Then** sistem menghasilkan file PDF siap cetak berisi tata letak kartu (foto siswa, nama, kelas, ID Unik, dan barcode yang tajam serta terbaca oleh scanner).

### US-010 — Penggantian & Invalidasi Kartu Barcode Hilang
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Admin**, saya ingin menerbitkan ulang kartu barcode jika kartu siswa hilang dan menonaktifkan kode kartu lama, agar kartu yang hilang tidak dapat disalahgunakan untuk absensi.
- **Acceptance Criteria**:
  - **Given** kartu siswa X dilaporkan hilang, **When** Admin melakukan aksi `Terbitkan Ulang Barcode`, **Then** kode barcode lama berstatus `Nonaktif`, barcode baru aktif menggantikannya, dan pemindaian menggunakan kartu lama ditolak dengan pesan `Kartu sudah tidak berlaku`.

### US-011 — Pembaruan Status Keaktifan Peserta Didik
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin**, saya ingin mengubah status siswa (Aktif, Lulus, Mutasi Keluar, Nonaktif), agar siswa yang sudah tidak aktif tidak lagi muncul di daftar absensi harian namun arsip profilnya tetap tersimpan.
- **Acceptance Criteria**:
  - **Given** siswa X diubah statusnya menjadi `Mutasi Keluar`, **When** petugas membuka daftar absensi harian atau memindai barcode siswa X, **Then** siswa X tidak masuk daftar hadir aktif dan pemindaian menampilkan peringatan `Siswa tidak berstatus Aktif`.

---

## Epic 3: Sistem Absensi Berbasis Barcode

### US-012 — Pemindaian Barcode untuk Absensi Harian / Sesi
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Petugas Absensi (Admin, Wali Asuh, Wali Kelas, atau Guru Mapel)**, saya ingin memindai barcode siswa menggunakan scanner USB/Bluetooth maupun kamera HP, agar kehadiran siswa tercatat secara instan di platform.
- **Acceptance Criteria**:
  - **Given** petugas membuka sesi absensi aktif (misal `Absensi Masuk Pagi`), **When** barcode siswa dipindai, **Then** dalam waktu < 1 detik sistem menyimpan waktu scan, menampilkan foto & nama siswa beserta badge status (`Hadir` atau `Terlambat`), dan membunyikan audio konfirmasi.

### US-013 — Deteksi Keterlambatan & Pencegahan *Double Scan*
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Petugas Absensi**, saya ingin sistem otomatis menentukan status keterlambatan berdasarkan jam batas sesi dan mencegah duplikasi scan dalam rentang waktu singkat, agar data absensi akurat tanpa perlu koreksi manual berulang.
- **Acceptance Criteria**:
  - **Given** batas jam masuk sesi adalah `07:15`, **When** siswa memindai barcode pada `07:22`, **Then** status otomatis tercatat `Terlambat` dengan selisih `7 menit`.
  - **Given** siswa sudah tercatat pada sesi yang sama dalam 5 menit terakhir, **When** barcode dipindai ulang, **Then** sistem tidak membuat baris duplikat dan menampilkan notifikasi visual kuning `Siswa sudah tercatat hadir pada HH:MM`.

### US-014 — Absensi Khusus Sesi Mata Pelajaran
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Guru Mata Pelajaran**, saya ingin membuat sesi absensi untuk kelas dan mata pelajaran yang saya ajar lalu memindai barcode siswa (atau mengonfirmasi daftar kelas), agar kehadiran tiap mata pelajaran terdokumentasi rapi.
- **Acceptance Criteria**:
  - **Given** Guru Mapel login, **When** memilih opsi Buat Sesi Absensi, **Then** pilihan kelas dan mata pelajaran hanya menampilkan kelas & mapel yang ditugaskan Admin kepadanya.
  - **Given** sesi absensi mapel ditutup, **When** masih ada siswa yang belum ter-scan, **Then** Guru Mapel dapat menandai status siswa tersisa (`Alpha`, `Izin`, `Sakit`, `Dispensasi`) sebelum mengunci sesi.

### US-015 — Absensi Pengasuhan / Asrama oleh Wali Asuh
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Wali Asuh**, saya ingin mencatat kehadiran kegiatan pengasuhan/asrama menggunakan scan barcode untuk kelompok asuh saya, agar keberadaan dan kedisiplinan siswa asuh terpantau setiap hari.
- **Acceptance Criteria**:
  - **Given** Wali Asuh membuka sesi absensi kelompok asuhnya, **When** memindai barcode siswa dari kelompok asuh lain, **Then** sistem menampilkan peringatan bahwa siswa bukan bagian dari kelompok asuh tersebut (atau menanyakan apakah ingin dicatat sebagai tamu/lintas kelompok sesuai kebijakan).

### US-016 — Pencatatan Status Izin, Sakit, Dispensasi & Koreksi Manual
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Wali Kelas / Wali Asuh / Admin**, saya ingin mencatat status `Sakit`, `Izin`, `Dispensasi`, atau `Alpha` secara manual beserta keterangan dan lampiran bukti (misal surat dokter/izin), agar ketidakhadiran siswa terdokumentasi dengan alasan yang sah.
- **Acceptance Criteria**:
  - **Given** siswa belum hadir pada hari berjalan, **When** Wali Kelas mengubah status menjadi `Sakit`, mengisi keterangan, dan mengunggah foto surat dokter, **Then** status siswa berubah menjadi `Sakit`, lampiran tersimpan dengan akses terlindungi, dan log perubahan mencatat nama Wali Kelas serta timestamp.

### US-017 — Rekapitulasi & Ekspor Laporan Absensi Terbatas Otoritas
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Wali Kelas, Wali Asuh, Guru BK, Wakasek Kurikulum, atau Wakasek Kesiswaan**, saya ingin melihat rekap kehadiran per rentang tanggal dan mengekspornya ke Excel/PDF sesuai lingkup otoritas saya, agar pelaporan berkala dapat disusun tanpa rekap manual.
- **Acceptance Criteria**:
  - **Given** Wali Kelas memilih rentang tanggal 1 bulan dan klik Ekspor Excel, **When** berkas diunduh, **Then** berkas hanya berisi siswa di kelasnya dengan ringkasan total Hadir, Terlambat, Sakit, Izin, Alpha, dan persentase kehadiran.
  - **Given** Wakasek Kesiswaan membuka halaman yang sama, **Then** ia dapat memfilter berdasarkan seluruh kelas atau kelompok asuh dan mengekspor rekap tingkat sekolah.

---

## Epic 4: Profil Lengkap Peserta Didik (*Student 360° Profile*)

### US-018 — Melihat Profil Umum Siswa Sesuai Otoritas
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Staf Berwenang**, saya ingin melihat halaman profil lengkap peserta didik yang menampilkan biodata umum, foto, ID Unik, kelas, Wali Kelas, dan Wali Asuh, agar saya memiliki konteks lengkap saat mendampingi siswa.
- **Acceptance Criteria**:
  - **Given** pengguna membuka profil siswa yang berada dalam lingkup otoritasnya, **Then** halaman menampilkan tab yang diizinkan oleh perannya (Profil Umum, Absensi, Prestasi, Nilai Rapor, Catatan Perkembangan).
  - **Given** Guru Mapel membuka profil siswa di kelas ajarnya, **Then** kolom sensitif tertentu (misal catatan konseling rahasia BK atau data keluarga sensitif jika dibatasi Admin) tidak ditampilkan.

### US-019 — Pencarian Cepat Siswa dalam Lingkup Otoritas
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Staf Berwenang**, saya ingin mencari siswa berdasarkan nama, ID Unik, NIS/NISN, atau scan barcode langsung dari kolom pencarian, agar saya dapat membuka profil siswa dalam hitungan detik.
- **Acceptance Criteria**:
  - **Given** Wali Asuh mengetik nama siswa di kolom pencarian global, **When** hasil pencarian ditampilkan, **Then** sistem hanya mengembalikan siswa yang berada di dalam lingkup otoritas Wali Asuh tersebut.

### US-020 — Pencatatan & Manajemen Prestasi Siswa
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Wakasek Kesiswaan / Wali Kelas / Wali Asuh**, saya ingin menambahkan dan memperbarui catatan prestasi akademik maupun non-akademik siswa beserta lampiran sertifikat, agar rekam jejak pencapaian siswa terdokumentasi rapi di profilnya.
- **Acceptance Criteria**:
  - **Given** pengguna berwenang membuka tab Prestasi pada profil siswa, **When** mengisi judul prestasi, kategori, tingkat, peringkat, tanggal, penyelenggara, dan mengunggah sertifikat (PDF/JPG/PNG ≤ 5 MB), **Then** prestasi tampil berurutan dari terbaru di profil siswa dan masuk dalam rekap prestasi sekolah.

### US-021 — Melihat Riwayat Prestasi pada Profil Siswa
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Staf Berwenang**, saya ingin melihat daftar prestasi siswa beserta pratinjau sertifikatnya, agar dapat mendukung rekomendasi beasiswa, lomba lanjutan, atau evaluasi perkembangan siswa.
- **Acceptance Criteria**:
  - **Given** siswa memiliki catatan prestasi, **When** staf berwenang membuka tab Prestasi, **Then** daftar prestasi tampil lengkap dengan filter kategori/tahun dan tautan unduh sertifikat yang terautentikasi.

### US-022 — Input & Impor Nilai Mata Pelajaran
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Guru Mata Pelajaran**, saya ingin menginput nilai siswa (secara langsung di tabel atau impor Excel) untuk kelas dan mata pelajaran yang saya ampu pada semester aktif, agar nilai rapor terkumpul secara terstruktur.
- **Acceptance Criteria**:
  - **Given** Guru Mapel membuka menu Input Nilai, **When** memilih kelas dan mapel yang menjadi tugasnya lalu menyimpan nilai angka (0–100) serta deskripsi kompetensi, **Then** nilai tersimpan dan otomatis muncul pada draf Nilai Rapor masing-masing siswa.
  - **Given** periode input nilai telah dikunci oleh Wakasek Kurikulum/Admin, **Then** Guru Mapel hanya dapat melihat nilai (*read-only*) dan tidak dapat mengubahnya tanpa pembukaan kunci.

### US-023 — Penyusunan & Finalisasi Nilai Rapor oleh Wali Kelas
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Wali Kelas**, saya ingin meninjau seluruh nilai mata pelajaran siswa di kelas saya, menambahkan catatan wali kelas, dan memfinalisasi rapor semester, agar profil akademik siswa lengkap dan siap dicetak.
- **Acceptance Criteria**:
  - **Given** seluruh nilai mapel siswa di kelas telah masuk, **When** Wali Kelas melengkapi catatan wali kelas dan menekan Finalisasi Rapor, **Then** status rapor berubah menjadi `Final` dan dapat dicetak/diekspor dalam format ringkasan rapor PDF.

### US-024 — Pemantauan Riwayat & Tren Nilai Rapor Siswa
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Wakasek Kurikulum / Wali Kelas / Guru BK**, saya ingin melihat riwayat nilai rapor siswa lintas semester di halaman profilnya, agar saya dapat mengidentifikasi peningkatan atau penurunan capaian akademik siswa.
- **Acceptance Criteria**:
  - **Given** siswa telah memiliki nilai pada lebih dari satu semester, **When** pengguna berwenang membuka tab Nilai Rapor, **Then** pengguna dapat memilih semester tertentu dan melihat perbandingan rata-rata nilai antar semester.

### US-025 — Pencatatan Catatan Perkembangan Siswa Berkategori
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Wali Asuh, Wali Kelas, Guru Mapel, Guru BK, atau Wakasek Kesiswaan**, saya ingin menulis catatan perkembangan siswa dengan kategori (`Akademik`, `Pengasuhan/Asrama`, `Perilaku/Kedisiplinan`, `BK`, `Homevisit`) dan status tindak lanjut, agar kolaborasi pembinaan siswa berjalan berkesinambungan.
- **Acceptance Criteria**:
  - **Given** Wali Asuh menulis catatan perkembangan berkategori `Pengasuhan/Asrama` dengan visibilitas `Internal Otoritas Siswa`, **When** disimpan, **Then** catatan tampil di timeline perkembangan siswa dengan informasi penulis, peran, tanggal, kategori, dan status tindak lanjut (`Terbuka` / `Dalam Pemantauan` / `Selesai`).

### US-026 — Perlindungan Kerahasiaan Catatan Konseling BK
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Guru BK**, saya ingin menandai catatan konseling tertentu sebagai `Rahasia BK` (atau `Terbatas BK & Pimpinan`), agar privasi psikologis dan masalah sensitif peserta didik tidak dapat dibaca oleh peran lain yang tidak berwenang.
- **Acceptance Criteria**:
  - **Given** Guru BK membuat catatan dengan tingkat kerahasiaan `Rahasia BK`, **When** Wali Kelas, Wali Asuh, Guru Mapel, atau Wakasek Kurikulum membuka tab Catatan Perkembangan siswa tersebut, **Then** catatan tersebut **sama sekali tidak muncul** di antarmuka maupun di respons API.
  - **Given** Guru BK memilih untuk membagikan ringkasan rekomendasi pembinaan, **When** Guru BK membuat catatan terpisah berlevel `Internal Otoritas Siswa`, **Then** hanya ringkasan rekomendasi tersebut yang terlihat oleh pihak berwenang lain.

### US-027 — Pembaruan Status Tindak Lanjut Catatan Perkembangan
- **Prioritas**: Could Have (P2)
- **User Story**: Sebagai **Wali Kelas / Wali Asuh / Guru BK**, saya ingin memperbarui status tindak lanjut dan menambahkan komentar perkembangan pada catatan yang berstatus `Terbuka`, agar progres penanganan siswa dapat dilacak hingga tuntas.
- **Acceptance Criteria**:
  - **Given** terdapat catatan perkembangan berstatus `Terbuka`, **When** pihak berwenang menambahkan pembaruan tindak lanjut dan mengubah status menjadi `Selesai`, **Then** riwayat tindak lanjut tercatat kronologis di bawah catatan utama.

---

## Epic 5: Monitoring, Dashboard & Pelaporan Pimpinan

### US-028 — Dashboard Harian Wali Kelas & Wali Asuh
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Wali Kelas / Wali Asuh**, saya ingin melihat ringkasan harian siswa di bawah otoritas saya (jumlah hadir, terlambat, belum absen, izin/sakit) begitu saya login, agar saya bisa segera mengecek siswa yang belum hadir.
- **Acceptance Criteria**:
  - **Given** Wali Kelas/Wali Asuh membuka dashboard pada hari sekolah aktif, **Then** tampil kartu ringkasan angka kehadiran hari ini dan daftar nama siswa yang `Belum Absen` dengan tombol cepat untuk menandai status (Izin/Sakit/Alpha).

### US-029 — Peringatan Dini Ketidakhadiran untuk Guru BK & Wakasek Kesiswaan
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Guru BK / Wakasek Kesiswaan**, saya ingin melihat daftar siswa yang mengalami ketidakhadiran (`Alpha`) atau keterlambatan melebihi ambang batas tertentu (misal ≥ 3 kali dalam 2 minggu), agar intervensi pembinaan atau *homevisit* dapat dilakukan lebih dini.
- **Acceptance Criteria**:
  - **Given** terdapat siswa dengan ≥ 3 kali status `Alpha` atau `Terlambat` dalam periode berjalan, **When** Guru BK atau Wakasek Kesiswaan membuka dashboard, **Then** siswa tersebut muncul pada widget `Perlu Perhatian / Deteksi Dini` lengkap dengan tautan langsung ke profil siswa.

### US-030 — Dashboard Akademik Wakasek Kurikulum
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Wakasek Kurikulum**, saya ingin memantau progres pengisian nilai rapor oleh Guru Mapel serta ringkasan kehadiran KBM lintas kelas, agar kelengkapan administrasi akademik sebelum pembagian rapor terjaga.
- **Acceptance Criteria**:
  - **Given** Wakasek Kurikulum membuka dashboard, **Then** sistem menampilkan persentase kelengkapan input nilai per kelas & mata pelajaran serta grafik perbandingan tingkat kehadiran KBM antar kelas.

### US-031 — Dashboard Kesiswaan & Rekap Prestasi Wakasek Kesiswaan
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Wakasek Kesiswaan**, saya ingin melihat tren kehadiran sekolah secara menyeluruh, rekap prestasi berdasarkan tingkat lomba, dan distribusi catatan kedisiplinan, agar saya dapat menyusun laporan evaluasi kesiswaan dengan cepat.
- **Acceptance Criteria**:
  - **Given** Wakasek Kesiswaan membuka dashboard, **Then** tampil grafik tren kehadiran harian/bulanan tingkat sekolah, daftar prestasi terbaru per kategori/tingkat, serta opsi ekspor ringkasan.

---

## Epic 6: Keamanan & Audit Log

### US-032 — Pencatatan Audit Log Aktivitas Kritis
- **Prioritas**: Should Have (P1)
- **User Story**: Sebagai **Admin**, saya ingin melihat catatan audit (*audit trail*) atas perubahan hak akses, perubahan data kehadiran/nilai, dan ekspor data siswa, agar akuntabilitas pengelolaan data di sekolah terjaga.
- **Acceptance Criteria**:
  - **Given** terjadi perubahan izin peran, koreksi absensi manual, atau ekspor data siswa, **When** Admin membuka menu Audit Log, **Then** tercatat waktu kejadian, nama pengguna pelaku, jenis aksi, entitas terdampak, dan ringkasan perubahan (sebelum → sesudah) yang tidak dapat dihapus oleh pengguna biasa.

### US-033 — Validasi Akses Berkas Lampiran Terlindungi
- **Prioritas**: Must Have (P0)
- **User Story**: Sebagai **Admin / Staf Sekolah**, saya ingin memastikan foto siswa, surat izin, dan sertifikat prestasi tidak dapat diakses lewat tautan langsung oleh pihak luar tanpa login, agar privasi peserta didik terlindungi.
- **Acceptance Criteria**:
  - **Given** seseorang yang tidak login (atau login tanpa otoritas atas siswa X) mencoba mengakses URL lampiran milik siswa X, **When** permintaan diterima server, **Then** server menolak permintaan (`401 Unauthorized` atau `403 Forbidden`).

---

## Ringkasan Pemetaan Backlog per Fase Rilis

| Fase Rilis | Daftar User Stories | Fokus Utama |
| :--- | :--- | :--- |
| **Fase 1 — MVP** | `US-001`, `US-002`, `US-003`, `US-005`, `US-006`, `US-007`, `US-008`, `US-009`, `US-011`, `US-012`, `US-013`, `US-014`, `US-015`, `US-016`, `US-017`, `US-018`, `US-019`, `US-028`, `US-033` | Fondasi RBAC + Data Scoping Admin, Master Siswa + Barcode ID Unik, Absensi Barcode & Rekap, Profil Umum + Riwayat Absensi, Dashboard Harian. |
| **Fase 2 — Profil 360° & Analitik** | `US-004`, `US-010`, `US-020`, `US-021`, `US-022`, `US-023`, `US-024`, `US-025`, `US-026`, `US-029`, `US-030`, `US-031`, `US-032` | Matriks Izin Dinamis, Prestasi, Nilai Rapor, Catatan Perkembangan & Privasi BK, Dashboard Wakasek & Early Warning BK, Audit Log. |
| **Fase 3 — Pengayaan Operasional** | `US-027` + Pengembangan lanjutan (Mode Offline Scanner, Notifikasi Otomatis, Integrasi Dokumen SR 8) | Kolaborasi tindak lanjut, ketahanan offline, notifikasi, integrasi eksternal. |
