import { getSections } from "./sections";
import { site, type SiteContent } from "./site";

const item = { title: "Teste", text: "Teste" };

describe("getSections", () => {
  it("sem projetos nem canal validado, mostra apresentação, serviços e processo", () => {
    expect(getSections(site).map((s) => s.id)).toEqual(["sobre", "solucoes", "processo"]);
  });

  it("serviços e processo saem do menu quando ficam sem conteúdo", () => {
    const content: SiteContent = {
      ...site,
      solutions: { ...site.solutions, items: [] },
      process: { ...site.process, steps: [] },
    };
    expect(getSections(content).map((s) => s.id)).toEqual(["sobre"]);
  });

  it("o contato entra quando há canal validado", () => {
    const content: SiteContent = {
      ...site,
      contact: { ...site.contact, channels: [{ label: "Canal", href: "https://example.com" }] },
    };
    expect(getSections(content).map((s) => s.id)).toEqual(["sobre", "solucoes", "processo", "contato"]);
  });

  it("inclui serviços, processo e projetos quando há conteúdo, na ordem da página", () => {
    const content: SiteContent = {
      ...site,
      solutions: { ...site.solutions, items: [item] },
      projects: { ...site.projects, items: [{ id: "x", title: "Teste", description: "Teste", url: null, images: [], publishedAt: "2026-01-01" }] },
      contact: { ...site.contact, channels: [{ label: "Canal", href: "https://example.com" }] },
    };
    expect(getSections(content).map((s) => s.id)).toEqual(["sobre", "solucoes", "processo", "projetos", "contato"]);
  });
});

describe("conteúdo", () => {
  it("traz os 4 serviços confirmados pelo usuário, uma frase cada", () => {
    expect(site.solutions.items.map((i) => i.title)).toEqual(["Sistemas", "Sites", "Softwares", "Automações"]);
    for (const { text } of site.solutions.items) {
      expect(text).toMatch(/^[^.!?]+\.$/);
      expect(text.length).toBeLessThanOrEqual(120);
    }
  });

  it("traz as etapas genéricas do processo, em ordem, uma frase cada", () => {
    expect(site.process.steps.map((s) => s.title)).toEqual(["Entender", "Construir", "Entregar"]);
    for (const { text } of site.process.steps) expect(text).toMatch(/^[^.!?]+\.$/);
  });

  it("não traz diferenciais, projetos nem canais sem aprovação", () => {
    expect(site.about.highlights).toHaveLength(0);
    expect(site.projects.items).toHaveLength(0);
    expect(site.contact.channels).toHaveLength(0);
  });

  it("segue em prévia, sem domínio definido", () => {
    expect(site.isPlaceholder).toBe(true);
    expect(site.meta.url).toBeNull();
  });

  it("mantém o título da abertura aprovado", () => {
    expect(site.hero.title).toBe("A base para o que vem a seguir.");
  });

  it("apresenta a atuação confirmada logo abaixo do título e no Sobre (em revisão editorial)", () => {
    expect(site.hero.lead).toBe(
      "A Base7 desenvolve sistemas, sites, softwares e automações para transformar ideias em soluções digitais.",
    );
    expect(site.about.lead).toBe(
      "Desenvolvemos sistemas, sites, softwares e automações. Da presença na web aos processos do dia a dia, criamos soluções digitais pensadas para o próximo passo.",
    );
  });

  it("a descrição para buscadores cita a atuação confirmada, sem passar de 160 caracteres", () => {
    const { description } = site.meta;
    for (const service of ["sistemas", "sites", "softwares", "automações"]) expect(description).toContain(service);
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it("não cita clientes, resultados, números, conquistas ou contatos não confirmados", () => {
    const text = JSON.stringify(site);
    expect(text).not.toMatch(/clientes?\b|cases?\b|resultados?|\d+\s*(%|anos|projetos)|@|https?:\/\/|whats/i);
    expect(text).not.toMatch(/por que a base7|prêmi|líder|referência|mais de \d/i);
    expect(JSON.stringify([site.solutions, site.process])).not.toMatch(/\d|por exemplo|ex\.:/i);
  });

  it("não promete canais nem disponibilidade em breve", () => {
    expect(JSON.stringify(site)).not.toMatch(/sendo preparados|em breve/i);
  });

  it("não contém mais marcadores de conteúdo genérico", () => {
    expect(JSON.stringify(site)).not.toMatch(/\[Exemplo\]/);
  });

  it("a chamada principal aponta para uma seção exibida", () => {
    const ids = ["inicio", ...getSections(site).map((s) => s.id)];
    expect(ids).toContain(site.hero.cta.href.slice(1));
  });
});
