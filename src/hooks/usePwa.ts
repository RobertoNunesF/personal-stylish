import { useEffect, useState } from "react";

/** Evento do Chrome/Edge que permite abrir o pedido de instalação na hora certa. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    notify();
  });
}

/**
 * Registra o service worker (só no build de produção: no `vite dev` ele atrapalharia o
 * recarregamento automático, então lá qualquer registro antigo é removido).
 */
export function registerServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  if (import.meta.env.PROD) {
    const register = () =>
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Sem service worker o app funciona igual, só não instala nem tem a tela offline.
      });
    // Quando o React monta, a página pode já ter terminado de carregar.
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  } else {
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
  }
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** iPhone/iPad no Safari: não há pedido de instalação, só "Adicionar à Tela de Início". */
export function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && navigator.maxTouchPoints > 1);
  return ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

/** Pedido de instalação disponível (Android/Chrome/Edge) e a função que o abre. */
export function useInstallPrompt() {
  const [canPrompt, setCanPrompt] = useState(() => deferred !== null);

  useEffect(() => {
    const update = () => setCanPrompt(deferred !== null);
    listeners.add(update);
    update();
    return () => {
      listeners.delete(update);
    };
  }, []);

  async function install(): Promise<boolean> {
    if (!deferred) return false;
    const event = deferred;
    deferred = null;
    notify();
    await event.prompt();
    const { outcome } = await event.userChoice;
    return outcome === "accepted";
  }

  return { canPrompt, install };
}
