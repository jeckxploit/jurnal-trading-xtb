import { ImportWizard } from "@/components/import-wizard";

export const metadata = { title: "Import XTB — TradeJournal" };

export default function ImportPage() {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">Import Transaksi XTB</h2>
        <p className="muted mt-1 text-xs sm:text-sm">
          Impor riwayat closed positions dari xStation. Kolom dikenali otomatis dan bisa dipetakan manual.
        </p>
      </div>
      <ImportWizard />
    </div>
  );
}
