import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { enrichTrade } from "@/lib/trade";

/**
 * Satu query untuk seluruh trade per request. React `cache` memastikan
 * pemanggilan dari beberapa komponen dalam request yang sama tidak
 * mengulang query Prisma.
 */
export const getAllTrades = cache(async () => {
  const trades = await prisma.trade.findMany({ orderBy: { entryDate: "desc" } });
  return trades.map(enrichTrade);
});
