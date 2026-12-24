import { Link, Outlet, createFileRoute, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { InstallBanner } from "@/components/install-banner";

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
      <div className="flex min-h-screen items-center justify-center">
        <p className="eyebrow">carregando</p>
      </div>
    );
  }

  const tabs = [
    { to: "/closet", label: "Meu closet" },
    { to: "/looks", label: "Looks" },
    { to: "/nota", label: "Nota" },
  ] as const;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-border bg-background/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="font-display text-2xl leading-none">
            Arara
          </Link>
          <nav className="flex items-center gap-5">
            {tabs.map((tab) => (
              <Link
                key={tab.to}
                to={tab.to}
                className={
                  pathname === tab.to
                    ? "border-b border-accent pb-0.5 text-sm text-foreground"
                    : "pb-0.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                }
              >
                {tab.label}
              </Link>
            ))}
            <button
              onClick={() => signOut()}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sair
            </button>
          </nav>
        </div>
      </header>
      <InstallBanner />
      <main className="mx-auto max-w-5xl px-5 pb-24 pt-10">
        <Outlet />
      </main>
    </div>
  );
}
