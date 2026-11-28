# Membuat APK Android untuk Jurnal Trading

Aplikasi ini adalah **Next.js web app** yang sudah di-deploy di Vercel (`https://jurnal-trading.vercel.app`). Karena memakai server-side rendering, API routes, Prisma, dan server actions, **cara paling aman** adalah membungkus URL produksi sebagai aplikasi Android, bukan mengekspor statis.

## Opsi terbaik

### 1. TWA / Bubblewrap / PWABuilder — direkomendasikan

**Trusted Web Activity (TWA)** menjalankan PWA Anda di Chrome Android sebagai aplikasi fullscreen. Cocok untuk proyek ini karena tidak mengubah arsitektur Next.js/Vercel.

**Kelebihan**
- Perubahan web langsung terlihat di aplikasi (selama URL sama).
- Build Next.js/Vercel tidak berubah.
- Ukuran APK/AAB kecil.
- Cocok untuk distribusi Play Store.

**Kekurangan**
- Butuh Chrome/Android WebView modern di perangkat.
- Perlu file `/.well-known/assetlinks.json` agar status bar/browser UI hilang (trusted).
- Install di luar Play Store bisa menampilkan browser bar sampai asset links tervalidasi.

**Langkah praktis (PWABuilder, paling mudah)**

1. Pastikan PWA installability hijau di Chrome DevTools > Application:
   - `https://jurnal-trading.vercel.app/manifest.json` → 200
   - `https://jurnal-trading.vercel.app/sw.js` → 200
   - Service Worker aktif, manifest valid, ikon 192/512 ada.
2. Buka https://www.pwabuilder.com dan masukkan `https://jurnal-trading.vercel.app`.
3. Pilih **Package for stores > Android**.
4. Isi nilai yang disarankan:
   - **Package ID**: `app.vercel.jurnal_trading.twa`
   - **App name**: `Jurnal Trading XTB`
   - **Launcher name**: `Jurnal XTB`
   - **Theme color**: `#070a11`
   - **Background color**: `#070a11`
   - **Start URL / Host**: `https://jurnal-trading.vercel.app/`
   - **Display**: `standalone`
   - **Icon**: gunakan `public/icons/icon-512.png` (maskable: `icon-maskable-512.png`)
5. Generate signing key (simpan `.keystore` dengan aman; jangan commit).
6. Download paket Android. Build APK/AAB dengan Android Studio / Gradle.
7. Ambil **SHA-256 fingerprint** dari signing key dan isi `public/.well-known/assetlinks.json`.
8. Deploy ke Vercel, lalu verifikasi `https://jurnal-trading.vercel.app/.well-known/assetlinks.json` mengembalikan JSON 200.
9. Install APK. Jika asset links valid, aplikasi terbuka fullscreen tanpa address bar.

**Langkah alternatif (Bubblewrap CLI)**

```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://jurnal-trading.vercel.app/manifest.json
bubblewrap build
```

Gunakan package ID dan signing key yang sama dengan yang didaftarkan di `assetlinks.json`.

### 2. Capacitor — jika butuh APK benar-benar native shell

Capacitor cocok jika nanti butuh plugin native (kamera, push notification native, filesystem native, dsb).

**Penting untuk proyek ini:** jangan pakai `output: "export"` atau static export. Aplikasi ini bergantung pada server Next.js. Gunakan Capacitor dengan **server.url** menunjuk ke deployment Vercel.

**Kelebihan**
- APK native Android Studio project.
- Bisa tambah plugin native.
- Bisa dipublish ke Play Store.

**Kekurangan**
- Web tetap bergantung pada server Vercel; offline penuh terbatas.
- Perlu Android Studio/JDK/Gradle.
- Ada layer WebView tambahan yang perlu diuji.

**Langkah praktis**

```bash
npm install @capacitor/core @capacitor/android
npm install -D @capacitor/cli
npx cap init "Jurnal Trading XTB" app.vercel.jurnal_trading.twa --web-dir public
npx cap add android
npx cap sync android
npx cap open android
```

Buat `capacitor.config.ts` (contoh ada di repo) dengan `server.url = "https://jurnal-trading.vercel.app"`. Untuk dev lokal, bisa arahkan ke IP LAN dan set `cleartext: true` secara hati-hati.

## Konfigurasi yang disiapkan repo ini

- `public/manifest.json` — identitas PWA (nama, ikon, warna, display).
- `public/.well-known/assetlinks.json` — template Digital Asset Links untuk TWA. **Wajib diisi fingerprint SHA-256** signing key Android.
- `twa-manifest.json` — konfigurasi Bubblewrap/TWA (package ID, ikon, host, signing key path).
- `.github/workflows/build-android-apk.yml` — workflow GitHub Actions untuk build APK/AAB via Bubblewrap (manual `workflow_dispatch`). Untuk release, set secret `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`.
- `capacitor.config.example.ts` — contoh konfigurasi Capacitor tanpa menambah dependency/build Android ke proyek Next.js utama.
- `docs/android-apk.md` — panduan ini.

## Download APK dari web

Jika APK sudah dipublikasikan (mis. GitHub Releases), set env var di Vercel:

```env
NEXT_PUBLIC_ANDROID_APK_URL="https://github.com/USER/REPO/releases/latest/download/jurnal-trading.apk"
```

Tombol **Install App** di header akan menampilkan opsi **Download APK Android** saat prompt install native tidak tersedia.

Saat memasang APK yang diunduh dari luar Play Store, Android dapat meminta izin untuk memasang aplikasi dari sumber tersebut. TWA tetap memerlukan internet dan mengandalkan situs produksi.

## Nilai yang disarankan

| Field | Nilai |
|---|---|
| App name | Jurnal Trading XTB |
| Launcher name | Jurnal XTB |
| Package ID / Application ID | `app.vercel.jurnal_trading.twa` |
| Host | `jurnal-trading.vercel.app` |
| Start URL | `https://jurnal-trading.vercel.app/` |
| Theme / background | `#070a11` |
| Icon | `public/icons/icon-512.png` |
| Maskable icon | `public/icons/icon-maskable-512.png` |

> Package ID harus permanen setelah dipublish. Ganti hanya jika Anda benar-benar ingin identitas aplikasi baru.

## Catatan penting

- **Jangan commit keystore** atau password signing.
- Upload chart saat ini ke filesystem lokal; di Vercel ini ephemeral/read-only. Untuk produksi Android yang serius, pindahkan upload ke object storage.
- Data default tanpa `DATABASE_URL` bisa in-memory dan tidak permanen di serverless. Untuk APK produksi, pastikan backend pakai DB persisten.
- Setelah mengubah ikon/manifest/SW, naikkan versi cache SW jika diperlukan dan redeploy.
- `npm run typecheck` dan `npm run build` tetap harus dijalankan setelah perubahan web.
