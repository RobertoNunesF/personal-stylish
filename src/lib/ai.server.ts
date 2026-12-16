type ResponsesInputItem = {
  role: "user" | "system";
  content: Array<{ type: "input_text"; text: string } | { type: "input_image"; image_url: string }>;
};

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
};

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
/** Usado quando o modelo principal está sobrecarregado. */
const FALLBACK_MODEL = "gemini-3.1-flash-lite";
const TIMEOUT_MS = 30_000;
const OVERLOADED = [500, 502, 503, 504];

function toGeminiPart(part: ResponsesInputItem["content"][number]) {
  if (part.type === "input_text") return { text: part.text };
  const match = /^data:([^;]+);base64,(.+)$/s.exec(part.image_url);
  if (!match) throw new Error("Imagem inválida para a IA.");
  return { inlineData: { mimeType: match[1], data: match[2] } };
}

/** Chama o Gemini com a chave do próprio dono do app e devolve o JSON no formato pedido. */
export async function generateStructured<T>({
  input,
  schema,
}: {
  input: ResponsesInputItem[];
  schemaName: string;
  schema: Record<string, unknown>;
}): Promise<T> {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey) throw new Error("Falta configurar GEMINI_API_KEY no servidor.");
  const model = process.env["GEMINI_MODEL"] || DEFAULT_MODEL;

  const system = input
    .filter((i) => i.role === "system")
    .flatMap((i) => i.content.map(toGeminiPart));
  const contents = input
    .filter((i) => i.role === "user")
    .map((i) => ({ role: "user", parts: i.content.map(toGeminiPart) }));

  const payload = JSON.stringify({
    ...(system.length ? { systemInstruction: { parts: system } } : {}),
    contents,
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema },
  });

  const attempts = [model, FALLBACK_MODEL, model, FALLBACK_MODEL];
  let res: Response | undefined;
  for (const [i, name] of attempts.entries()) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1000));
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(name)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: payload,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    ).catch((error: unknown) => {
      console.error(`[IA] ${name} sem resposta:`, error instanceof Error ? error.message : error);
      return undefined;
    });
    if (!res) continue;
    if (res.ok) break;
    const body = await res.text().catch(() => "");
    console.error(`[IA] ${name} ${res.status}: ${body.slice(0, 500)}`);
    if (!OVERLOADED.includes(res.status)) break;
  }

  if (!res?.ok) {
    if (res?.status === 429)
      throw new Error("O limite de uso da IA foi atingido. Tente de novo mais tarde.");
    if (!res || OVERLOADED.includes(res.status))
      throw new Error("A IA está sobrecarregada. Tente de novo em alguns minutos.");
    throw new Error(`Falha na IA (${res.status}).`);
  }

  const result = (await res.json()) as GeminiResponse;
  const text = (result.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
  if (!text.trim()) throw new Error("A IA não retornou resposta. Tente novamente.");

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Não conseguimos interpretar a resposta da IA.");
  }
}
