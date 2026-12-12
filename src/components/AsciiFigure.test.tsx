import { act, render } from "@testing-library/react";
import { STATIC_FRAME } from "@/lib/asciiFigure";
import { resetMotionPreference, setMotionPaused } from "@/lib/motionPreference";
import { AsciiFigure } from "./AsciiFigure";

type Raf = (t: number) => void;
let queue: Raf[] = [];
const originalMatchMedia = window.matchMedia;

function mockReduced(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes("reduce") ? reduce : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

/** Roda os quadros pendentes nos instantes dados (ms). */
function tick(...times: number[]) {
  for (const t of times) {
    const pending = queue;
    queue = [];
    act(() => pending.forEach((cb) => cb(t)));
  }
}

beforeEach(() => {
  queue = [];
  resetMotionPreference();
  window.localStorage.clear();
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
    queue.push(cb as Raf);
    return queue.length;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {
    queue = [];
  });
  mockReduced(false);
});

afterEach(() => {
  vi.restoreAllMocks();
  window.matchMedia = originalMatchMedia;
});

describe("AsciiFigure", () => {
  it("é decorativa: fora dos leitores de tela, sem texto selecionável, com a composição estática no HTML", () => {
    const { container } = render(<AsciiFigure className="extra" />);
    const pre = container.querySelector("pre")!;
    expect(pre).toHaveAttribute("aria-hidden", "true");
    expect(pre).toHaveClass("ascii-figure", "extra");
    expect(pre.textContent).toBe("");
    expect(pre.querySelector("a, button, input, [tabindex]")).toBeNull();
  });

  it("anima: os caracteres mudam entre dois instantes", () => {
    const { container } = render(<AsciiFigure />);
    const pre = container.querySelector("pre")!;
    expect(pre).toHaveAttribute("data-state", "animated");
    tick(1000, 1500);
    const first = pre.dataset.art;
    tick(2200);
    expect(pre.dataset.art).not.toBe(first);
    expect(Number(pre.dataset.frames)).toBeGreaterThanOrEqual(2);
  });

  it("desenha no máximo um quadro por passo (12 por segundo)", () => {
    const { container } = render(<AsciiFigure />);
    const pre = container.querySelector("pre")!;
    tick(1000, 1010, 1020, 1030, 1040);
    expect(pre.dataset.frames).toBe("1");
  });

  it("pausar congela na composição estática; reativar volta a animar", () => {
    const { container } = render(<AsciiFigure />);
    const pre = container.querySelector("pre")!;
    tick(1000, 1800);
    act(() => setMotionPaused(true));
    expect(pre).toHaveAttribute("data-state", "static");
    expect(pre.dataset.art).toBe(STATIC_FRAME);
    tick(3000, 4000);
    expect(pre.dataset.art).toBe(STATIC_FRAME);
    act(() => setMotionPaused(false));
    expect(pre).toHaveAttribute("data-state", "animated");
    tick(5000, 5600);
    expect(pre.dataset.art).not.toBe(STATIC_FRAME);
  });

  it("pausa salva antes de carregar: já começa estática", () => {
    setMotionPaused(true);
    resetMotionPreference();
    const { container } = render(<AsciiFigure />);
    expect(container.querySelector("pre")).toHaveAttribute("data-state", "static");
    expect(queue).toHaveLength(0);
  });

  it("movimento reduzido: composição estática, sem quadros", () => {
    mockReduced(true);
    const { container } = render(<AsciiFigure />);
    const pre = container.querySelector("pre")!;
    expect(pre).toHaveAttribute("data-state", "static");
    expect(pre.dataset.art).toBe(STATIC_FRAME);
    expect(queue).toHaveLength(0);
  });

  it("sem matchMedia (não há botão de pausa): fica estática", () => {
    // @ts-expect-error simulando navegador sem matchMedia
    delete window.matchMedia;
    const { container } = render(<AsciiFigure />);
    expect(container.querySelector("pre")).toHaveAttribute("data-state", "static");
    expect(queue).toHaveLength(0);
  });

  it("com a aba oculta para de desenhar e volta ao reaparecer", () => {
    render(<AsciiFigure />);
    expect(queue).toHaveLength(1);
    const setHidden = (h: boolean) => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
      act(() => document.dispatchEvent(new Event("visibilitychange")));
    };
    setHidden(true);
    expect(queue).toHaveLength(0);
    setHidden(false);
    expect(queue).toHaveLength(1);
    // @ts-expect-error volta ao getter padrão do jsdom
    delete document.hidden;
  });

  it("fora da tela para de desenhar e volta ao reaparecer", () => {
    let callback: IntersectionObserverCallback = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      vi.fn(function (this: unknown, cb: IntersectionObserverCallback) {
        callback = cb;
        return { observe, disconnect, unobserve: vi.fn() };
      }),
    );
    const { container, unmount } = render(<AsciiFigure />);
    const pre = container.querySelector("pre")!;
    expect(observe).toHaveBeenCalledWith(pre);
    act(() => callback([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(queue).toHaveLength(0);
    act(() => callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(queue).toHaveLength(1);
    unmount();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
