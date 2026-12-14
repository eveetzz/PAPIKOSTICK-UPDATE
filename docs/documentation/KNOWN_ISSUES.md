# KNOWN_ISSUES.md — Batasan dan Masalah yang Diketahui

## 1. Tujuan

Mencatat masalah, batasan, dan risiko yang masih ada setelah implementasi API, beserta alasan diterima dan rencana penanganannya.

## 2. Ruang lingkup

Mencakup seluruh temuan yang belum diperbaiki pada klien, server, data, keamanan, dan operasional. Setiap butir menyebut status: diperbaiki, diterima, atau belum ditangani.

## 3. Ringkasan

| ID | Masalah | Tingkat | Status |
| --- | --- | --- | --- |
| KI-01 | Password awal disimpan sementara di `user_credentials` | Sedang | Diterima |
| KI-02 | Aturan Firestore belum diterapkan | Tinggi | Belum ditangani |
| KI-03 | API belum dideploy | Sedang | Diterima |
| KI-04 | Sesi ujian bergantung pada `localStorage` | Sedang | Diterima |
| KI-05 | Deadline tidak diperpanjang di server saat waktu tambahan | Sedang | Diterima |
| KI-06 | Celah rentang interpretasi pada G, T, V, X | Sedang | Diterima |
| KI-07 | Rentang interpretasi N dan Z beririsan | Rendah | Diterima |
| KI-08 | Label analisis hanya dua rentang | Rendah | Diterima |
| KI-09 | Paginasi memuat seluruh dokumen | Rendah | Diterima |
| KI-10 | Belum ada pembatasan laju permintaan | Sedang | Belum ditangani |
| KI-11 | Data lama masih memiliki `users.password` | Tinggi | Belum ditangani |
| KI-12 | Belum ada mekanisme admin pertama | Sedang | Diterima |
| KI-13 | Komputasi ganda di klien dan server | Rendah | Diterima |
| KI-14 | Berkas konfigurasi lama masih ada | Rendah | Diterima |
| KI-15 | `functions/index.js` masih memiliki bug | Rendah | Diterima |
| KI-16 | Ukuran bundel melebihi 500 kB | Rendah | Diterima |
| KI-17 | Belum ada log terpusat | Rendah | Diterima |
| KI-18 | Ekspor PDF masih dibuat di klien | Rendah | Diterima |

## 4. Detail

### KI-01 — Password awal disimpan sementara

| Aspek | Isi |
| --- | --- |
| Lokasi | `server/src/services/candidateService.js`, koleksi `user_credentials` |
| Deskripsi | Password asli disimpan agar dapat dikirim melalui email |
| Mitigasi | Aturan Firestore menutup koleksi untuk klien; kredensial dihapus setelah email terkirim |
| Risiko sisa | Selama menunggu pengiriman, password tersimpan di Firestore |
| Alasan diterima | Aplikasi sekali pakai dan admin perlu mengirim kredensial |
| Rencana | Pertimbangkan enkripsi dengan kunci di `.env`, atau kirim email saat akun dibuat |

### KI-02 — Aturan Firestore belum diterapkan

| Aspek | Isi |
| --- | --- |
| Lokasi | `firestore.rules` |
| Deskripsi | Berkas aturan sudah dibuat tetapi belum dideploy |
| Dampak | Selama belum diterapkan, klien masih dapat menulis langsung bila aturan lama mengizinkan |
| Tindakan | Jalankan `firebase deploy --only firestore:rules` |
| Prioritas | Tinggi, sebelum sistem dipakai |

### KI-03 — API belum dideploy

| Aspek | Isi |
| --- | --- |
| Deskripsi | API hanya berjalan di `localhost:3000` |
| Dampak | Klien yang dideploy ke GitHub Pages tidak dapat memanggil API |
| Alasan diterima | Fokus pekerjaan pada implementasi backend, bukan operasi |
| Rencana | Deploy ke Vercel, Render, atau Cloud Run bila diperlukan |

### KI-04 — Sesi ujian bergantung pada `localStorage`

| Aspek | Isi |
| --- | --- |
| Lokasi | `src/services/fetchData.js` |
| Deskripsi | `sessionId` disimpan di `localStorage` |
| Dampak | Membersihkan penyimpanan browser menghilangkan tautan ke sesi aktif |
| Mitigasi | Server dapat melanjutkan sesi bila `sessionId` diketahui; tanpa itu, kandidat perlu memulai ulang |
| Rencana | Simpan `sessionId` di dokumen `users` atau ambil sesi aktif lewat endpoint |

### KI-05 — Waktu tambahan tidak tercatat di server

| Aspek | Isi |
| --- | --- |
| Lokasi | `src/pages/Quiz.jsx:144-149` |
| Deskripsi | Waktu tambahan 5 menit hanya berjalan di klien |
| Dampak | Server tetap memakai deadline awal untuk validasi jawaban bertahap |
| Mitigasi | Submit memakai `force` saat waktu habis, sehingga hasil tetap tersimpan |
| Rencana | Tambah endpoint `POST /exam-sessions/:id/extend` |

### KI-06 — Celah rentang interpretasi

| Aspek | Isi |
| --- | --- |
| Lokasi | `shared/scoring/data/traits.json` |
| Dimensi | G tanpa 0–2 dan 8–9; T tanpa 7–9; V tanpa 8–9; X memakai kunci `msx` |
| Dampak | Interpretasi menjadi `-` untuk skor tersebut |
| Alasan diterima | Perbaikan memerlukan validasi psikolog |
| Rencana | Lengkapi data setelah validasi |

