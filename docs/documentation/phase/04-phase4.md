# Phase 4 — Dashboard reads: SELESAI (implementasi)

## Masalah

`DashboardAdmin.jsx` membaca koleksi yang sama **3 kali** saat mount:

| Sumber | Dibaca |
|---|---|
| `useEffect #1` — listener `getUsers()` | semua `users` (N) |
| `useEffect #2` — listener `getUserResults()` | semua `user_results` (M) |
| `useEffect #3` — `getDocs(users)` + `getDocs(user_results)` | N + M lagi (duplikat) |

Total saat mount: **2N + 2M reads**. `getDocs` jalan sekali, listener jalan terus saat ada perubahan.

## Tujuan

Turunkan jadi **N + 5 reads** saat mount, tanpa kehilangan real-time.

## Keputusan

| Item | Nilai |
|---|---|
| A — hapus duplikat | Buang `useEffect #3` (`getDocs`), pakai data dari listener |
| C — batasi listener | `getUserResults(cb, 5)` cuma untuk "Aktivitas Terbaru" |
| Kartu "Tes Bulan Ini" | Dihitung dari `users.examStartTime` + `examStatus === "completed"` |

### Catatan perubahan "Tes Bulan Ini"

Sebelumnya: `user_results.submittedAt` bulan ini (= tes **selesai** bulan ini).
Sekarang: `users.examStartTime` bulan ini + status `completed`
(= tes selesai yang **dikerjakan** bulan ini).

Edge case: tes mulai di menit terakhir bulan lalu, submit setelah tengah malam.
Durasi maks 20 menit (15 + 5 extra), jadi jendelanya sangat kecil. Disetujui
karena yang penting scope pengerjaan di bulan itu.

## File DIUBAH

### `src/services/manageUser.js`

`getUserResults(callback, maxResults)` — argumen `maxResults` opsional.
Kalau diisi, query dapat `limit(maxResults)`. Kalau tidak, perilaku sama seperti lama.

`TestResult.jsx` memanggil tanpa argumen → tetap baca semua. Tidak diubah.

### `src/pages/admin/DashboardAdmin.jsx`

- 3 `useEffect` digabung jadi 1.
- Import dihapus: `collection`, `doc`, `getDocs`, `orderBy`, `query`, `db`,
  `data` (react-router), `calculateTotalPersonalityScores`.
- `getUsers(cb)` → isi `displayedUsers`, lalu hitung dari situ:
  `totalUsers`, `completedTest`, `pendingReview`, `testThisMonth`, `statusReview`.
- `getUserResults(cb, 5)` → isi `recentActivity` saja.
- `setLoading(false)` dipindah ke callback listener.
- Cleanup: `unsubUsers()` + `unsubResults()`.

## Reads — sebelum vs sesudah

| | Sebelum | Sesudah |
|---|---|---|
| `users` | N (listener) + N (`getDocs`) | N |
| `user_results` | M (listener) + M (`getDocs`) | 5 |
| **Total** | **2N + 2M** | **N + 5** |

Contoh N=100, M=100: **400 → 105 reads** (~74% turun).

## Dampak perilaku

| Aspek | Sebelum | Sesudah |
|---|---|---|
| Real-time dashboard | Ya | Ya (tetap) |
| Aktivitas terbaru | 5 dari semua results | 5 langsung dari query `limit(5)` |
| Tes Bulan Ini | Dari `submittedAt` | Dari `examStartTime` + `completed` |
| `ManageUser` / `TestResult` | Listener penuh | Tidak berubah |
| Rules / callable / scoring | — | Tidak berubah |

## Validasi

- `npm run build`: sukses.
- Tidak ada `getDocs` / `collection` / `query` tersisa di `DashboardAdmin.jsx`.
- Tidak ada perubahan `firestore.rules` → tidak perlu dry-run.
- Emulator tidak dijalankan (sesuai keputusan: ditunda sampai Blaze).

## Tidak diubah

- `ManageUser.jsx`, `TestResult.jsx`, `DetailTestResult.jsx`.
- Scoring, submit, startExam, role/claim, email — Phase 1/2/3.
- 2 collection: `users`, `user_results`.
