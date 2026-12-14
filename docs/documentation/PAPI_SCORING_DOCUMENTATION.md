# PAPI_SCORING_DOCUMENTATION.md — Dokumentasi Algoritma PAPI Kostick

> **Catatan revisi (Desember 2026).** Dokumen ini adalah hasil audit awal. Setelah konfirmasi penyusun instrumen, dua hal dikoreksi:
>
> 1. Aturan soal 81 pilihan A yang menambah dua dimensi (G dan L) adalah **desain yang disengaja**, bukan duplikasi data. Pilihan B tidak memberi poin.
> 2. Lokasi algoritma dan data berpindah ke `shared/scoring/` agar dipakai klien dan server. Lihat `SCORING_ENGINE.md` untuk kondisi terbaru.
>
> Angka total 91 untuk seluruh jawaban A dan 89 untuk seluruh jawaban B adalah perilaku yang benar.

## 1. Tujuan dokumentasi

Mendokumentasikan implementasi algoritma skoring yang benar-benar ada pada repository: struktur data soal, aturan pemetaan jawaban, perhitungan 20 dimensi, pembentukan laporan, dan interpretasi. Dokumen membedakan aturan yang ada di kode, aturan yang ada di berkas konfigurasi, dan aturan yang tidak dapat diverifikasi.

## 2. Ruang lingkup

Mencakup jalur skoring yang aktif, yaitu:

- `src/services/fetchJson.js` sebagai sumber data.
- `shared/scoring/calculateScore.js` sebagai penghitung skor.
- `shared/scoring/generateReport.js` sebagai penyusun laporan.
- `shared/scoring/getTopTraits.js` sebagai pemilih trait utama.
- `shared/scoring/data/questions.json`, `scoringRules.json`, `traits.json`, `analysisRules.json`.

Tidak mencakup validitas psikometri menurut manual resmi PAPI Kostick. Dokumen tidak menetapkan aturan baru dan tidak mengubah aturan yang ada.

## 3. Hasil audit

### 3.1 Lokasi implementasi

| Peran | Berkas | Fungsi | Status |
| --- | --- | --- | --- |
| Sumber soal | `shared/scoring/data/questions.json` | Data 90 pasang pernyataan | Aktif |
| Aturan pemetaan | `shared/scoring/data/scoringRules.json` | 180 aturan `number` + `answer` ke `trait` | Aktif |
| Definisi dimensi | `shared/scoring/data/traits.json` | 20 dimensi, kategori, deskripsi, interpretasi | Aktif |
| Label analisis | `shared/scoring/data/analysisRules.json` | Dua rentang label | Aktif |
| Penghitung skor | `shared/scoring/calculateScore.js` | Fungsi `calculateScore` | Aktif |
| Penyusun laporan | `shared/scoring/generateReport.js` | Fungsi `generateReport` | Aktif |
| Pemilih trait utama | `shared/scoring/getTopTraits.js` | Fungsi `getTopTraits` | Aktif |
| Pembaca JSON | `src/services/fetchJson.js` | `getQuestions`, `getScoringRules`, `getTraits`, `getAnalysisRules` | Aktif |
| Pemanggil | `src/pages/Quiz.jsx:94-99`, `:222-228` | Memuat data dan menjalankan skoring | Aktif |
| Versi alternatif | `src/utils/calcuateResult.js` | `calcuateResult` | Tidak aktif, impor `./interpretationService` tidak ada |
| Aturan versi lama | `papi_scoring_rules.json`, `config/scoringRules.json`, `config/questions1.json` | Format berbeda | Tidak dipakai aplikasi |

### 3.2 Struktur 90 pasang pernyataan

Berkas `shared/scoring/data/questions.json` berisi array 90 objek. Verifikasi lokal: 90 nomor unik, rentang 1–90.

```json
{
  "number": 1,
  "A": "Saya adalah pekerja keras",
  "B": "Saya tidak mudah murung"
}
```

| Field | Tipe | Arti |
| --- | --- | --- |
| `number` | number | Nomor soal 1–90 |
| `A` | string | Pernyataan pilihan A |
| `B` | string | Pernyataan pilihan B |

