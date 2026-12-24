type Garment = { id: string; category: string; occasions?: string[] | null };

const FOOTWEAR = new Set(["sapato", "tenis", "sandalia", "bota", "chinelo"]);

/** A categoria pode ter sido editada à mão: aceita maiúsculas, acentos e plural. */
export function isFootwear(category: string): boolean {
  const plain = category
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
  return FOOTWEAR.has(plain) || FOOTWEAR.has(plain.replace(/s$/, ""));
}

/**
 * Campo obrigatório "shoe_id" para o formato da resposta da IA, limitado aos calçados
 * do closet. Fica vazio quando não há nenhum calçado cadastrado.
 */
export function shoeField(garments: Garment[]) {
  const ids = garments.filter((g) => isFootwear(g.category)).map((g) => g.id);
  return ids.length ? { shoe_id: { type: "string", enum: ids } } : {};
}

/**
 * Ids finais do look: só peças que existem, sem repetir e com exatamente um calçado
 * quando houver algum no closet. Se a IA falhar, usa o calçado que mais combina com as
 * ocasiões das roupas escolhidas. Devolve [] se não sobrar nenhuma roupa.
 */
export function withFootwear(
  look: { garment_ids: string[]; shoe_id?: string },
  garments: Garment[],
): string[] {
  const byId = new Map(garments.map((g) => [g.id, g]));
  const chosen = [...new Set(look.garment_ids)].flatMap((id) => byId.get(id) ?? []);
  const clothes = chosen.filter((g) => !isFootwear(g.category));
  if (clothes.length === 0) return [];

  const shoes = garments.filter((g) => isFootwear(g.category));
  const occasions = new Set(clothes.flatMap((g) => g.occasions ?? []));
  const affinity = (g: Garment) => (g.occasions ?? []).filter((o) => occasions.has(o)).length;
  const shoe =
    shoes.find((g) => g.id === look.shoe_id) ??
    chosen.find((g) => isFootwear(g.category)) ??
    [...shoes].sort((a, b) => affinity(b) - affinity(a))[0];

  return [...clothes, ...(shoe ? [shoe] : [])].map((g) => g.id);
}
