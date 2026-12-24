import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createOutfit, suggestOutfits } from "@/lib/closet.functions";
import { useGarments } from "./closet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DEFAULT_CITY, MAX_FORECAST_DAYS, splitForecast } from "@/lib/weather";
import { CloudSun, Loader2, Sparkles } from "lucide-react";
import { TONE_BG, occasionTone } from "@/lib/arara-colors";

export const Route = createFileRoute("/_authenticated/looks")({
  head: () => ({
    meta: [
      { title: "Looks montados por IA — Arara" },
      {
        name: "description",
        content:
          "Peça um look para trabalho, estágio ou faculdade e receba combinações com as peças do seu closet.",
      },
      { property: "og:title", content: "Looks montados por IA — Arara" },
      {
        property: "og:description",
        content:
          "Peça um look para trabalho, estágio ou faculdade e receba combinações com as peças do seu closet.",
      },
    ],
  }),
  component: LooksPage,
});

type Outfit = {
  id: string;
  title: string;
  request: string;
  description: string | null;
  styling_tips: string | null;
  garment_ids: string[];
  created_at: string;
};

const SUGGESTIONS = [
  "Look para o estágio",
  "Look para o trabalho",
  "Look para estudar na faculdade",
  "Look para um jantar",
];

const CITY_KEY = "atelier:cidade";

/** Data local (AAAA-MM-DD) daqui a `days` dias. */
function dateIn(days: number) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
}

