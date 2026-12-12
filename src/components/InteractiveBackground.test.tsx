import { act, render } from "@testing-library/react";
import { MOTION_KEY, resetMotionPreference, setMotionPaused } from "@/lib/motionPreference";
import { InteractiveBackground } from "./InteractiveBackground";

const network = vi.hoisted(() => ({
  stop: vi.fn(),
  start: vi.fn(),
  fail: false,
}));

vi.mock("@/lib/networkCanvas", () => ({
  startNetwork: (opts: { host: HTMLElement; pointer: boolean }) => {
    if (network.fail) throw new Error("Canvas 2D indisponível");
    network.start(opts);
    opts.host.dataset.network = "live";
    return {
      stop: () => {
        network.stop();
        opts.host.dataset.network = "static";
      },
    };
  },
}));

type Listener = () => void;

function mockMedia({ reduced, fine }: { reduced: boolean; fine: boolean }) {
  const listeners: Record<string, Listener[]> = {};
  const state = { reduced, fine };
  window.matchMedia = vi.fn().mockImplementation((query: string) => {
    const key = query.includes("reduced-motion") ? "reduced" : "fine";
    return {
      get matches() {
        return state[key];
      },
      media: query,
      addEventListener: (_: string, fn: Listener) => (listeners[key] ??= []).push(fn),
      removeEventListener: vi.fn(),
    };
  });
  return {
    set(key: "reduced" | "fine", value: boolean) {
      state[key] = value;
      listeners[key]?.forEach((fn) => fn());
    },
  };
}

/** Passa o tempo de espera "depois do conteúdo" e resolve o import dinâmico. */
async function letNetworkLoad() {
  await act(async () => {
    vi.advanceTimersByTime(500);
    await vi.dynamicImportSettled();
  });
}

