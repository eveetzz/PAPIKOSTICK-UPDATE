# SCORING_ENGINE.md — Mesin Skoring

## 1. Tujuan

Menjelaskan mesin skoring setelah dipindahkan ke modul bersama `shared/scoring/`, termasuk aturan yang disengaja, perilaku untuk soal 81, dan cara dua pemakai (klien dan server) berbagi satu sumber.

## 2. Ruang lingkup

Mencakup `shared/scoring/calculateScore.js`, `generateReport.js`, `getTopTraits.js`, data di `shared/scoring/data/`, dan pemakaiannya di klien serta server. Tidak mencakup validitas psikometri.

## 3. Perubahan dari kondisi sebelumnya

| Aspek | Sebelum | Sesudah |
| --- | --- | --- |
| Lokasi algoritma | `src/utils/*.js` | `shared/scoring/*.js` |
| Lokasi data | `src/data/*.json` | `shared/scoring/data/*.json` |
| Jalur impor klien | `src/utils/calculateScore` | re-export ke `shared/scoring` |
| Pemakai | Hanya klien | Klien dan server |
| Jumlah salinan aturan | Satu | Satu |

`src/utils/calculateScore.js`, `generateReport.js`, dan `getTopTraits.js` kini hanya berisi satu baris re-export. Pemanggil lama seperti `src/pages/Quiz.jsx` tidak berubah.

## 4. Struktur data

| Berkas | Jumlah | Struktur |
| --- | --- | --- |
| `questions.json` | 90 | `{ number, A, B }` |
| `scoringRules.json` | 180 | `{ id, number, answer, trait, code }` |
| `traits.json` | 20 | objek berkunci kode, berisi `category`, `description`, `interpretations[]` |
| `analysisRules.json` | 2 | `{ min, max, label }` |

## 5. Algoritma

### 5.1 Pseudocode

```text
FUNCTION calculateScore(answers, scoringRules):
    scores = { 20 kode dimensi: 0 }
    FOR setiap (nomorSoal, nilai) DALAM answers:
        jawaban = uppercase(trim(nilai))
        JIKA jawaban BUKAN "A" DAN BUKAN "B": LANJUT
        nomor = integer(nomorSoal)
        JIKA nomor bukan bilangan: LANJUT
        FOR setiap aturan DALAM scoringRules:
            JIKA aturan.number == nomor DAN uppercase(aturan.answer) == jawaban:
                scores[uppercase(aturan.trait)] += 1
    RETURN scores

FUNCTION generateReport(scores, analysisRules, traits):
    report = []
    FOR setiap kode DALAM scores:
        detail = traits[kode]
        JIKA detail tidak ada: LANJUT
        label = aturan pertama analysisRules yang mencakup skor, atau "UNKNOWN"
        teks = interpretasi pertama yang mencakup skor, atau "-"
        report.TAMBAH { trait, score, category, description, label, interpretation }
    RETURN report

FUNCTION getTopTraits(report):
    saring = report tanpa trait Z, E, K
    RETURN tiga elemen pertama setelah urut menurun berdasarkan score
```

### 5.2 Flowchart

```mermaid
flowchart TD
    A[answers dan scoringRules] --> B[inisialisasi 20 dimensi = 0]
    B --> C{ada jawaban?}
    C -->|ya| D[normalisasi A atau B]
    D --> E{valid?}
    E -->|tidak| C
    E -->|ya| F[cocokkan number dan answer]
    F --> G[tambah 1 poin per aturan cocok]
    G --> C
    C -->|tidak| H[skor 20 dimensi]
    H --> I[generateReport]
    I --> J[getTopTraits]
```

## 6. Aturan khusus soal 81

Soal 81 pilihan A memiliki dua aturan:

```json
{ "id": "Q81_A_1", "number": 81, "answer": "A", "trait": "G", "code": "G81" }
{ "id": "Q81_A_2", "number": 81, "answer": "A", "trait": "L", "code": "L81" }
```

Tidak ada aturan untuk `81_B`.

| Jawaban soal 81 | Dimensi yang bertambah |
| --- | --- |
| A | G dan L, masing-masing 1 poin |
| B | Tidak ada |

Aturan ini disengaja, bukan duplikasi data. Konsekuensinya: jawaban A dapat menghasilkan total 91 poin dari 90 soal, sedangkan jawaban B menghasilkan maksimum 89.

## 7. Angka acuan

| Skenario | Total | Catatan |
| --- | --- | --- |
| Semua 90 soal dijawab A | 91 | G dan L masing-masing mendapat poin ekstra dari soal 81 |
| Semua 90 soal dijawab B | 89 | Soal 81 B tidak memberi poin |
| Tidak ada jawaban | 0 | Semua dimensi nol |

Skor per dimensi untuk seluruh jawaban A:

