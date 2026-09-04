import { createFileRoute, useNavigate, useRouter, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar no Atelier — closet inteligente" },
      {
        name: "description",
        content: "Acesse seu closet digital e monte looks com as roupas que você já tem.",
      },
      { property: "og:title", content: "Entrar no Atelier" },
      {
        property: "og:description",
        content: "Acesse seu closet digital e monte looks com as roupas que você já tem.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/closet", replace: true });
  }, [loading, session, navigate]);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setEmailBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("Conta criada! Você já pode usar seu closet.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar.");
    } finally {
      setEmailBusy(false);
    }
  }

  async function google() {
    setGoogleBusy(true);
    try {
      const oauth = lovable.auth.signInWithOAuth("google", {
        redirect_uri: window.location.origin,
        extraParams: { prompt: "select_account" },
      });
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(
          () => reject(new Error("O login demorou mais que o esperado. Tente novamente.")),
          45000,
        );
      });
      const result = await Promise.race([oauth, timeout]);
      if (result.error) {
        throw result.error;
      }
      if (result.redirected) return;
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) throw error ?? new Error("A sessão do Google não foi concluída.");
      await router.invalidate();
      await navigate({ to: "/closet", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar com o Google.");
    } finally {
      if (mounted.current) setGoogleBusy(false);
    }
  }


  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-16">
      <Link to="/" className="font-display text-3xl">
        Atelier
      </Link>
      <p className="eyebrow mt-3">closet inteligente</p>

      <div className="mt-10 w-full max-w-sm rounded-sm border border-border bg-card p-7">
        <h1 className="text-2xl">{mode === "signin" ? "Entrar" : "Criar conta"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Suas peças ficam salvas e privadas na sua conta.
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="mínimo 6 caracteres"
            />
          </div>
          <Button type="submit" disabled={emailBusy || googleBusy} className="w-full">
            {emailBusy ? "Aguarde..." : mode === "signin" ? "Entrar" : "Criar conta"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="eyebrow">ou</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <Button variant="outline" className="w-full" onClick={google} disabled={emailBusy || googleBusy}>
          {googleBusy ? "Conectando ao Google..." : "Continuar com Google"}
        </Button>

        <button
          type="button"
          disabled={emailBusy || googleBusy}
          className="mt-6 w-full text-sm text-muted-foreground underline-offset-4 hover:underline disabled:opacity-50"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
        >
          {mode === "signin" ? "Não tenho conta ainda" : "Já tenho conta"}
        </button>
      </div>
    </div>
  );
}
