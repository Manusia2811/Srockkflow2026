# StockFlow — Sistem Inventaris Barang

Aplikasi manajemen inventaris barang berbasis HTML/CSS/JS vanilla dengan **MongoDB** (siap deploy di **Vercel + MongoDB Atlas**; versi backend PHP lokal juga tetap tersedia di folder `php/`).

## Deploy ke Vercel + MongoDB Atlas
1. Pastikan cluster **MongoDB Atlas (M0 Free)** sudah siap:
   - *Database Access*: buat Database User (username & password).
   - *Network Access*: tambahkan `0.0.0.0/0`.
   - Salin connection string `MONGODB_URI`.
2. Push repo ini ke GitHub (pastikan `.env`, `node_modules/`, `.vercel/`, dan `vendor/` tidak ikut ter-commit).
3. Di [vercel.com](https://vercel.com), klik **Add New → Project**, lalu import repo GitHub ini.
4. Di **Environment Variables**, isi:
   - `ADMIN_USERNAME` (contoh: `admin`)
   - `ADMIN_PASSWORD` (minimal 8 karakter)
   - `MONGODB_URI` (connection string dari MongoDB Atlas)
   - `MONGODB_DATABASE` (contoh: `stockflow`)
   - `SESSION_SECRET` (string acak panjang untuk tanda tangan cookie login)
5. Klik **Deploy**.

## Struktur Proyek
- `public/`: frontend vanilla (`index.html`, `style.css`, `app.js`).
- `api/`: Vercel Serverless Functions (Node.js):
  - `POST /api/login`
  - `POST /api/logout`
  - `GET /api/session`
  - `GET /api/barang`
  - `POST /api/barang`
  - `PUT /api/barang/:id`
  - `PATCH /api/barang/:id/stok`
  - `DELETE /api/barang/:id` (soft delete / arsip)
  - `PATCH /api/barang/:id/restore` (pulihkan arsip)
  - `DELETE /api/barang/:id/permanen` (hapus permanen)
- `lib/app.js`: koneksi MongoDB Atlas, index unik case-insensitive parsial `uq_barang_kode_ci_active`, validasi, origin check, dan signed session cookie (`HttpOnly; SameSite=Strict; Secure`).
- `vercel.json`: konfigurasi routing SPA & API di Vercel.
- `package.json`: dependency driver resmi `mongodb`.
- `php/`: backend PHP + MongoDB (opsional lokal, jalankan via `php -S localhost:8000 -t public php/router.php`).

## Halaman dan Fitur Aplikasi
- `/login`: validasi inline, login/logout dengan cookie session bertanda tangan.
- `/dashboard`: ringkasan statistik, daftar stok menipis/habis, cuaca Ponorogo (Open-Meteo API).
- `/inventaris`: CRUD barang, pencarian/filter, tombol `−`/`+` stok, **Arsipkan** (soft delete), dan **Hapus** permanen.
- `/laporan`: memuat data aktif dari API, filter, cetak / simpan PDF via dialog print browser.
- `/arsip`: daftar barang diarsipkan (`deletedAt`), **Pulihkan**, dan **Hapus** permanen.

## Cara Menjalankan Kode Program (Versi PHP Lokal)
1. Salin `.env.example` ke `.env`, lalu sesuaikan `ADMIN_USERNAME`, `ADMIN_PASSWORD` (min. 8 karakter), `MONGODB_URI`, dan `MONGODB_DATABASE`.
2. Pastikan MongoDB (`mongod`) berjalan.
3. Install dependency & setup database:
   ```bash
   cd php
   composer install
   php setup.php
   cd ..
   ```
4. Jalankan server PHP dari root proyek:
   ```bash
   php -S localhost:8000 -t public php/router.php
   ```
5. Buka `http://localhost:8000` di browser.

## Cek Database (MongoDB)
```bash
mongosh
```
```js
use stockflow
show collections
db.barang.find().pretty()
db.users.find({}, { passwordHash: 0 }).pretty()
db.barang.getIndexes()
```