```json
{
  "N": 1, "G": 8, "A": 4, "L": 8, "P": 2, "I": 5, "T": 6, "V": 6, "X": 3,
  "S": 4, "B": 4, "O": 5, "R": 3, "D": 3, "C": 2, "Z": 6, "E": 1, "K": 6,
  "F": 6, "W": 8
}
```

## 8. Label dan interpretasi

### 8.1 Label global

`analysisRules.json` hanya memiliki dua rentang:

```json
[
  { "min": 0, "max": 4, "label": "LOW ANALYSIS" },
  { "min": 5, "max": 9, "label": "HIGH ANALYSIS" }
]
```

Label tidak memperhitungkan arah dimensi. Untuk dimensi yang rendah bernilai positif, label ini dapat menyesatkan. Teks interpretasi per dimensi tetap lebih rinci.

### 8.2 Rentang interpretasi per dimensi

| Dimensi | Rentang yang tersedia |
| --- | --- |
| A | 0–5, 6–9 |
| B | 0–3, 4–5, 6–9 |
| C | 0–2, 3–5, 6–9 |
| D | 0–3, 4–9 |
| E | 0–1, 2–3, 4–6, 7–9 |
| F | 0–1, 2–3, 4–5, 6–9 |
| G | 3–4, 5–7 |
| I | 0–2, 3–4, 5–7, 8–9 |
| K | 0–2, 3–4, 5–5, 6–7, 8–9 |
| L | 0–4, 5–9 |
| N | 0–2, 3–4, 4–6, 6–9 |
| O | 0–2, 3–4, 5–9 |
| P | 0–4, 5–9 |
| R | 0–4, 5–9 |
| S | 0–5, 6–9 |
| T | 0–3, 4–6 |
| V | 0–4, 5–7 |
| W | 0–3, 4–5, 6–9 |
| X | 0–1, 2–3, 4–5 dengan kunci `msx`, 6–9 |
| Z | 0–2, 3–4, 5–6, 6–7, 8–9 |

### 8.3 Celah data yang tercatat

| Kode | Celah | Akibat |
| --- | --- | --- |
| G | Tidak ada rentang 0–2 dan 8–9 | Interpretasi menjadi `-` |
| T | Tidak ada rentang 7–9 | Interpretasi menjadi `-` |
| V | Tidak ada rentang 8–9 | Interpretasi menjadi `-` |
| X | Kunci `msx` pada segmen 4–5 | Segmen tidak pernah cocok, skor 4–5 menjadi `-` |
| N | Rentang 3–4, 4–6, 6–9 beririsan | Skor 4 dan 6 cocok pada dua segmen, yang pertama dipakai |
| Z | Rentang 5–6 dan 6–7 beririsan | Skor 6 cocok pada dua segmen |

Data tidak diubah karena perbaikan rentang memerlukan validasi psikolog. Perilaku ini dicatat sebagai keterbatasan.

## 9. Pemakaian di dua sisi

### 9.1 Klien

`src/services/fetchJson.js` mengimpor JSON dari `shared/scoring/data/`. `src/utils/*.js` meneruskan ke `shared/scoring/*.js`. `src/pages/Quiz.jsx` memakai keduanya untuk menampilkan hasil tanpa perubahan kode.

### 9.2 Server

`server/src/config/scoring.js` membaca JSON dengan `fs.readFileSync` dan menghitung `scoringVersion` dari jumlah aturan dan soal. `server/src/services/examService.js` memanggil `calculateScore`, `generateReport`, dan `getTopTraits` dari modul yang sama.

### 9.3 Jaminan kesamaan

Karena hanya ada satu berkas algoritma dan satu set data, hasil tampilan klien dan hasil tersimpan server tidak dapat berbeda kecuali bila kode klien diubah tanpa mengubah modul bersama.

## 10. Pengujian

`server/tests/scoring.test.js` memuat 12 uji:

| No | Uji | Hasil |
| --- | --- | --- |
| 1 | 90 soal dengan nomor unik | lulus |
| 2 | 180 aturan, 20 dimensi | lulus |
| 3 | Setiap dimensi 9 aturan | lulus |
| 4 | Soal 81 A menambah G dan L | lulus |
| 5 | Soal 81 B tidak menambah poin | lulus |
| 6 | Seluruh A menghasilkan 91 | lulus |
| 7 | Seluruh B menghasilkan 89 | lulus |
| 8 | Jawaban kosong menghasilkan nol | lulus |
| 9 | Jawaban tidak valid diabaikan | lulus |
| 10 | `countAnswers` hanya menghitung A dan B | lulus |
| 11 | `generateReport` menghasilkan 20 entri berlabel | lulus |
| 12 | `getTopTraits` mengecualikan Z, E, K | lulus |

## 11. Keterbatasan

1. Rentang interpretasi belum divalidasi psikolog.
2. Label global dua rentang belum membedakan arah dimensi.
3. Belum ada versi konfigurasi tersimpan per hasil selain string `scoringVersion`.
4. Belum ada pengujian dengan data peserta nyata dan skor acuan.
