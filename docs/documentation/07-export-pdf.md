# Flow 07 — Export PDF

## Tujuan

Admin mengekspor laporan hasil tes kandidat menjadi PDF, lengkap dengan gambar grafik radar.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/components/export/PreviewPDF.jsx` | Modal preview dokumen PDF (`PDFViewer`) |
| `src/components/export/UserReportPDF.jsx` | Komponen dokumen PDF (`@react-pdf/renderer`) |
| `src/pages/admin/DetailTestResult.jsx` | Capture chart lalu buka preview |
| `src/pages/admin/TestResult.jsx` | Capture chart untuk export dari daftar |
| `src/components/test-results/ScoreRadar.jsx` | Grafik radar yang di-capture |
| `src/utils/formatDate.js` | `submitDate` |
| `src/services/fetchData.js` | `getDisplayReport` |

## Diagram alur

```mermaid
flowchart TD
    A[Klik Export] --> B[Set user yang akan diekspor]
    B --> C[Render ScoreRadar di kontainer tersembunyi]
    C --> D[Tunggu render: setTimeout]
    D --> E[toPng(chartRef) → dataUrl]
    E --> F[setChartImage]
    F --> G[setOpenPDF true]
    G --> H[PreviewPDF → PDFViewer]
    H --> I[UserReportPDF: biodata + report + chartImage]
```

## Penjelasan

### Capture chart

Kedua halaman admin menyembunyikan `ScoreRadar` di luar layar:

```jsx
<div style={{ position: "absolute", left: "-9999px", top: 0 }}>
  <div ref={chartRef} style={{ width: 600, height: 400 }}>
    <ScoreRadar results={...} />
  </div>
</div>
```

`html-to-image`'s `toPng()` mengubahnya jadi data URL, lalu disimpan di state `chartImage`.

- `DetailTestResult.jsx:25-46` — delay 1200 ms, filter elemen `<link>`.
- `TestResult.jsx:155-169` — delay 2000 ms.

### Preview & dokumen

`PreviewPDF` membungkus `PDFViewer` dari `@react-pdf/renderer` dalam modal. `UserReportPDF` menyusun:

- Kop surat + logo (`src/assets/864.jpg`)
- Biodata kandidat (nama, email, tanggal via `submitDate`)
- Tabel/detail hasil per kategori via `getDisplayReport(user.report)`
- Gambar `chartImage` di dalam dokumen

## Data yang terlibat

`user.report` (array 20 trait), `user.displayName`, `user.email`, `user.submittedAt`, dan data URL gambar chart. Tidak ada penulisan Firestore.

## Known issues / catatan

- Penggunaan `setTimeout` tetap (1200/2000 ms) untuk menunggu render chart berpotensi race condition. Bila chart belum selesai render, hasil capture bisa kosong atau terpotong.
- `toPng` dengan `cacheBust: true` perlu akses ke font eksternal; blok `filter` di `DetailTestResult` mengabaikan elemen `<link>` untuk mengurangi masalah ini.
- `UserReportPDF` mengambil `getDisplayReport(user.report)` langsung; bila `user` null (misal export tanpa seleksi), komponen bisa error. `TestResult.jsx` mengguard tombol export dengan `disabled={selectedUsers.length < 1}`.
