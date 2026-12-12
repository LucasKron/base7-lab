import type { Project } from "@/editorial/types";

/**
 * Conteúdo institucional básico enquanto não há publicação no painel.
 *
 * Redação PROPOSTA pela equipe (autorizada pelo usuário), em revisão pelo CMO.
 * Título e CTA da abertura: aprovados pelo CMO para a prévia (aprovação
 * editorial, não de publicação). Atuação confirmada pelo usuário via CMO:
 * a Base7 desenvolve sistemas, sites, softwares e automações. O texto de
 * apoio da abertura, o texto do Sobre e a descrição para buscadores que a
 * citam estão em revisão editorial (CTO/CMO).
 * Seções "O que fazemos" (4 serviços, uma frase cada) e "Como trabalhamos"
 * (etapas genéricas): pedidas pelo usuário via CTO; textos propostos, sem
 * exemplos, números ou conquistas, em revisão pelo CMO.
 * Regra: só entram fatos aprovados. Diferenciais, projetos e canais ficam
 * vazios até a validação; a página esconde o que estiver vazio.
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
  /** Etapas do jeito de trabalhar, em ordem. Lista vazia = sem seção. */
  process: { title: string; lead: string; steps: Item[] };
  /** Só aparece quando houver projetos comprovados e autorizados. */
  projects: { title: string; lead: string; items: Project[] };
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
      "A Base7 desenvolve sistemas, sites, softwares e automações para transformar ideias em soluções digitais.",
    locale: "pt_BR",
    url: null,
    image: { path: "/og.png", width: 1200, height: 630, alt: "Símbolo da Base7 em branco sobre fundo preto" },
  },
  hero: {
    eyebrow: "Base7",
    title: "A base para o que vem a seguir.",
    lead: "A Base7 desenvolve sistemas, sites, softwares e automações para transformar ideias em soluções digitais.",
    cta: { label: "Conheça a Base7", href: "#sobre" },
  },
  about: {
    title: "Fundamentos antes de tudo.",
    lead: "Desenvolvemos sistemas, sites, softwares e automações. Da presença na web aos processos do dia a dia, criamos soluções digitais pensadas para o próximo passo.",
    highlights: [],
  },
  solutions: {
    title: "O que fazemos",
    lead: "",
    items: [
      { title: "Sistemas", text: "Sistemas sob medida para organizar processos, dados e rotinas do negócio." },
      { title: "Sites", text: "Sites rápidos, acessíveis e fáceis de atualizar, para apresentar sua marca na web." },
      { title: "Softwares", text: "Softwares pensados para resolver problemas específicos do seu dia a dia." },
      { title: "Automações", text: "Automações que tiram tarefas repetitivas do caminho e reduzem erros manuais." },
    ],
  },
  process: {
    title: "Como trabalhamos",
    lead: "",
    steps: [
      { title: "Entender", text: "Ouvimos o problema, o contexto e os objetivos antes de propor qualquer solução." },
      { title: "Construir", text: "Desenvolvemos em etapas curtas, com entregas que você acompanha e valida." },
      { title: "Entregar", text: "Colocamos a solução em uso, pronta para o dia a dia do seu negócio." },
    ],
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
