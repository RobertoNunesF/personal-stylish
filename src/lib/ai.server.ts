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
const SEARCH_TIMEOUT_MS = 20_000;
const OVERLOADED = [500, 502, 503, 504];

function toGeminiPart(part: ResponsesInputItem["content"][number]) {
  if (part.type === "input_text") return { text: part.text };
  const match = /^data:([^;]+);base64,(.+)$/s.exec(part.image_url);
  if (!match) throw new Error("Imagem inválida para a IA.");
  return { inlineData: { mimeType: match[1], data: match[2] } };
}

/** Tenta o modelo principal e o reserva (duas vezes cada) enquanto a IA estiver sobrecarregada; com retry=false, uma tentativa só. */
async function callGemini(
  payload: string,
  timeoutMs: number,
  retry = true,
): Promise<Response | undefined> {
  const apiKey = process.env["GEMINI_API_KEY"];
  if (!apiKey) throw new Error("Falta configurar GEMINI_API_KEY no servidor.");
  const model = process.env["GEMINI_MODEL"] || DEFAULT_MODEL;

  const attempts = retry ? [model, FALLBACK_MODEL, model, FALLBACK_MODEL] : [model];
  let res: Response | undefined;
  for (const [i, name] of attempts.entries()) {
    if (i > 0) await new Promise((resolve) => setTimeout(resolve, 1000));
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(name)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: payload,
        signal: AbortSignal.timeout(timeoutMs),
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
  return res;
}

async function readText(res: Response): Promise<string> {
  const result = (await res.json()) as GeminiResponse;
  return (result.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought)
    .map((p) => p.text ?? "")
    .join("");
}

/**
 * Pesquisa na web (Google) ideias de combinação para inspirar o look. Fica numa chamada
 * separada porque busca + resposta em JSON na mesma chamada às vezes corta o texto.
 * Nunca derruba o look: em qualquer falha devolve null e o look sai sem inspiração.
 * Desligue com GEMINI_SEARCH=off.
 */
export async function searchInspiration(prompt: string): Promise<string | null> {
  if (process.env["GEMINI_SEARCH"] === "off") return null;
  try {
    const res = await callGemini(
      JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
      }),
      SEARCH_TIMEOUT_MS,
      false,
    );
    if (!res?.ok) return null;
    const text = (await readText(res)).trim();
    return text ? text.slice(0, 3000) : null;
  } catch (error) {
    console.error(
      "[IA] busca de inspiração falhou:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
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

  const res = await callGemini(payload, TIMEOUT_MS);

  if (!res?.ok) {
    if (res?.status === 429)
      throw new Error("O limite de uso da IA foi atingido. Tente de novo mais tarde.");
    if (!res || OVERLOADED.includes(res.status))
      throw new Error("A IA está sobrecarregada. Tente de novo em alguns minutos.");
    throw new Error(`Falha na IA (${res.status}).`);
  }

  const text = await readText(res);
  if (!text.trim()) throw new Error("A IA não retornou resposta. Tente novamente.");

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("Não conseguimos interpretar a resposta da IA.");
  }
}
