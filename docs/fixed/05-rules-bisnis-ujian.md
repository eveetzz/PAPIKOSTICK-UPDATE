# 05 — Aturan Bisnis: Ujian (Start → Extra Time → Submit)

Sumber utama: `server/services/exam.js` (168 baris), `server/controllers/exams.js`,
`src/pages/Quiz.jsx`. Semua endpoint memakai `requireUser`
(`server/services/exam.js:22-30`): wajib login **dan** `token.role !== "admin"`
(admin ditolak `403 permission-denied`).

## State machine `users.examStatus`

```mermaid
stateDiagram-v2
    [*] --> [-] : registrasi / createUser
    [-] --> in_progress : POST /exams/start
    in_progress --> completed : POST /exams/submit (90 jawaban)
    in_progress --> uncompleted : POST /exams/submit (< 90 jawaban, force)
    uncompleted --> in_progress : POST /exams/start  (diizinkan kode)
    completed --> [-] : admin resetProgress
    uncompleted --> [-] : admin resetProgress
    in_progress --> [-] : admin resetProgress
```

Nilai status yang dikenal: `"-"` (belum), `"in_progress"`, `"completed"`,
`"uncompleted"`.

## `POST /exams/start` — mulai ujian

Kode: `server/services/exam.js:145-166`.

| Langkah | Perilaku |
|---|---|
| Guard | `requireUser`; dokumen `users/{uid}` harus ada (`404 not-found`) |
| Tolak bila | `examStatus === "in_progress"` atau `"completed"` → `409 failed-precondition` |
| Izinkan | `"-"` dan **`"uncompleted"`** (kode tidak menolak `uncompleted`) |
| Tulis | `examStatus: "in_progress"`, `examStartTime: new Date(now)`, `examEndTime: new Date(now + 15 menit)`, `hasReviewed: false`, `extraDeadline: null` |
| Respons | `{ examStartTime: <ms>, examEndTime: <ms> }` (angka ms, bukan Timestamp) |

Durasi: `const examDuration = 15 * 60 * 1000` (`exam.js:154`).

## `POST /exams/extra-time` — waktu tambahan 5 menit

Kode: `server/services/exam.js:63-79`.

| Syarat | Pelanggaran |
|---|---|
| `users/{uid}` ada | `404 not-found` |
| `examStatus === "in_progress"` | `409 failed-precondition` "Tes tidak sedang berlangsung" |
| `extraDeadline` belum terisi (null/undefined) | `409 failed-precondition` "Waktu tambahan sudah pernah diambil" |

Bila lolos: `extraDeadline = Date.now() + 5 * 60 * 1000` (`EXTRA_MS`,
`exam.js:19`), ditulis sebagai **angka ms**, respons `{ extraDeadline }`.

Catatan: `now` dihitung saat endpoint dipanggil, jadi batas 5 menit mulai dari
saat permintaan — bukan menumpuk ke `examEndTime`. Endpoint tidak mensyaratkan
`examEndTime` sudah terlewati.

## `POST /exams/submit` — kumpulkan jawaban

Kode: `server/services/exam.js:81-143`.

### Validasi sebelum transaksi (`validateAnswers`, baris 40-61)

| Aturan | Error |
|---|---|
| `answers` objek (bukan array) | `400 invalid-argument` "Jawaban tidak valid" |
| Bila `!force`: jumlah key **wajib 90** | `400 invalid-argument` "Harus ada 90 jawaban" |
| Jumlah key ≤ 90 | `400 invalid-argument` "Jawaban melebihi 90 soal" |
| Tiap key bilangan bulat 1..90 | `400 invalid-argument` "Nomor soal tidak valid: {key}" |
| Tiap nilai `"a"` atau `"b"` (case-insensitive) | `400 invalid-argument` "Jawaban harus A atau B: {key}" |

Catatan: `force: true` menghapus syarat **jumlah = 90**, tetapi tetap
memvalidasi setiap key/nilai yang ada dan tetap menolak key > 90.

### Transaksi (`runTransaction`, baris 89-134)

| # | Cek / Aksi | Gagal → Error |
|---|---|---|
| 1 | Dokumen `users/{uid}` ada | `404 not-found` |
| 2 | `examStatus === "in_progress"` | `409 failed-precondition` "Tes tidak sedang berlangsung atau sudah disubmit" |
| 3 | `deadline = extraDeadline ?? examEndTime`; bila `!force` dan `now > deadline` | `409 failed-precondition` "Waktu ujian sudah habis" |
| 4 | `examStartTime` valid (bisa jadi ms) | `409 failed-precondition` "Waktu mulai tes tidak valid" |
| 5 | Hitung `calculateScore` → `generateReport` → `getTopTraits` → `getDuration` (`exam.js:109-112`) | — |
| 6 | `resultId = `${uid}_${startMs}``; dokumen belum ada | `409 already-exists` "Tes sudah pernah disubmit" |
| 7 | Tulis `user_results/{resultId}` | — |
| 8 | Update `users/{uid}`: `examStatus = status`, `hasReviewed = false` | — |

`deadline` diambil dari `extraDeadline` bila ada (`toMillis` mendukung
`Timestamp`, `Date`, dan number).

