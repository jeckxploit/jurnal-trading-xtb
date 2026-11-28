import { cache } from "react";
import { listTrades } from "@/lib/store";
import { enrichTrade } from "@/lib/trade";

/**
 * Satu pembacaan data per request. Memakai lapisan data aman: tetap berjalan
 * dengan penyimpanan in-memory bila tidak ada database.
 */
export const getAllTrades = cache(async () => {
  const trades = await listTrades();
  return trades.map(enrichTrade);
});
