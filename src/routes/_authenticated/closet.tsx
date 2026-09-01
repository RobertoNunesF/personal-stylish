import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { analyzeGarment, deleteGarment } from "@/lib/closet.functions";
import { Button } from "@/components/ui/button";
import { Trash2, Plus, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/closet")({
  head: () => ({
    meta: [
      { title: "Meu closet — Atelier" },
      {
        name: "description",
        content: "Envie fotos das suas roupas e deixe a IA catalogar cada peça do seu closet.",
      },
      { property: "og:title", content: "Meu closet — Atelier" },
      {
        property: "og:description",
        content: "Envie fotos das suas roupas e deixe a IA catalogar cada peça do seu closet.",
      },
    ],
  }),
  component: ClosetPage,
});

type Garment = {
  id: string;
  name: string;
  category: string;
  color: string | null;
  season: string | null;
  occasions: string[];
  image_path: string;
};

export function useGarments() {
  return useQuery({
    queryKey: ["garments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("garments")
        .select("id, name, category, color, season, occasions, image_path")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as Garment[];
      if (rows.length === 0) return [] as (Garment & { url: string })[];
      const signed = await supabase.storage
        .from("garments")
        .createSignedUrls(
          rows.map((r) => r.image_path),
          60 * 60,
        );
      return rows.map((r, i) => ({ ...r, url: signed.data?.[i]?.signedUrl ?? "" }));
    },
  });
}

function ClosetPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: garments = [], isLoading } = useGarments();
  const analyze = useServerFn(analyzeGarment);
  const remove = useServerFn(deleteGarment);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);

  const removeMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["garments"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  async function onFiles(files: FileList | null) {
    if (!files || !user) return;
    const list = Array.from(files).slice(0, 6);
    setUploading(list.length);
    for (const file of list) {
      try {
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("garments").upload(path, file, {
          contentType: file.type || "image/jpeg",
        });
        if (error) throw error;
        await analyze({ data: { imagePath: path, mimeType: file.type || "image/jpeg" } });
        await qc.invalidateQueries({ queryKey: ["garments"] });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao enviar a foto.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div>
      <p className="eyebrow">guarda-roupa</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl sm:text-5xl">Meu closet</h1>
        <Button onClick={() => inputRef.current?.click()} disabled={uploading > 0}>
          {uploading > 0 ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Analisando {uploading}
            </>
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" /> Adicionar peças
            </>
          )}
        </Button>
      </div>
      <p className="mt-3 max-w-xl text-sm text-muted-foreground">
        Fotografe cada peça separadamente, em fundo neutro. A IA identifica cor, tecido, estampa e
        ocasiões automaticamente.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />

      <div className="hairline mt-8 pt-8">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando peças...</p>
        ) : garments.length === 0 ? (
          <div className="rounded-sm border border-dashed border-border p-12 text-center">
            <h2 className="text-2xl">Seu closet está vazio</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              Envie as primeiras fotos para começar a receber combinações.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
            {garments.map((g) => (
              <figure key={g.id} className="group">
                <div className="relative aspect-3/4 overflow-hidden bg-secondary">
                  {g.url ? (
                    <img
                      src={g.url}
                      alt={g.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : null}
                  <button
                    onClick={() => removeMutation.mutate(g.id)}
                    aria-label={`Remover ${g.name}`}
                    className="absolute right-2 top-2 rounded-sm bg-background/85 p-2 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <figcaption className="mt-3">
                  <p className="font-display text-lg leading-tight">{g.name}</p>
                  <p className="eyebrow mt-1">
                    {[g.category, g.color].filter(Boolean).join(" · ")}
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
