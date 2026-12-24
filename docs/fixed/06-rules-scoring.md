# 06 — Aturan Scoring & Analisis

Sumber aktif: `server/lib/scoring.js` + `server/data/*.json`, dipanggil di
`server/services/exam.js:109-112` di dalam transaksi submit.
Salinan sisi klien (`src/utils/calculateScore.js`, `generateReport.js`,
`getTopTraits.js`, `getDuration.js`) ada tetapi **tidak diimpor** oleh modul mana
pun (lihat 12).

## Data masukan

| File | Isi | Jumlah |
|---|---|---|
| `src/data/questions.json` | `{ number, A, B }` | 90 soal |
| `src/data/scoringRules.json` | `{ id, number, answer, trait, code }` | 180 aturan |
| `src/data/traits.json` | map `trait → { id, category, description, interpretations[] }` | 20 trait |
| `src/data/analysisRules.json` | `[{ min, max, label }]` | 2 aturan |

`server/data/*.json` sudah diverifikasi **identik** dengan `src/data/*.json`
untuk `scoringRules` (180 baris, 0 selisih `id|trait|code`) dan `questions`
(90 soal). `functions/data/*.json` juga identik. Ketiga salinan harus dijaga
manual — tidak ada skrip sinkronisasi.

### Kalibrasi kunci A/B terhadap lembar skoring manual

12 soal pernah tertukar kunci A/B-nya di `scoringRules.json` dan sudah
dikoreksi di ketiga salinan (`src/`, `server/`, `functions/`):
`29, 31, 32, 33, 36, 58, 69, 78, 83, 84, 87, 90` (24 aturan).
Hasil verifikasi: `server/lib/scoring.js` + 90 jawaban contoh lembar
menghasilkan 20 skor trait yang persis sama dengan kolom `SCORE` lembar
(`G4 L5 I5 T5 V5 S5 R3 D4 C8 E2 W7 F2 K3 Z6 O4 B5 X4 P0 A6 N8`; jumlah 91).

Soal 81 tetap `G81:A` + `L81:A` tanpa aturan B karena lembar asli juga
demikian — lihat `appendix/scoring-table.md` A.4.

Daftar trait yang dikenal `server/lib/scoring.js:9-12`:

```text
N G A L P I T V X S B O R D C Z E K F W
```

## Langkah perhitungan

```mermaid
flowchart TD
    A[answers: map no→a/b] --> B[calculateScore]
    R[scoringRules 180] --> B
    B --> C[rawScores: 20 angka 0..9]
    C --> D[generateReport]
    T[traits.json 20] --> D
    AR[analysisRules 2] --> D
    D --> E[report: 20 objek]
    E --> F[getTopTraits]
    F --> G[topTraits: ≤3 objek]
    E --> H[disimpan ke user_results.report]
    G --> I[disimpan ke user_results.topTraits]
```

### 1. `calculateScore(answers, scoringRules)` — `scoring.js:14-38`

- Inisialisasi semua 20 trait = 0.
- Untuk tiap key jawaban: cocokkan aturan dengan `rule.number === Number(key)`
  **dan** `rule.answer.toUpperCase() === String(value).toUpperCase()`.
- Setiap aturan cocok menambah `+1` ke `scores[rule.trait]`.
- Tidak ada aturan cocok → tidak menambah apa pun (tanpa error).

**Poin penting**: satu soal bisa punya lebih dari satu aturan untuk opsi yang
sama. Di data saat ini, soal **81 opsi A punya dua aturan** (`G81` → `G` dan
`L81` → `L`), jadi memilih A pada soal 81 menambah 1 ke G **dan** 1 ke L. Opsi B
soal 81 tidak punya aturan sama sekali → memilih B tidak menambah skor apa pun.

Karena tiap trait punya tepat 9 aturan (diverifikasi), skor maksimum per trait
adalah 9.

### 2. `generateReport(rawScores, analysisRules, traits)` — `scoring.js:40-70`

Untuk tiap trait yang ada di `rawScores`:

