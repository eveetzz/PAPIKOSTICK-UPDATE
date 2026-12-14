# ARCHITECTURE.md — Arsitektur Sistem Setelah Implementasi

## 1. Tujuan

Menjelaskan bentuk sistem setelah lapisan API Express ditambahkan: komponen, batas kepercayaan, alur data, dan alasan setiap keputusan arsitektur.

## 2. Ruang lingkup

Mencakup frontend React, API Express, Firebase Authentication, Cloud Firestore, EmailJS, mesin skoring bersama, serta konfigurasi keamanan. Tidak mencakup infrastruktur produksi karena API masih berjalan lokal.

## 3. Ringkasan arsitektur

Sistem terdiri dari tiga lapis:

| Lapis | Komponen | Tanggung jawab |
| --- | --- | --- |
| Klien | React 19 + Vite 7 | Tampilan, login, pembacaan data, pengalaman ujian |
| API | Express 4 (`server/`) | Validasi, otorisasi, penulisan data, skoring, email, audit |
| Platform | Firebase Auth, Firestore, EmailJS | Identitas, penyimpanan, pengiriman email |

Prinsip utama: **klien membaca, server menulis.** Klien tidak lagi memiliki operasi tulis ke Firestore.

## 4. Diagram arsitektur

```mermaid
flowchart TB
    subgraph Client["Klien React (localhost:5173)"]
        UI["Halaman user dan admin"]
        SVC["src/services/*.js"]
        AUTH["src/store/authStore.js"]
        SCORE["shared/scoring"]
    end

    subgraph API["API Express (localhost:3000/api/v1)"]
        MW["verifyToken + requireRole + validate"]
        ROUTES["auth, candidates, exam, results, audit"]
        SERVICES["Service: candidate, exam, result, email, audit"]
        ENGINE["shared/scoring"]
    end

    subgraph Platform["Layanan terkelola"]
        FA["Firebase Authentication"]
        FS[("Cloud Firestore")]
        EJ["EmailJS"]
    end

    UI --> SVC
    UI --> AUTH
    UI --> SCORE
    SVC -->|"HTTP + Bearer ID token"| MW
    AUTH -->|"login, logout, sesi"| FA
    AUTH -->|"baca profil"| FS
    UI -->|"baca users dan user_results"| FS
    MW --> ROUTES --> SERVICES
    SERVICES --> ENGINE
    SERVICES -->|"Admin SDK: baca dan tulis"| FS
    SERVICES -->|"verifikasi token"| FA
    SERVICES -->|"kirim email"| EJ
    SERVICES -->|"hapus akun Auth"| FA
```

## 5. Batas kepercayaan

| Batas | Siapa yang dipercaya | Kontrol |
| --- | --- | --- |
| Klien ke API | Hanya identitas dari ID token | `verifyToken` memverifikasi tanda tangan token |
| Klien ke Firestore | Hanya pembacaan | `firestore.rules` menolak semua penulisan |
| API ke Firestore | Server dipercaya penuh | Firebase Admin SDK melewati aturan |
| API ke Firebase Auth | Server dipercaya penuh | Service account |
| Klien ke EmailJS | Tidak ada akses | Kunci EmailJS hanya di server |

## 6. Alur data utama

### 6.1 Login

Klien tetap memakai Firebase Authentication. Setelah login, klien membaca `users/{uid}` untuk peran. Tidak ada perubahan pada alur ini.

### 6.2 Mulai ujian

```mermaid
sequenceDiagram
    participant K as Kandidat
    participant Q as Index.jsx
    participant S as fetchData.js
    participant A as API
    participant D as Firestore
    K->>Q: Klik Ikuti Tes
    Q->>S: startExam()
    S->>A: POST /exam-sessions
    A->>D: baca users/{uid}
    A->>D: tulis exam_sessions/{id}
    A->>D: update users/{uid}
    A-->>S: sessionId, deadline
    S->>S: simpan sessionId di localStorage
    Q->>Q: navigate("/Quiz")
```

