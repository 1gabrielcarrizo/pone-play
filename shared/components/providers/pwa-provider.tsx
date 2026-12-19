"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_STORAGE_KEY = "poneplay_pwa_banner_dismissed_v1";

export const PwaProvider = () => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // 1. Registrar Service Worker ligero (nunca bloquea API ni Realtime)
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    void navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // Silencioso en entornos sin HTTPS o con SW deshabilitado
      });
  }, []);

  // 2. Detectar elegibilidad de instalación PWA (Android/Desktop Chrome & Edge + iOS Safari)
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const alreadyStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (alreadyStandalone) {
      return;
    }

    try {
      if (window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
        return;
      }
    } catch {
      // Continuar si localStorage no está disponible
    }

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setDismissed(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    const isIosDevice =
      /iPad|iPhone|iPod/.test(navigator.userAgent) &&
      !("MSStream" in window);

    let iosTimer: number | null = null;
    if (isIosDevice) {
      iosTimer = window.setTimeout(() => setShowIosHint(true), 1200);
    }

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (iosTimer !== null) {
        window.clearTimeout(iosTimer);
      }
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setShowIosHint(false);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignorar si está restringido
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      return;
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        setDismissed(true);
      }
    } catch {
      setDeferredPrompt(null);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosHint)) {
    return null;
  }

  return (
    <aside
      role="region"
      aria-label="Instalar aplicación PonePlay"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-24px)] max-w-md rounded-lg bg-surface/95 backdrop-blur-md border border-room-accent/50 shadow-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt="PonePlay"
          className="w-9 h-9 rounded-md shrink-0"
        />
        <div className="min-w-0">
          <p className="font-headline text-xs font-semibold text-on-surface truncate">
            Instala PonePlay como app
          </p>
          {deferredPrompt ? (
            <p className="text-[11px] text-on-surface-variant truncate">
              Acceso instantáneo a pantalla completa
            </p>
          ) : (
            <p className="text-[11px] text-on-surface-variant flex items-center gap-1 flex-wrap">
              <span>Toca</span>
              <Share className="w-3 h-3 text-room-accent inline" aria-hidden="true" />
              <span>y luego &ldquo;Agregar a inicio&rdquo;</span>
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {deferredPrompt ? (
          <Button
            variant="primary"
            size="sm"
            onClick={handleInstallClick}
            className="min-h-8 px-3 text-xs"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Instalar</span>
          </Button>
        ) : null}
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Ocultar aviso de instalación"
          className="w-8 h-8 rounded-full inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
};
