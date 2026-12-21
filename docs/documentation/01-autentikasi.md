# Flow 01 — Autentikasi

## Tujuan

Mengontrol akses ke aplikasi berdasarkan status login dan role (`user` / `admin`). Menyediakan login email/password dan register.

Perilaku yang tercatat di sini adalah **perilaku existing apa adanya**.

## File & fungsi

| File | Fungsi / Peran |
|---|---|
| `src/firebase.js` | Inisialisasi Firebase, export `auth` & `db` |
| `src/store/authStore.js` | `register`, `login`, `googleLogin`, `logout`, `checkAuth` |
| `src/auth/Login.jsx` | Form login email/password |
| `src/auth/Register.jsx` | Form register |
| `src/components/security/AuthGuard.jsx` | Provider `AuthContext`, redirect berdasarkan path |
| `src/components/security/ProtectedLayout.jsx` | Batasi route per `allowedRoles` |
| `src/components/Navbar.jsx` | Tampilkan profil & tombol logout |
| `src/components/Logout.jsx` | Tombol panggil `logout()` |

## Diagram alur

```mermaid
flowchart TD
    A[Buka aplikasi] --> B[AuthGuard mount]
    B --> C[checkAuth: onAuthStateChanged]
    C --> D{user ada?}
    D -- tidak --> E[set user null, loading false]
    E --> F[Redirect ke /Login]
    D -- ya --> G[Ambil doc users/{uid}]
    G --> H[set user, userData, role]
    H --> I[loading false]

    I --> J{Path saat ini}
    J -- /Login atau /register --> K{sudah login?}
    K -- ya --> L[role admin? /admin/dashboard : /Index]
    J -- protected route --> M{role diizinkan?}
    M -- tidak --> N[Redirect ke /]
    M -- ya --> O[Tampilkan route]
```

## Penjelasan

### Sumber status login

Status login **ditentukan oleh `checkAuth()`** (`authStore.js:94`), yang memasang listener `onAuthStateChanged`. `AuthGuard.jsx:17` menyimpan hasilnya ke state `user`, `userData`, `role`.

Fungsi `login()` (`authStore.js:49`) dipanggil form `Login.jsx:21` untuk proses sign-in, lalu form melakukan `navigate("/Index")`. Status login sendiri tetap berasal dari `checkAuth`, bukan dari nilai kembalian `login()`.

Fungsi `googleLogin()` tersedia di `authStore.js:74` tetapi tombol Google tidak terpasang di UI.

### Role

Role dibaca dari `doc(db, "users", uid).role`. Default `"user"` bila field tidak ada. Role dipakai `ProtectedLayout` untuk membatasi route:

- `allowedRoles={["user"]}` → `/Index`, `/Tutorial`, `/Quiz`
- `allowedRoles={["admin"]}` → `/admin/*`

### Redirect

`AuthGuard.jsx:42-69` melakukan redirect:

| Kondisi | Tujuan |
|---|---|
| Belum login, bukan halaman auth | `/Login` |
| Sudah login, buka `/Login` | `/admin/dashboard` (admin) atau `/Index` (user) |
| Sudah login, buka `/` | `/admin/dashboard` (admin) atau `/Index` (user) |

### Logout

`logout()` (`authStore.js:84`) memanggil `signOut(auth)` dan menghapus `localStorage.tutorialDone`.

## Data Firestore yang terlibat

Koleksi `users`, dokumen `uid`. Field yang dibaca: `role`. Field yang ditulis saat register: `email`, `displayName`, `role: "user"`, `examStatus: "-"`, `examStartTime`, `examEndTime`, `createdAt`.

## Known issues / catatan

- `Register.jsx:16` dan `:110` melakukan navigate ke `/auth/Login` dan `/auth/login`, sedangkan route yang terdaftar di `App.jsx:24` adalah `/Login`. Perilaku existing, tidak diubah.
- `handleLoginWithGoogle` di `Login.jsx:28-37` memanggil `e.preventDefault()` tanpa parameter `e`. Fungsi ini tidak dipanggil dari UI. Perilaku existing, tidak diubah.
- `googleLogin()` tidak membuat dokumen `users`. Perilaku existing, tidak diubah.
