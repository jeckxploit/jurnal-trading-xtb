import Link from "next/link";

export default function NotFound() {
  return (
    <div className="card mx-auto max-w-lg p-10 text-center">
      <h2 className="text-2xl font-bold">Trade tidak ditemukan</h2>
      <p className="muted mt-2 text-sm">Data yang Anda cari mungkin sudah dihapus.</p>
      <Link href="/trades" className="btn btn-primary mt-6">
        Kembali ke Riwayat Trade
      </Link>
    </div>
  );
}
