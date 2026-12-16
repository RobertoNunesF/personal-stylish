import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { getGlobalStartContext } from "@tanstack/react-start";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  // Só existe no servidor; vem do cspMiddleware em src/start.ts.
  const start = getGlobalStartContext() as { nonce?: string } | undefined;

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    ...(start?.nonce ? { ssr: { nonce: start.nonce } } : {}),
  });

  return router;
};