Durasi 15 menit ditetapkan server melalui `EXAM_DURATION_MINUTES`. Klien tidak lagi mengirim waktu mulai atau deadline.

### 6.3 Jawab soal dan submit

```mermaid
sequenceDiagram
    participant K as Kandidat
    participant Q as Quiz.jsx
    participant A as API
    participant E as shared/scoring
    participant D as Firestore
    K->>Q: Pilih A atau B
    Q->>Q: simpan di state dan localStorage
    K->>Q: Klik submit
    Q->>Q: hitung skor lokal untuk tampilan
    Q->>A: POST /exam-sessions/{id}/submit
    A->>D: baca sesi dan jawaban
    A->>E: calculateScore + generateReport + getTopTraits
    E-->>A: skor, report, topTraits
    A->>D: tulis user_results/{uid}_{ts}
    A->>D: update exam_sessions dan users
    A-->>Q: report dan topTraits
    Q->>K: ResultScreen
```

Skor tampilan dan skor tersimpan memakai modul `shared/scoring/` yang sama, sehingga tidak mungkin berbeda.

## 7. Mesin skoring bersama

`shared/scoring/` adalah satu-satunya sumber algoritma. Dua pemakai:

| Pemakai | Cara memuat | Berkas |
| --- | --- | --- |
| Klien (Vite) | Impor ESM melalui `src/utils/*` | `shared/scoring/index.js` |
| Server (Node) | Impor ESM langsung | `shared/scoring/index.js` |

Data JSON berada di `shared/scoring/data/`. Server membaca dengan `fs.readFileSync` pada `server/src/config/scoring.js`. Vite mengimpor JSON secara langsung pada `src/services/fetchJson.js`.

## 8. Pembagian tanggung jawab per modul

| Modul server | Berkas | Tanggung jawab |
| --- | --- | --- |
| Autentikasi | `middleware/auth.js` | Verifikasi ID token, pemuatan profil, pemeriksaan peran |
| Validasi | `middleware/validate.js` | Validasi skema Zod |
| Galat | `middleware/errorHandler.js`, `utils/AppError.js` | Format galat seragam |
| Kandidat | `services/candidateService.js` | CRUD, akun Auth, kredensial, duplikat |
| Ujian | `services/examService.js` | Sesi, jawaban, submit, skoring |
| Hasil | `services/resultService.js` | Daftar, detail, komparasi |
| Email | `services/emailService.js` | Undangan dan penghapusan kredensial |
| Audit | `services/auditService.js` | Pencatatan operasi sensitif |

## 9. Keputusan arsitektur dan alasannya

| Keputusan | Alasan | Konsekuensi |
| --- | --- | --- |
| API lokal, bukan deploy publik | Fokus skripsi pada implementasi backend, bukan operasi | Demo wajib menjalankan dua proses |
| Firebase Auth tetap di klien | Alur login tim tidak berubah | Server hanya memverifikasi token |
| Klien tetap membaca Firestore | Tabel admin tetap realtime tanpa ubah komponen | Aturan harus mengizinkan baca terbatas |
| Server menghitung skor | Integritas hasil untuk rekrutmen | Dua komputasi, satu sumber modul |
| Kredensial di koleksi terpisah | Email butuh password asli, klien tidak boleh membaca | Perlu penghapusan setelah email terkirim |
| Aturan Firestore tolak tulis | Satu jalur tulis | Semua operasi baru wajib lewat API |

## 10. Yang tidak berubah

- Seluruh komponen UI, halaman, dan rute.
- Firebase Authentication sebagai penyedia identitas.
- Struktur koleksi `users` dan `user_results` (kecuali penghapusan `users.password`).
- Format PDF, tabel hasil, dan tampilan komparasi.

## 11. Keterbatasan

1. API belum dideploy; belum ada URL publik.
2. `firestore.rules` belum diterapkan ke proyek Firebase.
3. Tidak ada pembatasan laju permintaan.
4. Tidak ada pemantauan terpusat; log hanya ke konsol server.
5. Skalabilitas belum diuji.
