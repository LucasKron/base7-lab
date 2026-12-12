import { approach, chooseMode, DEPTH_PX, isSettled, pointerToVars, REST, scrollToVars } from "./backgroundMotion";

describe("chooseMode", () => {
  it("movimento reduzido sempre vence", () => {
    expect(chooseMode({ reducedMotion: true, finePointer: true })).toBe("static");
    expect(chooseMode({ reducedMotion: true, finePointer: false })).toBe("static");
  });
  it("ponteiro fino usa luz por ponteiro; toque usa rolagem", () => {
    expect(chooseMode({ reducedMotion: false, finePointer: true })).toBe("pointer");
    expect(chooseMode({ reducedMotion: false, finePointer: false })).toBe("scroll");
  });
});

describe("pointerToVars", () => {
  it("centro da tela = luz no centro, sem deslocamento", () => {
    expect(pointerToVars(500, 400, 1000, 800)).toEqual({ x: 50, y: 50, dx: -0, dy: -0 });
  });
  it("cantos geram deslocamento máximo oposto", () => {
    expect(pointerToVars(0, 0, 1000, 800)).toEqual({ x: 0, y: 0, dx: DEPTH_PX, dy: DEPTH_PX });
    expect(pointerToVars(1000, 800, 1000, 800)).toEqual({ x: 100, y: 100, dx: -DEPTH_PX, dy: -DEPTH_PX });
  });
  it("limita valores fora da tela e trata viewport vazia", () => {
    expect(pointerToVars(-50, 9999, 1000, 800)).toMatchObject({ x: 0, y: 100 });
    expect(pointerToVars(10, 10, 0, 0)).toEqual(REST);
  });
});

describe("scrollToVars", () => {
  it("no topo fica no ponto de repouso", () => {
    const v = scrollToVars(0, 3000, 800);
    expect(v.x).toBeCloseTo(REST.x);
    expect(v.y).toBeCloseTo(REST.y);
  });
  it("no fim da página a luz desceu e a profundidade ficou no limite", () => {
    const v = scrollToVars(2200, 3000, 800);
    expect(v.y).toBeCloseTo(REST.y + 50);
    expect(Math.abs(v.dy)).toBeCloseTo(DEPTH_PX);
  });
  it("página curta não divide por zero", () => {
    expect(Number.isFinite(scrollToVars(0, 500, 800).y)).toBe(true);
  });
});

describe("approach / isSettled", () => {
  it("converge para o alvo", () => {
    const target = { x: 10, y: 90, dx: 5, dy: -5 };
    let v = { ...REST };
    for (let i = 0; i < 200; i++) v = approach(v, target);
    expect(isSettled(v, target)).toBe(true);
  });
});
