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

type Mode = "entrar" | "criar";

/** Mensagens do Supabase em português, sem expor detalhes internos. */
function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/não foi convidado/i.test(message))
    return "Este e-mail ainda não foi convidado. Peça o convite para quem te passou o link.";
  if (/invalid login credentials/i.test(message)) return "E-mail ou senha incorretos.";
  if (/already registered|already been registered/i.test(message))
    return "Esse e-mail já tem conta. Entre com a sua senha.";
  if (/email not confirmed/i.test(message)) return "Confirme seu e-mail antes de entrar.";
  if (/password/i.test(message) && /(least|short|weak|characters)/i.test(message))
    return "Use uma senha com pelo menos 8 caracteres, misturando letras e números.";
  if (/provider is not enabled|unsupported provider/i.test(message))
    return "O login com Google ainda não está disponível.";
  if (/rate limit|too many/i.test(message))
    return "Muitas tentativas. Espere um pouco e tente de novo.";
  return "Não foi possível entrar. Tente de novo.";
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z"
      />
      <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
      <path
        fill="#EA4335"
        d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.8 3.6-4.9 6.7-4.9Z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-current">
      <path d="M16.4 12.6c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9-1.7 0-3.3 1-4.2 2.5-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.3.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.8-1-2.8-4.1ZM14 5.2c.7-.8 1.2-2 1-3.2-1 .1-2.2.7-2.9 1.5-.6.7-1.2 1.9-1 3 1.1.1 2.2-.5 2.9-1.3Z" />
    </svg>
  );
}

function AuthPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);

  useEffect(() => {
    if (!loading && session) navigate({ to: "/closet", replace: true });
  }, [loading, session, navigate]);

  // O botão "Criar meu closet" da página inicial abre direto na criação de conta.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("modo") === "criar") setMode("criar");
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy("email");
    try {
      if (mode === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/closet` },
      });
      if (error) throw error;
      // Com a confirmação por e-mail ligada, a sessão só vem depois do clique no e-mail.
      if (!data.session) toast.success("Conta criada! Confirme pelo link que enviamos por e-mail.");
    } catch (error) {
      toast.error(friendlyError(error));
    } finally {
      setBusy(null);
    }
  }

  async function google() {
    setBusy("google");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/closet`,
        queryParams: { prompt: "select_account" },
      },
    });
    // Sem erro, o navegador já está indo para o Google.
    if (error) {
      toast.error(friendlyError(error));
      setBusy(null);
    }
  }

  const creating = mode === "criar";

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-16">
      <Link to="/" className="font-display text-3xl">
        Atelier
      </Link>
      <p className="eyebrow mt-3">closet inteligente</p>

      <div className="mt-10 w-full max-w-sm rounded-sm border border-border bg-card p-7">
        <div className="mb-6 grid grid-cols-2 border-b border-border" role="tablist">
          {(
            [
              ["entrar", "Entrar"],
              ["criar", "Criar conta"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => setMode(value)}
              className={`-mb-px border-b-2 pb-2 text-sm transition-colors ${mode === value ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {creating
            ? "Por enquanto, o Atelier é só para convidados. Use o e-mail em que você recebeu o convite."
            : "Suas peças ficam salvas e privadas na sua conta."}
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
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
              autoComplete={creating ? "new-password" : "current-password"}
              required
              minLength={creating ? 8 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={creating ? "mínimo 8 caracteres" : "sua senha"}
            />
          </div>
          <Button type="submit" disabled={busy !== null} className="w-full">
            {busy === "email" ? "Aguarde..." : creating ? "Criar conta" : "Entrar"}
          </Button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-border" />
          <span className="eyebrow">ou</span>
          <span className="h-px flex-1 bg-border" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Button type="button" variant="outline" onClick={google} disabled={busy !== null}>
            <GoogleIcon />
            {busy === "google" ? "Abrindo..." : "Google"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled
            aria-label="Entrar com Apple, em breve"
            title="Em breve"
            className="relative"
          >
            <AppleIcon />
            Apple
            <span className="absolute -right-2 -top-2.5 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-accent-foreground">
              Em breve
            </span>
          </Button>
        </div>

        {creating ? (
          <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
            As fotos que você enviar são analisadas pela IA do Google (Gemini), que pode usá-las
            para melhorar os produtos dele. Envie só fotos de roupas, sem pessoas.
          </p>
        ) : null}
      </div>
    </div>
  );
}
