import { getSections } from "./sections";
import { site } from "./site";

describe("getSections", () => {
  it("lista as seções na ordem da página e omite projetos sem conteúdo", () => {
    expect(getSections(site).map((s) => s.id)).toEqual(["sobre", "solucoes", "contato"]);
  });

  it("inclui projetos quando há conteúdo autorizado", () => {
    const content = {
      ...site,
      projects: { ...site.projects, items: [{ title: "Teste", text: "Teste" }] },
    };
    expect(getSections(content).map((s) => s.id)).toEqual(["sobre", "solucoes", "projetos", "contato"]);
  });
});

describe("conteúdo de teste", () => {
  it("está marcado como provisório e não traz canais nem projetos inventados", () => {
    expect(site.isPlaceholder).toBe(true);
    expect(site.contact.channels).toHaveLength(0);
    expect(site.projects.items).toHaveLength(0);
    expect(site.meta.url).toBeNull();
  });
});
