# ARCHITECTURE.md — Arsitektur Sistem Berjalan

## 1. Tujuan

Menjelaskan bentuk sistem yang berjalan: komponen, tanggung jawab, alur satu request, batas kepercayaan, dan peta folder. Isinya diturunkan dari kode saat ini.

## 2. Komponen

| Komponen | Lokasi | Tanggung jawab |
| --- | --- | --- |
| SPA | `src/` | Halaman kandidat dan admin, navigasi, tampilan hasil |
| Klien HTTP | `src/services/apiClient.js` | Menyisipkan ID token, menyeragamkan galat |
| Layanan klien | `src/services/*.js` | Membungkus panggilan API dengan signature lama |
| API | `server/src/` | Autentikasi, otorisasi, validasi, logika bisnis |
| Mesin skoring | `shared/scoring/` | Perhitungan skor, laporan, dimensi dominan |
| Data statis | `shared/scoring/data/` | 90 soal, 180 aturan, 20 dimensi, 2 label analisis |
| Firebase Auth | Firebase | Identitas dan token |
| Firestore | Firebase | Penyimpanan dokumen |
| EmailJS | Layanan luar | Pengiriman email undangan |

## 3. Alur satu request

Contoh: kandidat mengirim jawaban soal nomor 12.

```mermaid
sequenceDiagram
    participant B as Browser
    participant C as apiClient
    participant A as Express
    participant M as verifyToken
    participant S as examService
    participant F as Firestore

    B->>C: saveAnswer / submit
    C->>C: auth.currentUser.getIdToken()
    C->>A: PUT /exam-sessions/:id/answers/12
    A->>M: verifikasi Bearer token
    M->>F: baca users/{uid}
    F-->>M: profil + role
    M-->>A: req.auth
    A->>S: saveAnswer(sessionId, auth, 12, "A")
    S->>F: baca exam_sessions/{id}
    S->>S: cek kepemilikan dan deadline
    S->>F: update answers, lastAnsweredAt
    S-->>A: answeredCount, remainingSeconds
    A-->>C: { success: true, data: {...} }
```

Urutan middleware di `server/src/app.js:18-45`:

1. `cors` — menolak origin di luar daftar dengan `403`.
2. `express.json({ limit: "1mb" })` — batas body 1 MB.
3. `requestId` — memakai `X-Request-Id` dari klien atau membuat UUID.
4. `verifyToken` — pada setiap router kecuali `/health`.
5. Router.
6. `notFoundHandler`, lalu `errorHandler`.

## 4. Batas kepercayaan

| Jalur | Kepercayaan | Kontrol |
| --- | --- | --- |
| Klien ke Firestore | Hanya baca | `firestore.rules` |
| Klien ke API | Identitas dari ID token | `verifyToken` memverifikasi tanda tangan |
| API ke Firestore | Penuh | Service account Firebase Admin |
| API ke Firebase Auth | Penuh | Service account |
| Klien ke EmailJS | Tidak ada akses | Kunci hanya di `server/.env` |
| Klien ke `user_credentials` | Tidak ada akses | `allow read, write: if false` |

Server memakai Admin SDK (`server/src/config/firebase.js:42-45`), yang melewati aturan Firestore. Karena itu, aturan Firestore hanya melindungi jalur klien.

## 5. Pembagian tanggung jawab

| Data | Dibaca klien | Ditulis klien | Ditulis server |
| --- | --- | --- | --- |
| `users` | Ya (pemilik/admin) | Tidak | Ya |
| `user_results` | Ya (pemilik/admin) | Tidak | Ya |
| `exam_sessions` | Tidak | Tidak | Ya |
| `user_credentials` | Tidak | Tidak | Ya |
| `audit_logs` | Ya (admin) | Tidak | Ya |
| Soal dan aturan | Dari bundel, bukan Firestore | Tidak | Tidak |

Soal dan aturan dikirim ke klien melalui bundel Vite (`src/services/fetchJson.js`) dan melalui `GET /config/questions`. Firestore tidak menyimpan soal aktif.

## 6. Struktur folder