function LooksPage() {
  const [day, setDay] = useState<"hoje" | "amanha" | "outra">("hoje");
  const [otherDate, setOtherDate] = useState(() => dateIn(2));
  const [city, setCity] = useState(() => localStorage.getItem(CITY_KEY) || DEFAULT_CITY);
  // Calculado na hora do pedido: a página pode ficar aberta de um dia para o outro.
  const weather = () => ({
    city: city.trim().length >= 2 ? city.trim() : DEFAULT_CITY,
    date: day === "outra" && otherDate ? otherDate : dateIn(day === "amanha" ? 1 : 0),
  });
  const qc = useQueryClient();
  const generate = useServerFn(createOutfit);
  const { data: garments = [] } = useGarments();
  const [request, setRequest] = useState("");
  const [preferences, setPreferences] = useState("");
  const [tab, setTab] = useState<"pedidos" | "sugeridos">("pedidos");

  const { data: outfits = [], isLoading } = useQuery({
    queryKey: ["outfits"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("outfits")
        .select("id, title, request, description, styling_tips, garment_ids, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Outfit[];
    },
  });

  const mutation = useMutation({
    mutationFn: (input: { request: string; preferences?: string }) =>
      generate({ data: { ...input, ...weather() } }),
    onSuccess: (r) => {
      setRequest("");
      setPreferences("");
      qc.invalidateQueries({ queryKey: ["outfits"] });
      toast.success("Look montado!");
      if (r.warning) toast.warning(r.warning);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const suggestFn = useServerFn(suggestOutfits);
  const suggest = useMutation({
    mutationFn: () => suggestFn({ data: weather() }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["outfits"] });
      setTab("sugeridos");
      toast.success(`${r.count} looks sugeridos!`);
      if (r.warning) toast.warning(r.warning);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const isSuggested = (o: Outfit) => o.request.startsWith("Sugestão:");
  const shown = outfits.filter((o) => (tab === "sugeridos" ? isSuggested(o) : !isSuggested(o)));
  const byId = new Map(garments.map((g) => [g.id, g]));

  return (
    <div>
      <p className="eyebrow">stylist pessoal</p>
      <h1 className="mt-2 text-4xl sm:text-5xl">Monte um look</h1>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Diga a ocasião e a IA combina apenas as peças que estão no seu closet.
      </p>

      <div className="mt-6 rounded-sm border border-border bg-card p-5">
        <p className="eyebrow flex items-center gap-2">
          <CloudSun className="h-4 w-4" /> para quando e onde?
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(
            [
              ["hoje", "Hoje"],
              ["amanha", "Amanhã"],
              ["outra", "Outra data"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={day === k}
              onClick={() => setDay(k)}
              className={`rounded-full border px-3 py-1 text-xs transition-colors ${day === k ? "border-foreground text-foreground" : "border-border text-muted-foreground hover:border-accent hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
          {day === "outra" ? (
            <Input
              type="date"
              aria-label="Data do look"
              className="w-auto"
              min={dateIn(0)}
              max={dateIn(MAX_FORECAST_DAYS - 1)}
              value={otherDate}
              onChange={(e) => setOtherDate(e.target.value)}
            />
          ) : null}
          <Input
            aria-label="Cidade"
            className="w-full sm:ml-auto sm:w-56"
            maxLength={80}
            value={city}
            placeholder={DEFAULT_CITY}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              setCity(e.target.value);
              localStorage.setItem(CITY_KEY, e.target.value);
            }}
          />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          A IA considera a previsão desse dia. Dados:{" "}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="underline">
            Open-Meteo
          </a>
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3 rounded-sm border border-border bg-secondary/40 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow">sem ideia?</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Receba 3 looks sugeridos a partir do seu closet, com calçados incluídos.
          </p>
        </div>
        <Button variant="outline" disabled={suggest.isPending} onClick={() => suggest.mutate()}>
          {suggest.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sugerindo
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-4 w-4" /> Sugerir looks
            </>
          )}
        </Button>
      </div>

      <div className="mt-6 rounded-sm border border-border bg-card p-5">
        <Textarea
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          rows={3}
          placeholder="Ex.: um look confortável para o estágio numa terça-feira quente"
          className="resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
        />
        <div className="hairline mt-4 pt-4">
          <label className="eyebrow" htmlFor="preferences">
            quer usar alguma peça específica? (opcional)
          </label>
          <Textarea
            id="preferences"
            value={preferences}
            onChange={(e) => setPreferences(e.target.value)}
            rows={2}
            placeholder="Ex.: quero usar o moletom cinza e a calça de linho"
            className="mt-2 resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0"
          />
        </div>
        {/* Celular: sugestões em cima e "Criar look" largo embaixo; a partir de sm, lado a lado. */}
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2 sm:flex-1">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setRequest(s)}
                className="min-h-9 rounded-full border border-border px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:border-accent hover:text-foreground sm:min-h-0 sm:px-3 sm:py-1 sm:text-xs"
              >
                {s}
              </button>
            ))}
          </div>
          <Button
            variant="outline"
            className="h-11 w-full shrink-0 rounded-xl sm:h-9 sm:w-auto sm:rounded-md"
            disabled={mutation.isPending || request.trim().length < 3}
            onClick={() => {
              const prefs = preferences.trim();
              mutation.mutate(
                prefs
                  ? { request: request.trim(), preferences: prefs }
                  : { request: request.trim() },
              );
            }}
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Montando
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" /> Criar look
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="mt-10 flex gap-6 border-b border-border" role="tablist">
        {(
          [
            ["pedidos", "Looks pedidos"],
            ["sugeridos", "Looks sugeridos"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`-mb-px border-b-2 pb-2 text-sm transition-colors ${tab === k ? "border-foreground text-foreground" : "border-transparent text-muted-foreground"}`}
          >
            {label} (
            {outfits.filter((o) => (k === "sugeridos" ? isSuggested(o) : !isSuggested(o))).length})
          </button>
        ))}
      </div>
      <div className="mt-8 space-y-12">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando looks...</p>
        ) : shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {tab === "sugeridos"
              ? 'Nenhuma sugestão ainda. Toque em "Sugerir looks".'
              : "Nenhum look ainda. Faça seu primeiro pedido acima."}
          </p>
        ) : (
          shown.map((o) => {
            const { text, forecast } = splitForecast(o.description);
            return (
              <article key={o.id}>
                <p className="eyebrow flex items-center gap-2">
                  {isSuggested(o) ? (
                    <span
                      aria-hidden
                      className={`size-2 rounded-full ${TONE_BG[occasionTone(o.request.replace(/^Sugestão:\s*/, ""))]}`}
                    />
                  ) : null}
                  {o.request}
                </p>
                <h2 className="mt-1 text-3xl">{o.title}</h2>
                <div className="mt-5 grid gap-6 md:grid-cols-[1.1fr_1fr]">
                  <div className="grid grid-cols-3 gap-3">
                    {o.garment_ids.map((id) => {
                      const g = byId.get(id);
                      if (!g) return null;
                      return (
                        <figure key={id}>
                          <div className="aspect-3/4 overflow-hidden bg-secondary">
                            {g.url ? (
                              <img
                                src={g.url}
                                alt={g.name}
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <figcaption className="mt-2 text-xs text-muted-foreground">
                            {g.name}
                          </figcaption>
                        </figure>
                      );
                    })}
                  </div>
                  <div className="space-y-4">
                    {text ? <p className="text-sm leading-relaxed">{text}</p> : null}
                    {forecast ? (
                      <div className="hairline pt-4">
                        <p className="eyebrow">previsão considerada</p>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {forecast}
                        </p>
                      </div>
                    ) : null}
                    {o.styling_tips ? (
                      <div className="hairline pt-4">
                        <p className="eyebrow">como usar</p>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                          {o.styling_tips}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
