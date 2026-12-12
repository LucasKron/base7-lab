import { albedo, angleAt, COLS, FPS, noise3, PERIOD, RAMP, renderFrame, ROWS, STATIC_FRAME } from "./asciiPlanet";

const lines = (text: string) => text.split("\n");
const diff = (a: string, b: string) => [...a].filter((ch, i) => ch !== b[i]).length;
const density = (ch: string) => RAMP.indexOf(ch);
/** Densidade média de um retângulo da grade (colunas e linhas, fim exclusivo). */
function meanDensity(text: string, c0: number, c1: number, r0: number, r1: number) {
  const rows = lines(text);
  let sum = 0;
  let n = 0;
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++, n++) sum += density(rows[r][c]);
  return sum / n;
}

describe("planeta ASCII", () => {
  it("todo quadro tem a mesma grade e só caracteres da escala de densidade", () => {
    for (let t = 0; t < PERIOD; t += 0.83) {
      const rows = lines(renderFrame(t));
      expect(rows).toHaveLength(ROWS);
      for (const row of rows) {
        expect(row).toHaveLength(COLS);
        for (const ch of row) expect(RAMP).toContain(ch);
      }
    }
  });

  it("é determinístico e o primeiro quadro é o estático", () => {
    expect(renderFrame(2.5)).toBe(renderFrame(2.5));
    expect(renderFrame(0)).toBe(STATIC_FRAME);
    expect(noise3(1.3, 2.7, -0.4)).toBe(noise3(1.3, 2.7, -0.4));
  });

  it("gira em volta completa: depois de um período volta ao mesmo quadro", () => {
    expect(renderFrame(PERIOD)).toBe(STATIC_FRAME);
    expect(renderFrame(PERIOD + 3)).toBe(renderFrame(3));
    expect(angleAt(PERIOD / 2) - angleAt(0)).toBeCloseTo(Math.PI, 6);
  });

  it("gira de verdade: a superfície muda entre dois instantes próximos", () => {
    const a = renderFrame(1);
    const b = renderFrame(1 + 6 / FPS);
    expect(diff(a, b)).toBeGreaterThan(60);
    // Meia volta depois, outra face do planeta: bem diferente.
    expect(diff(STATIC_FRAME, renderFrame(PERIOD / 2))).toBeGreaterThan(250);
  });

  it("é uma esfera: o contorno fica no mesmo lugar enquanto a superfície gira", () => {
    // Células do disco (sem estrelas): dentro do círculo central.
    const disc = (text: string) => {
      const rows = lines(text);
      let filled = 0;
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++) {
          const x = ((c + 0.5 - COLS / 2) * 0.6) / 12;
          const y = (r + 0.5 - ROWS / 2) / 12;
          if (x * x + y * y < 1 && rows[r][c] !== " ") filled++;
        }
      return filled;
    };
    const counts = [0, 5, 10, 15, 20, 25].map((t) => disc(renderFrame(t)));
    for (const n of counts) expect(Math.abs(n - counts[0])).toBeLessThan(40);
    // Cantos da grade vazios (só fundo, sem planeta).
    for (const r of [0, ROWS - 1]) expect(lines(STATIC_FRAME)[r].trim().length).toBeLessThanOrEqual(2);
  });

  it("estética distópica: lado da luz denso, lado oposto em sombra marcada", () => {
    for (const t of [0, 7, 14, 21]) {
      const frame = renderFrame(t);
      const lit = meanDensity(frame, 12, 22, 8, 16); // alto à esquerda
      const dark = meanDensity(frame, 36, 46, 12, 20); // baixo à direita
      expect(lit).toBeGreaterThan(3);
      expect(dark).toBeLessThan(1);
    }
  });

  it("tem textura: continentes e crateras usam boa parte da escala", () => {
    const used = new Set(STATIC_FRAME.replace(/\s/g, ""));
    expect(used.size).toBeGreaterThanOrEqual(7);
    // Refletância varia pela superfície (mar escuro, terra clara).
    const samples = Array.from({ length: 200 }, (_, i) => {
      const lat = Math.asin((i / 100) - 1);
      const lon = i * 2.4;
      return albedo(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
    });
    expect(Math.max(...samples) - Math.min(...samples)).toBeGreaterThan(0.4);
  });

  it("é leve: um quadro custa bem menos que o intervalo entre quadros", () => {
    renderFrame(0);
    const start = performance.now();
    for (let i = 0; i < 120; i++) renderFrame(i / FPS);
    const perFrame = (performance.now() - start) / 120;
    expect(perFrame).toBeLessThan(1000 / FPS / 4);
  });
});
