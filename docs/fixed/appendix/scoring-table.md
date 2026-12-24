# Lampiran A — Tabel Scoring 90 Soal

Di-generate otomatis dari `src/data/questions.json`, `src/data/scoringRules.json`,
`src/data/traits.json`, `src/data/analysisRules.json`.
Skrip: `docs/fixed/appendix/generate-scoring-table.js`.

## A.1 Ringkasan

- Jumlah soal: **90**
- Jumlah aturan skor: **180**
- Jumlah trait: **20**
- Aturan label analisis: **2** (0-4 = LOW ANALYSIS; 5-9 = HIGH ANALYSIS)

## A.2 Tabel soal → trait

| No | Opsi A | Trait A | Opsi B | Trait B |
|---|---|---|---|---|
| 1 | Saya adalah pekerja keras | G (G1) | Saya tidak mudah murung | E (E1) |
| 2 | Saya ingin bekerja lebih baik daripada orang lain | A (A2) | Saya ingin melaksanakan apa yang saya kerjakan sampai selesai | N (N2) |
| 3 | Saya suka menunjukkan kepada orang lain bagaimana cara mengerjakan sesuatu | P (P3) | Saya ingin berusaha sebaik mungkin | A (A3) |
| 4 | Saya melakukan hal-hal yang lucu | X (X4) | Saya suka mengatakan kepada orang lain apa yang harus dikerjakan | P (P4) |
| 5 | Saya suka bergabung didalam kelompok | B (B5) | Saya ingin diperhatikan didalam kelompok | X (X5) |
| 6 | Saya suka membuat persahabatan yang akrab | O (O6) | Saya suka berteman dalam suatu kelompok | B (B6) |
| 7 | Saya cepat merubah pikiran saya jika memang perlu | Z (Z7) | Saya suka berteman dalam suatu kelompok | O (O7) |
| 8 | Saya suka membalas jika benar-benar disakiti | K (K8) | Saya suka mengerjakan sesuatu hal yang baru dan berbeda | Z (Z8) |
| 9 | Saya ingin disukai atasan saya | F (F9) | Saya suka memberitahu orang lain jika mereka berbuat salah | K (K9) |
| 10 | Saya senang mengikuti petunjuk-petunjuk yang diberikan kepada saya | W (W10) | Saya ingin menyenangkan atasan-atasan saya | F (F10) |
| 11 | Saya berusaha keras | G (G11) | Saya adalah seorang yang rapi saya menempatkan segala sesuatu ditempatnya | C (C11) |
| 12 | Saya mampu mempengaruhi orang lain untuk melakukan apa yang saya kehendaki | L (L12) | Saya tidak mudah marah | E (E12) |
| 13 | Saya suka memberitahukan apa yang harus dikerjakan oleh kelompok | P (P13) | Saya selalu mengerjakan tugas sampai selesai | N (N13) |
| 14 | Saya ingin kelihatan gembira dan menarik | X (X14) | Saya ingin betul-betul berhasil | A (A14) |
| 15 | Saya suka menyesuaikan diri dalam kelompok | B (B15) | Saya suka membantu orang dalam memutuskan sesuatu | P (P15) |
| 16 | Saya cemas bila ada yang tidak menyukai saya | O (O16) | Saya senang bila diperhatikan orang | X (X16) |
| 17 | Saya senang mencoba hal-hal yang baru | Z (Z17) | Saya lebih suka bekerja dengan orang lain daripada sendirian | B (B17) |
| 18 | Saya kadang-kadang menyalahkan orang lain bila ada sesuatu yang tidak beres | K (K18) | Saya merasa terganggu bila ada yang tidak menyukai saya | O (O18) |
| 19 | Saya ingin menyenangkan atasan-atasan saya | F (F19) | Saya suka mencoba suatu pekerjaan yang baru dan berbeda | Z (Z19) |
| 20 | Saya suka penjelasan-penjelasan terperinci dalam bekerja | W (W20) | Saya suka berterus terang bila ada orang yang menjengkelkan saya | K (K20) |
| 21 | Saya selalu berusaha keras | G (G21) | Saya suka mengerjakan setiap langkah pekerjaan dengan hati-hati | D (D21) |
| 22 | Saya memimpin dengan baik | L (L22) | Saya mengatur pekerjaan dengan baik | C (C22) |
| 23 | Saya mudah marah | I (I23) | Saya lamban dalam membuat keputusan-keputusan | E (E23) |
| 24 | Saya senang mengerjakan beberapa tugas pada saat yang sama | X (X24) | Dalam kelompok, saya lebih suka diam | N (N24) |
| 25 | Saya senang diundang | B (B25) | Saya ingin mengerjakan segala sesuatunya lebih baik dari orang lain | A (A25) |
| 26 | Saya suka membuat persahabatan yang akrab | O (O26) | Saya suka memberi nasehat kepada orang lain | P (P26) |
| 27 | Saya suka mengerjakan sesuatu hal yang baru dan berbeda | Z (Z27) | Saya senang menceritakan keberhasilan saya | X (X27) |
| 28 | Jika memang saya benar, saya akan mempertahankannya | K (K28) | Saya suka menjadi anggota kelompok | B (B28) |
| 29 | Saya menghindari suatu perbedaan pendapat | F (F29) | Saya berusaha untuk lebih akrab dengan orang-orang | O (O29) |
| 30 | Saya suka diberitahukan bagaimana melaksanakan tugas | W (W30) | Saya mudah merasa bosan | Z (Z30) |
| 31 | Saya bekerja keras | G (G31) | Saya banyak berfikir dan membuat rencana | R (R31) |
| 32 | Saya memimpin suatu kelompok | L (L32) | Hal-hal yang detail menarik minat saya | D (D32) |
| 33 | Saya membuat keputusan dengan mudah dan cepat | I (I33) | Saya merawat barang-barang saya dengan rapi dan teratur | C (C33) |
| 34 | Saya mengerjakan sesuatu dengan cepat | T (T34) | Saya jarang marah atau sedih | E (E34) |
| 35 | Saya ingin menjadi bagian dari suatu kelompok | B (B35) | Saya hanya ingin mengerjakan satu pekerjaan dalam satu saat | N (N35) |
| 36 | Saya berusaha membuat teman akrab | O (O36) | Saya berusaha keras untuk menjadi yang paling baik | A (A36) |
| 37 | Saya suka baju-baju dan mobil-mobil model mutakhir | Z (Z37) | Saya senang bertanggung jawab atas orang lain | P (P37) |
| 38 | Saya senang berdebat | K (K38) | Saya senang mendapat perhatian | X (X38) |
| 39 | Saya suka menyenangkan atasan-atasan saya | F (F39) | Saya tertarik untuk menjadi bagian dari suatu kelompok | B (B39) |
| 40 | Saya suka mematuhi peraturan dengan sungguh-sungguh | W (W40) | Saya ingin agar orang-orang benar-benar mengenal saya | O (O40) |
| 41 | Saya berusaha keras | G (G41) | Saya sangat ramah | S (S41) |
| 42 | Orang-orang menganggap saya adalah pemimpin yang baik | L (L42) | Saya berfikir panjang dan hati-hati | R (R42) |
| 43 | Saya sering mengambil kesempatan-kesempatan yang ada | I (I43) | Saya senang mengurusi hal-hal yang kecil | D (D43) |
| 44 | Orang-orang menganggap saya bekerja dengan cepat | T (T44) | Orang-orang menganggap saya merawat sesuatu dengan rapi | C (C44) |
| 45 | Saya suka berolahraga | V (V45) | Saya sangat menyenangkan | E (E45) |
| 46 | Saya senang jika orang-orang akrab dan ramah | O (O46) | Saya selalu berusaha menyelesaikan apa yang saya kerjakan | N (N46) |
| 47 | Saya suka bereksperimen dan mencoba hal-hal yang baru | Z (Z47) | Saya senang menyelesaikan dengan baik pekerjaan yang sulit | A (A47) |
| 48 | Saya senang diperlakukan secara adil | K (K48) | Saya suka memberitahu orang bagaimana mengerjakan sesuatu | P (P48) |
| 49 | Saya suka melakukan apa yang diharapkan dari saya | F (F49) | Saya senang mendapat perhatian | X (X49) |
| 50 | Saya suka penjelasan-penjelasan yang terperinci dalam bekerja | W (W50) | Saya senang berada diantara orang-orang | B (B50) |
| 51 | Saya selalu berusaha menyelesaikan tugas-tugas secara sempurna | G (G51) | Saya adalah orang yang tak mengenal lelah | V (V51) |
| 52 | Saya adalah tipe pemimpin | L (L52) | Saya mudah berteman | S (S52) |
| 53 | Saya suka mengambil kesempatan-kesempatan yang ada | I (I53) | Saya banyak berfikir | R (R53) |
| 54 | Saya bekerja dengan cepat dan mantap | T (T54) | Saya senang bekerja sampai pada hal yang sekecil-kecilnya | D (D54) |
| 55 | Saya mempunyai banyak tenaga untuk berolah raga dan bermain | V (V55) | Saya merawat barang-barang saya dengan rapi dan teratur | C (C55) |
| 56 | Saya berhubungan baik dengan semua orang | S (S56) | Saya bertabiat mantap dan tenang | E (E56) |
| 57 | Saya suka bertemu dengan orang-orang baru dan mengerjakan sesuatu yang baru | Z (Z57) | Saya selalu ingin menyelesaikan pekerjaan yang saya mulai | N (N57) |
| 58 | Saya biasanya mempertahankan apa yang saya yakini | K (K58) | Saya biasanya suka bekerja keras | A (A58) |
| 59 | Saya senang saran-saran dari orang yang saya hormati | F (F59) | Saya senang bertanggung jawab atas orang lain | P (P59) |
| 60 | Saya membiarkan orang lain mempengaruhi saya | W (W60) | Saya senang mendapatkan banyak perhatian | X (X60) |
| 61 | Saya biasanya bekerja keras | G (G61) | Saya biasanya bekerja cepat | T (T61) |
| 62 | Bila saya berbicara orang-orang mendengarkan | L (L62) | Saya sangat mahir menggunakan peralatan | V (V62) |
| 63 | Saya lamban dalam membuat persahabatan | I (I63) | Saya lamban dalam memutuskan sesuatu | S (S63) |
| 64 | Saya biasanya makan dengan cepat | T (T64) | Saya senang membaca | R (R64) |
| 65 | Saya menyukai pekerjaan dimana saya dapat berkeliling | V (V65) | Saya senang pada pekerjaan yang membutuhkan ketelitian | D (D65) |
| 66 | Saya mencari teman sebanyak mungkin | S (S66) | Saya tahu hal-hal apa yang tidak perlu | C (C66) |
| 67 | Saya merencanakan sesuatu jauh-jauh sebelumnya | R (R67) | Saya selalu menyenangkan | E (E67) |
| 68 | Saya bangga akan ketenaran saya | K (K68) | Saya memusatkan perhatian pada satu persoalan sampai persoalan tersebut terpecahkan | N (N68) |
| 69 | Saya suka menyenangkan orang-orang yang saya hormati | F (F69) | Saya ingin berhasil | A (A69) |
| 70 | Saya senang orang lain yang membuat keputusan untuk kelompok | W (W70) | Saya suka membuat keputusan untuk kelompok | P (P70) |
| 71 | Saya selalu berusaha keras | G (G71) | Saya memutuskan sesuatu dengan mudah dan cepat | I (I71) |
| 72 | Kelompok biasanya menjalankan apa yang saya inginkan | L (L72) | Saya terlalu tergesa-gesa | T (T72) |
| 73 | Saya sering merasa lelah | I (I73) | Saya lamban dalam memutuskan sesuatu | V (V73) |
| 74 | Saya bekerja dengan cepat | T (T74) | Saya mudah berteman | S (S74) |
| 75 | Saya biasanya bersemangat dan bergairah | V (V75) | Saya memerlukan banyak waktu untuk berfikir | R (R75) |
| 76 | Saya sangat ramah kepada orang | S (S76) | Saya senang pada pekerjaan yang membutuhkan ketepatan | D (D76) |
| 77 | Saya banyak sekali berfikir dan membuat rencana | R (R77) | Saya meletakkan segalanya pada tempatnya | C (C77) |
| 78 | Saya senang pada pekerjaan yang membutuhkan ketelitian | D (D78) | Saya tidak mudah marah | E (E78) |
| 79 | Saya suka menurut pada orang-orang yang saya kagumi | F (F79) | Saya selalu menyelesaikan pekerjaan yang saya mulai | N (N79) |
| 80 | Saya senang mengikuti petunjuk-petunjuk yang jelas | W (W80) | Saya senang bekerja keras | A (A80) |
| 81 | Saya berusaha mendapatkan apa yang saya inginkan | G (G81), L (L81) | Saya seorang pemimpin yang baik | - |
| 82 | Saya menyuruh orang untuk bekerja keras | L (L82) | Saya adalah orang yang kurang berfikir panjang | I (I82) |
| 83 | Saya memutuskan sesuatu dengan cepat | I (I83) | Saya berbicara dengan cepat | T (T83) |
| 84 | Saya biasa bekerja tergesa-gesa | T (T84) | Saya berlatih / berolah raga dengan teratur | V (V84) |
| 85 | Saya tidak suka menjumpai orang | V (V85) | Saya cepat merasa lelah | S (S85) |
| 86 | Saya banyak membuat persahabatan | S (S86) | Saya memerlukan banyak waktu untuk berfikir | R (R86) |
| 87 | Saya suka menerapkan teori-teori dalam bekerja | R (R87) | Saya suka mengerjakan sesuatu sampai pada hal yang sekecil-kecilnya | D (D87) |
| 88 | Saya suka mengerjakan sesuatu sampai pada hal yang sekecil-kecilnya | D (D88) | Saya suka mengatur pekerjaan saya | C (C88) |
| 89 | Saya meletakkan segalanya pada tempatnya | C (C89) | Saya selalu menyenangkan | E (E89) |
| 90 | Saya senang diberi petunjuk apa yang harus dikerjakan | W (W90) | Saya harus menyelesaikan apa yang saya mulai | N (N90) |