Tidak ada pembobotan, tidak ada kunci benar/salah, dan tidak ada atribut tambahan. Peserta memilih salah satu dari dua pernyataan.

### 3.3 Struktur jawaban peserta

Jawaban berbentuk objek dengan kunci nomor soal dan nilai `"A"` atau `"B"`:

```json
{
  "1": "A",
  "2": "B",
  "3": "A"
}
```

Sumber: `Quiz.jsx:258-266` menyimpan `answers[questionId] = choice`. Nilai dibaca kembali di `calculateScore.js:33-34` dan dinormalisasi dengan `toString().toUpperCase()`.

Jawaban disimpan sementara di `localStorage.temp_answers` (`Quiz.jsx:115`) dan dikirim ke `saveResult` saat submit (`Quiz.jsx:233`).

### 3.4 Struktur aturan pemetaan

Berkas `shared/scoring/data/scoringRules.json` berisi 180 objek:

```json
{
  "id": "Q1_A",
  "number": 1,
  "answer": "A",
  "trait": "G",
  "code": "G1"
}
```

| Field | Tipe | Arti | Dipakai algoritma |
| --- | --- | --- | --- |
| `id` | string | Identitas aturan | Tidak |
| `number` | number | Nomor soal | Ya, dibandingkan dengan kunci jawaban |
| `answer` | string | Pilihan `"A"` atau `"B"` | Ya |
| `trait` | string | Kode dimensi tujuan | Ya, sebagai kunci penambahan skor |
| `code` | string | Kode butir, misalnya `G1` | Tidak |

Verifikasi lokal:

- 180 entri, 20 dimensi, masing-masing 9 entri.
- Nomor 1–90 tercakup.
- Kunci `number` + `answer` yang berulang: `81_A` muncul dua kali (`Q81_A_1` ke `G`, `Q81_A_2` ke `L`). Ini disengaja.
- Akibat aturan tersebut: jika semua soal dijawab A, total penambahan menjadi 91. Jika semua dijawab B, totalnya 89, karena `81_B` tidak memiliki aturan.

### 3.5 Aturan pemetaan jawaban

Algoritma tidak memakai matriks 90 × 2 yang unik. Ia memakai pencarian linear:

```js
const matchedRules = scoringRules.filter(
  (rule) =>
    rule.number === qNumInt && rule.answer.toUpperCase() === userAnswer,
);
```

Setiap aturan yang cocok menambah satu poin pada `finalScores[rule.trait]` (`calculateScore.js:56-61`). Jika satu nomor dan pilihan memiliki dua aturan, dua dimensi mendapat poin dari satu jawaban. Itulah yang terjadi pada soal 81 pilihan A: G dan L masing-masing bertambah satu.

### 3.6 Proses perhitungan 20 dimensi

| Langkah | Aksi | Bukti |
| --- | --- | --- |
| 1 | Inisialisasi objek dengan 20 kunci bernilai 0 | `calculateScore.js:6-27` |
| 2 | Iterasi seluruh kunci jawaban pengguna | `calculateScore.js:33` |
| 3 | Normalisasi nilai jawaban | `calculateScore.js:34` |
| 4 | Ubah kunci menjadi bilangan | `calculateScore.js:35` |
| 5 | Filter aturan yang cocok | `calculateScore.js:38-41` |
| 6 | Catat peringatan jika tidak ada aturan cocok | `calculateScore.js:44-47` |
| 7 | Tambahkan 1 poin per aturan cocok | `calculateScore.js:56-61` |
| 8 | Kembalikan objek skor | `calculateScore.js:65` |

Kunci dimensi yang diinisialisasi: `N, G, A, L, P, I, T, V, X, S, B, O, R, D, C, Z, E, K, F, W`.

Catatan: inisialisasi manual ini sama isinya dengan 20 kunci `traits.json`, tetapi ditulis ulang di kode. Jika dimensi bertambah, keduanya harus diubah bersamaan.

### 3.7 Pengelompokan dimensi

Pengelompokan diambil dari `shared/scoring/data/traits.json`, field `category`. Terverifikasi 20 dimensi dalam tujuh kategori:

