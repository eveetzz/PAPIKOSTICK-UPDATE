# 08 — Frontend Routing & Guard

Sumber: `src/App.jsx`, `src/components/security/{AuthGuard,ProtectedLayout,ExamGuard}.jsx`,
`src/store/authStore.js`, `src/auth/Login.jsx`, `src/auth/Register.jsx`.

## Tabel rute

`BrowserRouter`; semua di dalam `<AuthGuard>` (`src/App.jsx:18-53`).

| Path | Komponen | Guard | Catatan |
|---|---|---|---|
| `/Login` | `Login` | publik | Redirect ke beranda bila sudah login |
| `/Register` | `Register` | publik | Route ada & terdaftar; lihat catatan bug |
| `/Index` | `Index` | `ProtectedLayout ["user"]` | Beranda kandidat |
| `/Tutorial` | `TutorialScreen` | `ProtectedLayout ["user"]` | 5 langkah overlay |
| `/Quiz` | `Quiz` | `ProtectedLayout ["user"]` → `ExamGuard` | Daftar soal |
| `/admin` | `AdminLayout` | `ProtectedLayout ["admin"]` | Layout + `<Outlet/>` |
| `/admin/dashboard` | `DashboardAdmin` | `ProtectedLayout ["admin"]` | Statistik |
| `/admin/manage-user` | `ManageUser` | `ProtectedLayout ["admin"]` | CRUD/import/email |
| `/admin/test-result` | `TestResult` | `ProtectedLayout ["admin"]` | Hasil + komparasi + PDF |
| `/` | `<div />` kosong | — | Redirect via `AuthGuard`; tanpa user → `/Login` |
| `*` | `<Navigate to="/" />` | — | Fallback |

Path `/admin` tanpa anak tidak punya `index` route → `<Outlet/>` kosong.
Komponen kosong itu hanya tampil bila URL persis `/admin`.

## `AuthGuard` (`src/components/security/AuthGuard.jsx`)

- Memanggil `checkAuth(cb)` pada mount (`authStore.js:106-123` → `onAuthStateChanged`).
- `checkAuth` untuk user login: baca dokumen `users/{uid}` lalu resolve role
  (`getRole`: custom claim dulu → field `users.role` → `"user"`).
- State yang disediakan via `AuthContext`: `{ user, userData, role, loading }`,
  dikonsumsi `useAuth()`.
- Selama `loading` → `<LoadingSpinner />`.

Aturan redirect (`AuthGuard.jsx:45-76`):

| Kondisi | Aksi |
|---|---|
| `!user` dan path bukan halaman auth | `navigate("/Login", {replace:true})` |
| `user` dan path `/Login` atau `/register` | admin → `/admin/dashboard`; else → `/Index` |
| `user` dan path `/` | admin → `/admin/dashboard`; `user` → `/Index` |

Detail implementasi yang perlu diketahui:

- `isAuthPage` memeriksa `path.startsWith("/Login")` dan
  `path.startsWith("/register")`. Karena `path` adalah string pathname apa
  adanya, `/Register` (huruf besar) **tidak** terdeteksi sebagai halaman auth —
  user yang sudah login dan membuka `/Register` tetap melihat form Register
  (halaman itu berada di luar `ProtectedLayout`).
- Guard ini memakai `window.location.pathname`, bukan `useLocation()`. Navigasi
  SPA (mis. dari tombol) memicu re-render sehingga efektif, tetapi tidak
  reaktif terhadap perubahan location tanpa perubahan state.
- Setelah role berubah (mis. admin menurunkan dirinya), sesi lama masih
  memakai claim lama sampai token di-refresh. Tersedia
  `adminService.refreshMyToken()` (`getIdToken(true)`) tetapi **tidak dipanggil**
  di mana pun.

## `ProtectedLayout` (`src/components/security/ProtectedLayout.jsx`)

```js
if (loading) return <LoadingSpinner/>;
if (!user) return <Navigate to="/Login" replace/>;
if (allowedRoles && !allowedRoles.includes(role)) return <Navigate to="/" replace/>;
return <Outlet/>;
```

- `allowedRoles` diisi `["user"]` atau `["admin"]` (`App.jsx:27,37`).
- Role salah → `/` → lalu `AuthGuard` mengarahkan ke beranda sesuai role.
- `AuthGuard` menyediakan `AuthContext`, jadi `useAuth()` di dalam
  `ProtectedLayout` aman (dibungkus `children` oleh AuthGuard).
