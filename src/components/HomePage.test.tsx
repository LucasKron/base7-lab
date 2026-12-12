import { render, screen, within } from "@testing-library/react";
import { HomePage } from "./HomePage";
import { site, type SiteContent } from "@/content/site";

const withProjects: SiteContent = {
  ...site,
  projects: { title: "Projetos", lead: "", items: [{ title: "Caso X", text: "Teste" }] },
};

describe("HomePage", () => {
  it("tem um único h1 e um h2 por seção", () => {
    render(<HomePage content={site} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      site.about.title,
      site.contact.title,
    ]);
  });

  it("todo link interno aponta para um id existente na página", () => {
    const { container } = render(<HomePage content={site} />);
    const internal = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
    expect(internal.length).toBeGreaterThan(0);
    for (const link of internal) {
      const id = link.getAttribute("href")!.slice(1);
      expect(container.querySelector(`[id="${id}"]`), `âncora #${id}`).not.toBeNull();
    }
  });

  it("a chamada principal leva à apresentação", () => {
    render(<HomePage content={site} />);
    expect(screen.getByRole("link", { name: new RegExp(site.hero.cta.label) })).toHaveAttribute("href", "#sobre");
  });

  it("mostra o aviso de prévia enquanto o conteúdo é provisório", () => {
    render(<HomePage content={site} />);
    expect(screen.getByRole("note")).toHaveTextContent(site.previewNotice);
    render(<HomePage content={{ ...site, isPlaceholder: false }} />);
    expect(screen.getAllByRole("note")).toHaveLength(1);
  });

  it("sem canais aprovados, não exibe links de contato", () => {
    render(<HomePage content={site} />);
    const contato = document.getElementById("contato")!;
    expect(within(contato).queryAllByRole("link")).toHaveLength(0);
    expect(within(contato).getByText(site.contact.pending)).toBeInTheDocument();
  });

  it("exibe canais externos com abertura segura", () => {
    const content: SiteContent = {
      ...site,
      contact: { ...site.contact, channels: [{ label: "Canal teste", href: "https://example.com" }] },
    };
    render(<HomePage content={content} />);
    const link = screen.getByRole("link", { name: "Canal teste" });
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("esconde soluções e a grade de diferenciais sem fatos aprovados", () => {
    render(<HomePage content={site} />);
    expect(document.getElementById("solucoes")).toBeNull();
    expect(document.querySelector("#sobre .item-grid")).toBeNull();
  });

  it("mostra projetos e o item no menu só quando há conteúdo", () => {
    const { unmount } = render(<HomePage content={site} />);
    expect(document.getElementById("projetos")).toBeNull();
    unmount();
    render(<HomePage content={withProjects} />);
    expect(document.getElementById("projetos")).not.toBeNull();
    // O menu é um popover fechado (fora da árvore acessível no jsdom): busca pelo id.
    const nav = document.getElementById("menu-principal")!;
    expect(within(nav).getByText("Projetos")).toHaveAttribute("href", "#projetos");
  });

  it("o link da marca tem nome acessível", () => {
    render(<HomePage content={site} />);
    expect(screen.getByRole("link", { name: "Base7, início" })).toHaveAttribute("href", "#inicio");
  });

  it("oferece link para pular para o conteúdo", () => {
    render(<HomePage content={site} />);
    expect(screen.getByRole("link", { name: "Pular para o conteúdo" })).toHaveAttribute("href", "#conteudo");
    expect(document.getElementById("conteudo")?.tagName).toBe("MAIN");
  });
});
