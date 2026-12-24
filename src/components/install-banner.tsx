import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { isIosSafari, isStandalone, useInstallPrompt } from "@/hooks/usePwa";

const DISMISS_KEY = "arara:instalar-dispensado";
const DISMISS_DAYS = 30;

/** Convite discreto para instalar a Arara como app. Some se já estiver instalada ou dispensada. */
export function InstallBanner() {
  const { canPrompt, install } = useInstallPrompt();
  const [ios, setIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
    const recentlyDismissed = Date.now() - dismissedAt < DISMISS_DAYS * 86_400_000;
    setIos(isIosSafari());
    setHidden(isStandalone() || recentlyDismissed);
  }, []);

  if (hidden || (!canPrompt && !ios)) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  }

  return (
    <div className="mx-auto mt-4 flex max-w-5xl px-5">
      <div className="animate-in fade-in slide-in-from-top-1 flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-[0_16px_40px_-28px_oklch(0.3_0.03_50/0.5)] duration-300">
        <img src="/icon-192.png" alt="" width={36} height={36} className="size-9 rounded-lg" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium text-foreground">Instale a Arara</p>
          {ios ? (
            <p className="text-xs text-muted-foreground">
              Toque em{" "}
              <Share className="inline size-3.5 -translate-y-px" aria-label="Compartilhar" /> e
              depois em <span className="text-foreground">Adicionar à Tela de Início</span>.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">Abra seu closet direto da tela inicial.</p>
          )}
        </div>
        {ios ? null : (
          <button
            type="button"
            onClick={async () => {
              if (await install()) setHidden(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Download className="size-3.5" />
            Instalar
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Agora não"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
