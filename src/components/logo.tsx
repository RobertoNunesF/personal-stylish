/**
 * Marca da Arara para fundo claro: o laço do gancho é a cabeça da arara (olho e bico) e as
 * penas preenchem o triângulo. Mesmo desenho de scripts/icones/icone.svg, sem o fundo café,
 * com o cabide e o olho na cor do texto. Decorativa: o nome "Arara" vem sempre ao lado.
 */
export function LogoMark({ className }: { className?: string }) {
  const ink = "var(--color-foreground)";
  return (
    <svg viewBox="66 96 372 322" className={className} aria-hidden="true" focusable="false">
      <g transform="translate(-5 3)">
        <rect x="90" y="380" width="334" height="30" rx="14" fill="#ca9877" />
        <path
          d="M254 254 L289 285 L178 318 Z"
          fill="#b8503a"
          stroke="#b8503a"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M152 336 L298 293 L341 328 L127 360 Z"
          fill="#d9a441"
          stroke="#d9a441"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M121 367 L346 336 L404 376 L104 376 Z"
          fill="#3f6f8f"
          stroke="#3f6f8f"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M216 120 C228 108 244 104 262 104 C286 104 302 124 302 150 C302 174 290 188 274 196 C262 202 256 210 256 238"
          fill="none"
          stroke={ink}
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M256 238 L84 364 C70 374 76 385 94 385 H418 C436 385 442 374 428 364 Z"
          fill="none"
          stroke={ink}
          strokeWidth="16"
          strokeLinejoin="round"
        />
        <path d="M239 147 C243 139 254 136 261 140 C257 148 247 151 239 147 Z" fill={ink} />

        <path
          d="M230 134 C214 122 190 130 184 156 C180 176 184 194 192 206 C193 192 198 182 206 175 C214 168 224 166 232 167 Z"
          fill="#b8503a"
        />
        <path
          d="M211 181 C219 176 228 176 236 179 C234 190 224 197 212 197 C208 192 208 186 211 181 Z"
          fill="#b8503a"
        />
      </g>
    </svg>
  );
}
