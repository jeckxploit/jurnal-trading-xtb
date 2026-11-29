# TradeJournal — Jurnal Trading & Analitik Performa

Aplikasi web untuk trader saham US (NYSE/NASDAQ) berbasis **Next.js App Router**, **TypeScript**, **Tailwind CSS**, dan **Prisma ORM**. Default lokal memakai **SQLite**; untuk deploy Vercel tersedia schema & migrasi **PostgreSQL**, plus dukungan **PWA** (bisa di-install di HP/desktop).

## Fitur Utama

- Form tambah & edit trade: ticker auto-kapital, LONG/SHORT, fractional shares, commission, target/stop, tag strategi & psikologi, catatan, upload chart.
- Kalkulasi otomatis P&L dalam IDR/Rp (LONG & SHORT, setelah fee), status WIN/LOSS/BREAKEVEN/OPEN, dan Risk-to-Reward. Seluruh nominal memakai format `Rp 69.042,29` yang deterministik di server maupun browser.
- Dashboard: kartu ringkasan, equity curve, performa strategi, evaluasi psikologi, dan **kalender P&L harian (heatmap)** dengan indikator overtrading.
- Riwayat transaksi dengan filter, detail, edit, dan hapus.

## Fitur Baru

1. **Import XTB (CSV/XLSX)** — `/import`
   - Header dicari otomatis meski ada judul/baris kosong di atas tabel. Auto-deteksi kolom ekspor xStation (`Ticker`, `Category`, `Type`, `Volume`, `Open/Close Price`, `Open/Close Time (UTC)`, `Profit/Loss`, `Gross Profit`, `Purchase/Sale Value`, `Commission`, `Swap`) + pemetaan manual.
   - Normalisasi ticker (`NVDA.US` → `NVDA`, `AAPL_US` → `AAPL`) dan parsing angka/tanggal lokal.
   - Preview sebelum simpan dan deteksi duplikat via sidik jari XTB + kombinasi ticker/side/waktu/harga/volume.
   - Tombol “Unduh contoh CSV” untuk mencoba fitur tanpa file broker.

2. **Kalender P&L Harian** — Dashboard
   - Navigasi bulan/tahun, warna hijau/merah/netral, jumlah trade per hari, dan penanda overtrading (≥5 trade/hari).
   - Klik tanggal untuk melihat daftar trade hari itu.

3. **Kalkulator Position Sizing** — `/calculator` atau tombol di form trade
   - Modal akun, risiko % atau Rp, entry, stop, target, opsi floor/fractional.
   - Hitung risiko per share, risiko maksimal, shares, position size, dan R:R.
   - Tombol **Terapkan ke Form Trade** mengisi shares/entry/stop/target otomatis.

4. **Evaluasi & Laporan** — `/evaluasi`
   - Ringkasan mingguan/bulanan: Net P&L, win rate, jumlah trade, profit factor, best/worst trade, breakdown strategi & psikologi.
   - Catatan evaluasi (apa yang berjalan baik, kesalahan utama, target berikutnya) tersimpan di tabel `ReviewNote`.
   - Export **CSV** (`/evaluasi/export`) dan **print/PDF** (`/evaluasi/print` → tombol Cetak/Simpan PDF).

## Menjalankan secara lokal

Pastikan Node.js 18.18+ tersedia, lalu:

```bash
cd /home/jeck/jurnal-trading
export PATH="$HOME/.local/node/bin:$PATH"   # hanya jika Node belum ada di PATH

npm install
npm run db:migrate     # untuk database baru (atau: npm run db:deploy untuk DB existing)
npm run db:seed        # mengisi 6 contoh trade awal
npm run dev
```

Buka http://localhost:3000

> Migrasi kedua (`add_review_notes_import_key`) sudah diterapkan pada database yang ada. Data lama tidak dihapus atau di-seed ulang.

## Instal sebagai PWA

Aplikasi ini sudah menyertakan `public/manifest.json`, ikon di `public/icons/`, halaman `public/offline.html`, dan service worker ringan di `public/sw.js`.

- Klik tombol **Install** di header untuk memasang aplikasi jika browser mendukung prompt install. Jika prompt tidak tersedia di Android, gunakan Chrome → **Install app**; **Add to Home screen** dapat membuat shortcut biasa. Di iOS, gunakan **Share → Add to Home Screen**.
- Service worker hanya didaftarkan di build produksi (`npm run build && npm run start`), bukan saat `npm run dev`, supaya aset tidak tercache saat development.
- Ikon dan halaman offline memakai *cache-first*; navigasi memakai *network-first* dengan fallback offline. Chunk `/_next/static` tidak dicache oleh service worker agar tidak menyajikan bundle lama setelah deploy; manifest selalu diminta dari jaringan. Export CSV sengaja tidak dicache.
- Jika mengubah aset shell, naikkan `CACHE_VERSION` di `public/sw.js`. Saat controller service worker berubah, halaman dimuat ulang sekali agar HTML dan chunk berasal dari deployment yang sama.

## Berjalan tanpa database (Vercel tanpa DB eksternal)

Aplikasi **langsung jalan tanpa `DATABASE_URL`**. Semua server component, API route, dan server action memakai helper di `lib/store.ts`:

