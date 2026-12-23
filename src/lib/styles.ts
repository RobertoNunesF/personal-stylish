/**
 * "Fórmulas" de look sorteadas a cada pedido, para a IA não cair sempre nas mesmas
 * combinações. Cada uma é uma direção de estilo, não uma regra: se o closet não tiver
 * peças para ela, a IA adapta.
 */
export const STYLES = [
  "monocromático: peças da mesma cor em tons diferentes",
  "tom sobre tom: uma família de cor do claro ao escuro",
  "camadas: uma peça por cima da outra (camisa aberta, jaqueta, sobreposição)",
  "smart casual: uma peça mais arrumada quebrada por uma casual",
  "streetwear: peças soltas, tênis em destaque, ar urbano",
  "minimalista: poucas cores neutras, linhas limpas, nada sobrando",
  "contraste de cor: uma peça de cor forte num look neutro",
  "clássico atemporal: combinação que nunca sai de moda",
  "esportivo no dia a dia (athleisure): conforto com cara de look pensado",
  "texturas misturadas: tecidos diferentes no mesmo look (malha, jeans, tricô, couro)",
  "peça-destaque: o look inteiro gira em torno de uma peça marcante",
  "neutros quentes: bege, marrom, caramelo, off-white",
  "preto e branco: contraste seco, sem outras cores",
  "acessório como ponto final: um acessório que muda o look",
] as const;

/** Sorteia n estilos diferentes. */
export function pickStyles(n: number): string[] {
  const pool = [...STYLES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, n);
}
