import { render } from "@testing-library/react";
import { ASCII_ART, AsciiArt, AsciiTransition } from "./AsciiArt";

describe("AsciiArt", () => {
  it("usa só caracteres ASCII imprimíveis e desenhos pequenos", () => {
    for (const lines of Object.values(ASCII_ART)) {
      expect(lines.length).toBeLessThanOrEqual(8);
      for (const line of lines) {
        expect(line).toMatch(/^[\x20-\x7e]*$/);
        expect(line.length).toBeLessThanOrEqual(28);
      }
    }
  });

  it("é decorativo: fora dos leitores de tela e sem elementos interativos", () => {
    const { container } = render(<AsciiArt variant="transition-a" className="extra" />);
    const pre = container.querySelector("pre")!;
    expect(pre).toHaveAttribute("aria-hidden", "true");
    expect(pre).toHaveClass("ascii", "ascii--transition-a", "extra");
    // O desenho vem do CSS (data-art), não é texto da página.
    expect(pre.textContent).toBe("");
    expect(pre).toHaveAttribute("data-art", ASCII_ART["transition-a"].join("\n"));
  });

  it("a transição fica numa faixa própria, também oculta", () => {
    const { container } = render(<AsciiTransition variant="transition-a" />);
    const band = container.firstElementChild!;
    expect(band).toHaveClass("ascii-transition");
    expect(band).toHaveAttribute("aria-hidden", "true");
    expect(band.querySelector("pre.ascii--transition-a")).not.toBeNull();
  });
});
