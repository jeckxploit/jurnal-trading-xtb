"use client";

import { Download, X } from "lucide-react";
import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DISMISS_KEY = "jt-pwa-install-dismissed";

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

export function PwaInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }

    if (isStandalone()) {
      setInstalled(true);
      return;
    }

    const ios = isIos();
    if (ios) setIosHint(true);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
      setFallback(false);
    };

    const onInstalled = () => {
      setInstalled(true);
      setPromptEvent(null);
      setShowHelp(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    const timer = window.setTimeout(() => {
      if (!ios) setFallback(true);
    }, 1500);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const visible = !installed && !dismissed && (promptEvent !== null || iosHint || fallback);
  if (!visible) return null;

  function dismiss() {
    setDismissed(true);
    setShowHelp(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // abaikan
    }
  }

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
      <div
        className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-2xl border p-4 shadow-2xl sm:inset-x-auto sm:right-4 sm:w-[24rem]"
        style={{ background: "var(--panel)", borderColor: "var(--border)" }}
        role="status"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <span
            className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <Download size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Install Jurnal Trading XTB</p>
            <p className="muted mt-0.5 text-xs leading-relaxed">
              Pasang aplikasi di perangkat Anda untuk akses lebih cepat dan tampilan seperti aplikasi.
            </p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={install} className="btn btn-primary h-9 px-3 text-xs">
                {promptEvent ? "Install" : "Cara Install"}
              </button>
              <button type="button" onClick={dismiss} className="btn btn-ghost h-9 px-3 text-xs">
                Nanti saja
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            className="btn btn-ghost -mr-1 -mt-1 h-8 w-8 !px-0"
            aria-label="Tutup notifikasi install"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {showHelp && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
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
            {iosHint ? (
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
                  Jika tombol install otomatis tidak muncul, Anda bisa memasang aplikasi dari menu browser:
                </p>
                <ul className="muted mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed">
                  <li><strong style={{ color: "var(--text)" }}>Chrome/Edge Android/Desktop</strong>: buka menu browser, lalu pilih <strong style={{ color: "var(--text)" }}>Install app</strong> / <strong style={{ color: "var(--text)" }}>Add to Home screen</strong>.</li>
                  <li>Pastikan Anda membuka situs lewat <strong style={{ color: "var(--text)" }}>HTTPS</strong> dan aplikasi belum terpasang.</li>
                </ul>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
