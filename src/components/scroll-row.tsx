import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const NUDGE_KEY = "arara:carrossel-dica";

/**
 * Faixa com rolagem lateral que mostra que é um carrossel: setas e esmaecido só do lado
 * que ainda tem conteúdo, e um "empurrãozinho" na primeira visita. Mobile-first: a partir
 * de `sm` a faixa vira linhas que quebram e os indicadores somem.
 */
export function ScrollRow({
  children,
  label,
  className,
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft > 4, end: max > 4 && el.scrollLeft < max - 4 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const child of Array.from(el.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [measure, children]);

  // Na primeira visita, desliza um pouco e volta para mostrar que dá para arrastar.
  useEffect(() => {
    const el = ref.current;
    if (!el || localStorage.getItem(NUDGE_KEY)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      if (el.scrollWidth - el.clientWidth < 8 || el.scrollLeft > 0) return;
      localStorage.setItem(NUDGE_KEY, "1");
      el.scrollTo({ left: 72, behavior: "smooth" });
      window.setTimeout(() => el.scrollTo({ left: 0, behavior: "smooth" }), 650);
    }, 700);
    return () => window.clearTimeout(timer);
  }, []);

  function page(direction: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.7, behavior: "smooth" });
  }

  return (
    // Sem mask-image: no Safari do iPhone, um contêiner com rolagem e máscara deixa de recortar
    // o conteúdo e alarga a página. O esmaecido vem de faixas em degradê por cima das bordas.
    <div className={cn("relative -mx-5 overflow-hidden sm:mx-0 sm:overflow-visible", className)}>
      <div
        ref={ref}
        onScroll={measure}
        role="group"
        aria-label={label}
        className="no-scrollbar flex gap-2 overflow-x-auto overscroll-x-contain px-5 sm:flex-wrap sm:overflow-visible sm:px-0"
      >
        {children}
      </div>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-background to-transparent transition-opacity duration-200 sm:hidden",
          edges.start ? "opacity-100" : "opacity-0",
        )}
      />
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent transition-opacity duration-200 sm:hidden",
          edges.end ? "opacity-100" : "opacity-0",
        )}
      />
      {(
        [
          ["start", -1, ChevronLeft, "left-1.5", "Ver filtros anteriores"],
          ["end", 1, ChevronRight, "right-1.5", "Ver mais filtros"],
        ] as const
      ).map(([edge, direction, Icon, side, aria]) => (
        <button
          key={edge}
          type="button"
          tabIndex={-1}
          aria-label={aria}
          onClick={() => page(direction)}
          className={cn(
            "absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-md transition-all duration-200 sm:hidden",
            side,
            edges[edge] ? "scale-100 opacity-100" : "pointer-events-none scale-75 opacity-0",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}
