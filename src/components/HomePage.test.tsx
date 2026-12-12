import { render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { HomePage } from "./HomePage";
import { site, type SiteContent } from "@/content/site";

const withChannel: SiteContent = {
  ...site,
  contact: { ...site.contact, channels: [{ label: "Canal teste", href: "https://example.com" }] },
};

function internalLinksResolve(container: HTMLElement) {
  const internal = Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
  expect(internal.length).toBeGreaterThan(0);
  for (const link of internal) {
    const id = link.getAttribute("href")!.slice(1);
    expect(container.querySelector(`[id="${id}"]`), `âncora #${id}`).not.toBeNull();
  }
}

const withProjects: SiteContent = {
  ...site,
  projects: { title: "Projetos", lead: "", items: [{ id: "x", title: "Caso X", description: "Teste", images: [], url: null, publishedAt: "2026-01-01" }] },
};

describe("HomePage", () => {
  it("o botão de pausar o fundo fica no cabeçalho e vem oculto no HTML (sem JS não há animação)", () => {
    const html = renderToStaticMarkup(<HomePage content={site} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const toggle = doc.querySelector(".site-header .motion-toggle")!;
    expect(toggle).not.toBeNull();
    expect(toggle.hasAttribute("hidden")).toBe(true);
    expect(toggle.closest("[aria-hidden]")).toBeNull();
  });

  it("tem um único h1 e um h2 por seção", () => {
    render(<HomePage content={site} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      site.about.title,
      site.solutions.title,
      site.process.title,
    ]);
  });

  it("sem links órfãos, com e sem canal validado", () => {
    const { container, unmount } = render(<HomePage content={site} />);
    internalLinksResolve(container);
    unmount();
    internalLinksResolve(render(<HomePage content={withChannel} />).container);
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

  it("sem canal validado, a seção de contato e seus links no menu e no rodapé não aparecem", () => {
    const { container } = render(<HomePage content={site} />);
    expect(document.getElementById("contato")).toBeNull();
    expect(container.querySelectorAll('a[href="#contato"]')).toHaveLength(0);
    expect(container.textContent).not.toMatch(/sendo preparados|em breve/i);
  });

  it("com canal validado, a seção e os links de menu e rodapé aparecem juntos", () => {
    const { container } = render(<HomePage content={withChannel} />);
    const contato = document.getElementById("contato")!;
    expect(within(contato).getByRole("heading", { level: 2 })).toHaveTextContent(site.contact.title);
    expect(within(document.getElementById("menu-principal")!).getByText("Contato")).toHaveAttribute("href", "#contato");
    const footer = screen.getByRole("navigation", { name: "Rodapé" });
    expect(within(footer).getByRole("link", { name: "Contato" })).toHaveAttribute("href", "#contato");
    expect(container.querySelectorAll('a[href="#contato"]')).toHaveLength(2);
  });

  it("exibe canais externos com abertura segura", () => {
    render(<HomePage content={withChannel} />);
    expect(screen.getByText("Canal teste")).toBeVisible();
    const link = screen.getByRole("link", { name: "Pedir orçamento" });
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("esconde a grade de diferenciais sem fatos aprovados", () => {
    render(<HomePage content={site} />);
    expect(document.querySelector("#sobre .item-grid")).toBeNull();
  });

  it("serviços: 4 cartões com título e uma frase, logo depois do Sobre", () => {
    render(<HomePage content={site} />);
    const section = document.getElementById("solucoes")!;
    expect(section.previousElementSibling).toHaveAttribute("id", "sobre");
    expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent("O que fazemos");
    const cards = within(section).getAllByRole("listitem");
    expect(cards.map((c) => within(c).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Sistemas",
      "Sites",
      "Softwares",
      "Automações",
    ]);
    for (const [i, card] of cards.entries()) expect(card).toHaveTextContent(site.solutions.items[i].text);
    const nav = document.getElementById("menu-principal")!;
    expect(within(nav).getByText("Serviços")).toHaveAttribute("href", "#solucoes");
  });

  it("processo: lista ordenada de etapas, entre serviços e projetos", () => {
    render(<HomePage content={withProjects} />);
    const section = document.getElementById("processo")!;
    expect(section.previousElementSibling).toHaveAttribute("id", "solucoes");
    expect(section.nextElementSibling).toHaveAttribute("id", "projetos");
    const list = section.querySelector("ol")!;
    expect(list).not.toBeNull();
    const steps = within(list).getAllByRole("listitem");
    expect(steps.map((s) => within(s).getByRole("heading", { level: 3 }).textContent)).toEqual([
      "Entender",
      "Construir",
      "Entregar",
    ]);
    // O número da etapa é visual (a lista ordenada já diz a ordem).
    expect(steps[0].querySelector(".process__number")).toHaveAttribute("aria-hidden", "true");
    expect(steps[0].querySelector(".process__number")).toHaveTextContent("01");
    const nav = document.getElementById("menu-principal")!;
    expect(within(nav).getByText("Processo")).toHaveAttribute("href", "#processo");
  });

  it("sem serviços nem etapas, as duas seções e seus links somem", () => {
    const empty: SiteContent = {
      ...site,
      solutions: { ...site.solutions, items: [] },
      process: { ...site.process, steps: [] },
    };
    const { container } = render(<HomePage content={empty} />);
    expect(document.getElementById("solucoes")).toBeNull();
    expect(document.getElementById("processo")).toBeNull();
    expect(container.querySelectorAll('a[href="#solucoes"], a[href="#processo"]')).toHaveLength(0);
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

  it("fundo: rede estática no HTML, planeta ASCII na abertura e desenhos nas transições, sempre decorativos", () => {
    const { container } = render(<HomePage content={site} />);
    expect(container.querySelector(".bg .bg__static")).not.toBeNull();
    const figure = container.querySelector<HTMLElement>("pre.ascii-planet")!;
    // Planeta em faixa própria depois do texto da abertura; a logo saiu do
    // centro (fica só no cabeçalho e no rodapé) e a figura antiga não volta.
    const band = figure.closest(".hero__planet")!;
    expect(band).not.toBeNull();
    expect(band.parentElement).toHaveAttribute("id", "inicio");
    expect(band.previousElementSibling).toHaveClass("hero__inner");
    expect(figure.closest(".hero__text")).toBeNull();
    expect(container.querySelector("#inicio img, #inicio svg, .hero__symbol, .hero__mark")).toBeNull();
    expect(container.querySelectorAll(".site-header__logo, .site-footer__logo")).toHaveLength(2);
    expect(container.querySelector(".ascii-figure")).toBeNull();
    const art = Array.from(container.querySelectorAll<HTMLElement>("pre.ascii"));
    expect(art.map((el) => el.className)).toEqual(["ascii ascii--transition-a", "ascii ascii--transition-b"]);
    expect(art[0].closest(".ascii-transition")?.previousElementSibling).toHaveAttribute("id", "inicio");
    expect(art[0].closest(".ascii-transition")?.nextElementSibling).toHaveAttribute("id", "sobre");
    expect(art[1].closest(".ascii-transition")?.nextElementSibling).toBeNull();
    art.push(figure);
    // Nada do ASCII aparece para leitores de tela.
    for (const el of art) expect(el.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
