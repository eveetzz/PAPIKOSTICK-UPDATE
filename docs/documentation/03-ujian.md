# Flow 03 — Ujian (Pengerjaan & Submit)

## Tujuan

Menjalankan sesi ujian 90 soal dengan batas waktu 15 menit, waktu tambahan 5 menit bila perlu, dan penyimpanan jawaban otomatis.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/pages/Quiz.jsx` | Orkestrasi: timer, jawaban, submit, hasil |
| `src/components/exam/FormQuestion.jsx` | UI soal, navigasi, radio A/B |
| `src/components/Timer.jsx` | Tampilan timer visual + suara beep 30 detik terakhir |
| `src/components/Sidebar.jsx` | Daftar soal & status jawaban |
| `src/components/security/ExamGuard.jsx` | Cegah akses `/Quiz` bila tes selesai / waktu habis |
| `src/services/fetchJson.js` | Sumber soal & aturan (JSON lokal) |
| `src/services/fetchData.js` | `saveResult`, `updateExamStatus` |
| `src/utils/beepSound.js` | `playBeep()` |
| `src/utils/getDuration.js` | Durasi pengerjaan |
| `src/components/exam/ResultScreen.jsx` | Layar selesai |

## Diagram alur

```mermaid
flowchart TD
    A[Masuk /Quiz via ExamGuard] --> B[Init timer dari users/{uid}]
    B --> C[Muat soal & rules dari JSON lokal]
    C --> D[User jawab A/B]
    D --> E[Simpan ke localStorage temp_answers]
    E --> F{waktu utama habis?}
    F -- belum --> D
    F -- ya --> G{semua soal terjawab?}
    G -- ya --> H[Submit otomatis]
    G -- tidak --> I[Swal tawarkan +5 menit]
    I --> J[Set extraDeadline, visualDeadline]
    J --> K{waktu tambahan habis?}
    K -- ya --> L[Swal lalu submit force: uncompleted]
    D --> M[Klik Submit di soal terakhir]
    M --> N{semua terjawab?}
    N -- tidak --> O[Alert: ada jawaban kosong]
    N -- ya --> P[submit status: completed]
    H --> Q[calculateScore + generateReport + getTopTraits]
    L --> Q
    P --> Q
    Q --> R[saveResult ke user_results]
    R --> S[updateExamStatus di users]
    S --> T[Hapus temp_answers, tampilkan ResultScreen]
```

## Penjelasan

### Guard

`ExamGuard.jsx:11-43` mengecek `users/{uid}` sebelum mengizinkan `/Quiz`:

- `examStatus === "completed"` → alert "Anda Sudah Menyelesaikan Tes", redirect `/index`.
- `examStatus === "in_progress"` dan `examEndTime` sudah lewat → alert, redirect `/index`.
- Selain itu → `allowed`.

### Timer

`Quiz.jsx:71-92` membaca `examStartTime` dan `examEndTime` dari `users/{uid}` saat mount dan menyimpan sebagai `startTime`, `actualDeadline`, `visualDeadline` (dalam milliseconds).

Dua interval terpisah:

| Interval | Fungsi |
|---|---|
| Timer utama (`Quiz.jsx:122`) | Cek `actualDeadline`. Bila habis & semua terjawab → auto submit. Bila belum lengkap → Swal tawarkan +5 menit, lalu set `extraDeadline`. |
| Timer tambahan (`Quiz.jsx:160`) | Cek `extraDeadline`. Bila habis → Swal lalu `handleSubmit({forceSubmit:true, status:"uncompleted"})`. |

`FormQuestion` menerima `visualDeadline` dan menampilkan `Timer`. Timer berbunyi (`playBeep`) saat sisa 30 detik.

### Jawaban

`answers` adalah objek `{ [questionNumber]: "a" | "b" }`. Disimpan ke `localStorage.temp_answers` tiap berubah (`Quiz.jsx:113-117`) dan dimuat ulang saat mount (`Quiz.jsx:41-44`). Ref (`answersRef`, dll.) dipakai supaya interval tidak membaca stale closure.

### Submit

`handleSubmit` (`Quiz.jsx:184`):

1. Normalisasi argumen bila dipanggil dari event form.
2. Ambil `forceSubmit` (default false) dan `status` (default `"completed"`).
3. Validasi rules & soal sudah termuat.
4. Validasi semua soal terjawab bila bukan force submit.
5. Hitung `calculateScore`, `generateReport`, `getTopTraits`, `getDuration`.
6. `await saveResult({...})` → tulis dokumen `user_results`.
7. `await updateExamStatus(status)` → tulis `examStatus` di `users`.
8. Hapus `temp_answers`, tampilkan `ResultScreen`.

Status yang dikirim: `"completed"` (submit manual / waktu habis tapi lengkap) atau `"uncompleted"` (waktu tambahan habis).

## Data Firestore yang terlibat

| Koleksi | Operasi | Field |
|---|---|---|
| `users/{uid}` | baca | `examStatus`, `examStartTime`, `examEndTime` |
| `users/{uid}` | tulis | `examStatus` via `updateExamStatus` |
| `user_results/{uid_timestamp}` | tulis | `uid`, `displayName`, `email`, `duration`, `answers`, `submittedAt`, `report`, `topTraits` |

`user_results` adalah **dokumen independen**. Aplikasi tidak membaca status ujian dari koleksi ini; status ujian dibaca dari `users`.

## Known issues / catatan

- `saveResult` (`fetchData.js:79`) tidak menerima field `status` dari `Quiz.jsx`. Argunmen `status` dikirim tapi tidak ditulis ke `user_results`. Sesuai keputusan: `user_results` independen, status dibaca dari `users`, jadi ini bukan bug.
- `onRestart` di `ResultScreen` memakai `navigate("/Index")` (`Quiz.jsx:274`).
- `beforeunload` listener (`Quiz.jsx:102-111`) memberi konfirmasi browser bila hasil belum tampil.
