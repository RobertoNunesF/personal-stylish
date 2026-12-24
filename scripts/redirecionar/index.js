// Worker que ocupa os endereços antigos (personal-stylish e personal-stylish-teste) e manda
// cada acesso para o mesmo caminho no endereço novo da Arara. 308 mantém método e corpo.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const destino = new URL(url.pathname + url.search, env.DESTINO);
    // O service worker antigo ainda pode pedir /sw.js: um que se desregistra libera o aparelho.
    if (url.pathname === "/sw.js") {
      return new Response(
        `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", async () => {
  await self.registration.unregister();
  const clientes = await self.clients.matchAll({ type: "window" });
  for (const c of clientes) c.navigate(${JSON.stringify(env.DESTINO)});
});`,
        { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-cache" } },
      );
    }
    return Response.redirect(destino.toString(), 308);
  },
};
