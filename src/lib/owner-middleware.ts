import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Só deixa passar os e-mails de ALLOWED_EMAILS (separados por vírgula). Sem a variável, bloqueia todos. */
export const requireOwner = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const allowed = (process.env["ALLOWED_EMAILS"] ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const email = String(context.claims["email"] ?? "").toLowerCase();
    if (!email || !allowed.includes(email)) {
      console.warn(`[acesso negado] conta fora da lista: ${context.userId}`);
      throw new Error("Esta conta não tem acesso a este app.");
    }
    return next();
  });
