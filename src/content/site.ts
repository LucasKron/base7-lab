/**
 * Fonte única dos textos e dados institucionais.
 *
 * Redação PROPOSTA pela equipe (autorizada pelo usuário), em revisão pelo CMO.
 * Abertura (título, apoio e CTA) e texto da seção Sobre: aprovados pelo CMO
 * para a prévia (aprovação editorial, não de publicação).
 * Regra: só entram fatos aprovados. Serviços, diferenciais, projetos e canais
 * ficam vazios até a validação; a página esconde o que estiver vazio.
 * Enquanto `isPlaceholder` for `true`, a página mostra o aviso de prévia
 * e pede aos buscadores para não indexar.
 */

export type Link = { label: string; href: string };
export type Item = { title: string; text: string };

export type SiteContent = {
  isPlaceholder: boolean;
  previewNotice: string;
  name: string;
  meta: {
    title: string;
    description: string;
    locale: string;
    /** URL oficial; só é usada quando o domínio for definido. */
    url: string | null;
    /** Imagem de compartilhamento (caminho em /public). */
    image: { path: string; width: number; height: number; alt: string };
  };
  hero: { eyebrow: string; title: string; lead: string; cta: Link };
  /** Diferenciais só com fatos aprovados. Lista vazia = sem grade. */
  about: { title: string; lead: string; highlights: Item[] };
  /** Seção só aparece com serviços aprovados. */
  solutions: { title: string; lead: string; items: Item[] };
  /** Só aparece quando houver projetos comprovados e autorizados. */
  projects: { title: string; lead: string; items: Item[] };
  /**
   * Só canais oficiais validados. Lista vazia = a seção de contato e os links
   * para ela (menu e rodapé) não aparecem; com canal validado, aparecem juntos.
   */
  contact: { title: string; lead: string; channels: Link[] };
  footer: { note: string };
};

export const site: SiteContent = {
  isPlaceholder: true,
  previewNotice: "Prévia · redação proposta, em revisão",
  name: "Base7",
  meta: {
    title: "Base7 · A base para o que vem a seguir",
    description:
      "Clareza para decidir, precisão para construir e visão para avançar. Conheça a Base7.",
    locale: "pt_BR",
    url: null,
    image: { path: "/og.png", width: 1200, height: 630, alt: "Símbolo da Base7 em branco sobre fundo preto" },
  },
  hero: {
    eyebrow: "Base7",
    title: "A base para o que vem a seguir.",
    lead: "Clareza para decidir, precisão para construir e visão para avançar. Este é o ponto de partida da Base7.",
    cta: { label: "Conheça a Base7", href: "#sobre" },
  },
  about: {
    title: "Fundamentos antes de tudo.",
    lead: "Toda construção duradoura começa por uma base bem definida. Menos ruído, mais intenção e um olhar voltado ao próximo passo.",
    highlights: [],
  },
  solutions: {
    title: "Soluções",
    lead: "",
    items: [],
  },
  projects: {
    title: "Projetos",
    lead: "",
    items: [],
  },
  contact: {
    title: "Próximo passo",
    lead: "",
    channels: [],
  },
  footer: {
    note: "A base para o que vem a seguir.",
  },
};
