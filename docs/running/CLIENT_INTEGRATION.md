# CLIENT_INTEGRATION.md — Integrasi Klien ke API

## 1. Tujuan

Menjelaskan bagaimana aplikasi React memakai API: satu klien HTTP, lima layanan yang dipertahankan signature-nya, dan bagian yang tetap memakai Firestore langsung. Komponen dan halaman tidak diubah.

## 2. Prinsip

1. **Satu jalur HTTP.** Semua request API melewati `src/services/apiClient.js`.
2. **Signature lama dipertahankan.** Pemanggil di `src/pages` dan `src/components` tidak perlu diubah.
3. **Baca realtime tetap di Firestore.** Tabel admin memakai `onSnapshot` agar tetap realtime.
4. **Tulis hanya lewat API.** Tidak ada `setDoc`, `updateDoc`, `deleteDoc`, atau `addDoc` di `src/`.

## 3. `apiClient.js`

Rujukan: `src/services/apiClient.js`.

| Bagian | Perilaku |
| --- | --- |
| Base URL | `import.meta.env.VITE_API_BASE_URL`, default `http://localhost:3000/api/v1` |
| Token | `auth.currentUser.getIdToken()` pada setiap request |
| Header | `Accept: application/json`, `Authorization: Bearer <token>` bila ada token |
| Body | JSON, ditambahkan `Content-Type` bila ada body |
| Query | Nilai `undefined`, `null`, dan `""` tidak dikirim |
| Galat jaringan | Dilempar sebagai `ApiError` dengan `code: "NETWORK_ERROR"` |
| Galat HTTP | Dilempar sebagai `ApiError` berisi `status`, `code`, `details` |
| Nilai balik | `payload.data`; bila ada `meta` dan `data` berupa objek, `meta` ditempelkan |

Bentuk `ApiError`:

```js
class ApiError extends Error {
  constructor(message, { status, code, details } = {}) { ... }
}
```

Contoh pemakaian langsung:

```js
import { apiRequest } from "./apiClient";

const session = await apiRequest("/exam-sessions", { method: "POST", body: {} });
```

## 4. `fetchData.js` — sesi ujian

Rujukan: `src/services/fetchData.js`.

| Fungsi | Perilaku |
| --- | --- |
| `startExam()` | `POST /exam-sessions`, menyimpan `sessionId` ke `localStorage` kunci `exam_session_id` |
| `saveResult({ answers, status, force })` | `POST /exam-sessions/:id/submit`, lalu menghapus `sessionId` |
| `getSessionId()` | Membaca `exam_session_id` |
| `updateExamStatus()` | Mengembalikan `{ success: true }`; status ditetapkan server saat submit |
| `getDisplayReport(results)` | Mengelompokkan laporan per `category` untuk tampilan |

Catatan perilaku:

1. `startExam` menerima pemanggilan dengan argumen lama. Argumen tersebut diabaikan karena deadline ditetapkan server (`fetchData.js:29-39`).
2. `saveResult` menganggap `status === "uncompleted"` sebagai permintaan submit paksa (`fetchData.js:57-59`).
3. Bila `sessionId` tidak ada, `saveResult` melempar galat dengan pesan yang meminta memuat ulang halaman.

## 5. `manageUser.js` — kandidat

Rujukan: `src/services/manageUser.js`.

| Fungsi | Jalur | Hasil |
| --- | --- | --- |
| `getUsers(callback)` | Firestore `onSnapshot` | Daftar pengguna realtime, `password` dibuang |
| `getUserResults(callback)` | Firestore `onSnapshot` | Daftar hasil realtime |
| `addUser(name, email, password, role, position, company)` | `POST /candidates` | `{ success, data }` atau `{ success: false, error }` |
| `editUser(uid, name, email, role)` | `PATCH /candidates/:uid` | `{ success, data }` |
| `deleteUser(uid)` | `DELETE /candidates/:uid` | `{ success }` |
| `updateStatusReview(uid, newStatus)` | `PATCH /candidates/:uid/review` | `{ success }` |
| `resetStatusUser(uid)` | `POST /candidates/:uid/reset` | `{ success }` |

Fungsi tulis menangkap galat dan mengembalikan objek, bukan melempar. Pemanggil lama memeriksa `result.success`.

`getUsers` dan `getUserResults` tetap membaca Firestore langsung karena tabel admin memakai `onSnapshot`. Pembacaan itu diizinkan `firestore.rules`.

## 6. `emailService.js` — undangan

Rujukan: `src/services/emailService.js`.

| Aspek | Nilai |
| --- | --- |
| Fungsi | `sendEmail(selectedUsersIds, usersData)` |
| Jalur | `POST /candidates/invite` |
| Body | `{ userIds: selectedUsersIds }` |
| Argumen `usersData` | Dipertahankan agar pemanggil lama tidak berubah; tidak dipakai |

