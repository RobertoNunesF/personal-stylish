// Cole no console do navegador, em https://personal-stylish.lovable.app, já logado.
// Só lê. Baixa peças, looks e fotos em um arquivo; a sessão não vai para o arquivo.
(async () => {
  const URL_BASE = "https://qspqrzxaptvjqmyngiko.supabase.co";
  const KEY = "sb_publishable_ghZOcAHuqRcOGczv5QYeZg_ARn8P-Bd"; // chave pública
  const ref = new URL(URL_BASE).hostname.split(".")[0];
  const raw = localStorage.getItem(`sb-${ref}-auth-token`);
  if (!raw) return console.error("BACKUP: sessão não encontrada. Entre no app e rode de novo.");
  const session = JSON.parse(raw);
  if (session.expires_at * 1000 < Date.now() + 60000)
    return console.error("BACKUP: sessão vencida. Recarregue a página e rode de novo.");
  const headers = { apikey: KEY, Authorization: `Bearer ${session.access_token}` };

  const table = async (name) => {
    const rows = [];
    for (;;) {
      const r = await fetch(`${URL_BASE}/rest/v1/${name}?select=*&order=id&limit=500&offset=${rows.length}`, { headers });
      if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
      const page = await r.json();
      if (!page.length) return rows;
      rows.push(...page);
    }
  };
  const toBase64 = (blob) =>
    new Promise((ok, fail) => {
      const f = new FileReader();
      f.onload = () => ok(String(f.result).split(",")[1] ?? "");
      f.onerror = () => fail(f.error);
      f.readAsDataURL(blob);
    });

  try {
    const garments = await table("garments");
    const outfits = await table("outfits");
    console.log(`BACKUP: ${garments.length} peças e ${outfits.length} looks. Baixando fotos...`);
    const lines = [];
    const add = (o) => lines.push(JSON.stringify(o) + "\n");
    add({ type: "meta", garments: garments.length, outfits: outfits.length });
    garments.forEach((row) => add({ type: "garment", row }));
    outfits.forEach((row) => add({ type: "outfit", row }));
    const failed = [];
    for (const g of garments) {
      try {
        const path = g.image_path.split("/").map(encodeURIComponent).join("/");
        const r = await fetch(`${URL_BASE}/storage/v1/object/authenticated/garments/${path}`, { headers });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const blob = await r.blob();
        add({ type: "photo", path: g.image_path, mime: blob.type, size: blob.size, data: await toBase64(blob) });
      } catch (e) {
        failed.push(`${g.name}: ${e.message}`);
      }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(lines, { type: "application/x-ndjson" }));
    a.download = "backup-personal-stylish.ndjson";
    a.click();
    if (failed.length) console.error(`BACKUP INCOMPLETO: ${failed.length} foto(s) falharam`, failed);
    else console.log(`BACKUP COMPLETO: ${garments.length} peças, ${outfits.length} looks, todas as fotos.`);
  } catch (e) {
    console.error("BACKUP falhou:", e.message);
  }
})();