| Kategori | Dimensi |
| --- | --- |
| WORK DIRECTION | A, G, N |
| SOCIAL NATURE | B, O, S, X |
| WORK STYLE | C, D, R |
| TEMPERAMENT | E, K, Z |
| LEADERSHIP | I, L, P |
| ACTIVITY | T, V |
| FOLLOWERSHIP | F, W |

Jumlah kategori di data adalah tujuh. Tabel di atas menampilkan seluruh kategori yang ditemukan.

### 3.8 Mekanisme pembentukan hasil akhir

`generateReport` menerima `rawScores`, `analysisRules`, dan `traits`:

| Langkah | Aksi | Bukti |
| --- | --- | --- |
| 1 | Iterasi setiap kode dimensi pada `rawScores` | `generateReport.js:7` |
| 2 | Ambil detail dimensi dari `traits` | `generateReport.js:9` |
| 3 | Cari label dari rentang `analysisRules` | `generateReport.js:12-15` |
| 4 | Cari interpretasi dari rentang `interpretations` | `generateReport.js:17-23` |
| 5 | Susun objek laporan | `generateReport.js:25-32` |

Objek hasil:

```json
{
  "trait": "A",
  "score": 4,
  "category": "WORK DIRECTION",
  "description": "Kebutuhan Berpretasi",
  "label": "LOW ANALYSIS",
  "interpretation": "ketidakpastian tujuan, kepuasan dalam suatu pekerjaan, tidak ada usaha lebih"
}
```

Jika `traits[traitCode]` tidak ada, dimensi dilewati tanpa galat (`generateReport.js:11`).

### 3.9 Mekanisme interpretasi skor

Interpretasi berasal dari dua sumber:

1. **Label global** dari `shared/scoring/data/analysisRules.json`:

```json
[
  { "min": 0, "max": 4, "label": "LOW ANALYSIS" },
  { "min": 5, "max": 9, "label": "HIGH ANALYSIS" }
]
```

2. **Teks per dimensi** dari `traits.json[k].interpretations`, berisi rentang `min`–`max` dan `text`.

Label bersifat global dan tidak memperhitungkan arah dimensi. Interpretasi bersifat per dimensi dan lebih rinci.

### 3.10 Rentang skor dan label per dimensi

Hasil pembacaan `traits.json`:

| Dimensi | Kategori | Deskripsi | Rentang interpretasi |
| --- | --- | --- | --- |
| A | WORK DIRECTION | Kebutuhan Berpretasi | 0–5, 6–9 |
| B | SOCIAL NATURE | Kebutuhan Berkelompok | 0–3, 4–5, 6–9 |
| C | WORK STYLE | Tipe organisator | 0–2, 3–5, 6–9 |
| D | WORK STYLE | Minat bekerja secara detil | 0–3, 4–9 |
| E | TEMPERAMENT | Pengendalian emosi | 0–1, 2–3, 4–6, 7–9 |
| F | FOLLOWERSHIP | Kebutuhan untuk mendukung atasan | 0–1, 2–3, 4–5, 6–9 |
| G | WORK DIRECTION | Intensitas Kerja | 3–4, 5–7 |
| I | LEADERSHIP | Pengambilan keputusan | 0–2, 3–4, 5–7, 8–9 |
| K | TEMPERAMENT | Kebutuhan untuk memimpin | 0–2, 3–4, 5–5, 6–7, 8–9 |
| L | LEADERSHIP | Peran kepemimpinan | 0–4, 5–9 |
| N | WORK DIRECTION | Kebutuhan menyelesaikan tugas | 0–2, 3–4, 4–6, 6–9 |
| O | SOCIAL NATURE | Butuh keintiman dan kasih sayang | 0–2, 3–4, 5–9 |
| P | LEADERSHIP | Kebutuhan mengendalikan orang lain | 0–4, 5–9 |
| R | WORK STYLE | Tipe teoritis | 0–4, 5–9 |
| S | SOCIAL NATURE | Social extension | 0–5, 6–9 |
| T | ACTIVITY | Pace | 0–3, 4–6 |
| V | ACTIVITY | Semangat | 0–4, 5–7 |
| W | FOLLOWERSHIP | Kebutuhan untuk mengatur dan mengawasi | 0–3, 4–5, 6–9 |
| X | SOCIAL NATURE | Kebutuhan untuk menasehati | 0–1, 2–3, 4–5 (kunci `msx`), 6–9 |
| Z | TEMPERAMENT | Kebutuhan akan perubahan | 0–2, 3–4, 5–6, 6–7, 8–9 |

