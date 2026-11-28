import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const trades = [
  {
    ticker: "NVDA",
    side: "LONG",
    entryDate: new Date("2026-11-02T14:45:00.000Z"),
    exitDate: new Date("2026-11-04T19:30:00.000Z"),
    entryPrice: 182.4,
    exitPrice: 191.85,
    shares: 10,
    commission: 0,
    targetPrice: 195,
    stopLoss: 177,
    strategy: "Momentum",
    psychology: "On Plan",
    notes:
      "Breakout di atas resistance $181 dengan volume tinggi. Ditutup di $191.85 setelah momentum mulai melambat, sedikit sebelum target $195.",
  },
  {
    ticker: "AAPL",
    side: "LONG",
    entryDate: new Date("2026-11-06T15:00:00.000Z"),
    exitDate: new Date("2026-11-10T20:00:00.000Z"),
    entryPrice: 241.2,
    exitPrice: 249.65,
    shares: 6,
    commission: 0,
    targetPrice: 255,
    stopLoss: 236,
    strategy: "Breakout",
    psychology: "FOMO",
    notes:
      "Masuk ketika breakout sudah berjalan ~1%. Posisi tetap menguntungkan, tapi entry kurang disiplin dibanding rencana awal.",
  },
  {
    ticker: "TSLA",
    side: "SHORT",
    entryDate: new Date("2026-11-12T16:30:00.000Z"),
    exitDate: new Date("2026-11-12T18:15:00.000Z"),
    entryPrice: 428.9,
    exitPrice: 417.2,
    shares: 8,
    commission: 1.5,
    targetPrice: 412,
    stopLoss: 436,
    strategy: "Scalp",
    psychology: "Cut Winners Early",
    notes:
      "Short setelah gagal breakout $430. Keluar lebih awal di $417.20 padahal target $412 masih mungkin tercapai.",
  },
  {
    ticker: "META",
    side: "LONG",
    entryDate: new Date("2026-11-16T15:30:00.000Z"),
    exitDate: new Date("2026-11-19T20:00:00.000Z"),
    entryPrice: 712.5,
    exitPrice: 686.3,
    shares: 4,
    commission: 0.99,
    targetPrice: 760,
    stopLoss: 690,
    strategy: "Earnings Play",
    psychology: "Held Too Long",
    notes:
      "Reaksi awal pasca earnings positif, tapi berbalik arah. Stop loss di $690 tertembus dengan slippage ke $686.30.",
  },
  {
    ticker: "AMD",
    side: "LONG",
    entryDate: new Date("2026-11-20T17:00:00.000Z"),
    exitDate: new Date("2026-11-20T18:45:00.000Z"),
    entryPrice: 218.4,
    exitPrice: 218.48,
    shares: 12.5,
    commission: 1,
    targetPrice: 226,
    stopLoss: 214,
    strategy: "Pullback / Dip Buy",
    psychology: "Revenge Trade",
    notes:
      "Entry terburu-buru setelah loss META tanpa konfirmasi pullback. Keluar di breakeven setelah fee.",
  },
  {
    ticker: "SPY",
    side: "LONG",
    entryDate: new Date("2026-11-24T15:30:00.000Z"),
    exitDate: null,
    entryPrice: 681.4,
    exitPrice: null,
    shares: 4,
    commission: 0,
    targetPrice: 700,
    stopLoss: 668,
    strategy: "Swing",
    psychology: "On Plan",
    notes:
      "Posisi masih terbuka. Menunggu konfirmasi breakout resistance $685 dengan volume sebelum menambah ukuran posisi.",
  },
];

async function main() {
  await prisma.trade.deleteMany();
  for (const trade of trades) {
    await prisma.trade.create({ data: trade });
  }
  console.log(`Seed selesai: ${trades.length} contoh trade saham US dibuat.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
