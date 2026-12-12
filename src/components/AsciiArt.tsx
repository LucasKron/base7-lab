/**
 * Pequenos desenhos em ASCII que acompanham a rede de pontos.
 * Decorativos: o desenho é conteúdo gerado por CSS (atributo data-art), não
 * texto da página; fica fora dos leitores de tela, da seleção/cópia e das
 * auditorias de contraste de texto, e não captura toques.
 * Só caracteres ASCII (renderizam igual em qualquer fonte monoespaçada).
 */
export const ASCII_ART = {
  hero: [
    "  o           .",
    "   \\         /",
    "    o---+---o",
    "       / \\   \\",
    "  .---'   o   o",
    "  |        \\",
    "  o         '--.",
  ],
  "transition-a": [
    "o---.        .---o",
    "     \\      /",
    "      o----+--- - -  .",
  ],
  "transition-b": [
    "        .        o",
    "  o----'  '---+-'",
    "               \\.  - -  o",
  ],
} as const;

export type AsciiVariant = keyof typeof ASCII_ART;

export function AsciiArt({ variant, className }: { variant: AsciiVariant; className?: string }) {
  return (
    <pre
      className={["ascii", `ascii--${variant}`, className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-art={ASCII_ART[variant].join("\n")}
    />
  );
}

/** Transição entre seções: desenho alinhado à direita, fora da área de leitura. */
export function AsciiTransition({ variant }: { variant: AsciiVariant }) {
  return (
    <div className="ascii-transition" aria-hidden="true">
      <div className="container ascii-transition__inner">
        <AsciiArt variant={variant} />
      </div>
    </div>
  );
}
