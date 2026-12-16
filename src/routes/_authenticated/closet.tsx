import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { analyzeGarment, deleteGarment, updateGarment } from "@/lib/closet.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Trash2, Plus, Loader2, Pencil } from "lucide-react";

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
  pattern: string | null;
  fabric: string | null;
  season: string | null;
  occasions: string[];
  notes: string | null;
  image_path: string;
};

type GarmentUpdate = {
  id: string;
  name: string;
  category: string;
  color: string;
  pattern: string;
  fabric: string;
  season: string;
  occasions: string[];
  notes: string;
};

const CATEGORY_LABELS: Record<string, string> = {
  camiseta: "Camisetas",
  camisa: "Camisas",
  blusa: "Blusas",
  moletom: "Moletons",
  tricot: "Tricôs",
  jaqueta: "Jaquetas",
  blazer: "Blazers",
  vestido: "Vestidos",
  calca: "Calças",
  bermuda: "Bermudas",
  saia: "Saias",
  sapato: "Sapatos",
  tenis: "Tênis",
  sandalia: "Sandálias",
  bota: "Botas",
  chinelo: "Chinelos",
  bolsa: "Bolsas",
  acessorio: "Acessórios",
  outro: "Outros",
};

export function useGarments() {
  return useQuery({
    queryKey: ["garments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("garments")
        .select("id, name, category, color, pattern, fabric, season, occasions, notes, image_path")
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

const SUPPORTED = ["image/jpeg", "image/png", "image/gif", "image/webp"];

function isHeic(file: File) {
  return /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

/** Decodifica a foto no navegador; HEIC do iPhone passa por um conversor dedicado. */
async function decode(file: File): Promise<ImageBitmap | null> {
  if (!isHeic(file)) return await createImageBitmap(file).catch(() => null);
  const direct = await createImageBitmap(file).catch(() => null);
  if (direct) return direct;
  try {
    const { heicTo } = await import("heic-to/csp");
    const jpeg = await heicTo({ blob: file, type: "image/jpeg", quality: 0.9 });
    return await createImageBitmap(jpeg);
  } catch {
    return null;
  }
}

/** Maior lado da foto enviada, em pixels. */
const MAX_SIDE = 1024;

/** Reduz a foto e converte para JPEG no navegador (inclusive HEIC do iPhone). */
export async function toSupportedImage(file: File): Promise<File> {
  const bitmap = await decode(file);
  if (!bitmap) {
    if (SUPPORTED.includes(file.type)) return file;
    throw new Error("Não conseguimos ler essa foto. Tente enviar em JPG ou PNG.");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não conseguimos processar essa foto.");
  ctx.fillStyle = "#fff"; // PNG transparente viraria fundo preto no JPEG
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.85),
  );
  if (!blob) throw new Error("Não conseguimos converter essa foto.");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
}


async function hashFile(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}


function ClosetPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const { data: garments = [], isLoading } = useGarments();
  const analyze = useServerFn(analyzeGarment);
  const remove = useServerFn(deleteGarment);
  const update = useServerFn(updateGarment);
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [category, setCategory] = useState("all");
  const [editing, setEditing] = useState<Garment | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const categories = Array.from(new Set(garments.map((garment) => garment.category))).sort();
  const visibleGarments =
    category === "all" ? garments : garments.filter((garment) => garment.category === category);

  const removeMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["garments"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMutation = useMutation({
    mutationFn: (values: GarmentUpdate) => update({ data: values }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["garments"] });
      setEditing(null);
      toast.success("Informações da peça atualizadas.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function submitEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const form = new FormData(event.currentTarget);
    updateMutation.mutate({
      id: editing.id,
      name: String(form.get("name") ?? ""),
      category: String(form.get("category") ?? "outro"),
      color: String(form.get("color") ?? ""),
      pattern: String(form.get("pattern") ?? ""),
      fabric: String(form.get("fabric") ?? ""),
      season: String(form.get("season") ?? ""),
      occasions: String(form.get("occasions") ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      notes: String(form.get("notes") ?? ""),
    });
  }

  async function onFiles(files: FileList | null) {
    if (!files || !user) return;
    const list = Array.from(files).slice(0, 6);
    setUploading(list.length);
    const seen = new Set<string>();
    for (const original of list) {
      try {
        const file = await toSupportedImage(original);
        // Hash da foto original: continua reconhecendo as JPG/PNG já cadastradas.
        const hash = await hashFile(original);
        if (seen.has(hash)) throw new Error("Você selecionou a mesma foto mais de uma vez.");
        seen.add(hash);
        const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : file.type === "image/gif" ? "gif" : "jpg";
        const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("garments").upload(path, file, {
          contentType: file.type,
        });
        if (error) throw error;
        await analyze({
          data: { imagePath: path, mimeType: file.type, imageHash: hash },
        });

        await qc.invalidateQueries({ queryKey: ["garments"] });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Falha ao enviar a foto.");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  function hasImageFiles(event: React.DragEvent) {
    return Array.from(event.dataTransfer?.types ?? []).includes("Files");
  }

  function onDragEnter(event: React.DragEvent) {
    if (!hasImageFiles(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  }

  function onDragOver(event: React.DragEvent) {
    if (!hasImageFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  }

  function onDragLeave(event: React.DragEvent) {
    if (!hasImageFiles(event)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  }

  function onDrop(event: React.DragEvent) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const images = Array.from(event.dataTransfer?.files ?? []).filter(
      (file) => file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name),
    );
    if (images.length === 0) {
      toast.error("Solte apenas arquivos de imagem.");
      return;
    }
    const dt = new DataTransfer();
    images.forEach((file) => dt.items.add(file));
    void onFiles(dt.files);
  }

  return (
    <div
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className="relative"
    >
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-background/85 backdrop-blur-sm">
          <div className="rounded-sm border-2 border-dashed border-primary bg-background px-10 py-8 text-center">
            <p className="font-display text-2xl">Solte as fotos aqui</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Até 6 imagens por vez — a IA cataloga cada peça.
            </p>
          </div>
        </div>
      )}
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
        Fotografe cada peça separadamente, em fundo neutro — ou arraste as fotos para qualquer
        lugar desta página. A IA identifica cor, tecido, estampa e ocasiões automaticamente.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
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
          <>
            <div className="mb-7 flex gap-2 overflow-x-auto pb-2" aria-label="Filtrar peças por categoria">
              <Button size="sm" variant={category === "all" ? "default" : "outline"} onClick={() => setCategory("all")}>
                Todas <span className="ml-1 opacity-70">{garments.length}</span>
              </Button>
              {categories.map((item) => (
                <Button key={item} size="sm" variant={category === item ? "default" : "outline"} onClick={() => setCategory(item)}>
                  {CATEGORY_LABELS[item] ?? item} <span className="ml-1 opacity-70">{garments.filter((g) => g.category === item).length}</span>
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
            {visibleGarments.map((g) => (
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
                  <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                    <Button size="icon" variant="secondary" onClick={() => setEditing(g)} aria-label={`Editar ${g.name}`}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="secondary" onClick={() => removeMutation.mutate(g.id)} aria-label={`Remover ${g.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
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
          </>
        )}
      </div>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto rounded-sm sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Editar peça</DialogTitle>
            <DialogDescription>Corrija os detalhes identificados automaticamente.</DialogDescription>
          </DialogHeader>
          {editing ? (
            <form onSubmit={submitEdit} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="edit-name">Nome</Label><Input id="edit-name" name="name" defaultValue={editing.name} required /></div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label htmlFor="edit-category">Categoria</Label><Input id="edit-category" name="category" defaultValue={editing.category} required /></div>
                <div className="space-y-1.5"><Label htmlFor="edit-color">Cor</Label><Input id="edit-color" name="color" defaultValue={editing.color ?? ""} /></div>
                <div className="space-y-1.5"><Label htmlFor="edit-pattern">Estampa</Label><Input id="edit-pattern" name="pattern" defaultValue={editing.pattern ?? ""} /></div>
                <div className="space-y-1.5"><Label htmlFor="edit-fabric">Tecido</Label><Input id="edit-fabric" name="fabric" defaultValue={editing.fabric ?? ""} /></div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="edit-season">Estação</Label><Input id="edit-season" name="season" defaultValue={editing.season ?? ""} /></div>
              <div className="space-y-1.5"><Label htmlFor="edit-occasions">Ocasiões</Label><Input id="edit-occasions" name="occasions" defaultValue={editing.occasions.join(", ")} placeholder="casual, trabalho, festa" /></div>
              <div className="space-y-1.5"><Label htmlFor="edit-notes">Observações</Label><Textarea id="edit-notes" name="notes" defaultValue={editing.notes ?? ""} /></div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
                <Button type="submit" disabled={updateMutation.isPending}>{updateMutation.isPending ? "Salvando..." : "Salvar alterações"}</Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
