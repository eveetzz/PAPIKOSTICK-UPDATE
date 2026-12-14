# SCORING_ENGINE.md — Mesin Skoring

## 1. Tujuan

Menjelaskan perhitungan skor yang berjalan sekarang: data masukan, fungsi, aturan khusus, dan cara modul yang sama dipakai klien dan server. Seluruh pernyataan mengacu pada `shared/scoring/` dan pemakaiannya di `server/src/services/examService.js` serta `src/`.

## 2. Sumber tunggal

```text
shared/scoring/
  calculateScore.js
  generateReport.js
  getTopTraits.js
  index.js
  data/
    questions.json
    scoringRules.json
    traits.json
    analysisRules.json
```

| Pemakai | Jalur impor |
| --- | --- |
| Server | `shared/scoring/index.js` dari `server/src/services/examService.js:4-9` |
| Klien | Re-ekspor di `src/utils/calculateScore.js`, `src/utils/generateReport.js`, `src/utils/getTopTraits.js` |
| Data soal di klien | `src/services/fetchJson.js:1-4` |
| Data soal di server | `server/src/config/scoring.js:14-19` |

Tidak ada salinan aturan. Perubahan pada `shared/scoring/data/` langsung memengaruhi keduanya setelah build ulang klien dan mulai ulang server.

## 3. Data

| Berkas | Isi | Jumlah |
| --- | --- | --- |
| `questions.json` | Nomor soal dan dua pernyataan | 90 |
| `scoringRules.json` | `{ id, number, answer, trait, code }` | 180 |
| `traits.json` | Definisi dimensi: kategori, deskripsi, rentang interpretasi | 20 |
| `analysisRules.json` | Label analisis berdasarkan rentang skor | 2 |

Contoh satu soal:

```json
{
  "number": 81,
  "A": "Saya berusaha mendapatkan apa yang saya inginkan",
  "B": "Saya seorang pemimpin yang baik"
}
```

Contoh aturan:

```json
[
  { "id": "Q81_A_1", "number": 81, "answer": "A", "trait": "G", "code": "G81" },
  { "id": "Q81_A_2", "number": 81, "answer": "A", "trait": "L", "code": "L81" }
]
```

## 4. Dua puluh dimensi

| Kode | Kategori | Deskripsi |
| --- | --- | --- |
| A | WORK DIRECTION | Kebutuhan Berpretasi |
| B | SOCIAL NATURE | Kebutuhan Berkelompok |
| C | WORK STYLE | Tipe organisator |
| D | WORK STYLE | Minat bekerja secara detil |
| E | TEMPERAMENT | Pengendalian emosi |
| F | FOLLOWERSHIP | Kebutuhan untuk mendukung atasan |
| G | WORK DIRECTION | Intensitas Kerja |
| I | LEADERSHIP | Pengambilan keputusan |
| K | TEMPERAMENT | Kebutuhan untuk memimpin |
| L | LEADERSHIP | Peran kepemimpinan |
| N | WORK DIRECTION | Kebutuhan menyelesaikan tugas |
| O | SOCIAL NATURE | Butuh keintiman dan kasih sayang |
| P | LEADERSHIP | Kebutuhan mengendalikan orang lain |
| R | WORK STYLE | Tipe teoritis |
| S | SOCIAL NATURE | Social extension |
| T | ACTIVITY | Pace |
| V | ACTIVITY | Semangat |
| W | FOLLOWERSHIP | Kebutuhan untuk mengatur dan mengawasi |
| X | SOCIAL NATURE | Kebutuhan untuk menasehati |
| Z | TEMPERAMENT | Kebutuhan akan perubahan |

Tabel ini diurutkan menurut kode. `TRAIT_CODES` pada `shared/scoring/calculateScore.js:11-32` memuat 20 kode yang sama dengan urutan berbeda: `N, G, A, L, P, I, T, V, X, S, B, O, R, D, C, Z, E, K, F, W`. Urutan itu hanya memengaruhi urutan kunci pada objek skor, bukan perhitungan.

## 5. `calculateScore`

