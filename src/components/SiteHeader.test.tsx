import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteHeader } from "./SiteHeader";

const sections = [
  { id: "sobre", label: "Sobre" },
  { id: "contato", label: "Contato" },
];

// O jsdom esconde o popover fechado da árvore acessível, então o menu é
// localizado pelo id.
const getNav = () => document.getElementById("menu-principal")!;

// O jsdom não implementa a abertura do popover; o comportamento nativo é coberto no e2e.
// Aqui simulamos o evento `toggle` que o navegador dispara.
function toggleMenu(nav: HTMLElement, newState: "open" | "closed") {
  const event = new Event("toggle");
  Object.assign(event, { newState, oldState: newState === "open" ? "closed" : "open" });
  act(() => {
    nav.dispatchEvent(event);
  });
}

describe("SiteHeader", () => {
  it("no HTML do servidor, o menu já é um popover nativo controlado pelo botão", () => {
    const html = renderToStaticMarkup(<SiteHeader name="Base7" sections={sections} />);
    const doc = new DOMParser().parseFromString(html, "text/html");
    const nav = doc.querySelector("nav")!;
    const toggle = doc.querySelector(".site-header__toggle")!;
    const close = doc.querySelector(".site-header__close")!;
    expect(nav.getAttribute("popover")).toBe("auto");
    expect(nav.id).toBe("menu-principal");
    expect(toggle.getAttribute("popovertarget")).toBe("menu-principal");
    expect(close.getAttribute("popovertarget")).toBe("menu-principal");
    expect(close.getAttribute("popovertargetaction")).toBe("hide");
    // Sem aria-expanded fixo: antes da hidratação o navegador informa o estado real.
    expect(toggle.hasAttribute("aria-expanded")).toBe(false);
  });

  it("depois da hidratação, aria-expanded acompanha o popover e o foco vai para Fechar", () => {
    render(<SiteHeader name="Base7" sections={sections} />);
    const toggle = screen.getByRole("button", { name: "Menu" });
    const nav = getNav();
    // O jsdom não foca elementos de um popover fechado; verificamos a chamada.
    const focus = vi.spyOn(within(nav).getByText("Fechar"), "focus");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "menu-principal");

    toggleMenu(nav, "open");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(focus).toHaveBeenCalledTimes(1);

    toggleMenu(nav, "closed");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("fecha o popover ao escolher um link", () => {
    render(<SiteHeader name="Base7" sections={sections} />);
    const nav = getNav();
    const hidePopover = vi.fn(() => toggleMenu(nav, "closed"));
    Object.assign(nav, { hidePopover });

    toggleMenu(nav, "open");
    fireEvent.click(within(nav).getByText("Contato"));
    expect(hidePopover).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Menu" })).toHaveAttribute("aria-expanded", "false");
  });

  it("não tenta fechar quando o menu já está fechado (telas largas)", () => {
    render(<SiteHeader name="Base7" sections={sections} />);
    const nav = getNav();
    const hidePopover = vi.fn();
    Object.assign(nav, { hidePopover });
    fireEvent.click(within(nav).getByText("Sobre"));
    expect(hidePopover).not.toHaveBeenCalled();
  });

  it("controles extras ficam no fim da barra, depois da navegação", () => {
    const { container } = render(
      <SiteHeader name="Base7" sections={sections}>
        <button type="button">Extra</button>
      </SiteHeader>,
    );
    const inner = container.querySelector(".site-header__inner")!;
    expect(inner.lastElementChild).toBe(screen.getByRole("button", { name: "Extra" }));
    expect(inner.lastElementChild?.previousElementSibling).toBe(getNav());
  });
});
