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
  const [iosHint, setIosHint] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }
    if (isIos()) setIosHint(true);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setShowIosHelp(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!promptEvent && !iosHint)) return null;

  async function install() {
    if (promptEvent) {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      if (outcome === "accepted") setInstalled(true);
      setPromptEvent(null);
      return;
    }
    setShowIosHelp(true);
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

      {showIosHelp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Cara install aplikasi"
          onClick={() => setShowIosHelp(false)}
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
                onClick={() => setShowIosHelp(false)}
                aria-label="Tutup"
              >
                <X size={16} />
              </button>
            </div>
            <p className="muted text-sm leading-relaxed">
              Di iPhone/iPad, browser tidak menampilkan prompt install otomatis. Untuk menginstall:
            </p>
            <ol className="muted mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
              <li>Tekan tombol <strong style={{ color: "var(--text)" }}>Share</strong> di Safari.</li>
              <li>Pilih <strong style={{ color: "var(--text)" }}>Add to Home Screen</strong>.</li>
              <li>Tekan <strong style={{ color: "var(--text)" }}>Add</strong>.</li>
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