```js
calculateScore(answers, scoringRules) -> Record<string, number>
```

Rujukan: `shared/scoring/calculateScore.js:45-69`.

Langkah:

1. Semua 20 dimensi diinisialisasi `0`.
2. Bila `answers` bukan objek atau `scoringRules` bukan array, kembalikan nol.
3. Untuk setiap kunci jawaban: normalisasi ke `"A"` atau `"B"` (trim, huruf besar). Nilai lain dilewati.
4. Ubah kunci menjadi nomor. Bila bukan angka, dilewati.
5. Untuk setiap aturan dengan `number` dan `answer` yang cocok, tambah 1 ke dimensi `trait`.
6. Kembalikan objek skor.

Sifat yang perlu diketahui:

| Sifat | Akibat |
| --- | --- |
| Satu jawaban dapat menambah lebih dari satu dimensi | Soal 81 pilihan A menambah G dan L |
| Pilihan tanpa aturan menambah nol | Soal 81 pilihan B |
| Jawaban tidak valid tidak dihitung | `"C"`, string kosong, `null` |
| Nomor di luar 1–90 tidak menghasilkan poin | Tidak ada aturan yang cocok |

## 6. Aturan khusus soal 81

Soal 81 adalah desain, bukan duplikasi data.

| Pilihan | Dimensi | Jumlah aturan |
| --- | --- | --- |
| A | G dan L | 2 |
| B | tidak ada | 0 |

Akibatnya total seluruh jawaban A adalah **91** dan total seluruh jawaban B adalah **89**. Kedua angka ini diuji otomatis (`server/tests/scoring.test.js:55-79`).

Skor seluruh jawaban A:

```json
{
  "N": 1, "G": 8, "A": 4, "L": 8, "P": 2, "I": 5, "T": 6, "V": 6, "X": 3, "S": 4,
  "B": 4, "O": 5, "R": 3, "D": 3, "C": 2, "Z": 6, "E": 1, "K": 6, "F": 6, "W": 8
}
```

Setiap dimensi memiliki tepat 9 aturan, sehingga skor satu dimensi berada pada rentang 0–9 untuk satu pilihan jawaban penuh.

## 7. `countAnswers`

```js
countAnswers(answers) -> number
```

Menghitung nilai yang setelah normalisasi bernilai `"A"` atau `"B"` (`shared/scoring/calculateScore.js:74-78`). Dipakai untuk:

| Tempat | Kegunaan |
| --- | --- |
| `getSession` | `answeredCount` pada response |
| `saveAnswer` | `answeredCount` setelah menyimpan |
| `submitSession` | Menentukan `completed` vs `uncompleted` |

## 8. `generateReport`

```js
generateReport(rawScores, analysisRules, traits) -> Array<ReportItem>
```

Rujukan: `shared/scoring/generateReport.js:8-41`.

Untuk setiap dimensi pada `rawScores`:

1. Lewati bila `traits[trait]` tidak ada.
2. Cari `analysisRules` pertama yang memenuhi `score >= min && score <= max`.
3. Cari interpretasi di `traits[trait].interpretations` dengan aturan yang sama.
4. Susun entri:

```json
{
  "trait": "G",
  "score": 8,
  "category": "WORK DIRECTION",
  "description": "Intensitas Kerja",
  "label": "HIGH ANALYSIS",
  "interpretation": "kemauan bekerja keras tinggi"
}
```

Nilai cadangan: `label` menjadi `"UNKNOWN"` bila tidak ada rentang cocok, `interpretation` menjadi `"-"` bila tidak ada interpretasi, `category` dan `description` menjadi `"none"` bila tidak ada definisi.

### 8.1 Label analisis

`analysisRules.json` hanya berisi dua label:

| Rentang | Label |
| --- | --- |
| 0–4 | `LOW ANALYSIS` |
| 5–9 | `HIGH ANALYSIS` |

### 8.2 Celah rentang interpretasi

Beberapa dimensi tidak memiliki interpretasi untuk seluruh nilai 0–9. Contoh pada `traits.json`:

