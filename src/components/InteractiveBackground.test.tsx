import { act, render } from "@testing-library/react";
import { InteractiveBackground } from "./InteractiveBackground";

function mockMedia({ reduced, fine }: { reduced: boolean; fine: boolean }) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: query.includes("reduced-motion") ? reduced : fine,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

describe("InteractiveBackground", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  });
  afterEach(() => {
    vi.useRealTimers();
    // @ts-expect-error limpeza do mock
    delete window.matchMedia;
  });

  it("é decorativo: fora dos leitores de tela e sem capturar cliques", () => {
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector(".bg")!;
    expect(bg).toHaveAttribute("aria-hidden", "true");
    expect(bg.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
  });

  it("sem matchMedia (ou sem JS) fica estático", () => {
    const { container } = render(<InteractiveBackground />);
    expect(container.querySelector(".bg")).toHaveAttribute("data-mode", "static");
  });

  it("com movimento reduzido fica estático e ignora o ponteiro", () => {
    mockMedia({ reduced: true, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    expect(bg.dataset.mode).toBe("static");
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 0 }));
      vi.advanceTimersByTime(1000);
    });
    expect(bg.style.getPropertyValue("--bg-x")).toBe("70.00%");
  });

  it("com ponteiro fino, a luz segue o cursor", () => {
    mockMedia({ reduced: false, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    expect(bg.dataset.mode).toBe("pointer");
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 0 }));
      vi.advanceTimersByTime(3000);
    });
    expect(parseFloat(bg.style.getPropertyValue("--bg-x"))).toBeLessThan(5);
  });

  it("no toque, usa a variação por rolagem", () => {
    mockMedia({ reduced: false, fine: false });
    const { container } = render(<InteractiveBackground />);
    expect(container.querySelector(".bg")).toHaveAttribute("data-mode", "scroll");
  });
});
