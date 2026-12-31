# StockFlow — Sistem Inventaris Barang (PHP + MongoDB)

Aplikasi manajemen inventaris barang berbasis **PHP** dan **MongoDB**.

## Persyaratan
- PHP 8.1+
- Composer
- Ekstensi PHP `mongodb`
- MongoDB 6+ berjalan lokal atau di server yang disetujui

## Cara Menjalankan Kode Program
1. Salin `.env.example` ke `.env`, lalu sesuaikan:
   - `ADMIN_USERNAME`
   - `ADMIN_PASSWORD` (**minimal 8 karakter**)
   - `MONGODB_URI` (default: `mongodb://127.0.0.1:27017`)
   - `MONGODB_DATABASE` (default: `stockflow`)
   Jangan commit file `.env`.
2. Pastikan layanan MongoDB (`mongod`) sudah berjalan.
3. Install dependency Composer dan jalankan setup database:
   ```bash
   cd php
   composer install
   php setup.php
   cd ..
   ```
   `setup.php` membuat user admin (jika belum ada, tidak menimpa password lama), mengisi `deletedAt: null` pada data yang belum punya field tersebut, dan membuat indeks unik case-insensitive parsial `uq_barang_kode_ci_active`.
4. Jalankan server PHP **dari root proyek**:
   ```bash
   php -S localhost:8000 -t public php/router.php
   ```
5. Buka `http://localhost:8000` di browser (otomatis diarahkan ke `/dashboard.php` / `/login.php`).

## Halaman dan Fitur Aplikasi
- `/login.php`: validasi inline, login, logout (PHP session cookie `HttpOnly` & `SameSite=Strict`).
- `/dashboard.php`: statistik inventaris, daftar stok menipis/habis, cuaca Ponorogo dari Open-Meteo API.
- `/inventaris.php`: CRUD barang, pencarian/filter status, tombol `−`/`+` stok, **Arsipkan** (soft delete), dan **Hapus** permanen.
- `/laporan.php`: memuat data aktif dari API, filter, tombol cetak / simpan PDF lewat dialog print browser.
- `/arsip.php`: daftar barang yang diarsipkan (`deletedAt`), tombol **Pulihkan**, dan tombol **Hapus** permanen.

## HTTP API (PHP)
- `POST /api/login.php`
- `POST /api/logout.php`
- `GET /api/session.php`
- `GET /api/barang.php`
- `POST /api/barang.php`
- `PUT /api/barang.php?id=<id>`
- `PATCH /api/barang.php?id=<id>&action=stok` (body: `{ "delta": <int bukan 0> }`)
- `DELETE /api/barang.php?id=<id>` (soft delete / arsip)
- `PATCH /api/barang.php?id=<id>&action=restore` (pulihkan arsip)
- `DELETE /api/barang.php?id=<id>&action=permanen` (hapus permanen, tidak terbatas stok `0`)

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
