# Flow 08 — Dashboard Admin

## Tujuan

Memberikan ringkasan statistik: total user, tes selesai, tes bulan ini, pending review, dan aktivitas terbaru.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/pages/admin/DashboardAdmin.jsx` | Halaman dashboard & perhitungan statistik |
| `src/services/manageUser.js` | `getUsers`, `getUserResults` (real-time) |
| `src/services/dataCharts.js` | `calculateTotalPersonalityScores`, `transformReverseTraits` |
| `src/utils/formatDate.js` | Format tanggal |
| `date-fns` | `formatDistanceToNow` |

## Diagram alur

```mermaid
flowchart TD
    A[DashboardAdmin mount] --> B[getUsers → displayedUsers]
    A --> C[getUserResults → recentActivity]
    A --> D[fetchData: getDocs users + user_results]
    D --> E[Hitung statistik]
    E --> F[totalUsers]
    E --> G[completedTest]
    E --> H[testThisMonth]
    E --> I[pendingReview]
    D --> J[recentActivities: 5 terbaru]
    D --> K[statusReview: 5 pending]
    B & C & F & G & H & I & J & K --> L[Render dashboard]
```

## Penjelasan

### Sumber data

Ada dua jalur:

1. **Real-time** — `getUsers(setDisplayedUsers)` dan `getUserResults(setRecentActivity)` memasang `onSnapshot`.
2. **Sekali ambil** — `fetchData` di `DashboardAdmin.jsx:50` memanggil `getDocs` untuk `users` dan `user_results` guna menghitung statistik.

### Statistik

Dihitung di `DashboardAdmin.jsx:79-100`:

| Stat | Cara |
|---|---|
| `totalUsers` | jumlah dokumen `users` |
| `completedTest` | user dengan `examStatus === "completed"` |
| `pendingReview` | user dengan `hasReviewed === false` |
| `testThisMonth` | hasil dengan bulan `submittedAt` sama dengan bulan sekarang |

### Aktivitas & review

- `recentActivities` — 5 `user_results` terbaru, dengan label aksi. `res.examStatus === "in_progress"` → "Memulai tes", selainnya → "Menyelesaikan tes". Catatan: `user_results` tidak memiliki field `examStatus`, sehingga label selalu "Menyelesaikan tes".
- `statusReview` — 5 user dengan `hasReviewed === false`, menampilkan `examEndTime`.

### Navigasi

`DashboardAdmin` memakai `useNavigate` (`nav`) untuk berpindah ke halaman admin lain melalui kartu/statistik tertentu.

## Data Firestore yang terlibat

Koleksi `users` dan `user_results` (baca saja). Tidak ada penulisan dari dashboard.

## Known issues / catatan

- `testThisMonth` hanya membandingkan `getMonth()`, tidak `getFullYear()`, sehingga hasil tahun lalu dengan bulan sama ikut terhitung.
- `DashboardAdmin.jsx:19` meng-import `data` dari `react-router-dom` (selain `useNavigate`), tetapi tidak dipakai.
- `calculateTotalPersonalityScores` dan `transformReverseTraits` dari `dataCharts.js` tersedia, namun pemakaiannya di dashboard terbatas pada bagian grafik (tidak semua dipakai).
- `formatDistanceToNow` dipakai untuk menampilkan waktu relatif pada aktivitas.