- Catatan: `AuthGuard` tidak memakai `<Outlet/>` — ia merender `children`
  (`<Routes>`). `ProtectedLayout` dipakai sebagai elemen route, sehingga
  `<Outlet/>` di dalamnya merender halaman anak.

## `ExamGuard` (`src/components/security/ExamGuard.jsx`)

Membungkus `/Quiz` saja.

| Cek | Aksi |
|---|---|
| `auth.currentUser` tidak ada | `navigate("/login")` (huruf kecil — tidak cocok dengan `/Login`) |
| `users/{uid}.examStatus === "completed"` | `alert("Anda Sudah Menyelesaikan Tes")` → `navigate("/index")` (huruf kecil) |
| `examStatus === "in_progress"` dan `now > examEndTime.toDate()` | `alert("Time is up! ...")` → `navigate("/index")` |

Saat status sedang diperiksa → `<LoadingSpinner />`; lolos → `<Outlet/>`.

Masalah yang terverifikasi:

1. Guard tidak memeriksa `extraDeadline`. Jika user sedang memakai waktu
   tambahan dan me-refresh setelah `examEndTime` lewat, guard mengeluarkannya
   dari `/Quiz` padahal server masih mengizinkan submit (deadline server memakai
   `extraDeadline`).
2. `navigate("/index")` dan `/login` huruf kecil **tidak termasuk** rute yang
   terdaftar (`/Index`, `/Login`). Router `path` matching di React Router v7
   bersifat case-insensitive secara default, jadi navigasi kemungkinan tetap
   cocok ke `/Index`/`/Login`; tetap tidak konsisten dengan rute lain.
3. Tidak ada pengecekan `examStatus === "uncompleted"`: user `uncompleted` bisa
   masuk `/Quiz` (start ulang lewat API).

## Alur autentikasi (`src/store/authStore.js`)

| Fungsi | Perilaku |
|---|---|
| `register(email, password, name)` | `createUserWithEmailAndPassword` → `updateProfile(displayName)` → `setDoc users/{uid}` (`role:"user"`, `examStatus:"-"`, `createdAt`). Mengembalikan `{success, user}`; kesalahan `{success:false, error}` |
| `login(email, password)` | `setPersistence(auth, browserSessionPersistence)` → `signInWithEmailAndPassword` → baca `users/{uid}.role` → `getRole` (claim dulu) → `{success, user, role}`. **Melempar** error (tidak membungkus) |
| `googleLogin()` | `signInWithPopup(GoogleAuthProvider)` → `{success, user}`. **Tidak membuat dokumen `users/{uid}`** |
| `logout()` | `signOut(auth)` + hapus `localStorage.tutorialDone` |
| `checkAuth(cb)` | `onAuthStateChanged` → untuk login, baca `users/{uid}` + role → `cb(user, snap, role)` |
| `getRole(user, fallback)` | `getIdTokenResult().claims.role` → fallback |

Catatan:

- Sesi disimpan di `browserSessionPersistence` (hilang saat tab/browser ditutup).
- `googleLogin` tidak menulis `users/{uid}`; `AuthGuard` tetap merender karena
  `user` ada, tetapi `userData` akan `null` (UI dapat menampilkan nama kosong),
  dan `login`/`startExam` di server akan gagal `404 not-found` karena dokumen
  `users/{uid}` tidak ada. Login Google pada praktiknya hanya berguna bila
  dokumen user sudah dibuat admin.
- `Login.jsx:22,33` selalu `navigate("/Index")` setelah login; admin akan
  diteruskan `AuthGuard` ke `/admin/dashboard` (redirect di effect).
- Halaman `Login` **tidak** merender tombol Google: `handleLoginWithGoogle`
  (`Login.jsx:28-37`) didefinisikan tetapi tidak dipakai di JSX, dan juga
  melempar `ReferenceError` bila dipanggil (`e` tidak ada) — lihat 12.
- `Register.jsx:16,110` navigate ke `/auth/Login` dan `/auth/login` — **tidak
  cocok dengan rute `/Login`** (tidak ada prefix `/auth`). Tidak ada tautan ke
  `/Register` dari `/Login`.
- `Register.jsx:18` memanggil `setError` yang tidak ada; `register()` sendiri
  menelan error (mengembalikan `{success:false}`) sehingga kegagalan registrasi
  tetap lanjut `navigate` tanpa pesan (lihat 12).
