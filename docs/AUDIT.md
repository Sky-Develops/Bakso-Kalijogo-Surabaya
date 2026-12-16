# Audit Codebase — Bakso Kalijogo Surabaya

> Tanggal audit: 2026-12-16
> Catatan tipe: `npx supabase gen types typescript --project-id niisiuinkyceljcvujtl` gagal karena CLI tidak memiliki akses endpoint manajemen (`GenTypesUnexpectedStatusError`), sehingga tipe manual setara ditulis di `src/types/database.ts`.

---

## 1. Pemakaian `.from('orders' | 'order_items' | 'payments' | 'dining_tables' | 'qr_sessions' | 'profiles')`

| File | Baris | Tabel & Operasi | Catatan |
| --- | --- | --- | --- |
| `src/app/(admin)/admin/login/page.tsx` | 39, 46, 55 | `profiles` SELECT | Lookup email dari no HP / username (berpotensi gagal jika RLS membatasi anon; aman jika email langsung) |
| `src/app/api/admin/users/route.ts` | 72 | `profiles` UPSERT | Saat membuat akun staf baru |
| `src/app/api/orders/route.ts` | 63, 76 | `profiles` SELECT, `orders` SELECT | Tidak memfilter `.is('deleted_at', null)`; memakai `.single()` pada `profiles` |
| `src/app/api/orders/[id]/route.ts` | 48, 55, 194, 244, 258, 274 | `profiles` SELECT, `orders` SELECT/UPDATE, `payments` UPDATE | Memakai `.single()`, tidak mengembalikan `delivery_proof_path` / `delivered_at`, belum support soft-delete & bukti pengantaran |
| `src/app/api/tables/route.ts` | 44, 50, 64, 75, 79, 85, 156 | `qr_sessions` UPDATE/INSERT/SELECT, `dining_tables` INSERT/UPDATE/SELECT, `orders` SELECT | Hanya cek `getUser()`, belum cek role & `is_active`; `orders` belum filter `deleted_at`; masa berlaku QR hanya 30 hari |
| `src/app/api/tables/[id]/route.ts` | 52, 76 | `dining_tables` UPDATE/DELETE | Hanya cek `getUser()`, belum cek role KASIR (ubah status saja) vs OWNER/ADMIN; memakai `.single()` |
| `src/app/api/tables/[id]/qr/route.ts` | 36, 46, 52, 70 | `dining_tables` SELECT/UPDATE, `qr_sessions` UPDATE/INSERT | Hanya cek `getUser()`; `originFromRequest` bisa fallback localhost; memakai `.single()` |
| `src/components/settings/AdminProfileTab.tsx` | 63, 112 | `profiles` SELECT/UPSERT | Memakai `.single()`; dropdown role tidak punya `OWNER` dan hardcode `currentRole = "ADMIN"` |
| `src/components/settings/QrTableTab.tsx` | 17, 39, 58 | `dining_tables` SELECT/INSERT/DELETE | Memakai client Supabase langsung & QR value tanpa `session` token (`window.location.origin/table/N`) |
| `src/lib/admin-auth.ts` | 60 | `profiles` SELECT | Tidak mengambil `is_active` |
| `src/utils/supabase/middleware.ts` | 109 | `profiles` SELECT | Hanya `select("role")`, tidak cek `is_active` untuk redirect ke `/admin/pending` |

---

## 2. Pemakaian `.rpc(` (Status Migrasi RPC)

| File | Baris | RPC | Status |
| --- | --- | --- | --- |
| `src/app/api/orders/route.ts` | 114 | `create_order` | Sudah pakai RPC (`POST /api/orders`) |
| `src/app/api/orders/[id]/route.ts` | 67, 174 | `get_order_status`, `cancel_my_order` | Sudah pakai RPC untuk anon/tracking token |
| `src/app/api/table-sessions/validate/route.ts` | 17 | `resolve_qr_session` | Sudah pakai RPC |
| `src/lib/order-api.ts` | 102, 183, 317, 414, 428 | `create_order`, `get_order_status`, `get_orders_by_tokens`, `cancel_my_order`, `resolve_qr_session` | Sudah pakai RPC, namun masih memakai `(supabase.rpc as any)` |

