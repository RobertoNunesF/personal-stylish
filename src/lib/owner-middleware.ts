import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Provisório: o dono vai definir o limite com base no que a Karol vai passar.
export const LIMITE_DIARIO_CONVIDADO = 30;

function hojeEmBrasilia() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
}

/**
 * Libera quem está em ALLOWED_EMAILS (dono, sem limite) ou na tabela de convites
 * (convidado, com limite diário de IA). Qualquer outra conta é recusada.
 */
export const requireAccess = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { supabase, userId } = context;
    const donos = (process.env["ALLOWED_EMAILS"] ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    const email = String(context.claims["email"] ?? "").toLowerCase();
    const dono = Boolean(email) && donos.includes(email);

    if (!dono) {
      // A política do banco só deixa cada pessoa ver o próprio convite.
      const { data, error } = await supabase.from("convites").select("email").maybeSingle();
      if (error) {
        console.error(`[acesso] erro ao consultar convite: ${error.message}`);
        throw new Error("Não foi possível confirmar seu acesso. Tente de novo.");
      }
      if (!data) {
        console.warn(`[acesso negado] conta sem convite: ${userId}`);
        throw new Error("Esta conta não tem acesso a este app.");
      }
    }

    const cota = {
      /** Recusa antes de chamar a IA quando o convidado já usou o limite de hoje. */
      async verificar() {
        if (dono) return;
        const { data, error } = await supabase
          .from("uso_ia")
          .select("usos")
          .eq("dia", hojeEmBrasilia())
          .maybeSingle();
        if (error) {
          console.error(`[cota] erro ao ler: ${error.message}`);
          throw new Error("Não foi possível confirmar seu limite de hoje. Tente de novo.");
        }
        if ((data?.usos ?? 0) >= LIMITE_DIARIO_CONVIDADO) {
          throw new Error(
            `Você usou os ${LIMITE_DIARIO_CONVIDADO} usos de IA de hoje. Amanhã tem mais.`,
          );
        }
      },
      /** Conta um uso depois que a IA respondeu. Falha aqui não perde o resultado. */
      async registrar() {
        if (dono) return;
        const { error } = await supabase.rpc("registrar_uso_ia");
        if (error) console.error(`[cota] erro ao registrar: ${error.message}`);
      },
    };
    return next({ context: { cota, dono } });
  });
