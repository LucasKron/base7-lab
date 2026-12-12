/**
 * Fonte única dos textos e dados institucionais.
 *
 * ATENÇÃO: tudo abaixo é conteúdo GENÉRICO DE TESTE para a prévia local.
 * Nenhum texto, contato ou caso aqui representa a Base7. O conteúdo oficial
 * entra no PR 3, depois de aprovado. Enquanto `isPlaceholder` for `true`,
 * a página mostra o aviso de prévia e pede aos buscadores para não indexar.
 */

export type Link = { label: string; href: string };
export type Item = { title: string; text: string };

export type SiteContent = {
  isPlaceholder: boolean;
  name: string;
  meta: {
    title: string;
    description: string;
    locale: string;
    /** URL oficial; só é usada quando o domínio for definido. */
    url: string | null;
  };
  hero: { eyebrow: string; title: string; lead: string; cta: Link };
  about: { title: string; lead: string; highlights: Item[] };
  solutions: { title: string; lead: string; items: Item[] };
  /** Só aparece quando houver projetos comprovados e autorizados. */
  projects: { title: string; lead: string; items: Item[] };
  /** Só canais oficiais autorizados. Lista vazia = nenhum link é exibido. */
  contact: { title: string; lead: string; pending: string; channels: Link[] };
  footer: { note: string };
};

export const site: SiteContent = {
  isPlaceholder: true,
  name: "Base7",
  meta: {
    title: "Base7 · [Exemplo] Título provisório",
    description: "[Exemplo] Descrição provisória usada só na prévia local.",
    locale: "pt_BR",
    url: null,
  },
  hero: {
    eyebrow: "[Exemplo] Categoria",
    title: "[Exemplo] Mensagem principal em uma frase curta",
    lead: "[Exemplo] Texto de apoio genérico que ocupa o espaço do parágrafo de abertura até a chegada do conteúdo aprovado.",
    cta: { label: "[Exemplo] Falar com a equipe", href: "#contato" },
  },
  about: {
    title: "[Exemplo] Apresentação",
    lead: "[Exemplo] Parágrafo genérico de apresentação. Substituir pelo texto oficial.",
    highlights: [
      { title: "[Exemplo] Diferencial A", text: "Texto genérico de teste." },
      { title: "[Exemplo] Diferencial B", text: "Texto genérico de teste." },
      { title: "[Exemplo] Diferencial C", text: "Texto genérico de teste." },
    ],
  },
  solutions: {
    title: "[Exemplo] Soluções",
    lead: "[Exemplo] Introdução genérica da área de serviços ou soluções.",
    items: [
      { title: "[Exemplo] Solução 1", text: "Descrição genérica de teste." },
      { title: "[Exemplo] Solução 2", text: "Descrição genérica de teste." },
      { title: "[Exemplo] Solução 3", text: "Descrição genérica de teste." },
      { title: "[Exemplo] Solução 4", text: "Descrição genérica de teste." },
    ],
  },
  projects: {
    title: "Projetos",
    lead: "",
    items: [],
  },
  contact: {
    title: "[Exemplo] Contato",
    lead: "[Exemplo] Chamada genérica para o contato.",
    pending: "Os canais oficiais serão adicionados depois da aprovação.",
    channels: [],
  },
  footer: {
    note: "Prévia local com conteúdo genérico de teste.",
  },
};
