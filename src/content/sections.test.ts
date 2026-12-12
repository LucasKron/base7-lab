import { getSections } from "./sections";
import { site, type SiteContent } from "./site";

const item = { title: "Teste", text: "Teste" };

describe("getSections", () => {
  it("sem fatos aprovados nem canal validado, mostra só a apresentação", () => {
    expect(getSections(site).map((s) => s.id)).toEqual(["sobre"]);
  });

  it("o contato entra quando há canal validado", () => {
    const content: SiteContent = {
      ...site,
      contact: { ...site.contact, channels: [{ label: "Canal", href: "https://example.com" }] },
    };
    expect(getSections(content).map((s) => s.id)).toEqual(["sobre", "contato"]);
  });

  it("inclui soluções e projetos quando há conteúdo aprovado, na ordem da página", () => {
    const content: SiteContent = {
      ...site,
      solutions: { ...site.solutions, items: [item] },
      projects: { ...site.projects, items: [{ id: "x", title: "Teste", description: "Teste", url: null, images: [], publishedAt: "2026-01-01" }] },
      contact: { ...site.contact, channels: [{ label: "Canal", href: "https://example.com" }] },
    };
    expect(getSections(content).map((s) => s.id)).toEqual(["sobre", "solucoes", "projetos", "contato"]);
  });
});

describe("conteúdo", () => {
  it("não traz serviços, diferenciais, projetos nem canais sem aprovação", () => {
    expect(site.solutions.items).toHaveLength(0);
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

  it("não cita clientes, resultados, números ou contatos não confirmados", () => {
    const text = JSON.stringify(site);
    expect(text).not.toMatch(/clientes?\b|cases?\b|resultados?|\d+\s*(%|anos|projetos)|@|https?:\/\/|whats/i);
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
