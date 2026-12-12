import { render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { Logo } from "./Logo";
import { SYMBOL_PATH, SYMBOL_VIEWBOX } from "@/brand/symbolPath";

describe("Logo", () => {
  it("preserva a proporção do símbolo original (250 × 284 px)", () => {
    const [, , w, h] = SYMBOL_VIEWBOX.split(" ").map(Number);
    expect(w / h).toBeCloseTo(250 / 284, 3);
  });

  it("é decorativo por padrão", () => {
    const { container } = render(<Logo />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("vira imagem com nome quando recebe título", () => {
    render(<Logo title="Base7" />);
    expect(screen.getByRole("img", { name: "Base7" })).toBeInTheDocument();
  });

  it("os arquivos públicos usam o mesmo desenho", () => {
    for (const file of ["public/brand/base7-symbol.svg", "src/app/icon.svg"]) {
      expect(readFileSync(file, "utf8"), file).toContain(SYMBOL_PATH);
    }
  });
});
