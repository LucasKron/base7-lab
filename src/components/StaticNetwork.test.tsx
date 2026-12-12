import { render } from "@testing-library/react";
import { StaticNetwork } from "./StaticNetwork";

describe("StaticNetwork", () => {
  it("gera um SVG leve, igual a cada renderização", () => {
    const a = render(<StaticNetwork />).container.innerHTML;
    const b = render(<StaticNetwork />).container.innerHTML;
    expect(a).toBe(b);
    const { container } = render(<StaticNetwork />);
    const svg = container.querySelector("svg.bg__static")!;
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.querySelectorAll("path").length).toBeLessThanOrEqual(8);
    expect(svg.querySelectorAll("a, [tabindex], text").length).toBe(0);
  });
});
