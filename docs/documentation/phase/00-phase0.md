# Phase 0 — Fondasi: SELESAI

Catatan Phase 0. Detail living document ada di [progress](../10-progress.md).

## Keputusan

| Item | Nilai |
|---|---|
| Backend | Cloud Functions (bukan Express) |
| Region | `us-central1` |
| Jalur dev | Emulator `demo-psi`, deploy Blaze di akhir |

## File

| File | Perubahan |
|---|---|
| `firestore.rules` | Baru — rules transisional |
| `firebase.json` | Daftarkan `firestore.rules` |
| `functions/index.js` | Fix `setAdminRole`, guard admin terakhir |
| `scripts/backfill-admin-claims.js` | Baru — backfill custom claim |
| `package.json` | Script `backfill:claims` |

## Error diperbaiki

1. `firestore.rules` kurang `}` penutup → compile gagal. Fixed.
2. `firebase.json` bentuk `],"firestore": {` → dirapikan.
3. Validasi role `setAdminRole` terlalu longgar → ketat `admin|user`.
4. `setAdminRole` bisa demote admin terakhir → guard `listUsers`.
5. Scaffold komentar `functions/index.js` → dihapus.
6. Script backfill tidak cek akun Auth → tambah `auth.getUser()`.
7. Script backfill tidak validasi kredensial → tambah cek field.

## Validasi

- `node --check` functions + script: OK.
- `firebase deploy --only firestore:rules --dry-run`: compiled successfully.
- Backfill dry-run: 1 admin — `admin@papikostick.com`.
- Test rules emulator: 14/14 PASS.

## Status deploy

Belum deploy. Project asli belum tersentuh. Blaze belum aktif.

## Environment

- JDK 21 di `C:\Program Files\Zulu\zulu-21`.
- `JAVA_HOME` default masih `zulu-8` — set manual sebelum emulator.
- `@firebase/rules-unit-testing@4` terpasang via `--no-save`.
