import {
  COLS,
  CYCLE,
  FPS,
  getShapes,
  insidePolygons,
  pathToPolygons,
  renderFrame,
  ROWS,
  STATIC_FRAME,
  timeline,
} from "./asciiFigure";

const cells = (text: string) => text.split("\n");
const diff = (a: string, b: string) => [...a].filter((ch, i) => ch !== b[i]).length;

describe("figura ASCII", () => {
  it("todo quadro tem a mesma grade e só caracteres ASCII imprimíveis", () => {
    for (let t = 0; t < CYCLE; t += 0.37) {
      const lines = cells(renderFrame(t).text);
      expect(lines).toHaveLength(ROWS);
      for (const line of lines) {
        expect(line).toHaveLength(COLS);
        expect(line).toMatch(/^[\x20-\x7e]*$/);
      }
    }
  });

  it("é determinística: o mesmo instante gera o mesmo quadro", () => {
    expect(renderFrame(2.5).text).toBe(renderFrame(2.5).text);
    expect(renderFrame(0, { animated: false }).text).toBe(STATIC_FRAME);
  });

  it("passa por símbolo, transição e rede de 7 pontos a cada ciclo", () => {
    const phases = new Set<string>();
    for (let t = 0; t < CYCLE; t += 0.1) phases.add(timeline(t).phase);
    expect([...phases]).toEqual(["simbolo", "transicao", "heptagrama"]);
    expect(timeline(CYCLE + 0.5).phase).toBe(timeline(0.5).phase);
  });

  it("os caracteres mudam entre dois instantes próximos, mesmo parada numa fase", () => {
    const a = renderFrame(0.5).text;
    const b = renderFrame(0.5 + 6 / FPS).text;
    expect(timeline(0.5).phase).toBe("simbolo");
    expect(diff(a, b)).toBeGreaterThan(20);
  });

  it("a disposição muda entre as fases: as formas ocupam células diferentes", () => {
    const filled = (t: number) => [...renderFrame(t, { animated: false }).text].map((c) => c !== " " && c !== "\n");
    const sym = filled(1);
    const hep = filled(6);
    expect(timeline(6).phase).toBe("heptagrama");
    const changed = sym.filter((on, i) => on !== hep[i]).length;
    expect(changed).toBeGreaterThan(COLS * ROWS * 0.25);
  });

  it("a composição estática é legível: símbolo inteiro, sem caracteres de transição", () => {
    const filled = [...STATIC_FRAME].filter((c) => c !== " " && c !== "\n").length;
    expect(filled).toBeGreaterThan(COLS * ROWS * 0.2);
    expect(STATIC_FRAME).not.toMatch(/[<>x_\\/|]/);
    // Margem vazia ao redor: a figura não encosta na borda esquerda.
    for (const line of cells(STATIC_FRAME)) expect(line.slice(0, 3).trim()).toBe("");
  });

  it("amostra o vetor oficial da logo (regra par-ímpar)", () => {
    const polys = pathToPolygons("M 0 0 L 10 0 10 10 0 10 M 3 3 L 7 3 7 7 3 7");
    expect(polys).toHaveLength(2);
    expect(insidePolygons(polys, 1, 1)).toBe(true);
    expect(insidePolygons(polys, 5, 5)).toBe(false); // furo
    expect(insidePolygons(polys, 12, 5)).toBe(false);
    const { symbol, heptagram } = getShapes();
    expect(symbol.cov.length).toBe(COLS * ROWS);
    expect(heptagram.glyph).not.toBeNull();
  });

  it("é leve: um quadro custa bem menos que o intervalo entre quadros", () => {
    renderFrame(0);
    const start = performance.now();
    for (let i = 0; i < 300; i++) renderFrame(i / FPS);
    const perFrame = (performance.now() - start) / 300;
    expect(perFrame).toBeLessThan(1000 / FPS / 4);
  });
});
