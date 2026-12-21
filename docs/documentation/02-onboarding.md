# Flow 02 — Onboarding (Tutorial & Instruksi)

## Tujuan

Memperkenalkan antarmuka ujian kepada user sebelum mengerjakan soal. User wajib melihat tutorial sekali (disimpan di localStorage) sebelum tombol "Ikuti Tes" aktif.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/pages/Index.jsx` | Halaman utama user; cek `tutorialDone`, tombol tutorial & ikuti tes |
| `src/pages/TutorialScreen.jsx` | Menampilkan 5 langkah tutorial dengan `FormQuestion` + overlay |
| `src/components/exam/TutorialOverlay.jsx` | Overlay teks panduan per langkah |
| `src/components/exam/FormQuestion.jsx` | Render contoh soal (mode tutorial) |
| `src/pages/InstructionScreen.jsx` | Halaman instruksi sebelum mulai tes |
| `src/services/fetchData.js` | `startExam()` — menulis status ujian ke Firestore |

## Diagram alur

```mermaid
flowchart TD
    A[Index] --> B{localStorage tutorialDone?}
    B -- tidak --> C[Tombol Ikuti Tes disabled + alert]
    B -- ya --> D[Tombol Ikuti Tes aktif]
    A --> E[Klik Lihat Tutorial]
    E --> F[TutorialScreen: step 1..5]
    F --> G[Selesai / Lewati]
    G --> H[set tutorialDone = true]
    H --> I[Kembali ke /Index]
    D --> J[Klik Ikuti Tes]
    J --> K[InstructionScreen]
    K --> L[Klik Mulai Tes]
    L --> M[startExam: examStatus = in_progress]
    M --> N[navigate /Quiz]
```

## Penjelasan

### Penanda tutorial

`Index.jsx:24-33` membaca `localStorage.tutorialDone`. Nilai `"true"` menandakan tutorial selesai. Event `storage` didengarkan untuk sinkron antar tab.

`TutorialScreen.jsx:15-18` menulis `tutorialDone = "true"` saat user menekan "Selesai" atau "Lewati Tutorial".

### Tutorial

`TutorialScreen` memakai `FormQuestion` dengan `isTutorial` dan 1 soal contoh. `TutorialOverlay` menampilkan 5 langkah:

1. Daftar Soal
2. Sidebar Soal
3. Timer
4. Menjawab Soal
5. Navigasi Soal

### Instruksi & mulai tes

`InstructionScreen` menampilkan ringkasan: 90 pertanyaan A/B, 15 menit, dan perilaku auto-submit. Tombol "Mulai Tes" memanggil `handleExamStart` di `Index.jsx:54`:

```js
const examDuration = 15; // menit
const now = new Date();
const deadline = new Date(now.getTime() + examDuration * 60000);
await startExam(user, now, deadline);
navigate("/Quiz");
```

`startExam()` (`fetchData.js:114`) menulis ke `users/{uid}`:

| Field | Nilai |
|---|---|
| `examStatus` | `"in_progress"` |
| `examStartTime` | `now` |
| `examEndTime` | `deadline` |
| `hasReviewed` | `false` |

## Data Firestore yang terlibat

Koleksi `users`, dokumen `uid`. Lokal: `localStorage.tutorialDone`.

## Known issues / catatan

- Tombol "Ikuti Tes" juga disabled bila `examStatus` sudah `completed` atau `uncompleted` (`Index.jsx:112-117`), sehingga user yang sudah selesai tidak bisa mengulang dari halaman ini.
- `Index.jsx:14` mengambil `const user = auth.currentUser` langsung saat render. `startExam` memakai objek ini.
