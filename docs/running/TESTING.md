# TESTING.md — Pengujian dan Verifikasi

## 1. Tujuan

Mencatat pengujian otomatis yang berjalan sekarang, hasil nyata, dan cakupan yang belum diuji. Setiap butir yang belum dijalankan ditandai **NOT EXECUTED**.

## 2. Lingkungan

| Aspek | Nilai |
| --- | --- |
| Sistem operasi | Windows |
| Node.js | v26.13.0 |
| Peramban | Tidak dipakai pada uji otomatis |
| Firebase | Tidak dihubungi pada uji otomatis |
| Data | `shared/scoring/data/` |
| Tanggal | 12 Desember 2026 |

## 3. Perintah

```bash
npm run test:scoring
```

Setara dengan `node --test server/tests/`. Dua berkas uji:

| Berkas | Isi | Jumlah |
| --- | --- | --- |
| `server/tests/scoring.test.js` | Mesin skoring dan data | 12 |
| `server/tests/api.test.js` | Lapisan HTTP tanpa Firebase | 6 |

## 4. Uji mesin skoring

| No | Uji | Keluaran | Status |
| --- | --- | --- | --- |
| 1 | Data soal berisi 90 nomor unik 1–90 | 90 nomor | PASS |
| 2 | Data aturan 180 entri, 20 dimensi, kode dimensi sama dengan `traits.json` | sesuai | PASS |
| 3 | Setiap dimensi memiliki tepat 9 aturan | sesuai | PASS |
| 4 | Soal 81 pilihan A menambah G dan L | G=1, L=1, total 2 | PASS |
| 5 | Soal 81 pilihan B tidak menambah poin | total 0 | PASS |
| 6 | Seluruh jawaban A menghasilkan total 91 | 91 | PASS |
| 7 | Seluruh jawaban B menghasilkan total 89 | 89 | PASS |
| 8 | Jawaban kosong menghasilkan semua nol | 0 | PASS |
| 9 | Jawaban tidak valid diabaikan | 0 | PASS |
| 10 | `countAnswers` hanya menghitung A dan B | 2 dari 4 | PASS |
| 11 | `generateReport` menghasilkan 20 entri berlabel valid | 20 entri | PASS |
| 12 | `getTopTraits` mengecualikan Z, E, K dan maksimal tiga | ≤ 3 | PASS |

Skor seluruh jawaban A yang diverifikasi:

```json
{
  "N": 1, "G": 8, "A": 4, "L": 8, "P": 2, "I": 5, "T": 6, "V": 6, "X": 3, "S": 4,
  "B": 4, "O": 5, "R": 3, "D": 3, "C": 2, "Z": 6, "E": 1, "K": 6, "F": 6, "W": 8
}
```

## 5. Uji lapisan HTTP

| No | Uji | Hasil | Status |
| --- | --- | --- | --- |
| 13 | `GET /api/v1/health` | `200`, header `X-Request-Id` ada | PASS |
| 14 | `GET /api/v1/auth/me` tanpa token | `401 UNAUTHENTICATED` | PASS |
| 15 | `GET /api/v1/candidates` dengan token palsu | `401 UNAUTHENTICATED` | PASS |
| 16 | `GET /api/v1/tidak-ada` | `404 NOT_FOUND` | PASS |
| 17 | `X-Request-Id` dari klien dipakai ulang | header sama | PASS |
| 18 | Origin di luar daftar CORS | bukan `200` | PASS |

Setiap uji menyalakan server pada port acak `127.0.0.1` dan menutupnya setelah selesai (`server/tests/api.test.js:9-19`). Uji ini tidak memerlukan kredensial Firebase karena berhenti pada middleware autentikasi.

## 6. Ringkasan hasil

```text
tests 18
pass 18
fail 0
duration_ms 1524.6153
```

Kesimpulan: seluruh uji otomatis lulus.

## 7. Pemeriksaan build

```bash
npm run build
```

Keluaran ringkas:

