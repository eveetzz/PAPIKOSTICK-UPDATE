# Flow 04 — Scoring & Analisis

## Tujuan

Mengubah jawaban A/B menjadi skor 20 trait, lalu menghasilkan laporan berisi kategori, label, dan interpretasi.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/data/questions.json` | 90 soal: `number`, `A`, `B` |
| `src/data/scoringRules.json` | 180 aturan: `number`, `answer`, `trait` |
| `src/data/traits.json` | Definisi 20 trait: `category`, `description`, `interpretations[]` |
| `src/data/analysisRules.json` | 2 aturan label: `{min, max, label}` |
| `src/services/fetchJson.js` | `getQuestions`, `getScoringRules`, `getTraits`, `getAnalysisRules` |
| `src/utils/calculateScore.js` | Hitung skor per trait |
| `src/utils/generateReport.js` | Buat laporan per trait |
| `src/utils/getTopTraits.js` | Ambil 3 trait tertinggi (kecuali Z, E, K) |

## Diagram alur

```mermaid
flowchart TD
    A[answers: {no: a/b}] --> B[calculateScore]
    R[scoringRules.json: 180 rule] --> B
    B --> C[finalScores: 20 trait]
    C --> D[generateReport]
    T[traits.json] --> D
    AR[analysisRules.json] --> D
    D --> E[report: array per trait]
    E --> F[getTopTraits]
    F --> G[topTraits: 3 item]
    E --> H[saveResult: field report]
    G --> I[saveResult: field topTraits]
```

## Penjelasan

### Sumber data

Keempat file JSON dibaca通过 `src/services/fetchJson.js` — **bukan dari Firestore**. `Quiz.jsx:94-99` memuatnya sekali saat mount.

Integritas data (terverifikasi): 90 soal, 180 aturan (2 per soal), 20 trait, 2 aturan analisis. Semua aturan memiliki nomor soal & kode trait yang valid.

### `calculateScore(answers, scoringRules)`

`calculateScore.js:3`:

1. Inisialisasi 20 trait dengan skor 0: `N,G,A,L,P,I,T,V,X,S,B,O,R,D,C,Z,E,K,F,W`.
2. Untuk setiap jawaban:
   - Normalisasi jawaban ke huruf besar (`a` → `A`).
   - Cari规则 dengan `rule.number === parseInt(questionKey)` dan `rule.answer === userAnswer`.
   - Untuk tiap rule cocok, tambah 1 ke `finalScores[trait]`.
3. Return objek skor.

Contoh: soal 1 jawab `a` → rule `{number:1, answer:"A", trait:"G"}` → skor `G` +1.

### `generateReport(rawScores, analysisRules, traits)`

`generateReport.js:3`:

Untuk tiap trait, buat objek:

| Field | Sumber |
|---|---|
| `trait` | kode trait |
| `score` | nilai dari `calculateScore` |
| `category` | `traits[code].category` |
| `description` | `traits[code].description` |
| `label` | `analysisRules` yang cocok (`score >= min && score <= max`) |
| `interpretation` | `traits[code].interpretations` yang cocok dengan rentang skor |

Aturan analisis: `0–4` → `"LOW ANALYSIS"`, `5–9` → `"HIGH ANALYSIS"`.

### `getTopTraits(report)`

`getTopTraits.js:2`:

- Buang trait `Z`, `E`, `K`.
- Urutkan berdasarkan `score` menurun.
- Ambil 3 teratas.

Dipakai untuk ringkasan hasil.

## Data yang dihasilkan

`report` adalah array 20 objek (satu per trait). Disimpan ke `user_results.report`. `topTraits` array 3 objek. Disimpan ke `user_results.topTraits`.

Admin menampilkan `report` di `DetailTestResult`, `ScoreRadar`, `CompareModal`, dan laporan PDF.

## Known issues / catatan

- File `src/utils/calcuateResult.js` adalah implementasi lama yang **tidak dipakai**. File ini merujuk `interpretationService` yang tidak ada.
- File akar `papi_scoring_rules.json` dan `questionsCode.json` tidak dibaca aplikasi. Aplikasi memakai `src/data/*.json`.
- Field `score` bertipe number. Fungsi lama `getScores` di `src/services/getUserResults.js` mencoba `toUpperCase()` pada angka, tetapi fungsi itu tidak dipanggil dari mana pun (dormant) — tidak dicatat sebagai bug aktif.
