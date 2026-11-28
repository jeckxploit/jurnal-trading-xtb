import { TradeForm, type TradeFormPreset } from "@/components/trade-form";

export const metadata = { title: "Tambah Trade — TradeJournal" };

type SearchParams = Promise<{
  shares?: string;
  entryPrice?: string;
  stopLoss?: string;
  targetPrice?: string;
}>;

export default async function NewTradePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const preset: TradeFormPreset = {
    shares: params.shares,
    entryPrice: params.entryPrice,
    stopLoss: params.stopLoss,
    targetPrice: params.targetPrice,
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold tracking-tight sm:text-xl">Tambah Trade Baru</h2>
        <p className="muted mt-1 text-xs sm:text-sm">
          Catat eksekusi dan rencana trading Anda. P&amp;L, status, dan R:R dihitung otomatis.
        </p>
      </div>
      <TradeForm mode="create" preset={preset} />
    </div>
  );
}