```text
✓ 3426 modules transformed.
dist/assets/index--O2aPnPY.css      46.71 kB │ gzip:   9.16 kB
dist/assets/index-B0PfLNhO.js    3,139.35 kB │ gzip: 971.62 kB
✓ built in 19.78s
```

Kesimpulan: build berhasil. Peringatan chunk di atas 500 kB adalah saran optimasi.

## 8. Verifikasi manual yang pernah dijalankan

| No | Tindakan | Hasil |
| --- | --- | --- |
| 1 | Impor seluruh modul server dan `shared/scoring/index.js` | Semua berhasil dimuat |
| 2 | `GET /api/v1/health` pada server lokal | `{"success":true,"data":{"status":"ok"}}` |
| 3 | `GET /api/v1/config/questions` tanpa token | `401` |
| 4 | `GET /api/v1/tidak-ada` | `404` |
| 5 | Telaah statis: tidak ada `setDoc`, `updateDoc`, `deleteDoc`, `writeBatch`, `addDoc` di `src/` | Tidak ditemukan |
| 6 | Telaah statis: tidak ada impor ke `src/data` | Tidak ditemukan |
| 7 | Hitung endpoint pada router | 21 handler rute, ditambah `/health` menjadi 22 |

Catatan butir 7: hitungan berasal dari 21 pemanggilan `router.<method>` pada berkas rute, bukan dari `app.js`. `/health` didefinisikan langsung di `app.js` sehingga total menjadi 22.

## 9. Belum dijalankan

| No | Uji | Alasan | Status |
| --- | --- | --- | --- |
| 1 | Login nyata dengan akun Firebase | Butuh proyek aktif | NOT EXECUTED |
| 2 | Buat kandidat lewat API | Butuh service account | NOT EXECUTED |
| 3 | Kirim email undangan | Butuh kredensial EmailJS | NOT EXECUTED |
| 4 | Alur ujian penuh di peramban | Butuh akun dan sesi | NOT EXECUTED |
| 5 | Submit dan penyimpanan hasil | Butuh Firestore | NOT EXECUTED |
| 6 | Aturan Firestore dengan emulator | Emulator belum disiapkan | NOT EXECUTED |
| 7 | Komparasi kandidat di antarmuka | Butuh data hasil | NOT EXECUTED |
| 8 | Ekspor PDF | Butuh data hasil | NOT EXECUTED |
| 9 | Uji beban dan konkurensi | Di luar cakupan | NOT EXECUTED |
| 10 | Uji penetrasi | Di luar cakupan | NOT EXECUTED |
| 11 | Uji dengan data peserta nyata | Tidak ada data berlabel | NOT EXECUTED |
| 12 | Penerapan `firestore.rules` ke proyek | Butuh Firebase CLI dan akses | NOT EXECUTED |

## 10. Yang tidak dibuktikan oleh uji otomatis

1. Kebenaran psikometri instrumen; uji hanya memeriksa konsistensi data dan algoritma.
2. Perilaku Firestore nyata, termasuk kebutuhan indeks komposit.
3. Keberhasilan pengiriman email.
4. Keamanan aturan Firestore.
5. Kinerja pada data besar; paginasi `results` dan `audit_logs` dilakukan di memori.
6. Perilaku peramban, termasuk timer ujian dan tampilan grafik.

## 11. Rencana pengujian lanjutan

| Prioritas | Uji | Cara |
| --- | --- | --- |
| Tinggi | Alur ujian ujung ke ujung | Jalankan API dan klien, login kandidat, selesaikan 90 soal |
| Tinggi | Aturan Firestore | Emulator Firestore dengan `firestore.rules` |
| Tinggi | Buat, ubah, dan hapus kandidat | Postman dengan token admin |
| Sedang | Undangan email | Postman dengan kredensial EmailJS uji |
| Sedang | Komparasi hasil | Postman dengan dua hasil nyata |
| Rendah | Uji komponen | React Testing Library |