| Dimensi | Rentang tersedia | Catatan |
| --- | --- | --- |
| G | 3–4, 5–7 | Skor 0–2 dan 8–9 tidak mendapat interpretasi |
| T | 0–3, 4–6 | Skor 7–9 tidak mendapat interpretasi |
| V | 0–4, 5–7 | Skor 8–9 tidak mendapat interpretasi |
| X | 0–1, 2–3, 4–5, 6–9 | Entri 4–5 memakai kunci `msx`, bukan `max`, sehingga `score >= item.min` benar tetapi `score <= item.max` membandingkan dengan `undefined` |
| N | 0–2, 3–4, 4–6, 6–9 | Rentang 4 dan 6 tumpang tindih; pencarian pertama menang |
| Z | 0–2, 3–4, 5–6, 6–7, 8–9 | Rentang 6 tumpang tindih |

Dimensi dengan celah tetap muncul di laporan dengan `interpretation: "-"`. Perilaku ini berasal dari data, bukan dari galat kode.

## 9. `getTopTraits`

```js
getTopTraits(report) -> Array<ReportItem>
```

Rujukan: `shared/scoring/getTopTraits.js:8-16`.

1. Saring dimensi `Z`, `E`, dan `K`.
2. Urut menurun berdasarkan `score`.
3. Ambil maksimal tiga.

Dimensi yang dikecualikan konstan pada `EXCLUDED_TRAITS` (`getTopTraits.js:6`).

## 10. Pemakaian di server

`submitSession` (`server/src/services/examService.js:199-276`) menjalankan urutan:

1. Muat sesi dan pastikan kepemilikan.
2. Tolak bila status sudah `submitted`.
3. Gabungkan jawaban tersimpan dengan jawaban kiriman klien bila ada.
4. Hitung `answeredCount`.
5. Tolak dengan `422 INCOMPLETE_ANSWERS` bila kurang dari 90 dan `force` tidak aktif.
6. `calculateScore(answers, scoringData.scoringRules)`.
7. `generateReport(scores, scoringData.analysisRules, scoringData.traits)`.
8. `getTopTraits(report)`.
9. Hitung durasi dari `startedAt` sesi.
10. Tulis `user_results`, ubah sesi menjadi `submitted`, ubah `users.examStatus`.

```mermaid
flowchart LR
    A[answers] --> B[calculateScore]
    B --> C[skor 20 dimensi]
    C --> D[generateReport]
    D --> E[report 20 entri]
    E --> F[getTopTraits]
    F --> G[topTraits maks 3]
    E --> H[(user_results)]
    G --> H
```

## 11. Pemakaian di klien

| Berkas | Isi |
| --- | --- |
| `src/utils/calculateScore.js` | `export { calculateScore } from "../../shared/scoring/calculateScore.js"` |
| `src/utils/generateReport.js` | Re-ekspor `generateReport` |
| `src/utils/getTopTraits.js` | Re-ekspor `getTopTraits` |
| `src/services/fetchJson.js` | Mengimpor empat JSON untuk dipakai halaman ujian |

Halaman ujian menghitung skor lokal untuk ditampilkan setelah submit. Angka yang disimpan tetap berasal dari server. Karena keduanya memakai fungsi yang sama, hasil tampilan dan hasil tersimpan konsisten selama data soal dan aturan tidak berubah.

## 12. Versi skoring

```text
scoringVersion = `rules-${jumlahAturan}-${jumlahSoal}`
```

Nilai saat ini `rules-180-90` (`server/src/config/scoring.js:21`). Nilai ini disimpan pada sesi dan hasil, sehingga hasil lama tetap dapat dikenali versinya bila data berubah.

## 13. Batas

1. Tidak ada validasi silang antara `questions.json` dan `scoringRules.json` di luar uji.
2. Rentang interpretasi yang tidak lengkap tidak menimbulkan galat; hanya menghasilkan `"-"`.
3. Label analisis hanya dua tingkat, sehingga tidak membedakan derajat tinggi atau rendah lebih halus.
4. Perubahan data mengubah `scoringVersion`, tetapi tidak menulis ulang hasil lama.
