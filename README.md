# andre & tari — arsip cinta

React 19 + Vite + Tailwind CSS v4. Butuh Node.js 20.19+ atau 22.12+.

## 1. Coba dulu (mode demo)

```bash
npm install
npm run dev
```

Buka alamat yang muncul. Login `andre` / `cinta` atau `tari` / `cinta`.
Untuk melihat status online, buka dua tab dan login dengan akun berbeda.

Mode demo: data hanya ada di browser ini, sandinya tidak aman, dan AI belum asli. **Jangan dipublikasikan dalam mode ini.**

## 2. Jadikan online sungguhan (Supabase)

1. Buat proyek di https://supabase.com
2. **SQL Editor** → tempel isi `supabase/schema.sql` → Run.
3. **Authentication → Users → Add user**: buat akun Andre dan Tari (email + sandi kuat, centang auto confirm).
4. **Authentication → Sign In / Providers**: matikan "Allow new users to sign up".
5. Salin UID kedua akun, lalu jalankan di SQL Editor:
   ```sql
   insert into public.members (user_id, name, theme) values
     ('UID-ANDRE', 'Andre', 'aurora'),
     ('UID-TARI',  'Tari',  'sakura');
   ```
6. **Realtime → Settings**: matikan "Allow public access" agar channel status hanya privat.
7. Salin `.env.example` menjadi `.env`, isi Project URL dan anon/publishable key.

## 3. Aktifkan AI

Buat API key di https://console.anthropic.com (berbayar sesuai pemakaian, sebaiknya pasang batas belanja).

```bash
npx supabase login
npx supabase link --project-ref KODE_PROYEK
npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
npx supabase functions deploy curhat
```

Jangan pernah menaruh API key di `.env` berawalan `VITE_`, karena akan terbaca di browser.

## 4. Publikasikan

Unggah ke GitHub, impor di Vercel atau Netlify (build: `npm run build`, folder: `dist`),
lalu isi tiga variabel `VITE_...` di pengaturan hosting.

## Catatan

- Batas file 50 MB (diatur di `UploadModal.jsx` dan `schema.sql`). Kompres video panjang.
- Cek kuota penyimpanan paket Supabase kalian, dan simpan salinan asli foto/video di tempat lain.
- Riwayat chat AI disimpan di perangkat masing-masing. Di perangkat yang dipakai bersama, riwayat itu bisa dibaca orang lain.
  Pesan yang dikirim ke AI diproses oleh server Supabase dan Anthropic.
