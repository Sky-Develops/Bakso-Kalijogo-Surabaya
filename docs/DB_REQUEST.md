# Permintaan Konfigurasi Manual / Database (`docs/DB_REQUEST.md`)

> Catatan: Tidak ada migrasi skema atau perubahan policy database yang dijalankan dari sisi aplikasi (`prisma db push` / `prisma migrate` tidak dijalankan). Item di bawah adalah konfigurasi manual dashboard atau keputusan produk untuk tahap berikutnya.

---

## 1. Aktivasi Login Google OAuth (Bagian B2)
Kode aplikasi (`/auth/callback` dan tombol `Masuk dengan Google` dengan `prompt: 'select_account'`) sudah siap, namun Google OAuth perlu diaktifkan secara manual oleh pemilik proyek:

1. **Google Cloud Console**:
   - Buat OAuth 2.0 Client ID (Web Application).
   - Tambahkan Authorized Redirect URI:
     `https://niisiuinkyceljcvujtl.supabase.co/auth/v1/callback`
2. **Supabase Dashboard** (`Authentication -> Providers -> Google`):
   - Aktifkan provider Google, lalu masukkan Client ID dan Client Secret.
3. **Supabase Dashboard** (`Authentication -> URL Configuration`):
   - Set Site URL ke domain produksi (`https://bakso-kalijogo-app.vercel.app`).
   - Tambahkan Redirect URLs:
     - `https://bakso-kalijogo-app.vercel.app/auth/callback`
     - `http://localhost:3000/auth/callback`
4. **Profil Staf**:
   - Akun Google yang login harus memiliki baris di tabel `profiles` (atau setelah login pertama muncul pesan pendaftaran/belum terdaftar jika belum dibuat oleh OWNER/ADMIN).

---

## 2. Environment Variable `NEXT_PUBLIC_SITE_URL` di Vercel (Bagian D)
Tambahkan environment variable berikut pada Vercel Project (`Settings -> Environment Variables`) untuk `Production` dan `Preview`:
- `NEXT_PUBLIC_SITE_URL=https://bakso-kalijogo-app.vercel.app`

Setelah ditambahkan dan di-redeploy, klik tombol **"Buat ulang QR"** di halaman **Manajemen Meja** atau **Pengaturan -> Meja QR** agar QR lama yang masih memakai `http://localhost:3000/...` diperbarui ke domain produksi dengan masa berlaku 365 hari.

---

## 3. Verifikasi Storage Bucket & RLS (Bagian B1 & B4)
Pastikan bucket berikut tersedia di Supabase Storage dengan policy RLS yang sesuai:
- `menu-images` (publik baca, upload khusus `OWNER`/`ADMIN`, maks 5 MB, jpeg/png/webp/avif).
- `store-assets` (publik baca, upload khusus `OWNER`/`ADMIN`, maks 5 MB).
- `delivery-proofs` (privat, upload `OWNER`/`ADMIN`/`KASIR`, baca staf lewat signed URL).

---

## 4. Opsional — Favorit Pelanggan Lintas Perangkat (Bagian C3)
Saat ini pelanggan tidak memiliki fitur login sehingga daftar favorit disimpan secara lokal di perangkat melalui `localStorage` key `bkj_favorites`. Jika di kemudian hari sistem menambahkan autentikasi akun pelanggan, sinkronisasi favorit lintas perangkat membutuhkan tabel baru di database (misalnya `customer_favorites (id, user_id, menu_item_id, created_at)` dengan RLS per `auth.uid()`).
