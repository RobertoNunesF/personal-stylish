import { Link, Outlet, createFileRoute, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { LogOut, Shirt, Sparkles, Star } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { InstallBanner } from "@/components/install-banner";
import { LogoMark } from "@/components/logo";
import { AraraStripe } from "@/components/arara-stripe";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { session, loading, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  if (loading || !session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4">
        <LogoMark className="h-12 w-auto animate-pulse" />
        <p className="eyebrow">carregando</p>
      </div>
    );
  }

  const tabs = [
    { to: "/closet", label: "Meu closet", short: "Closet", icon: Shirt },
    { to: "/looks", label: "Looks", short: "Looks", icon: Sparkles },
    { to: "/nota", label: "Nota", short: "Nota", icon: Star },
  ] as const;

  return (
    // overflow-x-clip: nenhum elemento alarga a página no celular (o Safari aumentaria o zoom);
    // diferente de hidden, não quebra o cabeçalho sticky.
    <div className="min-h-screen overflow-x-clip">
      <header className="sticky top-0 z-20 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3 md:py-4">
          <Link to="/" className="flex items-center gap-2 font-display text-2xl leading-none">
            <LogoMark className="h-7 w-auto" />
            Arara
          </Link>
          <nav className="flex items-center gap-1 md:gap-5" aria-label="Principal">
            {/* No celular as abas ficam na barra de baixo; aqui só a partir de md. */}
            {tabs.map((tab) => (
              <Link
                key={tab.to}
                to={tab.to}
                className={`hidden md:inline ${
                  pathname === tab.to
                    ? "border-b-2 border-arara-vermelho pb-0.5 text-sm text-foreground"
                    : "pb-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                }`}
              >
                {tab.label}
              </Link>
            ))}
            <button
              onClick={() => signOut()}
              aria-label="Sair"
              className="-mr-2 grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground md:mr-0 md:size-auto md:text-sm"
            >
              <LogOut className="size-5 md:hidden" aria-hidden />
              <span className="hidden md:inline">Sair</span>
            </button>
          </nav>
        </div>
        <AraraStripe className="h-[2px]" />
      </header>
      <InstallBanner />
      <main className="mx-auto max-w-5xl px-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-8 md:pb-24 md:pt-10">
        <Outlet />
      </main>

      {/* Barra de abas do celular, fixa embaixo e acima da barra do iPhone. */}
      <nav
        aria-label="Abas"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-3">
          {tabs.map(({ to, short, icon: Icon }) => {
            const active = pathname === to;
            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium tracking-wide transition-colors ${
                    active ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <span
                    className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${
                      active ? "bg-arara-vermelho/12 text-arara-vermelho" : ""
                    }`}
                  >
                    <Icon className="size-5" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                  </span>
                  {short}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