```text
server/services/exam.js:81-143
├─ 83-85   submitExam: ambil answers/force → validateAnswers
├─ 89-134  runTransaction
│   ├─ 90-92   cek users/{uid} ada → 404
│   ├─ 93-98   cek examStatus === "in_progress" → 409
│   ├─ 99-102  startMs / endMs / extraMs → deadline = extraMs ?? endMs
│   ├─ 103-105 !force && deadline != null && now > deadline → 409
│   ├─ 106-108 startMs null → 409
│   ├─ 109-112 calculateScore → generateReport → getTopTraits → getDuration
│   ├─ 113-118 resultId = `${uid}_${startMs}`; sudah ada → 409 already-exists
│   ├─ 119-121 status = jumlah key === 90 ? "completed" : "uncompleted"
│   ├─ 122-131 tx.set(user_results/{resultId}, {...})
│   └─ 132     tx.update(users/{uid}, { examStatus: status, hasReviewed: false })
└─ 135-142 return { resultId, submittedAt: now, report, topTraits, duration, status }
```

### Nilai `examStatus` hasil submit (baris 119-121)

```js
const status = answers && Object.keys(answers).length === QUESTION_COUNT
  ? "completed"
  : "uncompleted";
```

**Status ditentukan oleh jumlah jawaban (90 atau kurang), bukan oleh flag
`force`.** `force: true` dengan 90 jawaban tetap menghasilkan `"completed"`.

### Dokumen hasil yang ditulis (`exam.js:122-131`)

```json
{
  "uid": "<uid>",
  "displayName": "<users.displayName || 'Anonymous'>",
  "email": "<users.email || ''>",
  "duration": "<getDuration(startMs, now).durationFormatted, mis. 12:41>",
  "answers": { "1": "a", "2": "b", "...": "..." },
  "submittedAt": "<serverTimestamp>",
  "report": [ "...20 item..." ],
  "topTraits": [ "...<=3 item..." ]
}
```

### Respons

```json
{
  "data": {
    "resultId": "<uid>_<startMs>",
    "submittedAt": 1797848472440,
    "report": [ "..." ],
    "topTraits": [ "..." ],
    "duration": "12:41",
    "status": "completed"
  }
}
```

`duration` adalah string `"m:ss"` (`server/lib/scoring.js:84-97`), bukan
kalimat. `submittedAt` di respons adalah angka `now` (ms), sedangkan di
Firestore berupa Timestamp server.

## Perilaku sisi klien (`src/pages/Quiz.jsx`)

| Aspek | Implementasi |
|---|---|
| Memuat soal | `getQuestions()` dari `src/data/questions.json` (sinkron, lokal) |
| Jawaban | State `answers` `{ [number]: "a" | "b" }`, dicerminkan ke `localStorage.temp_answers` (`Quiz.jsx:94-98`), dipulihkan saat mount (`Quiz.jsx:28-31`) |
| Batas waktu | `getDoc(users/{uid})` saat mount → `examEndTime.toMillis()` → `actualDeadline`; `extraDeadline.toMillis()` → `extraDeadline` (`Quiz.jsx:49-76`) |
| Timer utama | Interval 1 detik (`Quiz.jsx:103-147`). Saat `now >= actualDeadline`: bila semua 90 terjawab → `handleSubmit({forceSubmit:true})`; bila belum → Swal pemberitahuan lalu **otomatis** `POST /exams/extra-time` |
| Timer tambahan | Interval 1 detik (`Quiz.jsx:152-173`). Saat `now >= extraDeadline`: Swal "Waktu Tambahan Habis!" lalu `handleSubmit({forceSubmit:true, status:"uncompleted"})` |
| Validasi klien | Bila `!forceSubmit` dan jumlah jawaban ≠ jumlah soal → `alert` dan batal kirim (`Quiz.jsx:193-199`) |
| Kirim | `apiPost("/exams/submit", { answers, force })` (`Quiz.jsx:205-208`) |
| `force` | `forceSubmit \|\| pastDeadline` (`Quiz.jsx:183-184`) |
| Setelah sukses | Hapus `temp_answers`, set `report`/`topTraits`/`duration`, tampilkan `ResultScreen` |
| `beforeunload` | Konfirmasi keluar bila `result` belum ada (`Quiz.jsx:83-92`) |
| Efek samping | `status` yang dikirim klien (`"uncompleted"`) **tidak** dikirim ke server; server menghitung status dari jumlah jawaban |

Timer visual (`src/components/Timer.jsx`) menghitung mundur dari
`visualDeadline`; warna merah + pulse saat ≤ 300 detik; `playBeep()` tiap detik
saat ≤ 30 detik. Prop `onTimeUp` tidak dipakai (dikomentari).

## Aturan turunan yang perlu diketahui

1. **Submit tidak bisa diulang** untuk `examStartTime` yang sama (ID deterministik).
2. **`startExam` mengizinkan `uncompleted`**, sehingga user yang habis waktu
   tambahan bisa memulai sesi baru tanpa reset admin — tetapi ID hasil memakai
   `examStartTime` yang baru, jadi hasil lama tidak tertimpa. Perilaku UI:
   tombol "Ikuti Tes" di `Index.jsx:107-113` dinonaktifkan untuk `uncompleted`,
   jadi jalur ini hanya bisa dipicu lewat API langsung.
3. **Pemeriksaan deadline terakhir ada di server** (transaksi), bukan hanya
   timer klien. `force: true` tetap dihormati server (melewati deadline).
4. **`ExamGuard`** (`src/components/security/ExamGuard.jsx`) mengalihkan user
   keluar dari `/Quiz` bila `examStatus === "completed"` atau
   (`in_progress` dan `now > examEndTime`). Guard ini **tidak** memeriksa
   `extraDeadline` — bila user punya waktu tambahan dan halaman di-refresh
   setelah `examEndTime` lewat, guard akan mengalihkan ke `/index`.
