import type { SiteContent } from "./site";

export type SectionRef = { id: string; label: string };

/**
 * Seções navegáveis, na ordem da página. Seções sem conteúdo
 * (ex.: projetos sem casos autorizados) ficam fora do menu e da página.
 */
export function getSections(content: SiteContent): SectionRef[] {
  const sections: (SectionRef | null)[] = [
    { id: "sobre", label: "Sobre" },
    { id: "solucoes", label: "Soluções" },
    content.projects.items.length > 0 ? { id: "projetos", label: "Projetos" } : null,
    { id: "contato", label: "Contato" },
  ];
  return sections.filter((s): s is SectionRef => s !== null);
}
