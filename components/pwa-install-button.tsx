"use client";

import { Download, X } from "lucide-react";
import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  const ua = window.navigator.userAgent.toLowerCase();
  return /iphone|ipad|ipod/.test(ua) || (ua.includes("macintosh") && "ontouchend" in document);
}

export function PwaInstallButton({ className = "" }: { className?: string }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }
    setIos(isIos());

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setShowHelp(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  async function install() {
    if (promptEvent) {
      await promptEvent.prompt();
      try {
        const { outcome } = await promptEvent.userChoice;
        if (outcome === "accepted") setInstalled(true);
      } finally {
        setPromptEvent(null);
      }
      return;
    }
    setShowHelp(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={install}
        className={className}
        title="Install aplikasi"
        aria-label="Install aplikasi"
      >
        <Download size={17} />
        <span className="hidden sm:inline">Install App</span>
      </button>

      {showHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Cara install aplikasi"
          onClick={() => setShowHelp(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border p-5 shadow-xl"
            style={{ background: "var(--panel)", borderColor: "var(--border)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold">Install Aplikasi</h2>
              <button
                type="button"
                className="btn btn-ghost h-8 w-8 !px-0"
                onClick={() => setShowHelp(false)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>
            {ios ? (
              <>
                <p className="muted text-sm leading-relaxed">
                  Di iPhone/iPad, browser tidak menampilkan prompt install otomatis. Untuk menginstall:
                </p>
                <ol className="muted mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                  <li>Tekan tombol <strong style={{ color: "var(--text)" }}>Share</strong> di Safari.</li>
                  <li>Pilih <strong style={{ color: "var(--text)" }}>Add to Home Screen</strong>.</li>
                  <li>Tekan <strong style={{ color: "var(--text)" }}>Add</strong>.</li>
                </ol>
              </>
            ) : (
              <>
                <p className="muted text-sm leading-relaxed">
                  Untuk menginstall di Google Chrome:
                </p>
                <ol className="muted mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
                  <li>Buka menu browser <strong style={{ color: "var(--text)" }}>(⋮)</strong> di kanan atas.</li>
                  <li>Pilih <strong style={{ color: "var(--text)" }}>Install app</strong> / <strong style={{ color: "var(--text)" }}>Pasang aplikasi</strong> atau <strong style={{ color: "var(--text)" }}>Add to Home screen</strong>.</li>
                  <li>Jika opsi belum muncul, pastikan situs dibuka lewat <strong style={{ color: "var(--text)" }}>HTTPS</strong>, aplikasi belum terpasang, dan coba refresh sekali.</li>
                </ol>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
