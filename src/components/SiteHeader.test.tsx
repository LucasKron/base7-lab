import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SiteHeader } from "./SiteHeader";

const sections = [
  { id: "sobre", label: "Sobre" },
  { id: "contato", label: "Contato" },
];

describe("SiteHeader", () => {
  it("abre e fecha o menu pelo botão, atualizando aria-expanded", async () => {
    const user = userEvent.setup();
    render(<SiteHeader name="Base7" sections={sections} />);
    const toggle = screen.getByRole("button", { name: "Abrir menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "menu-principal");
    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Fechar menu" })).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("fecha com Esc e devolve o foco ao botão", async () => {
    const user = userEvent.setup();
    render(<SiteHeader name="Base7" sections={sections} />);
    const toggle = screen.getByRole("button", { name: "Abrir menu" });
    await user.click(toggle);
    await user.tab();
    await user.keyboard("{Escape}");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
  });

  it("fecha ao escolher um link", async () => {
    const user = userEvent.setup();
    render(<SiteHeader name="Base7" sections={sections} />);
    await user.click(screen.getByRole("button", { name: "Abrir menu" }));
    await user.click(screen.getByRole("link", { name: "Contato" }));
    expect(screen.getByRole("button", { name: "Abrir menu" })).toHaveAttribute("aria-expanded", "false");
  });
});
