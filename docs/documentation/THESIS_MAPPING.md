# THESIS_MAPPING.md — Pemetaan Hasil Kerja ke Struktur Skripsi

## 1. Tujuan

Memetakan setiap hasil pekerjaan (kode, uji, dokumentasi) ke bagian skripsi, sehingga pembimbing dapat memeriksa bahwa klaim pada naskah memiliki bukti di repository.

## 2. Ruang lingkup

Mencakup BAB I sampai BAB V dan lampiran. Tidak mencakup format penulisan naskah atau sitasi.

## 3. Judul dan fokus

Judul: **Pengembangan Backend Aplikasi Tes PAPI Kostick Berbasis API untuk Proses Rekrutmen di Universitas X**.

Fokus pekerjaan ada pada **backend**, bukan pada antarmuka. Antarmuka yang sudah ada dipertahankan agar alur pengguna dan admin tidak berubah.

## 4. Pembagian kerja tim

| Bidang | Penanggung jawab | Keluaran |
| --- | --- | --- |
| Desain antarmuka pengguna | Anggota 1 | Halaman kandidat, alur ujian |
| Desain antarmuka admin | Anggota 2 | Dashboard, kelola pengguna, hasil |
| Backend API | Penulis | `server/`, `shared/scoring/`, aturan, dokumentasi |

Pekerjaan ini hanya menyentuh lapisan backend dan layanan klien. Komponen dan halaman tidak diubah.

## 5. Pemetaan per bab

### 5.1 BAB I — Pendahuluan

| Bagian | Isi yang dapat dikutip | Bukti |
| --- | --- | --- |
| Latar belakang | Aplikasi berjalan tanpa API; seluruh logika di klien | `PROJECT_OVERVIEW.md` bagian 3.7 |
| Rumusan masalah | Tidak ada batas kepercayaan antara klien dan basis data | `SECURITY_AUDIT.md` 3.1 |
| Batasan masalah | API berjalan lokal, bukan produksi | `LOCAL_DEPLOYMENT.md` |
| Tujuan | Menyediakan backend API untuk proses rekrutmen | `ARCHITECTURE.md` bagian 1 |
| Manfaat | Integritas skor dan keamanan kredensial | `SECURITY_AND_RULES.md` bagian 11 |

### 5.2 BAB II — Landasan teori

| Teori | Penerapan | Bukti |
| --- | --- | --- |
| REST API | 22 endpoint dengan method dan status HTTP | `API_REFERENCE.md` |
| Autentikasi token | Firebase ID token pada header Bearer | `SECURITY_AND_RULES.md` bagian 4 |
| Otorisasi berbasis peran | `requireRole` dan pemeriksaan kepemilikan | `SECURITY_AND_RULES.md` bagian 5 |
| Basis data dokumen | Firestore, lima koleksi | `DATABASE_SCHEMA.md` |
| Instrumen PAPI Kostick | 90 soal, 180 aturan, 20 dimensi | `PAPI_SCORING_DOCUMENTATION.md` |

### 5.3 BAB III — Analisis dan perancangan

| Bagian | Isi | Bukti |
| --- | --- | --- |
| Analisis sistem berjalan | Alur kandidat dan admin, temuan masalah | `SYSTEM_ANALYSIS.md` |
| Arsitektur berjalan | SPA tanpa backend | `SYSTEM_ARCHITECTURE.md` |
| Kesenjangan | 13 masalah yang ditemukan | `SYSTEM_ANALYSIS.md` bagian 4.6, `DEVELOPMENT_GAP_ANALYSIS.md` |
| Rancangan API | Rancangan endpoint dan alasan | `PROPOSED_API_DESIGN.md` |
| Rancangan basis data | Koleksi dan relasi | `DATABASE_SCHEMA.md` |
| Rancangan keamanan | Aturan baca terbatas, tulis tertutup | `SECURITY_AND_RULES.md` bagian 6 |

### 5.4 BAB IV — Implementasi

| Bagian | Isi | Bukti |
| --- | --- | --- |
| Arsitektur hasil | Tiga lapis: klien, API, platform | `ARCHITECTURE.md` bagian 3-4 |
| Struktur kode | Folder `server/` dan `shared/` | `IMPLEMENTATION_GUIDE.md` bagian 6 |
| Mesin skoring bersama | Satu modul untuk klien dan server | `SCORING_ENGINE.md` |
| Kontrak endpoint | Request, response, galat | `API_REFERENCE.md` |
| Migrasi klien | Lima layanan diubah tanpa ubah UI | `MIGRATION_NOTES.md` |
| Daftar perubahan | Berkas baru, diubah, dipindah | `CHANGE_LOG.md` |
| Keputusan teknis | Tabel keputusan dan konsekuensi | `ARCHITECTURE.md` bagian 9 |

