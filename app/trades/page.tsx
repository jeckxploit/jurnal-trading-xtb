import { TradeTable } from "@/components/trade-table";
import { getAllTrades } from "@/lib/data";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  trade?: string;
  created?: string;
  updated?: string;
}>;

export default async function TradesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const trades = await getAllTrades();

  let notice = "";
  if (params.created) notice = "Trade berhasil ditambahkan ke jurnal.";
  else if (params.updated) notice = "Perubahan trade berhasil disimpan.";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight sm:text-xl">Riwayat Transaksi</h2>
          <p className="muted mt-1 text-xs sm:text-sm">
            Filter, periksa detail, edit, atau hapus seluruh posisi saham US Anda.
          </p>
        </div>
      </div>
      <TradeTable trades={trades} openTradeId={params.trade} notice={notice} />
    </div>
  );
}
