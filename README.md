# StockFlow — Sistem Inventaris Barang

Rekonstruksi baru berdasarkan catatan revisi yang diberikan. File sumber lama tidak tersedia, sehingga skema asli tidak disalin. Data awal versi online adalah data contoh; tidak ada data gudang asli.

## Versi online / Node.js
Node.js minimal 22.13. Tidak ada dependency npm. Salin .env.example ke .env; ubah ADMIN_USERNAME dan ADMIN_PASSWORD (jangan pakai password sungguhan untuk demo publik). Jalankan:
    npm test
    npm start
Buka http://localhost:3000. SQLite lokal dibuat otomatis. Cloudflare Worker/D1 dipakai untuk versi online; DEMO_MODE=true menghasilkan workspace data contoh terisolasi tiap login. Login online ditentukan oleh secret lingkungan hosting, bukan credential hardcoded.

## Versi PHP + MongoDB (untuk tugas yang mewajibkan PHP)
Persyaratan: PHP 8.1+, Composer, ekstensi PHP mongodb yang sesuai, MongoDB 6+ yang berjalan lokal atau server yang disetujui. Gunakan .env yang sama; set MONGODB_URI, MONGODB_DATABASE, ADMIN_USERNAME, ADMIN_PASSWORD minimal 8 karakter. Jangan commit .env.
Dari root proyek:
    cd php
    composer install
    php setup.php
    cd ..
    php -S 127.0.0.1:8000 -t public php/router.php
Buka http://127.0.0.1:8000. Versi ini memakai collection users (password_hash/password_verify), PHP session dengan cookie HttpOnly/SameSite, session_regenerate_id, guard API dan .env. Tidak menggunakan Worker/D1. URL berbeda dengan versi online.
Setup membuat user bila belum ada; tidak menimpa password user lama. Untuk database lama, **backup dahulu**. Sesuaikan field lama dengan kode, nama, kategori, stok, satuan, lokasi dan field deletedAt; jangan jalankan migrasi pada database asli sebelum review. Setup mengisi deletedAt:null jika belum ada, membuat indeks unik case-insensitive parsial uq_barang_kode_ci_active terlebih dahulu, lalu melepas indeks lama uq_barang_kode_ci. Jika duplikasi aktif, perbaiki data sebelum setup. Indeks aktif baru melindungi restore dari benturan kode. PHP/MongoDB tidak terinstal pada lingkungan pembuatan, sehingga varian ini belum diuji runtime; uji di lingkungan PHP sebelum menyerahkan sebagai versi PHP final.

## Halaman dan fitur
- /login: validasi inline, login, logout.
- /dashboard: statistik, stok rendah, API Open-Meteo JSON cuaca Ponorogo.
- /inventaris: CRUD, pencarian/filter, tombol +/− stok dengan loading.
- /laporan: memuat data dari API, filter, tombol cetak atau simpan PDF menggunakan dialog print browser (pilih Save as PDF).
- /arsip: soft delete (deletedAt), restore; data yang sudah diarsipkan tidak ditampilkan pada inventaris aktif.
Semua halaman memiliki URL berbeda dengan HTML/JS bersama; mode PHP menggunakan .php di tiap URL. Tidak ada hard delete barang.

## HTTP API (Worker; PHP memakai padanan /api/barang.php?id=...&action=...)
POST /api/login; POST /api/logout; GET /api/session; GET /api/barang; POST /api/barang; PUT /api/barang/:id; PATCH /api/barang/:id/stok (delta bilangan bulat, bukan nol); DELETE /api/barang/:id (soft delete); PATCH /api/barang/:id/restore.
Validasi client/server menolak whitespace kosong, stok pecahan, delta pecahan dan stok negatif. Error inline pada modal dan login; pesan network ramah; tombol Coba lagi pada gagal load data. Tombol aksi dinonaktifkan saat operasi; form menjadi satu kolom pada layar kecil.

## Pengujian dan batasan
npm test: login salah/benar, proteksi endpoint, spasi kosong, stok/delta pecahan, CRUD, kode unik tanpa beda kapital, penolakan stok negatif, archive, reuse kode, benturan restore, restore berhasil, isolasi demo, logout dan route halaman. npm run validate memverifikasi build. Uji otomatis memakai adapter SQLite lokal, bukan MongoDB. External API live tergantung jaringan; jika gagal tampilan menampilkan error dan Perbarui.
Proyek akademik; sebelum produksi tambahkan pembatasan login, kebijakan retensi demo, TLS, manajemen akun dan monitoring. Jangan masukkan data pribadi riil pada demo.

## GitHub publik
Buat repositori Public (misalnya stockflow-inventaris), ekstrak ZIP, jalankan git init; git add .; git commit -m "Initial StockFlow project"; git branch -M main; git remote add origin https://github.com/USERNAME/stockflow-inventaris.git; git push -u origin main. Pastikan .env, vendor, node_modules, database dan file konfigurasi sensitif tidak ikut. Setiap anggota harus melakukan commit kontribusi nyata lewat akun masing-masing. Repositori GitHub belum dibuat; hosting online terpisah.
