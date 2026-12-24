/** Cores da arara aplicadas a significados do app (nota, força da senha, estilos). */

export type AraraTone = "vermelho" | "dourado" | "azul";

export const TONE_TEXT: Record<AraraTone, string> = {
  vermelho: "text-arara-vermelho",
  dourado: "text-arara-dourado",
  azul: "text-arara-azul",
};

export const TONE_BG: Record<AraraTone, string> = {
  vermelho: "bg-arara-vermelho",
  dourado: "bg-arara-dourado",
  azul: "bg-arara-azul",
};

/** Nota do outfit: 1–4 vermelho, 5–7 dourado, 8–10 azul. */
export function scoreTone(score: number): AraraTone {
  if (score >= 8) return "azul";
  if (score >= 5) return "dourado";
  return "vermelho";
}

/** Cor fixa por estilo de look (mesma ocasião, mesma cor), sem depender de lista. */
export function occasionTone(occasion: string): AraraTone {
  const key = occasion.trim().toLowerCase();
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (["vermelho", "dourado", "azul"] as const)[hash % 3] ?? "vermelho";
}
