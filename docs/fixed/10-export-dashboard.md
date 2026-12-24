# 10 — Hasil Tes, Komparasi, Ekspor PDF, Dashboard

Halaman: `src/pages/admin/TestResult.jsx`, `src/pages/admin/DetailTestResult.jsx`,
`src/pages/admin/DashboardAdmin.jsx`.
Komponen: `components/test-results/ResultRow.jsx`, `ScoreRadar.jsx`,
`CompareModal.jsx`, `compare-user/{ComparisonBar,RadarSection,TraitSection}.jsx`,
`components/export/{PreviewPDF,UserReportPDF}.jsx`, `utils/formatDate.js`.

## Sumber data

| Data | Cara ambil |
|---|---|
| Hasil tes | `getUserResults(cb)` → `onSnapshot` `user_results` orderBy `submittedAt` desc (`manageUser.js:15-29`) |
| User | `getUsers(cb)` → `onSnapshot` `users` orderBy `createdAt` desc |
| Gabungan | `TestResult.jsx:97-107`: map tiap result → cari user dengan `u.id === result.uid`; turunkan `hasReviewed` (fallback `false`) dan `nama` (fallback `result.displayName`). `nama` tidak dipakai di `ResultRow` — yang tampil `item.displayName` dari dokumen hasil |

## TestResult — daftar hasil

| Kontrol | Perilaku |
|---|---|
| Kategori (`filterCategory`) | Nilai dari `getCategory(results)` = semua `report[].category` unik, terurut; **tidak** memfilter baris, melainkan memfilter item `report` yang ditampilkan di `ResultRow` (`ResultRow.jsx:16-25`). Default `"WORK DIRECTION"` |
| Status review (`filterStatus`) | `"all"` / `"pending"` (`!hasReviewed`) / `"success"` (`!!hasReviewed`) — `TestResult.jsx:126-131` |
| Cari | Cocokkan `displayName` atau `email` di `combinedData` |
| Urut tanggal | Tombol di header "Tanggal": `handleSortDate` menyalin `results` lalu mengurutkan `submittedAt` naik/turun, toggle `sortOrder` |
| Pagination | local slice, 10/25/50 per halaman (`Pagination`) |
| Detail | Tombol "Detail" di tiap baris → `setSelectedDetailUser` → render `DetailTestResult` |
| Review | `ResultRow` menampilkan badge Pending/Reviewed (display only; tidak ada handler ubah status di baris). `TestResult` meneruskan prop `onStatusChange` ke `ResultRow` (`TestResult.jsx:442`) tetapi `ResultRow` tidak memakainya. Perubahan status hanya lewat select di `DetailTestResult` |

Baris `ResultRow` menampilkan (per item report): kotak trait, deskripsi,
kotak skor, dan progress bar dengan lebar `(score/9)*100%`
(`ResultRow.jsx:102`) — asumsi skor maksimum 9.

## DetailTestResult

Menampilkan: biodata, report dikelompokkan per kategori (`getDisplayReport`),
`ScoreRadar`, dan tombol export PDF dengan gambar chart.

- Export: tunggu 1,2 detik agar Recharts selesai render → `toPng(chartRef.current, { cacheBust:true, filter: node => node.tagName !== "LINK" })` → buka `PreviewPDF` berisi `UserReportPDF`.
- `onUpdateStatus` diteruskan dari `TestResult.handleUpdateStatus` → `PATCH /users/:uid/review`.
- Props `user` diambil ulang dari `combinedData` oleh `TestResult` (`TestResult.jsx:243-246`) agar status review sinkron.

## CompareModal — komparasi kandidat

- Aktif bila `selectedUsers.length >= 2` (`TestResult.jsx:345-357`). Pilihan
  disimpan sebagai **id dokumen `user_results`** (`handleSelectUser(item.id)`,
  `TestResult.jsx:437`), lalu `dataToCompare` mencocokkan
  `selectedUsers.includes(users.uid) || selectedUsers.includes(users.id)`.
- `dataToCompare` = `combinedData` yang id/uid-nya ada di `selectedUsers`.
- `CompareModal` mengelompokkan trait per `category` dari semua `report` user,
  lalu menampilkan per kategori: `ComparisonBar` (bar skor per user) dan
  `RadarSection` (radar Recharts).
