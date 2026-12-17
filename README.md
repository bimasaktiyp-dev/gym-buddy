# Gym Buddy — tracker diet Bima & Winda

Next.js 16. Pola login sama dengan Portal BTM: password di-hash (scrypt), sesi pakai cookie bertanda tangan, tanpa Supabase.
Spesifikasi lengkap: `../SPEC.md`.

## Jalankan di laptop

```
npm install
npm run dev
```

Buka http://localhost:3000. Login `bima` atau `winda` dengan password awal dari `INITIAL_PASSWORD` di `.env.local`.
Login pertama wajib ganti password (minimal 8 karakter).

Saat lokal, database otomatis disimpan di folder `.data/` (Postgres lokal/PGlite). Hapus folder itu untuk mulai dari nol.

Supaya upload screenshot bisa dibaca AI, isi `ANTHROPIC_API_KEY` di `.env.local` (console.anthropic.com → API Keys), lalu restart `npm run dev`.

## Deploy ke Vercel

1. Push ke GitHub (repo private), lalu import project di Vercel.
2. Di Vercel → project → **Storage** → buat **Neon (Postgres)** gratis → Connect ke project ini. `DATABASE_URL` akan terisi otomatis.
   Pakai database baru, jangan database Portal BTM.
3. Di Vercel → Settings → Environment Variables, tambah:
   - `SESSION_SECRET` = string acak panjang
   - `INITIAL_PASSWORD` = password awal akun bima & winda (hanya dipakai sekali, saat tabel pertama kali dibuat)
   - `ANTHROPIC_API_KEY` = API key dari console.anthropic.com
4. Deploy. Tabel dan dua akun dibuat otomatis saat halaman pertama dibuka.

## Yang ada di Fase 1

| Halaman | Isi | Kode |
|---|---|---|
| Beranda | checklist hari ini, grafik berat rata-rata 7 hari, milestone, 4 angka utama, ringkasan 7 hari | `src/app/(app)/page.tsx` |
| Catat | berat pagi, kalori & protein, kardio, body comp manual, riwayat & hapus | `src/app/(app)/input` |
| Upload | screenshot OKOK / makan Huawei / olahraga Huawei dibaca AI, dicek, lalu disimpan (gambar tidak disimpan) | `src/app/(app)/upload`, `src/lib/extract.ts` |
| Berdua | progres milestone & angka kalian berdua | `src/app/(app)/berdua` |
| Profil | tahun lahir, tinggi, target kalori/protein, milestone %, ganti password | `src/app/(app)/profil` |

Keamanan: pendaftaran publik tidak ada (hanya 2 akun), 5x salah password = akun dikunci 15 menit.
Database & tabel: `src/lib/db.ts`. Perhitungan (rata-rata 7 hari, milestone, warna indikator): `src/lib/data.ts`.
