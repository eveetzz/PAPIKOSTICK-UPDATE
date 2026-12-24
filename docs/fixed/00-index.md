# Dokumentasi PSI App (PAPI Kostick) — Edisi Terverifikasi

Kumpulan dokumen ini menggantikan `docs/documentation/` sebagai acuan utama.
Setiap klaim di sini diperiksa langsung ke kode pada commit `2ab3556`.

## Daftar isi

| # | Dokumen | Isi |
|---|---|---|
| 01 | [01-overview.md](./01-overview.md) | Tujuan, fitur, tech stack, cara menjalankan |
| 02 | [02-arsitektur.md](./02-arsitektur.md) | Peta komponen, alur data, batas tanggung jawab |
| 03 | [03-model-data.md](./03-model-data.md) | Koleksi Firestore, field, tipe, siapa yang menulis |
| 04 | [04-rules-firestore.md](./04-rules-firestore.md) | `firestore.rules` sebagai tabel operasi × peran |
| 05 | [05-rules-bisnis-ujian.md](./05-rules-bisnis-ujian.md) | Siklus hidup ujian, timer, extra time, submit |
| 06 | [06-rules-scoring.md](./06-rules-scoring.md) | 90 soal, 180 aturan, 20 trait, label, topTraits |
| 07 | [07-api-reference.md](./07-api-reference.md) | 11 endpoint REST, payload, error code |
| 08 | [08-frontend-routing.md](./08-frontend-routing.md) | Rute, guard, redirect per role |
| 09 | [09-manajemen-user.md](./09-manajemen-user.md) | CRUD user, import XLSX, email, reset, review |
| 10 | [10-export-dashboard.md](./10-export-dashboard.md) | Ekspor PDF, komparasi, statistik dashboard |
| 11 | [11-env-deploy.md](./11-env-deploy.md) | Env vars, CORS, emulator, migrasi, deploy |
| 12 | [12-gap-known-issues.md](./12-gap-known-issues.md) | Selisih dokumen lama vs kode, dead code, bug |
| A | [appendix/scoring-table.md](./appendix/scoring-table.md) | Tabel 90 soal → trait (di-generate dari JSON) |

## Konvensi penulisan

- Referensi kode memakai format `path/file.js:baris`.
- Kata **wajib** / **ditolak** berarti ada kode yang menegakkan; kata *disarankan*
  berarti konvensi tanpa penegakan.
- Bila suatu perilaku tidak dapat diverifikasi dari kode (mis. konfigurasi
  hosting), ditandai **perlu verifikasi**.

## Sumber kebenaran (source of truth)

| Topik | Sumber |
|---|---|
| Keamanan koleksi | `firestore.rules` |
| Aturan ujian & scoring server | `server/services/exam.js`, `server/lib/scoring.js` |
| Aturan user & role | `server/services/users.js`, `server/lib/admin.js` |
| Kontrak HTTP | `server/index.js` + `server/controllers/*` |
| Rute & guard frontend | `src/App.jsx`, `src/components/security/*` |
| Data soal & trait | `src/data/*.json` (identik dengan `server/data/*.json`) |