```text
psi-app/
  shared/scoring/
    calculateScore.js      skor mentah dari jawaban
    generateReport.js      laporan 20 dimensi
    getTopTraits.js        tiga dimensi dominan
    index.js               ekspor bersama
    data/
      questions.json       90 soal
      scoringRules.json    180 aturan
      traits.json          20 dimensi
      analysisRules.json   2 label analisis

  server/
    src/
      app.js               rakitan Express
      server.js            titik masuk, peringatan kredensial
      config/
        env.js             pembacaan environment
        firebase.js        inisialisasi Admin SDK
        scoring.js         muat data skoring, versi
      middleware/
        auth.js            verifyToken, requireRole
        validate.js        validasi Zod
        errorHandler.js    format galat seragam, 404
      routes/
        authRoutes.js
        candidateRoutes.js
        examRoutes.js      examSessionRoutes + configRoutes
        resultRoutes.js
        auditRoutes.js
      services/
        candidateService.js
        examService.js
        resultService.js
        emailService.js
        auditService.js
      utils/
        AppError.js
        http.js            asyncHandler, requestId, ok, okPage
    tests/
      scoring.test.js      12 uji
      api.test.js          6 uji
    postman/
      psi-api.postman_collection.json

  src/
    services/
      apiClient.js         klien HTTP tunggal
      fetchData.js         sesi ujian dan submit
      manageUser.js        kandidat, baca realtime
      emailService.js      undangan
      importService.js     impor XLSX dan cek duplikat
      fetchJson.js         data soal dari bundel
      authStore.js         login, registrasi, sinkron profil
    utils/
      calculateScore.js    re-ekspor shared
      generateReport.js    re-ekspor shared
      getTopTraits.js      re-ekspor shared
  firestore.rules
```

## 7. Konfigurasi penting

| Nilai | Sumber | Default |
| --- | --- | --- |
| Port API | `PORT` | `3000` |
| Origin CORS | `CORS_ORIGIN` | `http://localhost:5173,http://localhost:4173` |
| Durasi ujian | `EXAM_DURATION_MINUTES` | `15` menit |
| Tambahan waktu | `EXAM_EXTRA_MINUTES` | `5` menit |
| Versi skoring | dihitung | `rules-180-90` |

`scoringVersion` dibentuk dari jumlah aturan dan soal (`server/src/config/scoring.js:21`), sehingga berubah otomatis bila data berubah.

## 8. Alur ujian dari sisi server

```mermaid
stateDiagram-v2
    [*] --> TanpaSesi
    TanpaSesi --> in_progress: POST /exam-sessions
    in_progress --> in_progress: PUT answers
    in_progress --> expired: deadline lewat
    in_progress --> submitted: POST submit
    expired --> in_progress: POST /exam-sessions (sesi baru)
    submitted --> [*]
```

Catatan perilaku dari `server/src/services/examService.js`:

| Kondisi | Perilaku |
| --- | --- |
| `examStatus` sudah `completed` | `409 EXAM_ALREADY_COMPLETED` |
| Sesi aktif masih berlaku | Dikembalikan dengan `resumed: true`, status `200` |
| Sesi aktif sudah lewat deadline | Ditutup sebagai `expired`, lalu sesi baru dibuat |
| Jawaban setelah deadline | `409 SESSION_EXPIRED` |
| Submit tanpa `force` dan jawaban kurang | `422 INCOMPLETE_ANSWERS` |
| Submit dengan `force` | Diterima, status hasil `uncompleted` |
| Submit dua kali | `409 ALREADY_SUBMITTED` |

## 9. Konsekuensi desain

| Keputusan | Konsekuensi |
| --- | --- |
| Skor dihitung server | Angka klien tidak dipercaya; tampilan klien hanya untuk umpan balik |
| Baca langsung Firestore untuk tabel admin | Tabel tetap realtime tanpa ubah komponen; aturan harus mengizinkan baca |
| Password awal di koleksi terpisah | Klien tidak dapat membacanya; perlu dihapus setelah email |
| Data soal di bundel | Halaman ujian tidak menunggu jaringan; soal dapat dibaca dari bundel |
| API lokal | Tidak ada deployment publik; CORS dibatasi ke origin lokal |