- Jika `DATABASE_URL` tidak di-set (atau `JT_DISABLE_DB=1`), Prisma **tidak dipanggil sama sekali** — data dibaca/ditulis ke penyimpanan **in-memory** per instance server.
- Jika koneksi database gagal, error ditangkap dan aplikasi otomatis beralih ke memori; halaman tidak melempar `PrismaClientKnownRequestError`.
- Di lokal (`npm run dev`/`npm run start`), import XTB, tambah/edit/hapus trade, kalkulator, dashboard, kalender, dan laporan tetap berfungsi memakai data memori tersebut.
- **Di Vercel, mode memori tidak dipakai untuk penulisan.** Setiap *cold start* dan setiap instance serverless punya memori sendiri, sehingga import bisa dilaporkan berhasil tetapi datanya hilang saat halaman lain dibuka. Karena itu tombol **Simpan** pada halaman `/import` dinonaktifkan dan server action menolak penulisan dengan pesan jelas sampai database permanen tersedia. Untuk data permanen, siapkan PostgreSQL seperti di bawah.

## Deploy ke Vercel (opsional: PostgreSQL)

Secara lokal aplikasi memakai SQLite (`prisma/dev.db`). Untuk persistensi di Vercel, arahkan ke PostgreSQL:

1. Buat database PostgreSQL (Vercel Marketplace, Neon, Supabase, dll). Gunakan **connection pooler** untuk serverless agar tidak kehabisan koneksi.
2. Di Vercel → **Project Settings → Environment Variables**, tambahkan:
   - `DATABASE_URL` = `postgresql://USER:PASSWORD@HOST:5432/DBNAME?schema=public` (atau URL pooler)
   - `DATABASE_PROVIDER` = `postgresql` (opsional; skrip juga mendeteksi otomatis dari prefix `postgres://` / `postgresql://`)
3. Jalankan migrasi **sekali** sebelum/setelah deploy (migrasi tidak dijalankan otomatis saat build):

   ```bash
   DATABASE_URL='postgresql://...' npm run db:deploy:postgres
   ```

   Untuk prototyping cepat tanpa file migrasi: `DATABASE_URL='postgresql://...' npm run db:push:postgres`.
4. Deploy. Skrip `postinstall` (`scripts/prisma-generate.mjs`) akan memilih `prisma/postgres/schema.prisma` dan meng-generate Prisma Client untuk PostgreSQL ketika `DATABASE_URL` ber-awalan `postgres`. Lokal tetap memakai `prisma/schema.prisma` (SQLite).

> Jangan commit file `.env` berisi kredensial. Salin `.env.example` sebagai template; `.env` sudah masuk `.gitignore`.

**Catatan upload chart:** penyimpanan gambar saat ini memakai filesystem lokal (`public/uploads/`), yang bersifat *read-only & ephemeral* di Vercel. Jika fitur upload chart dipakai di produksi, integrasikan Vercel Blob (atau storage eksternal lain) pada `saveChartImage` di `app/actions.ts`. Data trade, impor, laporan, dan PWA tetap berfungsi normal tanpa upload.

## Perintah berguna

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run typecheck` | Cek TypeScript |
| `npm run db:generate` | Generate Prisma Client sesuai provider (`DATABASE_URL` / `DATABASE_PROVIDER`) |
| `npm run db:deploy` | Terapkan migrasi SQLite ke database existing |
| `npm run db:deploy:postgres` | Terapkan migrasi PostgreSQL (schema `prisma/postgres/`) |
| `npm run db:push:postgres` | Sinkronkan schema PostgreSQL tanpa file migrasi |
| `npm run db:seed` | Isi ulang 6 trade dummy |
| `npm run db:reset` | Reset database SQLite + seed |

Database lokal: `prisma/dev.db` · Database produksi: PostgreSQL via `DATABASE_URL` · Upload chart: `public/uploads/` (lokal saja)

## Catatan perhitungan

- `Net P&L = (selisih harga sesuai arah posisi × shares) − commission/fee`.
- Untuk ekspor XTB, `Profit/Loss` dan `Sale Value − Purchase Value` dipakai sebagai P&L broker; fee disesuaikan agar nilai tersimpan identik. Nilai laporan ditampilkan apa adanya sebagai Rupiah — **tidak ada pembagian `Conversion Rate` ke USD**. Contoh CSV memakai delimiter `;` dan desimal koma (mis. `2520,5`); baris ringkasan/total di abaikan.
- `Return % = Net P&L / nilai entry transaksi × 100`; untuk trade XTB dasarnya `Purchase Value` (atau `Sale Value − Profit/Loss`) yang masih dalam currency laporan, agar persis dengan laporan. Untuk trade manual dasarnya `shares × entry price`. `BREAKEVEN` jika |Net P&L| ≤ Rp 0,005.
- `Shares` mempertahankan pecahan XTB (mis. `0.0032`) tanpa pembulatan pada tampilan maupun export CSV.
- `R:R = |target − entry| / |entry − stop loss|`.
- Posisi OPEN tidak masuk ke win rate, profit factor, atau equity curve.
