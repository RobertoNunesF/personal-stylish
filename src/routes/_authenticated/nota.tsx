import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { rateOutfit } from "@/lib/closet.functions";
import { toSupportedImage } from "./closet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Camera, Loader2 } from "lucide-react";
import { TONE_BG, TONE_TEXT, scoreTone } from "@/lib/arara-colors";

export const Route = createFileRoute("/_authenticated/nota")({
  head: () => ({
    meta: [
      { title: "Arara · Nota do outfit" },
      { name: "description", content: "Envie a foto de um look e receba uma nota de 1 a 10 com dicas para melhorar." },
      { property: "og:title", content: "Arara · Nota do outfit" },
      { property: "og:description", content: "Envie a foto de um look e receba uma nota de 1 a 10 com dicas para melhorar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotaPage,
});

function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Não conseguimos ler a foto."));
    r.readAsDataURL(file);
  });
}

function NotaPage() {
  const rate = useServerFn(rateOutfit);
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [context, setContext] = useState("");

  const mutation = useMutation({
    mutationFn: (imageDataUrl: string) =>
      rate({ data: { imageDataUrl, context: context.trim() || undefined } }),
    onError: (e: Error) => toast.error(e.message),
  });

  async function onFile(file?: File) {
    if (!file) return;
    try {
      const img = await toSupportedImage(file);
      const url = await readDataUrl(img);
      setPreview(url);
      mutation.reset();
    } catch (e) {
      toast.error((e as Error).message || "Formato de foto não suportado.");
    }
  }

  const result = mutation.data;

  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow">avaliação</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl">Nota do outfit</h1>
        <p className="mt-2 text-muted-foreground">
          Envie a foto de um look — seu ou sugerido pela IA — e receba uma nota de 1 a 10 com dicas.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden border border-dashed border-border bg-card"
          >
            {preview ? (
              <img src={preview} alt="Outfit enviado" className="h-full w-full object-cover" />
            ) : (
              <span className="flex flex-col items-center gap-2 text-muted-foreground">
                <Camera className="h-6 w-6" />
                Tocar para enviar foto
              </span>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/*,.heic,.heif"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Textarea
            value={context}
            onChange={(e) => setContext(e.target.value)}
            placeholder="Opcional: para qual ocasião? Ex.: entrevista de estágio"
            maxLength={300}
          />
          <Button
            variant="outline"
            className="w-full"
            disabled={!preview || mutation.isPending}
            onClick={() => preview && mutation.mutate(preview)}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Avaliando...
              </>
            ) : (
              "Dar nota"
            )}
          </Button>
        </div>

        {result && (
          <div className="space-y-6 border border-border bg-card p-6">
            <div>
              <div className="flex items-baseline gap-2">
                <span
                  className={`font-display text-7xl leading-none ${TONE_TEXT[scoreTone(result.score)]}`}
                >
                  {result.score}
                </span>
                <span className="text-muted-foreground">/ 10</span>
              </div>
              {/* Medidor de 10 partes: vermelho até 4, dourado até 7, azul até 10. */}
              <div
                className="mt-4 grid grid-cols-10 gap-1"
                role="meter"
                aria-valuemin={1}
                aria-valuemax={10}
                aria-valuenow={result.score}
                aria-label={`Nota ${result.score} de 10`}
              >
                {Array.from({ length: 10 }, (_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full ${
                      i < Math.round(result.score) ? TONE_BG[scoreTone(i + 1)] : "bg-border"
                    }`}
                  />
                ))}
              </div>
            </div>
            <p className="font-display text-xl">{result.verdict}</p>
            {result.strengths.length > 0 && (
              <div>
                <p className="eyebrow mb-2">pontos fortes</p>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {result.strengths.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
            )}
            <div>
              <p className="eyebrow mb-2">como melhorar</p>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {result.improvements.map((s) => <li key={s}>{s}</li>)}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
