import { createServerFn } from "@tanstack/react-start";
import { requireAccess } from "@/lib/owner-middleware";
import { z } from "zod";
import { appendForecast } from "@/lib/weather";
import { pickStyles } from "@/lib/styles";
import { shoeField, withFootwear } from "@/lib/footwear";

type InventoryItem = { name: string; category: string; color: string | null };

/** Pedido para a busca na web: ideias reais de combinação, já pensando no que existe no closet. */
function inspirationPrompt(
  request: string,
  styles: string[],
  forecast: string | null,
  garments: InventoryItem[],
) {
  const closet = garments
    .map((g) => `${g.name} (${g.category}${g.color ? `, ${g.color}` : ""})`)
    .join("; ");
  return `Pesquise na web (Pinterest, revistas e blogs de moda) ideias atuais de looks para: ${request}.
Direções de estilo: ${styles.join(" | ")}.${forecast ? `\nClima previsto: ${forecast}.` : ""}
A pessoa tem estas peças: ${closet}.
Responda em português do Brasil com até 8 tópicos curtos, cada um uma ideia concreta de combinação (que peças, cores, camadas, acessórios) que dê para montar com peças parecidas com essas. Sem links e sem introdução.`;
}

/** Regras de montagem comuns a todos os looks. */
const LOOK_RULES =
  "Cada look tem de 2 a 6 peças coerentes, contando o calçado: uma parte de cima (pode ter camisa por cima de camiseta), opcionalmente uma camada externa (jaqueta, casaco, moletom aberto) quando o clima ou o estilo pedir, uma parte de baixo ou vestido, sempre exatamente um calçado quando houver algum na lista (obrigatório, mesmo que o look já tenha 3 ou mais roupas) e até 2 acessórios (touca, manta, boné, cinto etc.) quando somarem ao look. Não repita duas peças da mesma função sem motivo de estilo. Se a resposta tiver o campo shoe_id, coloque nele o id do calçado do look, escolhido para combinar com as roupas, a ocasião e o clima.";

// Formato exato gerado no envio: <id do usuário>/<uuid>.<extensão>. Barra "../" e subpastas.
const IMAGE_PATH =
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(?:jpg|png|webp|gif)$/;

const AnalyzeInput = z.object({
  imagePath: z.string().max(100).regex(IMAGE_PATH),
  mimeType: z.string().min(1).max(50),
  imageHash: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
});

const WeatherInput = z.object({
  city: z.string().trim().min(2).max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const OutfitInput = WeatherInput.extend({
  request: z.string().min(2).max(400),
  preferences: z.string().trim().max(300).optional(),
});

const UpdateGarmentInput = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(40),
  color: z.string().trim().max(60),
  pattern: z.string().trim().max(80),
  fabric: z.string().trim().max(80),
  season: z.string().trim().max(40),
  occasions: z.array(z.string().trim().min(1).max(40)).max(8),
  notes: z.string().trim().max(500),
});

/** Detalhe do banco fica só no log do servidor. */
function dbError(error: { code?: string; message: string }): Error {
  console.error(`[banco] ${error.code ?? "?"}: ${error.message}`);
  return new Error("Não foi possível acessar seus dados. Tente de novo.");
}

/** Junta a justificativa do clima à descrição do look. */
function withNote(look: { description: string; weather_note?: string }): string {
  return [look.description, look.weather_note].filter(Boolean).join(" ");
}

function parseInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  const fields = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
  console.warn(`[entrada inválida] campos: ${fields.slice(0, 200)}`);
  throw new Error("Dados inválidos. Confira os campos e tente de novo.");
}

function toBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Analisa a foto de uma peça e salva no closet do usuário. */
export const analyzeGarment = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(AnalyzeInput, input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { generateStructured } = await import("./ai.server");

    if (!data.imagePath.startsWith(`${userId}/`)) throw new Error("Caminho de imagem inválido.");

    if (data.imageHash) {
      const { data: existing } = await supabase
        .from("garments")
        .select("id, name")
        .eq("image_hash", data.imageHash)
        .maybeSingle();
      if (existing) {
        await supabase.storage.from("garments").remove([data.imagePath]);
        throw new Error(`Essa foto já está no seu closet como "${existing.name}".`);
      }
    }

    const file = await supabase.storage.from("garments").download(data.imagePath);
    if (file.error || !file.data) throw new Error("Não conseguimos ler a foto enviada.");
    const supported = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    const mime = supported.includes(data.mimeType)
      ? data.mimeType
      : supported.includes(file.data.type)
        ? file.data.type
        : null;
    if (!mime) {
      await supabase.storage.from("garments").remove([data.imagePath]);
      throw new Error("Formato de foto não suportado. Envie em JPG, PNG, GIF ou WEBP.");
    }
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    const dataUrl = `data:${mime};base64,${toBase64(bytes)}`;

    // Sem cota, a foto que acabou de subir não pode ficar sobrando no armazenamento.
    try {
      await context.cota.verificar();
    } catch (error) {
      await supabase.storage.from("garments").remove([data.imagePath]);
      throw error;
    }
    const analysis = await generateStructured<{
      name: string;
      category: string;
      color: string;
      pattern: string;
      fabric: string;
      season: string;
      occasions: string[];
      notes: string;
    }>({
      schemaName: "garment_analysis",
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string" },
          category: {
            type: "string",
            enum: [
              "camiseta",
              "camisa",
              "blusa",
              "moletom",
              "tricot",
              "jaqueta",
              "blazer",
              "vestido",
              "calca",
              "bermuda",
              "saia",
              "sapato",
              "tenis",
              "sandalia",
              "bota",
              "chinelo",
              "bolsa",
              "acessorio",
              "outro",
            ],
          },
          color: { type: "string" },
          pattern: { type: "string" },
          fabric: { type: "string" },
          season: { type: "string", enum: ["verao", "inverno", "meia-estacao", "todas"] },
          occasions: { type: "array", items: { type: "string" } },
          notes: { type: "string" },
        },
        required: [
          "name",
          "category",
          "color",
          "pattern",
          "fabric",
          "season",
          "occasions",
          "notes",
        ],
      },
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: "Você é um consultor de moda. Analise a peça de roupa da foto e descreva em português do Brasil. Calçados (tênis, sapatos, sandálias, botas, chinelos) devem usar a categoria de calçado correspondente. O nome deve ser curto (ex.: 'Camisa de linho branca'). Em occasions, use rótulos curtos como trabalho, estágio, faculdade, casual, festa, academia, encontro.",
            },
          ],
        },
        {
          role: "user",
          content: [
            { type: "input_text", text: "Descreva esta peça do meu guarda-roupa." },
            { type: "input_image", image_url: dataUrl },
          ],
        },
      ],
    });
    await context.cota.registrar();

    const { data: row, error } = await supabase
      .from("garments")
      .insert({
        user_id: userId,
        image_path: data.imagePath,
        image_hash: data.imageHash ?? null,
        name: analysis.name.slice(0, 80),
        category: analysis.category,
        color: analysis.color,
        pattern: analysis.pattern,
        fabric: analysis.fabric,
        season: analysis.season,
        occasions: analysis.occasions.slice(0, 6),
        notes: analysis.notes,
      })
      .select()
      .single();

    if (error) throw dbError(error);
    return row;
  });