### KI-07 — Rentang beririsan

| Aspek | Isi |
| --- | --- |
| Dimensi | N (3–4, 4–6, 6–9) dan Z (5–6, 6–7) |
| Dampak | Skor 4 dan 6 pada N, serta 6 pada Z, cocok pada dua segmen; yang pertama dipakai |
| Sifat | Deterministik karena urutan array tetap, tetapi spesifikasi ambigu |
| Rencana | Rapikan batas rentang setelah validasi |

### KI-08 — Label analisis hanya dua rentang

| Aspek | Isi |
| --- | --- |
| Lokasi | `shared/scoring/data/analysisRules.json` |
| Dampak | Label `LOW ANALYSIS` dan `HIGH ANALYSIS` sama untuk semua dimensi, tidak memperhitungkan arah |
| Rencana | Buat label per dimensi bila diperlukan |

### KI-09 — Paginasi memuat seluruh dokumen

| Aspek | Isi |
| --- | --- |
| Lokasi | `server/src/services/resultService.js`, `auditService.js` |
| Dampak | Beban memori naik seiring jumlah hasil |
| Rencana | Gunakan `limit` dan `startAfter` Firestore |

### KI-10 — Belum ada pembatasan laju

| Aspek | Isi |
| --- | --- |
| Deskripsi | Tidak ada `express-rate-limit` |
| Dampak | Endpoint dapat dibanjiri permintaan |
| Rencana | Tambah pembatasan per pengguna dan per IP |

### KI-11 — Data lama masih memiliki `users.password`

| Aspek | Isi |
| --- | --- |
| Deskripsi | Dokumen lama tidak dibersihkan otomatis |
| Dampak | Password plaintext tetap ada untuk data lama |
| Mitigasi | Kode baru tidak membaca field tersebut |
| Rencana | Jalankan skrip pembersihan sekali pakai setelah cadangan |

### KI-12 — Belum ada mekanisme admin pertama

| Aspek | Isi |
| --- | --- |
| Deskripsi | Tidak ada endpoint atau skrip untuk menetapkan admin |
| Dampak | Admin harus ditetapkan manual lewat konsol Firebase |
| Rencana | Buat skrip CLI yang memakai Admin SDK |

### KI-13 — Komputasi ganda

| Aspek | Isi |
| --- | --- |
| Deskripsi | Klien menghitung skor untuk tampilan, server menghitung untuk penyimpanan |
| Dampak | Pemakaian CPU ganda, tetapi hasil identik karena modul bersama |
| Alasan diterima | Menjaga `ResultScreen` tidak berubah |

### KI-14 — Berkas konfigurasi lama

| Aspek | Isi |
| --- | --- |
| Berkas | `config/questions1.json`, `config/scoringRules.json`, `config/meta.json`, `papi_scoring_rules.json`, `questionsCode.json`, `importService.json` |
| Dampak | Membingungkan pembaca baru |
| Alasan diterima | Di luar cakupan pekerjaan |
| Rencana | Hapus atau pindahkan ke folder arsip setelah konfirmasi |

### KI-15 — Bug pada Cloud Function

| Aspek | Isi |
| --- | --- |
| Lokasi | `functions/index.js:39` |
| Deskripsi | `!context.auth.token.role !== "admin"` selalu bernilai benar |
| Dampak | Fungsi selalu menolak; tidak dipanggil frontend sehingga tidak berdampak |
| Rencana | Hapus fungsi atau perbaiki bila custom claim dipakai |

### KI-16 — Ukuran bundel

| Aspek | Isi |
| --- | --- |
| Deskripsi | Bundel utama 3,1 MB sebelum gzip |
| Dampak | Waktu muat awal lebih lama |
| Rencana | Pemecahan chunk dan impor dinamis |

### KI-17 — Belum ada log terpusat

| Aspek | Isi |
| --- | --- |
| Deskripsi | Log hanya ke konsol server |
| Dampak | Sulit menelusuri masalah di produksi |
| Rencana | Kirim log ke layanan pengumpul log |

### KI-18 — Ekspor PDF di klien

| Aspek | Isi |
| --- | --- |
| Deskripsi | `UserReportPDF.jsx` membuat PDF di browser |
| Dampak | Data hasil harus tersedia di klien |
| Alasan diterima | Format PDF tidak perlu diubah |

## 5. Prioritas penanganan

| Urutan | Butir | Alasan |
| --- | --- | --- |
| 1 | KI-02 | Menutup celah tulis langsung |
| 2 | KI-11 | Menghapus password plaintext lama |
| 3 | KI-10 | Mencegah penyalahgunaan |
| 4 | KI-05 | Konsistensi waktu ujian |
| 5 | KI-06, KI-07 | Kualitas interpretasi |
| 6 | KI-09, KI-17 | Skalabilitas dan operasional |
| 7 | Sisanya | Perbaikan bertahap |

## 6. Keterbatasan

1. Daftar ini berdasarkan pembacaan kode dan pengujian terbatas, bukan audit menyeluruh.
2. Dampak di produksi belum dapat diukur tanpa akses data.
3. Beberapa butir memerlukan keputusan pemangku kepentingan, bukan hanya teknis.
