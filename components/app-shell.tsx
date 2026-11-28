"use client";

import {
  Calculator,
  ClipboardCheck,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Plus,
  TrendingUp,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { PwaInstallButton } from "@/components/pwa-install-button";
import { ThemeToggle } from "@/components/theme-toggle";

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/trades", label: "Riwayat Trade", icon: ListOrdered },
  { href: "/trades/new", label: "Tambah Trade", icon: Plus },
  { href: "/import", label: "Import XTB", icon: FileSpreadsheet },
  { href: "/calculator", label: "Position Sizing", icon: Calculator },
  { href: "/evaluasi", label: "Evaluasi & Laporan", icon: ClipboardCheck },
];

/**
 * Pencocokan route yang eksplisit: "/trades/new" dan "/trades/[id]/edit"
 * tidak mengaktifkan "Riwayat Trade", sehingga hanya satu menu yang menyala.
 */
function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/trades") {
    return pathname === "/trades" || /^\/trades\/[^/]+\/edit$/.test(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      prefetch
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
        active ? "text-[var(--text)]" : "muted hover:text-[var(--text)]"
      }`}
      style={active ? { background: "var(--accent-soft)", color: "var(--accent)" } : undefined}
    >
      <Icon size={18} strokeWidth={active ? 2.4 : 1.8} />
      <span>{label}</span>
      {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Tutup drawer setiap kali route berubah (termasuk lewat back/forward).
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const title = pathname.startsWith("/trades/new")
    ? "Tambah Trade"
    : /^\/trades\/[^/]+\/edit$/.test(pathname)
      ? "Edit Trade"
      : pathname.startsWith("/trades")
        ? "Riwayat Trade"
        : pathname.startsWith("/import")
          ? "Import XTB"
          : pathname.startsWith("/calculator")
            ? "Position Sizing"
            : pathname.startsWith("/evaluasi")
              ? "Evaluasi & Laporan"
              : "Dashboard";

  return (
    <div className="min-h-screen">
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r px-4 py-6 lg:flex"
        style={{ background: "var(--panel)" }}
      >
        <Link href="/" prefetch className="mb-9 flex items-center gap-3 px-2">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <TrendingUp size={21} />
          </span>
          <span>
            <span className="block text-sm font-bold tracking-tight">TradeJournal</span>
            <span className="muted block text-[11px]">Personal Analytics</span>
          </span>
        </Link>

        <p className="muted mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em]">
          Menu
        </p>
        <nav className="space-y-1" aria-label="Navigasi utama">
          {links.map((link) => (
            <NavLink
              key={link.href}
              {...link}
              active={isActivePath(pathname, link.href)}
            />
          ))}
        </nav>

        <div className="mt-auto rounded-2xl border p-4" style={{ background: "var(--panel-soft)" }}>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
            <Database size={14} style={{ color: "var(--accent)" }} />
            Lokal &amp; Privat
          </div>
          <p className="muted text-[11px] leading-relaxed">
            Seluruh data jurnal tersimpan di SQLite pada komputer Anda. Tidak perlu akun atau
            server eksternal.
          </p>
        </div>
      </aside>

      {/* Drawer mobile: tetap terpasang agar animasi buka/tutup halus. */}
      <div
        className={`fixed inset-0 z-40 lg:hidden ${menuOpen ? "" : "pointer-events-none"}`}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        <button
          type="button"
          aria-label="Tutup menu"
          tabIndex={menuOpen ? 0 : -1}
          onClick={() => setMenuOpen(false)}
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
            menuOpen ? "opacity-100" : "opacity-0"
          }`}
        />
        <aside
          id="mobile-menu"
          className={`absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col overflow-y-auto border-r px-4 py-5 transition-transform duration-300 ease-out ${
            menuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          style={{ background: "var(--panel)" }}
        >
          <div className="mb-7 flex items-center justify-between gap-2 px-1">
            <Link
              href="/"
              prefetch
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-3"
            >
              <span
                className="flex h-10 w-10 items-center justify-center rounded-xl"
                style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
              >
                <TrendingUp size={21} />
              </span>
              <span>
                <span className="block text-sm font-bold tracking-tight">TradeJournal</span>
                <span className="muted block text-[11px]">Personal Analytics</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              className="btn btn-ghost h-9 w-9 !px-0"
              aria-label="Tutup menu"
            >
              <X size={17} />
            </button>
          </div>

          <p className="muted mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.14em]">
            Menu
          </p>
          <nav className="space-y-1" aria-label="Navigasi mobile">
            {links.map((link) => (
              <NavLink
                key={link.href}
                {...link}
                active={isActivePath(pathname, link.href)}
                onNavigate={() => setMenuOpen(false)}
              />
            ))}
          </nav>

          <Link
            href="/trades/new"
            prefetch
            onClick={() => setMenuOpen(false)}
            className="btn btn-primary mt-4"
          >
            <Plus size={16} /> Tambah Trade
          </Link>

          <div className="mt-auto rounded-2xl border p-4" style={{ background: "var(--panel-soft)" }}>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
              <Database size={14} style={{ color: "var(--accent)" }} />
              Lokal &amp; Privat
            </div>
            <p className="muted text-[11px] leading-relaxed">
              Seluruh data jurnal tersimpan di SQLite pada komputer Anda. Tidak perlu akun atau
              server eksternal.
            </p>
          </div>
        </aside>
      </div>

      <div className="lg:pl-64">
        <header
          className="sticky top-0 z-20 border-b backdrop-blur-xl"
          style={{ background: "color-mix(in srgb, var(--bg) 82%, transparent)" }}
        >
          <div className="mx-auto flex h-16 max-w-[1500px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="btn btn-ghost h-10 w-10 !px-0 lg:hidden"
              aria-label="Buka menu"
              aria-controls="mobile-menu"
              aria-expanded={menuOpen}
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight sm:text-lg">{title}</h1>
              <p className="muted hidden text-[11px] sm:block">
                Jurnal Trading &amp; Analitik Performa Pribadi
              </p>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <PwaInstallButton className="btn btn-ghost h-10 sm:h-auto sm:!px-3 gap-2" />
              <ThemeToggle />
              <Link href="/trades/new" prefetch className="btn btn-primary hidden sm:inline-flex">
                <Plus size={16} /> Tambah Trade
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