- Navigasi kategori dengan panah (`activeIndex` + `setActiveIndex`).
- Komponen `TraitSection.jsx` ada di folder tetapi **tidak diimpor** (kode mati).

## Ekspor PDF

```mermaid
flowchart LR
    A[Pilih user / buka detail] --> B[Set userToProcessExport]
    B --> C[ScoreRadar tersembunyi dirender offscreen]
    C --> D[setTimeout lalu toPng chartRef]
    D --> E[chartImage: dataURL base64]
    E --> F[PreviewPDF membuka PDFViewer]
    F --> G[UserReportPDF: A4, kop, biodata, chart, report per kategori]
```

| Aspek | Implementasi |
|---|---|
| Pilih user | `selectedDetailUser` lebih prioritas; else item pertama dari `selectedUsers` (`TestResult.jsx:143-153`) |
| Tombol Export | Nonaktif bila `selectedUsers.length < 1` |
| Jeda render chart | `TestResult`: 2000 ms; `DetailTestResult`: 1200 ms (nilai tetap) |
| Chart | `html-to-image` `toPng` → data URL disisipkan sebagai `<Image>` di PDF |
| Preview | `PreviewPDF` → `@react-pdf/renderer` `PDFViewer` di dalam modal |
| Tanggal | `submitDate(item)` → `toLocaleDateString("id-ID", { day:"2-digit", month:"short", year:"numeric" })`; mendukung `submittedAt` Timestamp atau nilai lain (`formatDate.js`) |
| Isi PDF | Kop lembaga (logo + nama + alamat + garis 3 warna), biodata, tabel report per kategori (nama trait/description, skor, progress bar, label `LOW/HIGH ANALYSIS` — `UserReportPDF.jsx:330-375`), radar chart, dan blok "Catatan / Rekomendasi Pemeriksa" yang masih kosong (`UserReportPDF.jsx:394-399`). Field `interpretation` tidak dicetak di PDF |

## DashboardAdmin — statistik

Kedua listener dipasang sekali (`DashboardAdmin.jsx:35-94`).

| Kartu | Rumus | Sumber |
|---|---|---|
| Total User | `users.length` | `users` |
| Selesai Tes | jumlah `examStatus === "completed"` | `users` |
| Tes Bulan Ini | jumlah `examStatus === "completed"` **dan** bulan `examStartTime` == bulan sekarang | `users` |
| Pending Review | jumlah `examStatus ∈ {completed, uncompleted}` **dan** `hasReviewed === false` | `users` |

Detail lain:

- **Tes Bulan Ini membandingkan bulan saja, bukan tahun** (`DashboardAdmin.jsx:51-58`) — data bulan yang sama tahun lalu ikut terhitung. Perlu perhatian bila data lintas tahun.
- Panel "Aktivitas Terbaru": 5 dokumen `user_results` terbaru (`limit(5)`),
  label `res.examStatus === "in_progress" ? "Memulai tes" : "Menyelesaikan tes"`.
  `user_results` tidak punya field `examStatus`, jadi label **selalu**
  "Menyelesaikan tes".
- Panel "Pending Review": 5 user pertama yang memenuhi `needsReview`, dengan
  waktu relatif `formatDistanceToNow(examEndTime, { addSuffix:true, locale: id })`.
- Tabel "Daftar User Terbaru": 10 user pertama dari listener `users`.
- Tombol pensil di header tabel → `nav("/admin/manage-user")`.
- `examStartTime`/`examEndTime` bisa berupa number (nilai `startExam` menulis
  `new Date(...)` → Firestore menyimpannya sebagai Timestamp, jadi `.toDate()`
  tersedia; `extraDeadline` angka ms → `.toDate` tidak ada, penanganan
  `toMillis` server dan `Date` di klien sudah disiapkan).

## Konsistensi angka yang perlu dicatat

1. **Selesai Tes** tidak memasukkannya `uncompleted` (hanya `completed`),
   sementara **Pending Review** memasukkan keduanya.
2. `recentActivity` dihitung dari `user_results` (jumlah submit), sedangkan
   kartu dari `users`. Keduanya bisa berbeda bila ada dokumen hasil lama tanpa
   pasangan user aktif.
3. Kartu "Tes Bulan Ini" memakai `examStartTime` (mulai), bukan `submittedAt`
   (selesai), jadi tes yang dimulai bulan lalu dan selesai bulan ini tidak
   terhitung.
