import type { SiteContent } from "./site";

export type SectionRef = { id: string; label: string };

/**
 * Seções navegáveis, na ordem da página. Seções sem conteúdo (serviços, processo
 * ou projetos sem fatos aprovados, contato sem canal validado) ficam fora do
 * menu, do rodapé e da página.
 */
export function getSections(content: SiteContent): SectionRef[] {
  const sections: (SectionRef | null)[] = [
    { id: "sobre", label: "Sobre" },
    content.solutions.items.length > 0 ? { id: "solucoes", label: "Serviços" } : null,
    content.process.steps.length > 0 ? { id: "processo", label: "Processo" } : null,
    content.projects.items.length > 0 ? { id: "projetos", label: "Projetos" } : null,
    content.contact.channels.length > 0 ? { id: "contato", label: "Contato" } : null,
  ];
  return sections.filter((s): s is SectionRef => s !== null);
}
