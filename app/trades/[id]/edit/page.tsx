import { notFound } from "next/navigation";
import { TradeForm } from "@/components/trade-form";
import { findTrade } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function EditTradePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const trade = await findTrade(id);
  if (!trade) notFound();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">Edit Trade · {trade.ticker}</h2>
        <p className="muted mt-1 text-xs sm:text-sm">
          Perbarui eksekusi, rencana, catatan, atau gambar chart transaksi ini.
        </p>
      </div>
      <TradeForm trade={trade} mode="edit" />
    </div>
  );
}
