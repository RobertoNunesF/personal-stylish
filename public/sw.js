/*
 * Service worker da Arara.
 * - Guarda só arquivos públicos do app: /assets/* (nomes com hash, nunca mudam), ícones e fontes.
 * - Páginas, server functions, Supabase e fotos das roupas sempre vêm da rede: nada privado
 *   fica em cache no aparelho.
 * - Sem internet, a navegação mostra uma página simples de "sem conexão".
 * Para forçar a limpeza dos caches antigos, aumente VERSAO.
 */
const VERSAO = "v1";
const ESTATICOS = `arara-estaticos-${VERSAO}`;
const FONTES = `arara-fontes-${VERSAO}`;
const LIMITE_ESTATICOS = 120;
const PRE_CACHE = ["/icon-192.png", "/icon-512.png", "/icon.svg", "/manifest.webmanifest"];

const OFFLINE = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f9f6f0">
<title>Sem conexão — Arara</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Work+Sans:wght@300;400;500;600&display=swap"><style>
body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f9f6f0;color:#281c17;
font-family:"Work Sans",system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}
h1{font-family:"Instrument Serif",Georgia,serif;font-weight:400;font-size:2.2rem;margin:20px 0 8px}
p{color:#7a6e66;max-width:22rem;line-height:1.5;margin:0 auto 24px}
button{background:#281c17;color:#f9f6f0;border:0;border-radius:12px;padding:12px 22px;font:inherit;cursor:pointer}
</style></head><body><main>
<svg width="72" height="72" viewBox="0 0 512 512" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M256 226 V204 C256 160 306 156 306 194" stroke="#ca9877" stroke-width="22"/>
<path d="M256 226 L112 330 C100 340 104 350 120 350 H392 C408 350 412 340 400 330 Z" stroke="#281c17" stroke-width="22"/></g></svg>
<h1>Sem conexão</h1><p>A Arara precisa de internet para mostrar seu closet. Confira a conexão e tente de novo.</p>
<button onclick="location.reload()">Tentar de novo</button></main></body></html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(ESTATICOS).then((c) => c.addAll(PRE_CACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const nomes = await caches.keys();
      await Promise.all(
        nomes
          .filter((n) => n.startsWith("arara-") && n !== ESTATICOS && n !== FONTES)
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

async function aparar(nome, limite) {
  const cache = await caches.open(nome);
  const chaves = await cache.keys();
  for (const chave of chaves.slice(0, Math.max(0, chaves.length - limite)))
    await cache.delete(chave);
}

async function cacheFirst(request, nome) {
  const cache = await caches.open(nome);
  const salvo = await cache.match(request);
  if (salvo) return salvo;
  const resposta = await fetch(request);
  if (resposta.ok) {
    await cache.put(request, resposta.clone());
    if (nome === ESTATICOS) aparar(ESTATICOS, LIMITE_ESTATICOS);
  }
  return resposta;
}

async function staleWhileRevalidate(request, nome) {
  const cache = await caches.open(nome);
  const salvo = await cache.match(request);
  const rede = fetch(request)
    .then((r) => {
      if (r.ok || r.type === "opaque") cache.put(request, r.clone());
      return r;
    })
    .catch(() => salvo);
  return salvo || rede;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Navegação: sempre da rede; sem internet, a página de "sem conexão".
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(
        () => new Response(OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } }),
      ),
    );
    return;
  }

  // Fontes do Google: servem do cache e atualizam por trás.
  if (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com") {
    event.respondWith(staleWhileRevalidate(request, FONTES));
    return;
  }

  if (url.origin !== self.location.origin) return; // Supabase, Gemini etc.: direto na rede.

  if (
    url.pathname.startsWith("/assets/") ||
    PRE_CACHE.includes(url.pathname) ||
    /^\/(apple-touch-icon|favicon)/.test(url.pathname)
  ) {
    event.respondWith(cacheFirst(request, ESTATICOS));
  }
});
