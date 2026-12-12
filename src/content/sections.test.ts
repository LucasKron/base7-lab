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
      projects: { ...site.projects, items: [item] },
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

  it("usa a redação aprovada pelo CMO para a seção Sobre", () => {
    expect(site.about.lead).toBe(
      "Toda construção duradoura começa por uma base bem definida. Menos ruído, mais intenção e um olhar voltado ao próximo passo.",
    );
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
