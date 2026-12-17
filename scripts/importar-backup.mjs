// Uso: node scripts/importar-backup.mjs <backup.ndjson>
// Lê SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY do .env.local (ou do ENV_FILE). Pode rodar de novo: não duplica.
import { createReadStream, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const file = process.argv[2];
if (!file) throw new Error("Informe o arquivo de backup.");
// ENV_FILE=.env.teste.local importa no banco de teste.
const env = parseEnv(readFileSync(new URL(`../${process.env.ENV_FILE ?? ".env.local"}`, import.meta.url), "utf8"));
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = env;
if (!url || !key) throw new Error("Faltam SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY no .env.local.");

const garments = [], outfits = [], photos = [];
for await (const line of createInterface({ input: createReadStream(file) })) {
  if (!line) continue;
  const d = JSON.parse(line);
  if (d.type === "garment") garments.push(d.row);
  else if (d.type === "outfit") outfits.push(d.row);
  else if (d.type === "photo") photos.push(d);
}
console.log(`Backup: ${garments.length} peças, ${outfits.length} looks, ${photos.length} fotos`);
console.log(`Destino: ${url}`);

let muted = false;
const output = new Writable({ write(c, _e, cb) { if (!muted) process.stdout.write(c); cb(); } });
const rl = createInterface({ input: process.stdin, output, terminal: true });
const ask = (q, hide) => new Promise((ok) => {
  rl.question(q, (a) => { if (hide) process.stdout.write("\n"); muted = false; ok(a); });
  muted = Boolean(hide);
});
const email = (await ask("E-mail do app: ")).trim();
const password = await ask("Senha do app (não aparece): ", true);
rl.close();

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const check = (error, what) => { if (error) throw new Error(`${what}: ${error.message}`); };
const { data: login, error: loginError } = await db.auth.signInWithPassword({ email, password });
check(loginError, "Login");
const uid = login.user.id;
const newPath = (old) => `${uid}/${old.split("/").slice(1).join("/")}`;

let done = 0;
for (const p of photos) {
  const { error } = await db.storage.from("garments")
    .upload(newPath(p.path), Buffer.from(p.data, "base64"), { contentType: p.mime });
  if (error && !/already exists/i.test(error.message)) check(error, `Foto ${p.path}`);
  process.stdout.write(`\rFotos: ${++done}/${photos.length}`);
}
process.stdout.write("\n");

const g = garments.map((r) => ({ ...r, user_id: uid, image_path: newPath(r.image_path) }));
const o = outfits.map((r) => ({ ...r, user_id: uid }));
check((await db.from("garments").upsert(g, { ignoreDuplicates: true })).error, "Peças");
check((await db.from("outfits").upsert(o, { ignoreDuplicates: true })).error, "Looks");

for (const [table, want] of [["garments", g.length], ["outfits", o.length]]) {
  const { count, error } = await db.from(table).select("id", { count: "exact", head: true });
  check(error, table);
  console.log(`${table}: ${count} no banco novo (backup: ${want})`);
}
await db.auth.signOut({ scope: "local" });
console.log("IMPORTAÇÃO CONCLUÍDA");
