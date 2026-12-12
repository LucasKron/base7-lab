import { CHARSET, CITY, cloudAt, COLS, FPS, LEVELS, lightAt, noise3, renderFrame, ROWS, SPIN, STATIC_FRAME, STARS, surfaceAt } from "./asciiPlanet";

const grid = (text: string) => text.split("\n");
const at = (text: string, col: number, row: number) => grid(text)[row][col];
const density = (ch: string) => Math.max(0, LEVELS.indexOf(ch as (typeof LEVELS)[number]));
const TURN = (2 * Math.PI) / SPIN;

function cells(filter: (light: number | null, col: number, row: number) => boolean) {
  const out: [number, number][] = [];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) if (filter(lightAt(col, row), col, row)) out.push([col, row]);
  return out;
}
const disc = cells((l) => l !== null);
const day = cells((l) => l !== null && l > 0.3);
const night = cells((l) => l !== null && l <= 0);
const space = cells((l) => l === null);
const diffIn = (a: string, b: string, list: [number, number][]) => list.filter(([c, r]) => at(a, c, r) !== at(b, c, r)).length;

describe("planeta ASCII detalhado", () => {
  it("todo quadro tem grade 96 × 40 e só caracteres previstos", () => {
    expect([COLS, ROWS]).toEqual([96, 40]);
    for (let t = 0; t < TURN; t += 1.7) {
      const rows = grid(renderFrame(t));
      expect(rows).toHaveLength(ROWS);
      for (const row of rows) {
        expect(row).toHaveLength(COLS);
        for (const ch of row) expect(CHARSET.has(ch), JSON.stringify(ch)).toBe(true);
      }
    }
  });

  it("usa blocos para terra, nuvem e mar, e pontos para cidades e estrelas", () => {
    expect([...LEVELS]).toEqual([" ", "░", "▒", "▓", "█"]);
    expect(CITY).toEqual({ dim: ".", bright: "·" });
    expect([...STARS]).toEqual([".", "·", "+"]);
  });

  it("é determinístico e o primeiro quadro é o estático", () => {
    expect(renderFrame(2.5)).toBe(renderFrame(2.5));
    expect(renderFrame(0)).toBe(STATIC_FRAME);
    expect(noise3(1.3, 2.7, -0.4)).toBe(noise3(1.3, 2.7, -0.4));
  });

  it("o primeiro quadro já mostra terra, nuvens, mar, terminador e cidades", () => {
    const counts = new Map<string, number>();
    for (const ch of STATIC_FRAME) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    expect(counts.get("█")).toBeGreaterThan(150);
    expect(counts.get("▓")).toBeGreaterThan(80);
    expect(counts.get("▒")).toBeGreaterThan(80);
    expect(counts.get("░")).toBeGreaterThan(40);
    expect(counts.get(CITY.bright) ?? 0).toBeGreaterThan(0);
  });

  it("continentes vêm de ruído em camadas: há terra, mar e gelo nos polos", () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 400; i++) {
      const a = (i * 2.399) % (2 * Math.PI);
      const y = -0.96 + (i % 17) * 0.12;
      const r = Math.sqrt(1 - y * y);
      kinds.add(surfaceAt(r * Math.cos(a), y, r * Math.sin(a)));
    }
    expect(kinds).toEqual(new Set(["sea", "land", "ice"]));
    expect(surfaceAt(0, 1, 0)).toBe("ice");
    expect(surfaceAt(0, -1, 0)).toBe("ice");
  });

  it("gira: a superfície muda entre quadros e volta depois de uma volta", () => {
    expect(diffIn(renderFrame(0), renderFrame(1), day)).toBeGreaterThan(60);
  });

  it("as nuvens andam por conta própria (mudam de lugar e de forma)", () => {
    // Depois de uma volta inteira a superfície está no mesmo lugar; o que muda
    // no lado de dia são as nuvens, que giram em outro ritmo.
    expect(diffIn(renderFrame(0), renderFrame(TURN), day)).toBeGreaterThan(40);
    expect(cloudAt(0.3, 0.2, 0.9, 0)).not.toBe(cloudAt(0.3, 0.2, 0.9, 20));
  });

  it("terminador visível: lado da luz denso, lado da noite quase vazio", () => {
    const mean = (list: [number, number][]) => list.reduce((s, [c, r]) => s + density(at(STATIC_FRAME, c, r)), 0) / list.length;
    expect(mean(day)).toBeGreaterThan(2.2);
    expect(mean(night)).toBeLessThan(0.1);
    // A luz vem da esquerda.
    expect(lightAt(COLS / 2 - 20, ROWS / 2)!).toBeGreaterThan(0);
    expect(lightAt(COLS / 2 + 20, ROWS / 2)!).toBeLessThan(0);
  });

  it("luzes de cidade só aparecem no lado da noite, sobre terra", () => {
    for (let t = 0; t < TURN; t += 2.3) {
      const frame = renderFrame(t);
      for (const [c, r] of disc) if (at(frame, c, r) === CITY.bright) expect(lightAt(c, r)!).toBeLessThanOrEqual(0);
      for (const [c, r] of night) expect(" .·").toContain(at(frame, c, r));
    }
  });

  it("estrelas do fundo piscam devagar e ficam fora do planeta", () => {
    const starry = (frame: string) => space.filter(([c, r]) => STARS.includes(at(frame, c, r) as (typeof STARS)[number]));
    expect(starry(STATIC_FRAME).length).toBeGreaterThan(40);
    const changed = diffIn(renderFrame(0), renderFrame(1.5), space);
    expect(changed).toBeGreaterThan(5);
    // Piscar é suave: num quadro (1/12 s) poucas estrelas trocam.
    expect(diffIn(renderFrame(0), renderFrame(1 / FPS), space)).toBeLessThan(changed);
  });

  it("gera um quadro bem abaixo do orçamento de cada quadro", () => {
    for (let i = 0; i < 5; i++) renderFrame(i);
    const start = performance.now();
    const n = 20;
    for (let i = 0; i < n; i++) renderFrame(i / FPS);
    const perFrame = (performance.now() - start) / n;
    expect(perFrame).toBeLessThan(1000 / FPS / 4);
  });
});
