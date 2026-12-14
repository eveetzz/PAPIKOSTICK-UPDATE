# API Backend — Aplikasi Tes PAPI Kostick

Server Express yang menjadi satu-satunya jalur tulis data aplikasi. Klien React
tetap memakai Firebase Authentication untuk login dan Firestore untuk pembacaan,
sedangkan seluruh operasi tulis, perhitungan skor, penetapan deadline, dan
pengiriman email dilakukan di sini.

## Prasyarat

- Node.js 20 atau lebih baru
- Proyek Firebase yang sudah dipakai aplikasi React
- Service account Firebase dengan peran Firebase Admin

## Menyiapkan

1. Salin berkas contoh environment.

   ```bash
   copy .env.example .env
   ```

2. Unduh service account dari Firebase Console:

   Project Settings > Service Accounts > Generate new private key.

3. Simpan berkas JSON di `server/secrets/service-account.json`, lalu pastikan
   `FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/service-account.json` pada `.env`.
   Folder `secrets/` sudah masuk `.gitignore`.

4. Isi variabel EmailJS bila fitur undangan dipakai.

5. Pasang dependensi.

   ```bash
   npm install
   ```

6. Jalankan.

   ```bash
   npm run dev
   ```

Server berjalan di `http://localhost:3000/api/v1`.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Jalankan server dengan pemantauan berkas |
| `npm start` | Jalankan server tanpa pemantauan |
| `npm test` | Jalankan uji mesin skoring |

## Struktur

```
server/
  src/
    app.js                 rakitan Express
    server.js              titik masuk
    config/                environment, Firebase Admin, data skoring
    middleware/            verifikasi token, RBAC, validasi, galat
    routes/                definisi endpoint
    services/              logika aplikasi
    utils/                 galat dan pembantu HTTP
  tests/                   uji mesin skoring
```

## Catatan keamanan

- Berkas `.env` dan `secrets/` tidak boleh masuk repositori.
- Service account memberi akses penuh ke Firestore dan Firebase Auth. Jangan
  dibagikan.
- Aturan Firestore menolak seluruh penulisan dari klien. Hanya server yang
  menulis.
