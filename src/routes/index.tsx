import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import heroImage from "@/assets/hero-closet.jpg";
import { useAuth } from "@/hooks/useAuth";
import { LogoMark } from "@/components/logo";
import { AraraStripe } from "@/components/arara-stripe";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Arara — vista o que você já tem, com looks feitos por IA" },
      {
        name: "description",
        content:
          "Envie fotos das suas roupas, monte um closet digital e receba combinações prontas para cada ocasião.",
      },
      { property: "og:title", content: "Arara — vista o que você já tem" },
      {
        property: "og:description",
        content:
          "Envie fotos das suas roupas, monte um closet digital e receba combinações prontas para cada ocasião.",
      },
    ],
  }),
  component: Index,
});

const STEPS = [
  {
    n: "01",
    tone: "text-arara-vermelho",
    title: "Fotografe suas peças",
    text: "Uma foto por peça, em fundo neutro. Cada imagem fica guardada de forma privada na sua conta.",
  },
  {
    n: "02",
    tone: "text-arara-dourado",
    title: "A IA cataloga tudo",
    text: "Cor, tecido, estampa, estação e ocasiões são identificados automaticamente para cada peça.",
  },
  {
    n: "03",
    tone: "text-arara-azul",
    title: "Peça um look",
    text: "Diga a ocasião e receba combinações usando somente o que já existe no seu closet.",
  },
];

function Index() {
  const { session, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Quando o login com Google retorna para a página inicial, a sessão já está
    // salva — levar a pessoa direto para o closet em vez de mostrar a landing.
    if (!loading && session) navigate({ to: "/closet", replace: true });
  }, [loading, session, navigate]);

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <span className="flex items-center gap-2 font-display text-2xl leading-none">
          <LogoMark className="h-7 w-auto" />
          Arara
        </span>
        <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground">
          Entrar
        </Link>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pb-16 pt-8 lg:grid-cols-[1fr_1.05fr] lg:pt-16">
        <div>
          <p className="eyebrow">closet com IA</p>
          <h1 className="mt-5 text-5xl leading-[1.02] sm:text-6xl lg:text-7xl">
            As roupas que você já tem, combinadas de um jeito novo.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-muted-foreground">
            Envie fotos do seu guarda-roupa e receba looks montados para trabalho, faculdade,
            jantares — sem comprar nada.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-5">
            <Link
              to="/auth"
              search={{ modo: "criar" }}
              className="inline-flex items-center justify-center bg-primary px-7 py-3.5 text-sm tracking-wide text-primary-foreground transition-opacity hover:opacity-90"
            >
              Criar meu closet
            </Link>
            <Link to="/auth" className="text-sm underline decoration-accent underline-offset-4">
              Já tenho conta
            </Link>
          </div>
        </div>

        <figure className="relative">
          <img
            src={heroImage}
            alt="Peças de roupa neutras dobradas sobre linho com luz natural"
            width={1408}
            height={1008}
            className="aspect-4/3 w-full object-cover"
          />
          <figcaption className="eyebrow mt-3">seu guarda-roupa, catalogado</figcaption>
        </figure>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="hairline grid gap-10 pt-12 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n}>
              <p className={`font-display text-3xl ${s.tone}`}>{s.n}</p>
              <h2 className="mt-3 text-2xl">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 pb-8">
        <AraraStripe className="mb-8 h-[2px] opacity-80" />
        <p className="eyebrow">Arara · vista o que você já tem</p>
      </footer>
    </div>
  );
}
