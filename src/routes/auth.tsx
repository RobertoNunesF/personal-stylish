import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailBusy, setEmailBusy] = useState(false);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/closet", replace: true });
  }, [loading, session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setEmailBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível entrar.");
    } finally {
      setEmailBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-16">
      <Link to="/" className="font-display text-3xl">
        Atelier
      </Link>
      <p className="eyebrow mt-3">closet inteligente</p>

      <div className="mt-10 w-full max-w-sm rounded-sm border border-border bg-card p-7">
        <h1 className="text-2xl">Entrar</h1>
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
          <Button type="submit" disabled={emailBusy} className="w-full">
            {emailBusy ? "Aguarde..." : "Entrar"}
          </Button>
        </form>
      </div>
    </div>
  );
}
