import type { CapacitorConfig } from "@capacitor/cli";

/**
 * Contoh konfigurasi Capacitor untuk membungkus deployment Vercel sebagai APK Android.
 *
 * Cara pakai:
 * 1. npm install @capacitor/core @capacitor/android
 * 2. npm install -D @capacitor/cli
 * 3. Salin file ini menjadi `capacitor.config.ts`
 * 4. npx cap add android
 * 5. npx cap sync android
 * 6. npx cap open android
 *
 * Penting: aplikasi ini memakai fitur server Next.js, jadi JANGAN gunakan static export.
 * Biarkan `server.url` menunjuk ke deployment produksi.
 */
const config: CapacitorConfig = {
  appId: "app.vercel.jurnal_trading.twa",
  appName: "Jurnal Trading XTB",
  webDir: "public",
  server: {
    url: "https://jurnal-trading.vercel.app",
    cleartext: false,
    androidScheme: "https",
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
