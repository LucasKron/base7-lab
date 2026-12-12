import { SYMBOL_PATH, SYMBOL_VIEWBOX } from "@/brand/symbolPath";

type Props = {
  className?: string;
  /** Texto alternativo. Sem ele, o símbolo é decorativo e fica oculto dos leitores de tela. */
  title?: string;
};

/** Símbolo oficial da Base7. Proporção fixa 1000 × 1136; dimensione só pela altura ou largura. */
export function Logo({ className, title }: Props) {
  return (
    <svg
      className={className}
      viewBox={SYMBOL_VIEWBOX}
      fill="currentColor"
      focusable="false"
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <path fillRule="evenodd" d={SYMBOL_PATH} />
    </svg>
  );
}