### 3.11 Temuan pada data interpretasi

| No | Temuan | Lokasi | Dampak |
| --- | --- | --- | --- |
| 1 | Dimensi G tidak memiliki rentang 0–2 dan 8–9 | `traits.json`, entri `G` | Skor rendah dan sangat tinggi menghasilkan interpretasi `"-"` |
| 2 | Dimensi V tidak memiliki rentang 8–9 | `traits.json`, entri `V` | Skor 8–9 menghasilkan `"-"` |
| 3 | Dimensi T tidak memiliki rentang 7–9 | `traits.json`, entri `T` | Skor 7–9 menghasilkan `"-"` |
| 4 | Dimensi X memakai kunci `msx` pada segmen 4–5 | `traits.json`, entri `X` | Segmen tidak pernah cocok, sehingga skor 4–5 jatuh ke `"-"` |
| 5 | Rentang N tumpang tindih: 3–4, 4–6, 6–9 | `traits.json`, entri `N` | Skor 4 dan 6 cocok pada dua segmen, `find` memilih yang pertama |
| 6 | Rentang Z tumpang tindih: 5–6 dan 6–7 | `traits.json`, entri `Z` | Skor 6 cocok pada dua segmen |
| 7 | Label analisis hanya dua dan berlaku untuk semua dimensi | `analysisRules.json` | Tidak membedakan arah dimensi |

Catatan: butir "aturan soal 81 ganda" **bukan temuan cacat**. Aturan tersebut disengaja dan menghasilkan total 91 untuk seluruh jawaban A serta 89 untuk seluruh jawaban B. Butir 1–7 tetap tercatat sebagai hal yang perlu divalidasi psikolog. Tidak ada perubahan data yang dilakukan.

### 3.12 Format keluaran

Keluaran akhir adalah array `report` berisi 20 objek, satu per dimensi. Array ini disimpan ke `user_results.report` (`fetchData.js:96`). `getTopTraits` menyaring dimensi `Z`, `E`, dan `K`, lalu mengambil tiga skor tertinggi (`getTopTraits.js:6-15`).

### 3.13 Hubungan dengan basis data dan antarmuka

| Arah | Komponen | Data |
| --- | --- | --- |
| Masuk | `fetchJson.js` | Soal, aturan, traits, label |
| Masuk | `localStorage.temp_answers` | Jawaban sementara |
| Keluar | `generateReport` | Array report |
| Keluar | `saveResult` | Dokumen `user_results` |
| Baca | `DetailTestResult`, `UserReportPDF`, `CompareModal` | Field `report` dan `topTraits` |

## 4. Penjelasan teknis

### 4.1 Flowchart algoritma — EXISTING

```mermaid
flowchart TD
    A[Mulai submit] --> B{Data scoring, traits, analysis siap?}
    B -->|tidak| C[Alert dan hentikan]
    B -->|ya| D[calculateScore]
    D --> E[Inisialisasi 20 dimensi = 0]
    E --> F{Ada jawaban tersisa?}
    F -->|ya| G[Ambil satu nomor dan nilai jawaban]
    G --> H[Normalisasi jawaban ke huruf besar]
    H --> I[Filter aturan number dan answer cocok]
    I --> J{Ada aturan cocok?}
    J -->|tidak| K[console.warn]
    J -->|ya| L[Tambah 1 poin per aturan]
    L --> F
    K --> F
    F -->|tidak| M[Kembalikan skor 20 dimensi]
    M --> N[generateReport]
    N --> O[Untuk setiap dimensi cari label dan interpretasi]
    O --> P[getTopTraits menyaring Z E K lalu ambil 3]
    P --> Q[saveResult ke user_results]
    Q --> R[Selesai]
```

### 4.2 Pseudocode

