import { READING_SELECTOR, startNetwork } from "./networkCanvas";
import { seededRandom } from "./network";

function fakeContext() {
  const calls = { stroke: 0, fill: 0, clear: 0 };
  const ctx = {
    setTransform: vi.fn(),
    clearRect: vi.fn(() => calls.clear++),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(() => calls.stroke++),
    fill: vi.fn(() => calls.fill++),
    lineWidth: 0,
    globalAlpha: 1,
    strokeStyle: "",
    fillStyle: "",
  };
  return { ctx, calls };
}

function setup({ pointer = true, width = 1280, height = 800 } = {}) {
  const host = document.createElement("div");
  Object.defineProperty(host, "clientWidth", { value: width });
  Object.defineProperty(host, "clientHeight", { value: height });
  const canvas = document.createElement("canvas");
  const { ctx, calls } = fakeContext();
  canvas.getContext = vi.fn(() => ctx) as unknown as HTMLCanvasElement["getContext"];
  document.body.append(host);
  const handle = startNetwork({ canvas, host, pointer, random: seededRandom(3) });
  return { host, canvas, ctx, calls, handle };
}

const setHidden = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
  document.dispatchEvent(new Event("visibilitychange"));
};

describe("startNetwork", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "performance"] });
  });
  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.body.innerHTML = "";
  });

  it("falha de forma controlada sem Canvas 2D (quem chama mantém a versão estática)", () => {
    const canvas = document.createElement("canvas");
    canvas.getContext = vi.fn(() => null) as unknown as HTMLCanvasElement["getContext"];
    expect(() => startNetwork({ canvas, host: document.createElement("div"), pointer: true })).toThrow();
  });

  it("dimensiona pelo fundo, limita a densidade de pixels e desenha pontos e linhas", () => {
    const { host, canvas, calls } = setup();
    expect(host.dataset.network).toBe("live");
    expect(Number(host.dataset.points)).toBeLessThanOrEqual(96);
    expect(canvas.width).toBe(1280 + 32);
    expect(canvas.height).toBe(800 + 32);
    expect(Number(host.dataset.links)).toBeGreaterThan(0);
    // Desenho em lote: poucos traços por quadro, não um por linha ou ponto.
    expect(calls.fill).toBeGreaterThan(0);
    expect(calls.fill).toBeLessThanOrEqual(20);
    expect(calls.stroke).toBeLessThanOrEqual(20);
  });

  it("no toque usa menos pontos", () => {
    const touch = setup({ pointer: false, width: 390, height: 844 });
    expect(Number(touch.host.dataset.points)).toBeLessThanOrEqual(32);
  });

  it("anima: conexões surgem e somem com o tempo", () => {
    const { host } = setup();
    const initial = Number(host.dataset.linksFormed);
    expect(host.dataset.linksBroken).toBe("0");
    for (let i = 0; i < 400; i++) vi.advanceTimersByTime(16);
    expect(Number(host.dataset.linksFormed)).toBeGreaterThan(initial);
    expect(Number(host.dataset.linksBroken)).toBeGreaterThan(0);
  });

  it("pausa com a aba oculta e retoma ao voltar", () => {
    const { host, calls } = setup();
    vi.advanceTimersByTime(200);
    setHidden(true);
    expect(host.dataset.network).toBe("paused");
    const frozen = calls.clear;
    vi.advanceTimersByTime(2000);
    expect(calls.clear).toBe(frozen);
    setHidden(false);
    expect(host.dataset.network).toBe("live");
    vi.advanceTimersByTime(200);
    expect(calls.clear).toBeGreaterThan(frozen);
  });

  it("stop para tudo e devolve o fundo ao estado estático", () => {
    const { host, calls, handle } = setup();
    handle.stop();
    expect(host.dataset.network).toBe("static");
    const after = calls.clear;
    vi.advanceTimersByTime(2000);
    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(500);
    expect(calls.clear).toBe(after);
  });

  it("apaga a rede sobre os elementos de leitura", () => {
    expect(READING_SELECTOR).toContain(".hero__text > *");
    expect(READING_SELECTOR).toContain(".section__head > *");
    const text = document.createElement("p");
    text.className = "section__body";
    text.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 }) as DOMRect;
    document.body.append(text);
    const { ctx } = setup();
    // Todos os pontos ficam sobre o texto: opacidade perto do mínimo configurado.
    expect(ctx.globalAlpha).toBeGreaterThan(0);
    expect(ctx.globalAlpha).toBeLessThan(0.1);
  });
});
