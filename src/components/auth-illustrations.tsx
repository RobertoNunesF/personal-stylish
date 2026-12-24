import { useId, type KeyboardEvent, type ReactNode } from "react";

/*
 * Ilustrações da página de login, desenhadas à mão em SVG no traço da Arara:
 * tinta escura, linho creme e caramelo. "Entrar" mostra uma pessoa sem rosto
 * diante do espelho; "Criar conta" mostra uma arara em que cada peça é um estilo.
 */

const INK = "var(--color-foreground)";
const PAPER = "var(--color-card)";
const LINEN = "var(--color-secondary)";
const CAMEL = "var(--color-accent)";
const BROWN = "var(--color-primary)";
const SAGE = "oklch(0.78 0.045 145)";
const DENIM = "oklch(0.58 0.055 250)";
const CREAM = "oklch(0.95 0.018 85)";

const stroke = {
  stroke: INK,
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const SKIN = "oklch(0.84 0.045 60)";
const HAIR = "oklch(0.32 0.03 45)";

/**
 * Pessoa sem rosto vestindo um look da arara (camisa, jaqueta, jeans, sapatos).
 * Centrada em x = 0, pés em y = 458. "back" é de costas; "front", o reflexo.
 */
function Person({ view }: { view: "back" | "front" }) {
  const front = view === "front";
  return (
    <g>
      {/* calça jeans */}
      <path
        d="M-25 262 L-23 442 L-6 442 L-1 292 L1 292 L6 442 L23 442 L25 262 Z"
        fill={DENIM}
        {...stroke}
      />
      <path
        d="M-14 300 L-13 440 M14 300 L13 440"
        fill="none"
        stroke={PAPER}
        strokeWidth={0.8}
        opacity={0.5}
      />
      {/* sapatos */}
      <path d="M-23 441 H-6 L-4 452 C-4 458 -28 458 -27 451 Z" fill={BROWN} {...stroke} />
      <path d="M23 441 H6 L4 452 C4 458 28 458 27 451 Z" fill={BROWN} {...stroke} />
      {/* pescoço */}
      <path d="M-6 136 V160 H6 V136" fill={SKIN} {...stroke} />
      {/* mangas e mãos */}
      <path
        d="M-33 166 C-42 200 -45 240 -43 272 L-33 273 C-33 242 -30 212 -25 190"
        fill={BROWN}
        {...stroke}
      />
      <path
        d="M33 166 C42 200 45 240 43 272 L33 273 C33 242 30 212 25 190"
        fill={BROWN}
        {...stroke}
      />
      <ellipse cx={-38} cy={281} rx={5} ry={7} fill={SKIN} {...stroke} strokeWidth={1.2} />
      <ellipse cx={38} cy={281} rx={5} ry={7} fill={SKIN} {...stroke} strokeWidth={1.2} />
      {/* jaqueta */}
      <path
        d="M-8 156 L-33 164 C-38 200 -33 240 -30 280 L30 280 C33 240 38 200 33 164 L8 156 Z"
        fill={BROWN}
        {...stroke}
      />
      {front ? (
        <g>
          <path d="M-8 156 L0 190 L8 156 Z" fill={PAPER} {...stroke} strokeWidth={1.2} />
          <path
            d="M-8 156 L-4 206 L0 192 L4 206 L8 156"
            fill="none"
            stroke={PAPER}
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
          <path
            d="M0 192 V280 M-24 236 h12 M12 236 h12"
            fill="none"
            stroke={PAPER}
            strokeWidth={1}
            opacity={0.6}
          />
        </g>
      ) : (
        <g>
          <path d="M-9 157 C-4 162 4 162 9 157" fill="none" stroke={PAPER} strokeWidth={1.3} />
          <path
            d="M0 162 V280 M-28 258 H28"
            fill="none"
            stroke={PAPER}
            strokeWidth={1}
            opacity={0.5}
          />
        </g>
      )}
      {/* cabeça: de frente, rosto liso, sem traços */}
      {front ? (
        <g>
          <ellipse cx={0} cy={118} rx={18} ry={22} fill={SKIN} {...stroke} />
          <path
            d="M-18 118 C-21 92 21 92 18 118 C14 104 -14 102 -18 118 Z"
            fill={HAIR}
            {...stroke}
          />
          <circle cx={0} cy={92} r={8} fill={HAIR} {...stroke} />
        </g>
      ) : (
        <g>
          <circle cx={0} cy={94} r={9} fill={HAIR} {...stroke} />
          <ellipse cx={0} cy={118} rx={18} ry={22} fill={HAIR} {...stroke} />
          <path
            d="M-18 116 C-17 128 -12 138 -6 140 M18 116 C17 128 12 138 6 140"
            fill="none"
            stroke={SKIN}
            strokeWidth={2}
          />
          <path
            d="M-10 104 C-4 99 4 99 10 104"
            fill="none"
            {...stroke}
            strokeWidth={1}
            opacity={0.6}
          />
        </g>
      )}
    </g>
  );
}

/** Pessoa sem rosto se olhando no espelho de chão, com o reflexo de frente. */
export function MirrorScene({ className }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  const glass = `${id}-glass`;
  const clip = `${id}-clip`;

  return (
    <svg
      viewBox="0 0 400 480"
      className={className}
      role="img"
      aria-label="Pessoa sem rosto se olhando num espelho de chão"
    >
      <defs>
        <linearGradient id={glass} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={CREAM} />
          <stop offset="1" stopColor={LINEN} />
        </linearGradient>
        <clipPath id={clip}>
          <ellipse cx={262} cy={222} rx={78} ry={160} />
        </clipPath>
      </defs>

      {/* chão e tapete */}
      <path d="M16 460 H384" fill="none" {...stroke} />
      <path d="M60 470 H330" fill="none" {...stroke} strokeWidth={1} opacity={0.35} />

      {/* espelho de chão */}
      <path d="M170 222 V458 M354 222 V458 M160 458 H182 M344 458 H366" fill="none" {...stroke} />
      <ellipse cx={262} cy={222} rx={86} ry={168} fill={PAPER} {...stroke} />
      <ellipse
        cx={262}
        cy={222}
        rx={78}
        ry={160}
        fill={`url(#${glass})`}
        {...stroke}
        strokeWidth={1}
      />
      <circle cx={176} cy={222} r={4} fill={CAMEL} {...stroke} strokeWidth={1.2} />
      <circle cx={348} cy={222} r={4} fill={CAMEL} {...stroke} strokeWidth={1.2} />

      <g clipPath={`url(#${clip})`}>
        {/* reflexo: a pessoa vista de frente, menor e esmaecida */}
        <g transform="translate(268 58) scale(0.72)" opacity={0.6}>
          <Person view="front" />
        </g>
        {/* brilho que atravessa o vidro */}
        <g className="atelier-glint">
          <path
            d="M200 120 L230 90 L250 90 L220 120 Z M232 128 L262 98 L270 98 L240 128 Z"
            fill="white"
            opacity={0.7}
          />
        </g>
      </g>

      {/* a pessoa, de costas para nós e de frente para o espelho */}
      <g transform="translate(100 0)">
        <Person view="back" />
      </g>

      {/* echarpe apoiada na moldura do espelho */}
      <path
        d="M318 98 C332 114 340 152 334 198 L344 200 C350 152 342 110 324 92 Z"
        fill={CAMEL}
        {...stroke}
        strokeWidth={1.2}
      />
      <path
        d="M334 198 l-2 10 M338 199 l0 10 M342 200 l2 10"
        fill="none"
        {...stroke}
        strokeWidth={1}
      />
    </svg>
  );
}

type Piece = {
  x: number;
  label: string;
  style: string;
  draw: ReactNode;
};

const PIECES: Piece[] = [
  {
    x: 82,
    label: "Camisa",
    style: "Clássico",
    draw: (
      <g>
        <path d="M-26 121 L-38 196 L-30 198 L-24 150" fill={PAPER} {...stroke} />
        <path d="M26 121 L38 196 L30 198 L24 150" fill={PAPER} {...stroke} />
        <path
          d="M-10 112 L-26 121 L-28 204 L28 204 L26 121 L10 112 L0 126 Z"
          fill={PAPER}
          {...stroke}
        />
        <path d="M-10 112 L-4 124 L0 126 L4 124 L10 112" fill="none" {...stroke} />
        <path d="M0 126 V204" fill="none" {...stroke} strokeWidth={1} />
        {[140, 156, 172, 188].map((y) => (
          <circle key={y} cx={3.5} cy={y} r={1.3} fill={INK} />
        ))}
        <path d="M-20 136 h10 v8 h-10 z" fill="none" {...stroke} strokeWidth={1} />
      </g>
    ),
  },
  {
    x: 146,
    label: "Vestido",
    style: "Romântico",
    draw: (
      <g>
        <path
          d="M-9 112 L-18 118 L-15 152 L-36 254 C-12 262 12 262 36 254 L15 152 L18 118 L9 112 C4 122 -4 122 -9 112 Z"
          fill={CAMEL}
          {...stroke}
        />
        <path d="M-15 152 C-5 156 5 156 15 152" fill="none" {...stroke} />
        <path
          d="M-8 160 L-18 254 M6 160 L12 256"
          fill="none"
          {...stroke}
          strokeWidth={0.9}
          opacity={0.45}
        />
      </g>
    ),
  },
  {
    x: 210,
    label: "Jaqueta",
    style: "Urbano",
    draw: (
      <g>
        <path d="M-28 120 L-42 206 L-33 208 L-26 154" fill={BROWN} {...stroke} />
        <path d="M28 120 L42 206 L33 208 L26 154" fill={BROWN} {...stroke} />
        <path d="M-10 112 L-28 120 L-32 212 L32 212 L28 120 L10 112 Z" fill={BROWN} {...stroke} />
        <path
          d="M-10 112 L-5 162 L0 150 L5 162 L10 112"
          fill="none"
          stroke={PAPER}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
        <path d="M0 150 V212" fill="none" stroke={PAPER} strokeWidth={1} opacity={0.6} />
        <path
          d="M-24 180 h12 M12 180 h12"
          fill="none"
          stroke={PAPER}
          strokeWidth={1}
          opacity={0.6}
        />
      </g>
    ),
  },
  {
    x: 274,
    label: "Calça",
    style: "Casual",
    draw: (
      <g>
        <path
          d="M-25 122 L25 122 L27 266 L6 266 L0 166 L-6 266 L-27 266 Z"
          fill={DENIM}
          {...stroke}
        />
        <path d="M-25 130 H25" fill="none" {...stroke} strokeWidth={1} />
        <path
          d="M-18 136 C-14 146 -6 148 -2 146 M18 136 C14 146 6 148 2 146"
          fill="none"
          stroke={PAPER}
          strokeWidth={1}
          opacity={0.7}
        />
        <path
          d="M-20 262 H-8 M8 262 H20"
          fill="none"
          stroke={PAPER}
          strokeWidth={1}
          opacity={0.7}
        />
      </g>
    ),
  },
  {
    x: 330,
    label: "Suéter",
    style: "Aconchegante",
    draw: (
      <g>
        <path d="M-28 122 L-36 192 L-26 194 L-24 154" fill={SAGE} {...stroke} />
        <path d="M28 122 L36 192 L26 194 L24 154" fill={SAGE} {...stroke} />
        <path
          d="M-10 112 L-28 122 L-28 198 L28 198 L28 122 L10 112 C6 120 -6 120 -10 112 Z"
          fill={SAGE}
          {...stroke}
        />
        <path
          d="M-28 188 H28 M-36 186 L-26 188 M36 186 L26 188"
          fill="none"
          {...stroke}
          strokeWidth={1}
        />
        {[-18, -9, 0, 9, 18].map((x) => (
          <path key={x} d={`M${x} 190 V197`} fill="none" {...stroke} strokeWidth={0.8} />
        ))}
        <path
          d="M-12 140 l4 6 l4 -6 l4 6 l4 -6 l4 6 l4 -6"
          fill="none"
          {...stroke}
          strokeWidth={0.9}
          opacity={0.6}
        />
      </g>
    ),
  },
];

/** Arara com peças: tocar numa peça escolhe o estilo (só uma brincadeira visual). */
export function RackScene({
  className,
  picked,
  onPick,
}: {
  className?: string;
  picked: number | null;
  onPick: (index: number) => void;
}) {
  const setPicked = onPick;

  function onKey(e: KeyboardEvent, i: number) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setPicked(i);
    }
  }

  return (
    <svg
      viewBox="0 0 400 480"
      className="h-full w-full"
      role="group"
      aria-label="Arara de roupas: escolha a peça que é a sua cara"
    >
      {/* arara */}
      <path d="M18 90 H382" fill="none" {...stroke} strokeWidth={3} />
      <path
        d="M30 90 V456 M370 90 V456 M14 456 H46 M354 456 H386"
        fill="none"
        {...stroke}
        strokeWidth={2.2}
      />
      <circle cx={18} cy={90} r={4} fill={INK} />
      <circle cx={382} cy={90} r={4} fill={INK} />
      <path d="M16 460 H384" fill="none" {...stroke} />

      {/* sapatos e caixa de chapéu no chão */}
      <g>
        <path
          d="M92 458 C92 446 104 444 112 448 L132 452 C138 453 140 458 136 458 Z"
          fill={BROWN}
          {...stroke}
        />
        <path
          d="M120 458 C120 446 132 444 140 448 L160 452 C166 453 168 458 164 458 Z"
          fill={BROWN}
          {...stroke}
        />
        <path d="M250 412 H330 V458 H250 Z" fill={CREAM} {...stroke} />
        <path d="M244 404 H336 V416 H244 Z" fill={CAMEL} {...stroke} />
        <path d="M290 404 C282 392 298 392 290 404" fill="none" {...stroke} />
      </g>

      {PIECES.map((p, i) => {
        const active = picked === i;
        const dim = picked !== null && !active;
        return (
          <g key={p.label} transform={`translate(${p.x} 0)`}>
            <g
              role="button"
              tabIndex={0}
              aria-pressed={active}
              aria-label={`${p.label} — estilo ${p.style.toLowerCase()}`}
              onClick={() => setPicked(i)}
              onKeyDown={(e) => onKey(e, i)}
              className="atelier-hanger cursor-pointer outline-none"
              style={{
                animationDelay: `${i * -0.7}s`,
                opacity: dim ? 0.45 : 1,
                transition: "opacity 300ms",
              }}
            >
              {/* gancho e cabide */}
              <path d="M0 106 V97 C0 84 12 84 12 92" fill="none" {...stroke} strokeWidth={1.8} />
              <path d="M-28 121 L0 106 L28 121 Z" fill="none" {...stroke} strokeWidth={1.8} />
              <g
                style={{
                  transform: active ? "translateY(-4px)" : undefined,
                  transition: "transform 300ms",
                }}
              >
                {p.draw}
              </g>
              {/* etiqueta da peça escolhida */}
              {active ? (
                <g className="atelier-tag">
                  <path d="M14 116 C22 124 24 132 22 140" fill="none" {...stroke} strokeWidth={1} />
                  <path
                    d="M12 140 H32 L36 146 V170 H12 Z"
                    fill={PAPER}
                    {...stroke}
                    strokeWidth={1.2}
                  />
                  <circle cx={22} cy={146} r={1.8} fill={INK} />
                  <path
                    d="M16 156 H32 M16 162 H28"
                    fill="none"
                    {...stroke}
                    strokeWidth={1}
                    opacity={0.6}
                  />
                </g>
              ) : null}
              {/* área de toque generosa */}
              <rect x={-34} y={84} width={68} height={190} fill="transparent" />
            </g>
          </g>
        );
      })}
    </svg>
  );
}

/** Legenda da arara: convite para escolher ou o estilo da peça escolhida. */
export function PickedStyle({ picked }: { picked: number | null }) {
  const piece = picked === null ? undefined : PIECES[picked];
  if (!piece) return <>qual peça é a sua cara?</>;
  return (
    <>
      seu estilo: <span className="text-foreground">{piece.style}</span>
    </>
  );
}
