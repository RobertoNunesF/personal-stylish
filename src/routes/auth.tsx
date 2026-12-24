import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight, Eye, EyeOff, Info, Loader2, LockKeyhole, Mail } from "lucide-react";
import { MirrorScene, PickedStyle, RackScene } from "@/components/auth-illustrations";
import { LogoMark } from "@/components/logo";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar na Arara — vista o que você já tem" },
      {
        name: "description",
        content: "Acesse seu closet digital e monte looks com as roupas que você já tem.",
      },
      { property: "og:title", content: "Entrar na Arara" },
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

/** Campo alto e arredondado, com espaço para o ícone à esquerda. */
const FIELD =
  "h-11 rounded-xl bg-background/60 pl-10 text-sm focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30";

/** Força da senha nova: tamanho, letras com números e símbolos. */
function PasswordStrength({ password }: { password: string }) {
  const score =
    password.length < 8
      ? 0
      : 1 +
        (/[a-z]/i.test(password) && /\d/.test(password) ? 1 : 0) +
        (password.length >= 12 || /[^a-z0-9]/i.test(password) ? 1 : 0);
  const label = ["Muito curta", "Fraca", "Boa", "Forte"][score];
  const color = ["bg-arara-vermelho", "bg-arara-vermelho", "bg-arara-dourado", "bg-arara-azul"][score];
  return (
    <div className="flex items-center gap-3 pt-1" aria-live="polite">
      <div className="grid flex-1 grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`h-1 rounded-full transition-colors duration-300 ${i < Math.max(score, 1) ? color : "bg-border"}`}
          />
        ))}
      </div>
      <span className="w-20 text-right text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

function AuthPage() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [showPassword, setShowPassword] = useState(false);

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
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <Link to="/" className="flex flex-col items-center gap-2 font-display text-3xl">
        <LogoMark className="h-12 w-auto" />
        Arara
      </Link>
      <p className="eyebrow mt-3">vista o que você já tem</p>

      <div className="mt-8 grid w-full max-w-sm items-center gap-8 lg:mt-10 lg:max-w-4xl lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        {/* Ilustração: espelho para quem volta, arara de estilos para quem chega. */}
        <figure className="relative mx-auto w-full max-w-[15rem] lg:max-w-none">
          <div className="relative aspect-[400/480] w-full">
            <MirrorScene
              className={`absolute inset-0 h-full w-full transition-all duration-500 ${creating ? "pointer-events-none translate-y-2 opacity-0" : "opacity-100"}`}
            />
            <div
              aria-hidden={!creating}
              inert={!creating}
              className={`absolute inset-0 transition-all duration-500 ${creating ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0"}`}
            >
              <RackScene className="h-full w-full" picked={picked} onPick={setPicked} />
            </div>
          </div>
          <figcaption className="eyebrow mt-3 text-center" aria-live="polite">
            {!creating ? "de volta ao seu espelho" : <PickedStyle picked={picked} />}
          </figcaption>
        </figure>

        <div className="w-full rounded-2xl border border-border/70 bg-card/90 p-7 shadow-[0_30px_70px_-40px_oklch(0.3_0.03_50/0.45)] backdrop-blur sm:p-8">
          {/* Seletor em pílula com indicador deslizante */}
          <div
            className="relative grid grid-cols-2 rounded-full bg-secondary p-1 text-sm"
            role="tablist"
            aria-label="Entrar ou criar conta"
          >
            <span
              aria-hidden
              className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-card shadow-sm transition-transform duration-300 ease-out ${creating ? "translate-x-full" : ""}`}
            />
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
                className={`relative z-10 rounded-full py-2 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${mode === value ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div key={mode} className="animate-in fade-in slide-in-from-bottom-1 duration-300">
            <h2 className="mt-7 text-3xl leading-tight">
              {creating ? "Comece seu closet" : "Que bom te ver de novo"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {creating
                ? "Por enquanto, a Arara é só para convidados. Use o e-mail em que você recebeu o convite."
                : "Entre para ver suas peças e montar o look de hoje."}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={google}
              disabled={busy !== null}
              className="h-11 rounded-xl bg-background/60"
            >
              {busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleIcon />}
              {busy === "google" ? "Abrindo..." : "Google"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled
              aria-label="Entrar com Apple, em breve"
              title="Em breve"
              className="h-11 rounded-xl bg-background/60"
            >
              <AppleIcon />
              Apple
              <span className="rounded-full bg-accent/25 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide">
                em breve
              </span>
            </Button>
          </div>

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="eyebrow">ou com e-mail</span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                  className={FIELD}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Senha</Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={creating ? "new-password" : "current-password"}
                  required
                  minLength={creating ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={creating ? "mínimo 8 caracteres" : "sua senha"}
                  className={`${FIELD} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {creating && password ? <PasswordStrength password={password} /> : null}
            </div>
            <Button
              type="submit"
              disabled={busy !== null}
              className="group h-11 w-full rounded-xl text-sm tracking-wide"
            >
              {busy === "email" ? (
                <>
                  <Loader2 className="animate-spin" />
                  Aguarde...
                </>
              ) : (
                <>
                  {creating ? "Criar conta" : "Entrar"}
                  <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </Button>
          </form>

          <p className="mt-6 flex gap-2.5 rounded-xl bg-secondary/70 p-3.5 text-xs leading-relaxed text-muted-foreground">
            <Info className="mt-0.5 size-3.5 shrink-0 text-accent" />
            <span>
              As fotos que você enviar são analisadas pela IA do Google (Gemini), que pode usá-las
              para melhorar os produtos dele. Envie só fotos de roupas, sem pessoas.
            </span>
          </p>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {creating ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
            <button
              type="button"
              onClick={() => setMode(creating ? "entrar" : "criar")}
              className="font-medium text-foreground underline decoration-accent underline-offset-4 hover:decoration-2"
            >
              {creating ? "Entrar" : "Criar conta"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
