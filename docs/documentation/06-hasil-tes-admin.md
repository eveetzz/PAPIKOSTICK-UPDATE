# Flow 06 — Hasil Tes (Admin)

## Tujuan

Admin melihat daftar hasil tes, menyaring, mengurutkan, membuka detail per kandidat, menandai status review, dan membandingkan beberapa kandidat.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/pages/admin/TestResult.jsx` | Daftar hasil, filter, sorting, seleksi, ekspor |
| `src/pages/admin/DetailTestResult.jsx` | Detail satu kandidat + radar + status review |
| `src/components/test-results/ResultRow.jsx` | Baris tabel hasil |
| `src/components/test-results/ScoreRadar.jsx` | Grafik radar skor trait |
| `src/components/test-results/CompareModal.jsx` | Modal komparasi beberapa kandidat |
| `src/components/test-results/compare-user/` | `ComparisonBar`, `RadarSection`, `TraitSection` |
| `src/services/manageUser.js` | `getUserResults`, `getUsers`, `updateStatusReview` |
| `src/services/getUserResults.js` | `getCategory` |
| `src/services/fetchData.js` | `getDisplayReport` |

## Diagram alur

```mermaid
flowchart TD
    A[TestResult mount] --> B[getUserResults realtime]
    A --> C[getUsers realtime]
    B & C --> D[combinedData: gabung result + user]
    D --> E[Filter kategori/status/search]
    E --> F[Paginated rows]
    F --> G[Klik baris → DetailTestResult]
    G --> H[Ubah status review: updateStatusReview]
    F --> I[Mode seleksi → pilih ≥2]
    I --> J[CompareModal]
    F --> K[Export PDF]
```

## Penjelasan

### Penggabungan data

`TestResult.jsx:97-107` menggabungkan `user_results` dengan `users` berdasarkan `uid`. Field turunan:

- `nama` — dari `users.displayName` atau fallback `result.displayName`
- `hasReviewed` — dari `users.hasReviewed`

### Filter

| Filter | Lokasi | Perilaku |
|---|---|---|
| Kategori | `select` di header | Daftar dari `getCategory(results)`, dipakai `ResultRow` untuk menyaring `report` yang ditampilkan per baris |
| Status review | `filterStatus` | `pending` = `!hasReviewed`, `success` = `hasReviewed` |
| Search | `searchTerm` | Cocokkan `displayName` / `email` |

Catatan: `filterCategory` diteruskan ke `ResultRow` dan dipakai di sana untuk memfilter array `report` per baris. Filter ini **tidak** menyaring baris tabel di `filteredData`.

### Sorting & pagination

`handleSortDate` (`TestResult.jsx:186`) mengurutkan `results` berdasarkan `submittedAt` (asc/desc). `Pagination` mengatur `rowsPerPage` dan `currentPage`.

### Detail

`DetailTestResult.jsx`:

- Menampilkan biodata, tabel skor 20 trait, radar, dan detail per kategori (`getDisplayReport`).
- Select "Pending Review / Success Review" memanggil `onUpdateStatus(uid, bool)` → `updateStatusReview` → field `hasReviewed` di `users`.
- Ekspor PDF memakai chart yang di-capture (lihat flow 07).

### Komparasi

`CompareModal` menerima `users` (hasil seleksi) dan menampilkan:

- `ComparisonBar` per kategori (dari `groupedData`)
- `RadarSection` dengan warna per kandidat

`dataToCompare` (`TestResult.jsx:229`) mencocokkan `selectedUsers` dengan `uid` atau `id`.

## Data Firestore yang terlibat

| Koleksi | Operasi |
|---|---|
| `user_results` | baca realtime (`getUserResults`) |
| `users` | baca realtime (`getUsers`), tulis `hasReviewed` |

## Known issues / catatan

- **`CompareModal.jsx:8-9`** — `return null` dilakukan **sebelum** `useState`/`useMemo`. Bila `users` berubah dari kosong menjadi terisi, jumlah hook berubah dan React melempar error *"Rendered more hooks than during the previous render"*. Cara benar: panggil semua hook dulu, lalu `if (!users || users.length === 0 || !currentCategory) return null;`, dan jaga `users` kosong di dalam `useMemo` dengan `(users || []).forEach(...)`.
- `TestResult.jsx:44` `filterCategory` default `"WORK DIRECTION"`, bukan `"Semua"`.
- `TestResult.jsx:159-169` memakai `setTimeout(..., 2000)` sebelum capture chart. Bisa race condition bila render lebih lama.
- Modul `src/services/getUserResults.js` berisi `getScores` dan `getTraits` yang tidak dipanggil dari mana pun (dormant). Tidak dicatat sebagai bug aktif.