```text
FUNCTION calculateScore(answers, scoringRules):
    scores = { setiap 20 kode dimensi: 0 }
    FOR setiap nomorSoal, nilaiJawaban DALAM answers:
        jawaban = uppercase(string(nilaiJawaban))
        nomor = integer(nomorSoal)
        aturanCocok = FILTER scoringRules
                       WHERE rule.number == nomor
                       AND uppercase(rule.answer) == jawaban
        FOR setiap aturan DALAM aturanCocok:
            JIKA scores[uppercase(aturan.trait)] ADA:
                scores[aturan.trait] = scores[aturan.trait] + 1
    RETURN scores

FUNCTION generateReport(rawScores, analysisRules, traits):
    report = []
    FOR setiap kode DALAM rawScores:
        detail = traits[kode]
        JIKA detail TIDAK ADA: LANJUT
        labelAturan = CARI PERTAMA analysisRules
                      WHERE skor >= min DAN skor <= max
        label = labelAturan ? labelAturan.label : "UNKNOWN"
        teks = CARI PERTAMA detail.interpretations
               WHERE skor >= min DAN skor <= max
        report.TAMBAH {
            trait: kode,
            score: skor,
            category: detail.category,
            description: detail.description,
            label: label,
            interpretation: teks ? teks.text : "-"
        }
    RETURN report

FUNCTION getTopTraits(report):
    tersaring = FILTER report WHERE trait BUKAN "Z","E","K"
    urut = SORT tersaring DESC BY score
    RETURN urut[0..2]
```

### 4.3 Contoh input dan output

Contoh dihitung secara lokal memakai `shared/scoring/data/scoringRules.json` dan `shared/scoring/data/traits.json`. Data ini sintetis, bukan data peserta.

Input: seluruh 90 soal dijawab `"A"`.

```json
{ "1": "A", "2": "A", "...": "A", "90": "A" }
```

Output `calculateScore` (ringkas):

```json
{
  "A": 4, "B": 4, "C": 2, "D": 3, "E": 1, "F": 6, "G": 8, "I": 5,
  "K": 6, "L": 8, "N": 1, "O": 5, "P": 2, "R": 3, "S": 4, "T": 6,
  "V": 6, "W": 8, "X": 3, "Z": 6
}
```

Jumlah seluruh nilai adalah 91, sesuai aturan soal 81 pilihan A yang menambah G dan L.

Input: seluruh 90 soal dijawab `"B"`.

```json
{
  "A": 5, "B": 5, "C": 7, "D": 6, "E": 8, "F": 3, "G": 1, "I": 4,
  "K": 3, "L": 1, "N": 8, "O": 4, "P": 7, "R": 6, "S": 5, "T": 3,
  "V": 3, "W": 1, "X": 6, "Z": 3
}
```

Jumlah seluruh nilai adalah 89, karena `81_B` tidak memiliki aturan.

Contoh `report` untuk dimensi A dengan skor 4:

```json
{
  "trait": "A",
  "score": 4,
  "category": "WORK DIRECTION",
  "description": "Kebutuhan Berpretasi",
  "label": "LOW ANALYSIS",
  "interpretation": "ketidakpastian tujuan, kepuasan dalam suatu pekerjaan, tidak ada usaha lebih"
}
```

### 4.4 Tabel pemetaan dimensi

Pemetaan lengkap 180 aturan tidak ditampilkan seluruhnya di sini. Tabel berikut merangkum jumlah aturan per dimensi dan contoh butir.

| Dimensi | Jumlah aturan | Contoh kode butir |
| --- | --- | --- |
| A | 9 | A2, A11, A12 |
| B | 9 | B8, B18, B19 |
| C | 9 | C9, C28, C29 |
| D | 9 | D8, D10, D20 |
| E | 9 | E1, E10, E29 |
| F | 9 | F6, F25, F26 |
| G | 9 | G1, G11, G21 |
| I | 9 | I4, I14, I15 |
| K | 9 | K5, K24, K25 |
| L | 9 | L12, L13, L32 |
| N | 9 | N2, N21, N22 |
| O | 9 | O7, O17, O18 |
| P | 9 | P3, P13, P14 |
| R | 9 | R9, R19, R20 |
| S | 9 | S3, S22, S23 |
| T | 9 | T5, T15, T16 |
| V | 9 | V6, V16, V17 |
| W | 9 | W7, W26, W27 |
| X | 9 | X4, X5, X14 |
| Z | 9 | Z4, Z23, Z24 |