/** Monta um look a partir das peças já cadastradas. */
export const createOutfit = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(OutfitInput, input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { generateStructured, searchInspiration } = await import("./ai.server");

    const { data: garments, error } = await supabase
      .from("garments")
      .select("id, name, category, color, pattern, fabric, season, occasions")
      .order("created_at", { ascending: false });

    if (error) throw dbError(error);
    if (!garments || garments.length < 2) {
      throw new Error("Adicione ao menos 2 peças ao closet para montar um look.");
    }

    const inventory = garments
      .map(
        (g) =>
          `- id:${g.id} | ${g.name} | categoria:${g.category} | cor:${g.color ?? "-"} | estampa:${g.pattern ?? "-"} | tecido:${g.fabric ?? "-"} | estação:${g.season ?? "-"} | ocasiões:${(g.occasions ?? []).join(", ")}`,
      )
      .join("\n");

    const { getForecast } = await import("./weather.server");
    const { forecast, advice, warning } = await getForecast(data.city, data.date);
    const note = forecast ? { weather_note: { type: "string" } } : {};
    const shoe = shoeField(garments);

    await context.cota.verificar();
    const styles = pickStyles(1);
    const inspiration = await searchInspiration(
      inspirationPrompt(data.request, styles, forecast, garments),
    );
    const look = await generateStructured<{
      weather_note?: string;
      title: string;
      description: string;
      styling_tips: string;
      garment_ids: string[];
      shoe_id?: string;
    }>({
      schemaName: "outfit",
      schema: {
        type: "object",
        additionalProperties: false,
        properties: {
          ...note,
          title: { type: "string" },
          description: { type: "string" },
          styling_tips: { type: "string" },
          garment_ids: { type: "array", items: { type: "string" } },
          ...shoe,
        },
        required: [
          ...Object.keys(note),
          "title",
          "description",
          "styling_tips",
          "garment_ids",
          ...Object.keys(shoe),
        ],
      },
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: "Você é um stylist pessoal. Monte um look usando SOMENTE as peças listadas do guarda-roupa do usuário, seguindo as regras de montagem. Use a direção de estilo e as inspirações da web como ponto de partida, adaptando às peças que existem (nunca cite peça que não está na lista). Em garment_ids devolva exatamente os ids das peças escolhidas, sem inventar ids. Escreva em português do Brasil, tom editorial e direto. Se houver previsão do tempo, siga as regras de clima ao escolher as peças e explique em weather_note, em uma frase, por que o look funciona nesse clima. Se o pedido citar outro clima, siga o pedido.",
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Pedido: ${data.request}\n\nRegras de montagem: ${LOOK_RULES}\n\nDireção de estilo: ${styles[0]}${inspiration ? `\n\nInspirações encontradas na web:\n${inspiration}` : ""}${data.preferences ? `\n\nPreferência do usuário (priorize estas peças se existirem no closet e combinarem com a ocasião): ${data.preferences}` : ""}${forecast ? `\n\nPrevisão do tempo: ${forecast}\nRegras de clima: ${advice}` : ""}\n\nPeças disponíveis:\n${inventory}`,
            },
          ],
        },
      ],
    });
    await context.cota.registrar();

    const ids = withFootwear(look, garments);
    if (ids.length === 0) throw new Error("A IA não conseguiu montar um look com as peças atuais.");

    const { data: row, error: insertError } = await supabase
      .from("outfits")
      .insert({
        user_id: userId,
        title: look.title.slice(0, 120),
        request: data.request,
        description: appendForecast(withNote(look), forecast),
        styling_tips: look.styling_tips,
        garment_ids: ids,
      })
      .select()
      .single();

    if (insertError) throw dbError(insertError);
    return { id: row.id, warning };
  });

/** Remove uma peça e sua foto. */
export const deleteGarment = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(z.object({ id: z.string().uuid() }), input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: garment } = await supabase
      .from("garments")
      .select("image_path")
      .eq("id", data.id)
      .maybeSingle();

    const { error } = await supabase.from("garments").delete().eq("id", data.id);
    if (error) throw dbError(error);
    if (garment?.image_path) {
      await supabase.storage.from("garments").remove([garment.image_path]);
    }
    return { ok: true };
  });

const ReplacePhotoInput = z.object({
  id: z.string().uuid(),
  imagePath: z.string().max(100).regex(IMAGE_PATH),
  imageHash: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Troca só a foto da peça: dados e looks continuam os mesmos, sem chamar a IA. */
export const replaceGarmentPhoto = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(ReplacePhotoInput, input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (!data.imagePath.startsWith(`${userId}/`)) throw new Error("Caminho de imagem inválido.");
    const bucket = supabase.storage.from("garments");
    // Em qualquer falha, não deixa a foto recém-enviada sobrando no armazenamento.
    const fail = async (error: Error) => {
      await bucket.remove([data.imagePath]);
      return error;
    };

    const { data: garment, error: readError } = await supabase
      .from("garments")
      .select("image_path")
      .eq("id", data.id)
      .maybeSingle();
    if (readError) throw await fail(dbError(readError));
    if (!garment) throw await fail(new Error("Peça não encontrada."));
    if (garment.image_path === data.imagePath) throw new Error("Envie uma foto nova.");

    const { data: duplicate, error: duplicateError } = await supabase
      .from("garments")
      .select("name")
      .eq("image_hash", data.imageHash)
      .neq("id", data.id)
      .maybeSingle();
    if (duplicateError) throw await fail(dbError(duplicateError));
    if (duplicate) throw await fail(new Error(`Essa foto já é da peça "${duplicate.name}".`));

    const uploaded = await bucket.exists(data.imagePath);
    if (!uploaded.data) throw new Error("Não conseguimos ler a foto enviada.");

    const { data: updated, error } = await supabase
      .from("garments")
      .update({ image_path: data.imagePath, image_hash: data.imageHash })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    if (error) throw await fail(dbError(error));
    if (!updated) throw await fail(new Error("Peça não encontrada."));

    const { error: removeError } = await bucket.remove([garment.image_path]);
    if (removeError) console.error(`[fotos] antiga não removida: ${removeError.message}`);
    return { ok: true };
  });

/** Salva correções feitas pelo usuário nos dados identificados pela IA. */
export const updateGarment = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(UpdateGarmentInput, input))
  .handler(async ({ data, context }) => {
    const { id, ...values } = data;
    const { data: row, error } = await context.supabase
      .from("garments")
      .update({
        ...values,
        color: values.color || null,
        pattern: values.pattern || null,
        fabric: values.fabric || null,
        season: values.season || null,
        notes: values.notes || null,
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw dbError(error);
    return row;
  });

const RateInput = z.object({
  imageDataUrl: z
    .string()
    .regex(/^data:image\/(jpeg|png|webp|gif);base64,/)
    .max(12_000_000),
  context: z.string().trim().max(300).optional(),
});

/** Dá uma nota de 1 a 10 para a foto de um outfit, com dicas. */
export const rateOutfit = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(RateInput, input))
  .handler(async ({ data, context }) => {
    const { generateStructured } = await import("./ai.server");
    await context.cota.verificar();
    const result = await generateStructured<{
      score: number;
      verdict: string;
      strengths: string[];
      improvements: string[];
    }>({
      schemaName: "outfit_rating",
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["score", "verdict", "strengths", "improvements"],
        properties: {
          score: { type: "number" },
          verdict: { type: "string" },
          strengths: { type: "array", items: { type: "string" } },
          improvements: { type: "array", items: { type: "string" } },
        },
      },
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: "Você é um consultor de moda honesto e gentil. Avalie o outfit da foto em português do Brasil. Dê uma nota inteira de 1 a 10 (score), um veredito curto de uma frase, até 3 pontos fortes e de 2 a 4 dicas práticas e específicas para melhorar (troca de peças, cores, caimento, acessórios, calçados). Se a foto não mostrar uma roupa, dê nota 1 e explique no veredito.",
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: data.context ? `Ocasião/contexto: ${data.context}` : "Sem contexto informado.",
            },
            { type: "input_image", image_url: data.imageDataUrl },
          ],
        },
      ],
    });
    await context.cota.registrar();
    const score = Math.min(10, Math.max(1, Math.round(Number(result.score) || 1)));
    return {
      score,
      verdict: result.verdict,
      strengths: (result.strengths ?? []).slice(0, 3),
      improvements: (result.improvements ?? []).slice(0, 4),
    };
  });

/** Sugere até 3 looks automaticamente com base no closet. */
export const suggestOutfits = createServerFn({ method: "POST" })
  .middleware([requireAccess])
  .inputValidator((input: unknown) => parseInput(WeatherInput, input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { generateStructured, searchInspiration } = await import("./ai.server");
    const { data: garments, error } = await supabase
      .from("garments")
      .select("id, name, category, color, pattern, fabric, season, occasions");
    if (error) throw dbError(error);
    if (!garments || garments.length < 2) {
      throw new Error("Adicione ao menos 2 peças ao closet para receber sugestões.");
    }
    const { data: pastOutfits } = await supabase.from("outfits").select("garment_ids");
    const keyOf = (ids: string[]) => [...ids].sort().join(",");
    const seen = new Set((pastOutfits ?? []).map((o) => keyOf(o.garment_ids ?? [])));
    const pastText = (pastOutfits ?? [])
      .slice(0, 40)
      .map((o) => `- ${(o.garment_ids ?? []).join(", ")}`)
      .join("\n");
    const inventory = garments
      .map(
        (g) =>
          `- id:${g.id} | ${g.name} | categoria:${g.category} | cor:${g.color ?? "-"} | tecido:${g.fabric ?? "-"} | estação:${g.season ?? "-"} | ocasiões:${(g.occasions ?? []).join(", ")}`,
      )
      .join("\n");
    const { getForecast } = await import("./weather.server");
    const { forecast, advice, warning } = await getForecast(data.city, data.date);
    const note = forecast ? { weather_note: { type: "string" } } : {};
    const shoe = shoeField(garments);
    await context.cota.verificar();
    const styles = pickStyles(3);
    const inspiration = await searchInspiration(
      inspirationPrompt("3 looks do dia a dia em ocasiões diferentes", styles, forecast, garments),
    );
    const result = await generateStructured<{
      looks: {
        weather_note?: string;
        occasion: string;
        title: string;
        description: string;
        styling_tips: string;
        garment_ids: string[];
        shoe_id?: string;
      }[];
    }>({
      schemaName: "outfit_suggestions",
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["looks"],
        properties: {
          looks: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                ...Object.keys(note),
                "occasion",
                "title",
                "description",
                "styling_tips",
                "garment_ids",
                ...Object.keys(shoe),
              ],
              properties: {
                ...note,
                occasion: { type: "string" },
                title: { type: "string" },
                description: { type: "string" },
                styling_tips: { type: "string" },
                garment_ids: { type: "array", items: { type: "string" } },
                ...shoe,
              },
            },
          },
        },
      },
      input: [
        {
          role: "system",
          content: [
            {
              type: "input_text",
              text: "Você é um stylist pessoal. Sugira 3 looks variados (ocasiões diferentes, ex.: trabalho, faculdade, casual, noite) usando SOMENTE as peças listadas e seguindo as regras de montagem. Cada look segue uma das direções de estilo (uma diferente para cada look); use as inspirações da web como ponto de partida, adaptando às peças que existem. Em garment_ids use exatamente os ids listados. Em occasion, um rótulo curto. Português do Brasil, tom editorial. Se houver previsão do tempo, siga as regras de clima ao escolher as peças e explique em weather_note, em uma frase, por que o look funciona nesse clima. Se o pedido citar outro clima, siga o pedido.",
            },
          ],
        },
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Regras de montagem: ${LOOK_RULES}\n\nDireções de estilo (uma por look):\n${styles.map((st) => `- ${st}`).join("\n")}${inspiration ? `\n\nInspirações encontradas na web:\n${inspiration}` : ""}\n\n${forecast ? `Previsão do tempo: ${forecast}\nRegras de clima: ${advice}\n\n` : ""}Peças disponíveis:\n${inventory}${pastText ? `\n\nCombinações já usadas (NÃO repita nenhuma destas, crie combinações diferentes):\n${pastText}` : ""}`,
            },
          ],
        },
      ],
    });
    await context.cota.registrar();
    const rows = (result.looks ?? [])
      .slice(0, 3)
      .map((l) => ({
        user_id: userId,
        title: l.title.slice(0, 120),
        request: `Sugestão: ${l.occasion}`.slice(0, 400),
        description: appendForecast(withNote(l), forecast),
        styling_tips: l.styling_tips,
        garment_ids: withFootwear(l, garments),
      }))
      .filter((r) => {
        if (r.garment_ids.length < 2) return false;
        const k = keyOf(r.garment_ids);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    if (rows.length === 0)
      throw new Error("Não há novas combinações para sugerir. Adicione mais peças ao closet.");
    const { error: insertError } = await supabase.from("outfits").insert(rows);
    if (insertError) throw dbError(insertError);
    return { count: rows.length, warning };
  });