| Field output | Sumber |
|---|---|
| `trait` | kode trait (A..Z) |
| `score` | skor mentah |
| `category` | `traits[trait].category` (fallback `"none"`) |
| `description` | `traits[trait].description` (fallback `"none"`) |
| `label` | aturan `analysisRules` pertama yang cocok (`score >= min && score <= max`), fallback `"UNKNOWN"` |
| `interpretation` | item `traits[trait].interpretations` pertama yang cocok, fallback `"-"` |

Label yang berlaku (`analysisRules.json`):

| Rentang skor | Label |
|---|---|
| 0–4 | `LOW ANALYSIS` |
| 5–9 | `HIGH ANALYSIS` |

Urutan `report` mengikuti urutan key `rawScores`, yaitu urutan array `TRAITS`
di `scoring.js:9-12`: N, G, A, L, P, I, T, V, X, S, B, O, R, D, C, Z, E, K, F, W.
Report berisi **20 objek**.

### 3. `getTopTraits(report)` — `scoring.js:72-82`

- Buang trait dalam daftar `["Z", "E", "K"]` → tersisa 17 kandidat.
- Urutkan turun berdasarkan `score` (sort stabil; skor sama mempertahankan
  urutan `report`).
- Ambil 3 teratas.

### 4. `getDuration(startMs, nowMs)` — `scoring.js:84-97`

| Keluaran | Rumus |
|---|---|
| `durationSeconds` | `max(0, floor((nowMs - startMs)/1000))` |
| `durationFormatted` | `"${menit}:${detik, 2 digit}"` |

`submitExam` menyimpan **string** `durationFormatted` (mis. `"12:41"`) ke
`user_results.duration`, bukan angka detik.

## Kategori & deskripsi trait (ringkas)

| Trait | Kategori | Deskripsi |
|---|---|---|
| A | WORK DIRECTION | Kebutuhan Berpretasi *(ejaan asli data; typo)* |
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

Tabel lengkap soal → trait ada di [appendix/scoring-table.md](./appendix/scoring-table.md).

## Anomali data yang terverifikasi

| # | Anomali | Dampak |
|---|---|---|
| 1 | Soal 81 hanya punya aturan opsi A (dua aturan: `G81`, `L81`); tidak ada aturan untuk opsi B | Memilih B pada soal 81 tidak menambah skor. Total aturan tetap 180 karena soal 81 menyumbang 2 aturan A |
| 2 | `traits.G.interpretations` hanya menutup skor 3–4 dan 5–7 | Skor G 0–2 dan 8–9 → `interpretation: "-"` |
| 3 | `traits.T.interpretations` hanya 0–3 dan 4–6 | Skor T 7–9 → `"-"` |
| 4 | `traits.V.interpretations` hanya 0–4 dan 5–7 | Skor V 8–9 → `"-"` |
| 5 | `traits.X.interpretations` item ketiga memakai field **`msx`** (salah ketik, bukan `max`) | Skor X 4–5 tidak terpetakan di kode (`i.max` undefined) → `"-"` |
| 6 | `traits.N.interpretations` tumpang tindih: ada 3–4 & 4–6, serta 4–6 & 6–9 | `find()` mengembalikan item pertama yang cocok → skor 4 memakai rentang 3–4, skor 6 memakai 4–6 |
| 7 | `traits.Z.interpretations` tumpang tindih: 5–6 & 6–7 | Skor 6 memakai item pertama (5–6) |

Anomali di atas **tidak menghasilkan error** — `find()` mengembalikan `undefined`
lalu fallback `"-"`. Tetap tercatat agar tidak mengejutkan saat membaca laporan.

## Catatan integritas

- 20 trait terdefinisi di `traits.json` = 20 trait di `TRAITS` (`scoring.js`) =
  20 trait yang muncul di `scoringRules.json`; tidak ada trait asing.
- Semua 180 aturan menunjuk trait valid (`bad = 0`).
- Total 90 nomor soal ter-cover; kecuali soal 81 opsi B, setiap nomor punya
  aturan A dan B.