## A.3 Sebaran aturan per trait

| Trait | Kategori | Deskripsi | Jumlah aturan | Rentang interpretasi |
|---|---|---|---|---|
| A | WORK DIRECTION | Kebutuhan Berpretasi | 9 | 0-5, 6-9 |
| B | SOCIAL NATURE | Kebutuhan Berkelompok | 9 | 0-3, 4-5, 6-9 |
| C | WORK STYLE | Tipe organisator | 9 | 0-2, 3-5, 6-9 |
| D | WORK STYLE | Minat bekerja secara detil | 9 | 0-3, 4-9 |
| E | TEMPERAMENT | Pengendalian emosi | 9 | 0-1, 2-3, 4-6, 7-9 |
| F | FOLLOWERSHIP | Kebutuhan untuk mendukung atasan | 9 | 0-1, 2-3, 4-5, 6-9 |
| G | WORK DIRECTION | Intensitas Kerja | 9 | 3-4, 5-7 |
| I | LEADERSHIP | Pengambilan keputusan | 9 | 0-2, 3-4, 5-7, 8-9 |
| K | TEMPERAMENT | Kebutuhan untuk memimpin | 9 | 0-2, 3-4, 5-5, 6-7, 8-9 |
| L | LEADERSHIP | Peran kepemimpinan | 9 | 0-4, 5-9 |
| N | WORK DIRECTION | Kebutuhan menyelesaikan tugas | 9 | 0-2, 3-4, 4-6, 6-9 |
| O | SOCIAL NATURE | Butuh keintiman dan kasih sayang | 9 | 0-2, 3-4, 5-9 |
| P | LEADERSHIP | Kebutuhan mengendalikan orang lain | 9 | 0-4, 5-9 |
| R | WORK STYLE | Tipe teoritis | 9 | 0-4, 5-9 |
| S | SOCIAL NATURE | Social extension | 9 | 0-5, 6-9 |
| T | ACTIVITY | Pace | 9 | 0-3, 4-6 |
| V | ACTIVITY | Semangat | 9 | 0-4, 5-7 |
| W | FOLLOWERSHIP | Kebutuhan untuk mengatur dan mengawasi | 9 | 0-3, 4-5, 6-9 |
| X | SOCIAL NATURE | Kebutuhan untuk menasehati | 9 | 0-1, 2-3, 4-?, 6-9 |
| Z | TEMPERAMENT | Kebutuhan akan perubahan | 9 | 0-2, 3-4, 5-6, 6-7, 8-9 |

## A.4 Anomali data yang terdeteksi (dibekukan di sini)

- **Soal 81**: A → G (G81), A → L (L81) — tidak ada aturan untuk opsi B
- **Soal 81**: aturan ganda pada opsi yang sama — A → G (G81), A → L (L81)
- **Trait X**: interpretasi tidak valid (field min/max hilang) → {"min":4,"msx":5,"text":"memiliki pola perilaku yang unik"}

Rentang interpretasi yang tidak lengkap/tumpang tindih:
- G: skor 0 tidak terpetakan
- G: skor 1 tidak terpetakan
- G: skor 2 tidak terpetakan
- G: skor 8 tidak terpetakan
- G: skor 9 tidak terpetakan
- N: skor 4 terpetakan 2x
- N: skor 6 terpetakan 2x
- T: skor 7 tidak terpetakan
- T: skor 8 tidak terpetakan
- T: skor 9 tidak terpetakan
- V: skor 8 tidak terpetakan
- V: skor 9 tidak terpetakan
- X: skor 4 tidak terpetakan
- X: skor 5 tidak terpetakan
- Z: skor 6 terpetakan 2x