Perilaku hasil:

| Kondisi | Nilai balik |
| --- | --- |
| Tidak ada pengguna dipilih | `{ success: false, error: "Tidak ada pengguna yang dipilih." }` |
| Semua berhasil | `{ success: true, data }` |
| Sebagian gagal | `{ success: true, error: <pesan pertama>, data }` bila ada yang berhasil |
| Semua gagal | `{ success: false, error, data }` |

## 7. `importService.js` — impor XLSX

Rujukan: `src/services/importService.js`.

| Fungsi | Perilaku |
| --- | --- |
| `importUsers(file)` | Membaca XLSX di browser dengan `xlsx`; berkas tidak dikirim ke server |
| `checkExistingUsers(data)` | `POST /candidates/check-duplicates`, menandai `isDuplicate` |
| `generateRandomPassword(name, timeStamp)` | Membentuk `<3 huruf>.<YYYYMMDD>` |

Bila pemeriksaan duplikat gagal, fungsi mencetak galat ke konsol dan menganggap tidak ada duplikat (`importService.js:49-52`).

## 8. `authStore.js` — autentikasi

Rujukan: `src/store/authStore.js`.

| Fungsi | Perilaku |
| --- | --- |
| `register(email, password, name)` | Firebase `createUserWithEmailAndPassword`, `updateProfile`, lalu `POST /auth/sync-profile` |
| `login(email, password)` | `signInWithEmailAndPassword` dengan `browserSessionPersistence`, lalu membaca `users/{uid}` untuk peran |
| `googleLogin()` | `signInWithPopup`, lalu `POST /auth/sync-profile` |
| `logout()` | `signOut`, hapus `tutorialDone` |
| `checkAuth(callback)` | `onAuthStateChanged`, membaca dokumen `users/{uid}` |

`syncProfile` menelan galat dan mengembalikan `null` (`authStore.js:21-31`). Login tetap berhasil bila sinkronisasi gagal, tetapi dokumen profil mungkin belum ada sampai percobaan berikutnya.

`login` membaca peran langsung dari Firestore karena dipakai untuk navigasi awal. Setelah itu, peran pada API ditentukan server dari dokumen yang sama.

## 9. `fetchJson.js` — data soal

Rujukan: `src/services/fetchJson.js`.

Mengimpor empat JSON dari `shared/scoring/data/` ke bundel Vite dan mengekspos `getQuestions`, `getScoringRules`, `getTraits`, `getAnalysisRules`. Halaman ujian tidak menunggu jaringan untuk memperoleh soal.

## 10. Peta pemanggil

| Halaman atau komponen | Layanan | Operasi |
| --- | --- | --- |
| `Index.jsx` | `startExam` | Mulai sesi |
| `Quiz.jsx` | `fetchJson`, `shared/scoring` | Tampilkan soal, hitung skor tampilan |
| `Quiz.jsx` | `saveResult`, `updateExamStatus` | Submit |
| `ManageUser.jsx` | `getUsers`, `addUser`, `editUser`, `deleteUser` | Kelola kandidat |
| `ManageUser.jsx` | `resetStatusUser` | Reset progres |
| `ManageUser.jsx` | `sendEmail` | Kirim undangan |
| `ImportPreview.jsx` | `addUser` | Impor baris XLSX |
| `ImportUser.jsx` | `importUsers`, `checkExistingUsers` | Baca berkas, cek duplikat |
| `DashboardAdmin.jsx` | `getUserResults`, `getUsers` | Aktivitas terbaru |
| `TestResult.jsx` | `getUserResults`, `updateStatusReview` | Daftar hasil dan review |
| `DetailTestResult.jsx` | `getUsers`, `updateStatusReview` | Detail hasil dan review |
| `getUserResults.js` | Fungsi bantu tampilan | `getCategory`, `getScores`, `getTraits` |
| `authStore` | `register`, `login`, `googleLogin`, `logout` | Autentikasi |

Tabel ini menggambarkan pemanggil yang ada; tidak ada perubahan pada berkas halaman atau komponen.

## 11. Perbedaan perilaku yang perlu diketahui

| Hal | Kondisi sekarang |
| --- | --- |
| `startExam` argumen | Argumen `user`, `now`, `deadline` diterima tetapi tidak dipakai |
| `addUser` jumlah argumen | `ManageUser.jsx` mengirim 4 argumen; `position` dan `company` menjadi `undefined` sehingga server memakai `"-"`. `ImportPreview.jsx` mengirim 6 argumen |
| `saveResult` parameter | `report`, `topTraits`, `duration` dari klien diabaikan |
| Pembacaan peran | `login` membaca Firestore langsung; API membaca ulang di server |
| Status ujian | Ditulis server saat submit; `updateExamStatus` tidak melakukan apa pun |
