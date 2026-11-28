"use client";

import { Download } from "lucide-react";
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

export function PwaInstallButton({ className = "" }: { className?: string }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpMessage, setHelpMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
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
    if (!promptEvent) {
      if (process.env.NODE_ENV !== "production") {
        setHelpMessage(
          "Pemasangan tersedia pada situs produksi. Service worker sengaja dinonaktifkan saat development.",
        );
      } else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        setHelpMessage("Tekan tombol Bagikan di browser, lalu pilih Tambahkan ke Layar Utama.");
      } else {
        setHelpMessage(
          "Untuk memasang sebagai aplikasi, pilih Install app di menu Chrome (⋮). Add to Home screen bisa hanya membuat shortcut. Jika Install app tidak muncul, perbarui Chrome lalu buka situs ini kembali.",
        );
      }
      return;
    }

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") setInstalled(true);
    } finally {
      setPromptEvent(null);
    }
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
        <span>Install</span>
      </button>
      {helpMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-help-title"
            className="card w-full max-w-sm p-6"
          >
            <h2 id="install-help-title" className="text-lg font-bold">
              Install Jurnal Trading
            </h2>
            <p className="muted mt-2 text-sm">{helpMessage}</p>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setHelpMessage(null)}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