Pemetaan penuh dapat dihasilkan dari `shared/scoring/data/scoringRules.json`. Butir soal 81 A memiliki dua entri, yaitu `G81` dan `L81`.

### 4.5 Perbedaan dengan berkas versi lama

| Aspek | Berkas aktif | Berkas tidak aktif |
| --- | --- | --- |
| Nama field nomor | `number` | `questionNo` |
| Bentuk berkas | Array objek | Objek berkunci `Q1_A` |
| Nama field pilihan soal | `A`, `B` | `optionA`, `optionB` |
| Pembacaan | `fetchJson.js` | Tidak ada impor |
| Aturan soal 81 A | Dua entri, G dan L | Satu entri, G |

Berkas `config/scoringRules.json` mencatat soal 81 A hanya ke `G`, sedangkan berkas aktif mencatat ke `G` dan `L`. Berkas aktif adalah acuan yang dipakai sistem; berkas lama tidak diimpor. Alasan perbedaan **belum dapat diverifikasi dari kode sumber**, tetapi perilaku sistem mengikuti berkas aktif.

## 5. Diagram atau tabel terkait

| Kebutuhan | Lokasi |
| --- | --- |
| Flowchart algoritma | Bagian 4.1 |
| Pseudocode | Bagian 4.2 |
| Contoh input dan output | Bagian 4.3 |
| Tabel pemetaan dimensi | Bagian 4.4 |
| Rentang interpretasi | Bagian 3.10 |
| Temuan data interpretasi | Bagian 3.11 |

## 6. Referensi file sumber

| Peran | Berkas dan baris |
| --- | --- |
| Penghitung skor | `shared/scoring/calculateScore.js` |
| Penyusun laporan | `shared/scoring/generateReport.js` |
| Pemilih trait utama | `shared/scoring/getTopTraits.js` |
| Pembaca JSON | `src/services/fetchJson.js:1-9` |
| Pemanggil di UI | `src/pages/Quiz.jsx:94-99`, `:219-245` |
| Soal | `shared/scoring/data/questions.json` |
| Aturan | `shared/scoring/data/scoringRules.json` |
| Dimensi | `shared/scoring/data/traits.json` |
| Label | `shared/scoring/data/analysisRules.json` |
| Penyimpanan hasil | `src/services/fetchData.js:79-102` |
| Versi alternatif | `src/utils/calcuateResult.js:1-36` |

## 7. Keterbatasan dan hal yang belum dapat diverifikasi

1. **Belum dapat diverifikasi dari kode sumber:** apakah susunan 20 dimensi dan rentang interpretasi sesuai manual resmi PAPI Kostick. Bukti yang dibutuhkan: manual atau dokumen acuan dari psikolog.
2. **Belum dapat diverifikasi dari kode sumber:** dasar penetapan aturan soal 81 yang menambah dua dimensi. Bukti yang dibutuhkan: konfirmasi penyusun instrumen atau manual acuan.
3. **Belum dapat diverifikasi dari kode sumber:** apakah skor 0–2 pada dimensi G dan skor 8–9 pada dimensi T dan V memang tidak memiliki interpretasi, atau data terpotong. Bukti yang dibutuhkan: berkas sumber asli.
4. **Belum dapat diverifikasi dari kode sumber:** hasil pengujian dengan data peserta nyata. Bukti yang dibutuhkan: data jawaban dan skor acuan yang divalidasi psikolog.
5. **Belum dapat diverifikasi dari kode sumber:** apakah `calcuateResult` pernah dipakai pada versi sebelumnya. Bukti yang dibutuhkan: riwayat Git.
6. **Belum dapat diverifikasi dari kode sumber:** apakah koleksi Firestore `scoring_rules` berisi data yang sama dengan `shared/scoring/data/scoringRules.json`. Bukti yang dibutuhkan: ekspor koleksi.