### 5.5 BAB V — Pengujian dan kesimpulan

| Bagian | Isi | Bukti |
| --- | --- | --- |
| Metode pengujian | Uji unit, uji HTTP, build, telaah statis | `TEST_REPORT.md` bagian 4-7 |
| Hasil uji | 18 uji lulus, build berhasil | `TEST_REPORT.md` bagian 4.4, 5.2 |
| Uji yang belum dijalankan | 11 butir NOT EXECUTED | `TEST_REPORT.md` bagian 8 |
| Batasan | 18 butir KI-01 sampai KI-18 | `KNOWN_ISSUES.md` |
| Kesimpulan | API berjalan lokal, siap diuji lanjut | `TEST_REPORT.md` bagian 10 |

## 6. Klaim yang dapat dipertanggungjawabkan

| No | Klaim | Bukti | Status |
| --- | --- | --- | --- |
| 1 | API memiliki 22 endpoint | Hitung router | Terverifikasi |
| 2 | Autentikasi memakai Firebase ID token | `middleware/auth.js` | Terverifikasi |
| 3 | Penulisan data hanya lewat server | `firestore.rules`, `grep` tulis di `src/` | Terverifikasi |
| 4 | Password tidak lagi disimpan di `users` | `candidateService.js` | Terverifikasi |
| 5 | Mesin skoring tunggal untuk klien dan server | `shared/scoring/` | Terverifikasi |
| 6 | Soal 81 pilihan A menambah G dan L | Uji otomatis | Terverifikasi |
| 7 | Total seluruh jawaban A = 91 | Uji otomatis | Terverifikasi |
| 8 | Total seluruh jawaban B = 89 | Uji otomatis | Terverifikasi |
| 9 | 18 uji otomatis lulus | `npm run test:scoring` | Terverifikasi |
| 10 | Build klien berhasil | `npm run build` | Terverifikasi |
| 11 | Deadline ujian ditetapkan server | `examService.js` | Terverifikasi |
| 12 | Alur ujung ke ujung di peramban | — | NOT EXECUTED |
| 13 | Aturan Firestore berlaku di proyek nyata | — | NOT EXECUTED |
| 14 | Email undangan terkirim nyata | — | NOT EXECUTED |

## 7. Klaim yang tidak boleh ditulis

| Klaim | Alasan |
| --- | --- |
| "Sistem sudah dideploy ke internet" | API hanya lokal |
| "Aturan Firestore sudah aktif" | Belum dijalankan `firebase deploy` |
| "Seluruh alur sudah diuji pengguna" | Belum ada uji peramban |
| "Skor tervalidasi psikolog" | Tidak ada data berlabel |
| "Password tidak pernah tersimpan" | Tersimpan sementara di `user_credentials` |
| "Aplikasi bebas kerentanan" | Tidak ada uji penetrasi |

## 8. Koreksi terhadap naskah sebelumnya

| Butir lama | Koreksi | Dasar |
| --- | --- | --- |
| Aturan soal 81 dianggap duplikasi data | Disengaja: A menambah G dan L | Konfirmasi penyusun instrumen |
| Total semua jawaban B = 90 | Nilai benar 89 | Uji otomatis |
| Skor hanya dihitung di klien | Server kini menghitung untuk penyimpanan | `examService.js` |
| Tidak ada API backend | 22 endpoint tersedia | `API_REFERENCE.md` |
| Tidak ada pengujian otomatis | 18 uji otomatis | `TEST_REPORT.md` |
| Password tersimpan plaintext di `users` | Dipindah ke `user_credentials` | `candidateService.js` |

## 9. Lampiran yang disarankan

| Lampiran | Sumber |
| --- | --- |
| Daftar endpoint | `API_REFERENCE.md` |
| Skema koleksi | `DATABASE_SCHEMA.md` |
| Koleksi Postman | `server/postman/psi-api.postman_collection.json` |
| Keluaran uji | `TEST_REPORT.md` bagian 4.4 |
| Aturan Firestore | `firestore.rules` |
| Daftar perubahan berkas | `CHANGE_LOG.md` |

## 10. Keterbatasan

1. Pemetaan ini mengikuti struktur bab yang umum; urutan final bergantung pedoman kampus.
2. Beberapa klaim menunggu pengujian lanjutan sebelum dapat ditulis sebagai hasil.
3. Dokumen audit awal sengaja dipertahankan; kutipan harus menyebut statusnya sebagai kondisi sebelum implementasi.