describe("InteractiveBackground", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout"] });
    network.start.mockClear();
    network.stop.mockClear();
    network.fail = false;
    window.localStorage.clear();
    resetMotionPreference();
  });
  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    resetMotionPreference();
    // @ts-expect-error limpeza do mock
    delete window.matchMedia;
  });

  it("é decorativo: fora dos leitores de tela e sem capturar cliques", () => {
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector(".bg")!;
    expect(bg).toHaveAttribute("aria-hidden", "true");
    expect(bg.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
    expect(bg.querySelector("canvas.bg__canvas")).not.toBeNull();
  });

  it("o HTML já traz a versão estática recebida em children", () => {
    const { container } = render(
      <InteractiveBackground>
        <svg className="bg__static" />
      </InteractiveBackground>,
    );
    const bg = container.querySelector(".bg")!;
    expect(bg.querySelector(".bg__static")).not.toBeNull();
    expect(bg).toHaveAttribute("data-network", "static");
  });

  it("sem matchMedia (ou sem JS) fica estático e não carrega a rede", async () => {
    const { container } = render(<InteractiveBackground />);
    await letNetworkLoad();
    expect(container.querySelector(".bg")).toHaveAttribute("data-mode", "static");
    expect(network.start).not.toHaveBeenCalled();
  });

  it("com movimento reduzido fica estático, sem rede animada e ignorando o ponteiro", async () => {
    mockMedia({ reduced: true, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    expect(bg.dataset.mode).toBe("static");
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 0 }));
      vi.advanceTimersByTime(1000);
    });
    await letNetworkLoad();
    expect(bg.style.getPropertyValue("--bg-x")).toBe("70.00%");
    expect(network.start).not.toHaveBeenCalled();
    expect(bg.dataset.network).toBe("static");
  });

  it("a rede só começa depois do conteúdo, de forma assíncrona", async () => {
    mockMedia({ reduced: false, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    expect(network.start).not.toHaveBeenCalled();
    expect(bg.dataset.network).toBe("static");
    await letNetworkLoad();
    expect(network.start).toHaveBeenCalledTimes(1);
    expect(network.start.mock.calls[0][0]).toMatchObject({ pointer: true, host: bg });
    expect(bg.dataset.network).toBe("live");
  });

  it("no toque, a rede roda sem linhas ao ponteiro e a luz segue a rolagem", async () => {
    mockMedia({ reduced: false, fine: false });
    const { container } = render(<InteractiveBackground />);
    expect(container.querySelector(".bg")).toHaveAttribute("data-mode", "scroll");
    await letNetworkLoad();
    expect(network.start.mock.calls[0][0]).toMatchObject({ pointer: false });
  });

  it("ao ativar movimento reduzido, para a rede e volta ao estático", async () => {
    const media = mockMedia({ reduced: false, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    await letNetworkLoad();
    act(() => media.set("reduced", true));
    expect(network.stop).toHaveBeenCalledTimes(1);
    expect(bg.dataset.mode).toBe("static");
    expect(bg.dataset.network).toBe("static");
  });

  it("se o efeito falhar, a versão estática continua", async () => {
    network.fail = true;
    mockMedia({ reduced: false, fine: true });
    const { container } = render(<InteractiveBackground />);
    await letNetworkLoad();
    await act(async () => {});
    expect(container.querySelector(".bg")).toHaveAttribute("data-network", "static");
  });

  it("ao desmontar antes de carregar, não inicia a rede", async () => {
    mockMedia({ reduced: false, fine: true });
    const { unmount } = render(<InteractiveBackground />);
    unmount();
    await letNetworkLoad();
    expect(network.start).not.toHaveBeenCalled();
  });

  it("ao pausar, para a rede e volta ao estático; ao reativar, a rede volta", async () => {
    mockMedia({ reduced: false, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    await letNetworkLoad();
    expect(bg.dataset.network).toBe("live");

    act(() => setMotionPaused(true));
    expect(network.stop).toHaveBeenCalledTimes(1);
    expect(bg.dataset).toMatchObject({ mode: "static", network: "static", paused: "true" });
    expect(document.documentElement).toHaveAttribute("data-motion-paused");
    act(() => {
      window.dispatchEvent(new MouseEvent("pointermove", { clientX: 0, clientY: 0 }));
      vi.advanceTimersByTime(1000);
    });
    expect(bg.style.getPropertyValue("--bg-x")).toBe("70.00%");

    act(() => setMotionPaused(false));
    expect(bg.dataset.mode).toBe("pointer");
    expect(bg.dataset.paused).toBeUndefined();
    expect(document.documentElement).not.toHaveAttribute("data-motion-paused");
    await letNetworkLoad();
    expect(network.start).toHaveBeenCalledTimes(2);
    expect(bg.dataset.network).toBe("live");
  });

  it("pausa salva antes de carregar: a rede nem começa", async () => {
    window.localStorage.setItem(MOTION_KEY, "pausado");
    mockMedia({ reduced: false, fine: false });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    await letNetworkLoad();
    expect(network.start).not.toHaveBeenCalled();
    expect(bg.dataset).toMatchObject({ mode: "static", paused: "true" });
    act(() => {
      window.dispatchEvent(new Event("scroll"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await letNetworkLoad();
    expect(network.start).not.toHaveBeenCalled();
  });

  it("com movimento reduzido, a pausa salva não muda nada (já é estático)", () => {
    window.localStorage.setItem(MOTION_KEY, "pausado");
    mockMedia({ reduced: true, fine: true });
    const { container } = render(<InteractiveBackground />);
    const bg = container.querySelector<HTMLElement>(".bg")!;
    expect(bg.dataset.mode).toBe("static");
    expect(bg.dataset.paused).toBeUndefined();
  });

  it("marca movimento ativo na raiz só quando algo anima", async () => {
    const root = document.documentElement;
    mockMedia({ reduced: false, fine: true });
    const { unmount } = render(<InteractiveBackground />);
    expect(root).toHaveAttribute("data-motion-live");

    act(() => setMotionPaused(true));
    expect(root).not.toHaveAttribute("data-motion-live");
    act(() => setMotionPaused(false));
    expect(root).toHaveAttribute("data-motion-live");

    unmount();
    expect(root).not.toHaveAttribute("data-motion-live");
  });

  it("sem sinal de movimento ativo com movimento reduzido ou pausa salva", () => {
    const root = document.documentElement;
    mockMedia({ reduced: true, fine: true });
    const first = render(<InteractiveBackground />);
    expect(root).not.toHaveAttribute("data-motion-live");
    first.unmount();

    window.localStorage.setItem(MOTION_KEY, "pausado");
    mockMedia({ reduced: false, fine: false });
    render(<InteractiveBackground />);
    expect(root).not.toHaveAttribute("data-motion-live");
  });

  it("ao desmontar, tira o atributo de pausa da raiz", () => {
    window.localStorage.setItem(MOTION_KEY, "pausado");
    mockMedia({ reduced: false, fine: true });
    const { unmount } = render(<InteractiveBackground />);
    expect(document.documentElement).toHaveAttribute("data-motion-paused");
    unmount();
    expect(document.documentElement).not.toHaveAttribute("data-motion-paused");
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
});
