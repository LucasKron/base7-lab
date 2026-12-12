import { describe, expect, it } from "vitest";
import {
  alphaLevel,
  buildStaticNetwork,
  computeLinks,
  configFor,
  createPoints,
  distanceToRect,
  linkStrength,
  readingWeight,
  seededRandom,
  smoothstep,
  stepPoints,
  type Point,
} from "./network";

const pt = (x: number, y: number): Point => ({ x, y, vx: 0, vy: 0, r: 1 });

describe("smoothstep / linkStrength", () => {
  it("vai de 0 a 1 sem saltos e é monótona", () => {
    expect(smoothstep(-1)).toBe(0);
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(2)).toBe(1);
    expect(smoothstep(0.5)).toBeCloseTo(0.5);
    let prev = 0;
    for (let t = 0; t <= 1; t += 0.05) {
      const v = smoothstep(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it("conexão some suavemente perto da distância máxima (sem estalo)", () => {
    expect(linkStrength(0, 100)).toBe(1);
    expect(linkStrength(100, 100)).toBe(0);
    expect(linkStrength(150, 100)).toBe(0);
    expect(linkStrength(99, 100)).toBeLessThan(0.001);
    expect(linkStrength(1, 100)).toBeGreaterThan(0.999);
    expect(linkStrength(50, 0)).toBe(0);
  });
});

describe("configFor", () => {
  it("limita densidade e conexões pelo tamanho da tela", () => {
    const small = configFor(1024, 700, { coarse: false });
    const huge = configFor(3840, 2160, { coarse: false });
    expect(small.count).toBeGreaterThanOrEqual(36);
    expect(huge.count).toBeLessThanOrEqual(96);
    expect(huge.maxLinks).toBeLessThanOrEqual(220);
    expect(huge.linkDistance).toBeLessThanOrEqual(165);
  });

  it("simplifica no celular ou com toque: menos pontos, 30 fps, sem linhas ao ponteiro", () => {
    const phone = configFor(390, 844, { coarse: true });
    const desk = configFor(1440, 900, { coarse: false });
    expect(phone.count).toBeLessThanOrEqual(32);
    expect(phone.count).toBeLessThan(desk.count);
    expect(phone.maxLinks).toBeLessThan(desk.maxLinks);
    expect(phone.fps).toBe(30);
    expect(phone.pointerLinks).toBe(false);
    expect(desk.pointerLinks).toBe(true);
    expect(configFor(1440, 900, { coarse: true }).fps).toBe(30);
  });

  it("não quebra com tamanho zero", () => {
    expect(configFor(0, 0, { coarse: false }).count).toBe(14);
  });
});

describe("seededRandom / createPoints", () => {
  it("é determinístico e fica em [0, 1)", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    for (let i = 0; i < 200; i++) {
      const v = a();
      expect(v).toBe(b());
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("cria pontos dentro da área e com velocidade limitada", () => {
    const pts = createPoints(50, 800, 600, 10, seededRandom(1));
    expect(pts).toHaveLength(50);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(800);
      expect(p.y).toBeLessThan(600);
      expect(Math.abs(p.vx)).toBeLessThanOrEqual(10);
      expect(Math.abs(p.vy)).toBeLessThanOrEqual(10);
    }
  });
});

describe("stepPoints", () => {
  it("move pela velocidade e dá a volta fora da vista", () => {
    const p = { x: 10, y: 10, vx: 20, vy: -5, r: 1 };
    stepPoints([p], 0.5, 100, 100, 20);
    expect(p.x).toBeCloseTo(20);
    expect(p.y).toBeCloseTo(7.5);

    const edge = { x: 119, y: -19, vx: 10, vy: -10, r: 1 };
    stepPoints([edge], 0.2, 100, 100, 20);
    expect(edge.x).toBeCloseTo(-19);
    expect(edge.y).toBeCloseTo(119);
  });
});

describe("pesos de leitura", () => {
  const text = { left: 100, top: 100, right: 300, bottom: 200 };

  it("distanceToRect é 0 dentro e euclidiana fora", () => {
    expect(distanceToRect(150, 150, text)).toBe(0);
    expect(distanceToRect(300, 250, text)).toBe(50);
    expect(distanceToRect(330, 240, text)).toBe(50);
  });

  it("fica no mínimo sobre o texto e volta a 1 longe dele", () => {
    expect(readingWeight(200, 150, [text], 0.1)).toBeCloseTo(0.1);
    expect(readingWeight(200, 150 + 50 + 14 + 90, [text], 0.1)).toBe(1);
    expect(readingWeight(800, 800, [], 0.1)).toBe(1);
    const mid = readingWeight(200, 200 + 14 + 45, [text], 0.1);
    expect(mid).toBeGreaterThan(0.1);
    expect(mid).toBeLessThan(1);
  });
});

describe("computeLinks", () => {
  it("liga só pontos próximos, com opacidade pela distância", () => {
    const links = computeLinks([pt(0, 0), pt(30, 0), pt(500, 500)], 100, 50, 0.5);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({ a: 0, b: 1 });
    expect(links[0].alpha).toBeCloseTo(0.5 * linkStrength(30, 100));
  });

  it("conexões aparecem e somem ao longo do movimento", () => {
    const a = pt(0, 0);
    const b = { ...pt(200, 0), vx: -100 };
    const counts: number[] = [];
    for (let i = 0; i < 40; i++) {
      counts.push(computeLinks([a, b], 100, 10, 1).length);
      stepPoints([a, b], 0.1, 10_000, 10_000, 0);
    }
    const firstOn = counts.indexOf(1);
    expect(firstOn).toBeGreaterThan(0);
    expect(counts.lastIndexOf(1)).toBeLessThan(counts.length - 1);
  });

  it("respeita o teto de conexões", () => {
    const cluster = Array.from({ length: 20 }, (_, i) => pt(i, i));
    expect(computeLinks(cluster, 100, 7, 1)).toHaveLength(7);
  });

  it("apaga conexões sobre o texto", () => {
    const pts = [pt(0, 0), pt(20, 0)];
    const full = computeLinks(pts, 100, 10, 1)[0].alpha;
    const dim = computeLinks(pts, 100, 10, 1, () => 0.2)[0].alpha;
    expect(dim).toBeCloseTo(full * 0.2);
  });
});

describe("buildStaticNetwork", () => {
  it("é determinística (mesmo HTML no servidor e no navegador)", () => {
    expect(buildStaticNetwork()).toEqual(buildStaticNetwork());
    expect(buildStaticNetwork(8)).not.toEqual(buildStaticNetwork(7));
  });

  it("agrupa linhas e pontos em poucos caminhos com presença visível", () => {
    const net = buildStaticNetwork();
    expect(net.lines.length).toBeGreaterThan(0);
    expect(net.lines.length).toBeLessThanOrEqual(4);
    expect(net.dots.length).toBeLessThanOrEqual(4);
    const segments = net.lines.reduce((n, g) => n + (g.d.match(/M/g)?.length ?? 0), 0);
    expect(segments).toBeGreaterThan(40);
    expect(Math.max(...net.lines.map((g) => g.opacity))).toBeGreaterThanOrEqual(0.2);
    for (const g of [...net.lines, ...net.dots]) expect(g.d).toMatch(/^M[\d. LMh-]+$/);
  });
});

describe("alphaLevel", () => {
  it("quantiza a opacidade em faixas, com 0 para invisível", () => {
    expect(alphaLevel(0, 0.4, 20)).toBe(0);
    expect(alphaLevel(0.4, 0.4, 20)).toBe(20);
    expect(alphaLevel(0.9, 0.4, 20)).toBe(20);
    expect(alphaLevel(0.2, 0.4, 20)).toBe(10);
    expect(alphaLevel(0.004, 0.4, 20)).toBe(0);
    expect(alphaLevel(0.1, 0, 20)).toBe(0);
  });
});