### Belum sesuai kontrak RPC / A2:
- `src/app/(admin)/admin/cashier/page.tsx:165-182`: memanggil `createOrder` dengan `tableNumber`, `shippingFee`, `serviceFee`, `price`, `productName` dari klien; seharusnya DINE_IN mengirim `tableId` (`p_table_id`) dan `items` hanya `{ menuItemId, quantity, notes }`.
- `src/lib/tracking-tokens.ts:1`: memakai key `bakso_tracking_tokens` (string array) alih-alih `bkj_orders` dengan objek `{ tracking_token, order_number, created_at }` (maks 30).
- `src/app/(customer)/pesanan/[id]/page.tsx:90`, `src/app/(customer)/status/[id]/page.tsx:120`, `src/app/table/[id]/success/page.tsx:56`: interval polling 8000 ms (kontrak: 5000 ms).
- `src/app/(customer)/checkout/page.tsx:24,380`: area pengiriman & ongkir masih hardcode dari `src/lib/delivery.ts` (`DELIVERY_AREAS`), belum membaca tabel `delivery_areas` (`is_active=true`).
- `src/app/table/[id]/layout.tsx:90`: pesan error QR tidak valid bertuliskan `"QR kedaluwarsa, scan ulang"` (seharusnya `"Sesi meja kedaluwarsa, scan ulang QR"`).
- `src/app/table/[id]/checkout/page.tsx:157`: menampilkan `SERVICE_FEE` statis di ringkasan alih-alih `serviceFee` dari `store_settings`.

---

## 3. Pemakaian `.storage`

| File | Baris | Bucket | Temuan |
| --- | --- | --- | --- |
| `src/lib/menu-image-upload.ts` | 10-16 | `menu-images` | Tidak ada kompresi gambar, validasi hanya di halaman menu (`>2MB`), `upsert: false`, error dilempar mentah |
| `src/components/settings/WebsiteConfigTab.tsx` | 42-50 | *(tidak pakai storage)* | Membaca file sebagai Base64 `FileReader.readAsDataURL` dan menyimpan data-URL ke `store_settings`, bukan upload ke bucket `store-assets` |
| `src/components/settings/PaymentSettingsTab.tsx` | 71-79 | *(tidak pakai storage)* | Membaca QRIS sebagai Base64 `readAsDataURL`, bukan upload ke bucket `store-assets` |
| Bucket `delivery-proofs` | — | — | Belum diimplementasikan di mana pun |

---

## 4. Pemakaian `role ===` / `'ADMIN'` / Permission Checks

| File | Baris | Temuan |
| --- | --- | --- |
| `src/lib/admin-auth.ts` | 3-49 | Duplikasi definisi role & `canAccessAdminPath` dengan `middleware.ts`; tidak memeriksa `is_active` |
| `src/utils/supabase/middleware.ts` | 4-47, 108-128 | Duplikasi definisi role & `canAccessAdminPath`; tidak memeriksa `is_active` |
| `src/app/(admin)/layout.tsx` | 21-30, 71-89 | Client layout tanpa role check — semua menu sidebar ditampilkan ke semua role (`KASIR`, `DAPUR`) |
| `src/components/settings/AdminProfileTab.tsx` | 47, 50, 386-389 | Default `currentRole = "ADMIN"`, dropdown tambah akun tidak mendukung `OWNER`, tidak ada manajemen user lengkap (`/admin/pengguna`) |
| `src/app/api/orders/[id]/route.ts` | 210, 226 | Pengecekan role manual; `GET` hanya cek `profile.is_active` |
| `src/app/api/menu/*`, `src/app/api/categories/*`, `src/app/api/tables/*` | — | Tidak memeriksa role / `is_active` sama sekali di API route |

---

## 5. Pemakaian `.single()` (Risiko PGRST116 / RLS)

| File | Baris | Query | Risiko |
| --- | --- | --- | --- |
| `src/app/api/menu/[id]/route.ts` | 84 | `.update(...).eq("id", id).select(...).single()` | **Penyebab Bug B3**: jika RLS menolak update (0 baris), `.single()` throw PGRST116 `"Cannot coerce the result to a single JSON object"` |
| `src/app/api/categories/[id]/route.ts` | 58 | `.update(...).eq("id", id).select(...).single()` | Sama (PGRST116 saat ditolak RLS) |
| `src/app/api/tables/[id]/route.ts` | 56 | `.update(...).eq("id", id).select(...).single()` | Sama |
| `src/app/api/tables/[id]/qr/route.ts` | 39, 60, 74 | SELECT / INSERT / UPDATE `.single()` | Sama |
| `src/app/api/orders/[id]/route.ts` | 51, 58, 197, 277 | SELECT `profiles` / `orders` `.single()` | Tidak pakai `.maybeSingle()` |
| `src/app/api/orders/route.ts` | 66 | SELECT `profiles` `.single()` | Tidak pakai `.maybeSingle()` |
| `src/app/api/menu/route.ts` | 104 | INSERT `menu_items` `.single()` | Sebaiknya `.maybeSingle()` |
| `src/app/api/categories/route.ts` | 69 | INSERT `menu_categories` `.single()` | Sebaiknya `.maybeSingle()` |
| `src/app/api/tables/route.ts` | 58, 163 | INSERT `qr_sessions` / `dining_tables` `.single()` | Sebaiknya `.maybeSingle()` |
| `src/lib/settings-api.ts` | 123 | `.upsert(...).select().single()` | Jika ditolak RLS throw error mentah / PGRST116 |
| `src/components/settings/AdminProfileTab.tsx` | 66 | `.from("profiles").select(...).single()` | Gagal jika profil belum ada |
