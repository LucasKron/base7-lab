/**
 * Figura ASCII animada da abertura.
 *
 * Duas formas da geometria da marca, desenhadas com caracteres ASCII numa
 * grade fixa: o símbolo B7 (amostrado do vetor oficial) e um heptagrama, a
 * rede de 7 pontos. A figura alterna entre elas: os caracteres se reorganizam
 * célula a célula, com uma onda de densidade passando por dentro da forma.
 * Tudo é função pura do tempo, então o mesmo instante gera sempre o mesmo
 * quadro (o HTML do servidor já traz o quadro estático).
 */

import { SYMBOL_PATH } from "@/brand/symbolPath";

export const COLS = 34;
export const ROWS = 16;
/** Atualizações por segundo: leve e ainda contínuo para o olho. */
export const FPS = 12;
/** Altura/largura de uma célula (fonte monoespaçada: 0,6em de largura, 1,1em de linha). */
const CELL_ASPECT = 1.1 / 0.6;

/** Do vazio ao cheio. */
const RAMP = " .:-=+*#%@";
const GLITCH = "/\\|-_+x<>";

export type Phase = "simbolo" | "transicao" | "heptagrama";

/** Linha do tempo de um ciclo, em segundos. */
const HOLD = 3.5;
const MORPH = 1.8;
export const CYCLE = 2 * (HOLD + MORPH);

type Point = [number, number];

/** Converte o caminho SVG (só M, L e C absolutos) em polígonos fechados. */
export function pathToPolygons(d: string, curveSteps = 12): Point[][] {
  const tokens = d.match(/[MLCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const polys: Point[][] = [];
  let poly: Point[] = [];
  let cmd = "";
  let cur: Point = [0, 0];
  let i = 0;
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/^[MLCZ]$/i.test(tokens[i])) cmd = tokens[i++].toUpperCase();
    if (cmd === "M") {
      if (poly.length) polys.push(poly);
      cur = [num(), num()];
      poly = [cur];
      cmd = "L"; // pares seguintes são linhas
    } else if (cmd === "L") {
      cur = [num(), num()];
      poly.push(cur);
    } else if (cmd === "C") {
      const [x0, y0] = cur;
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps;
        const u = 1 - t;
        poly.push([
          u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
          u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
        ]);
      }
      cur = [x3, y3];
    } else {
      i++; // Z ou token inesperado
    }
  }
  if (poly.length) polys.push(poly);
  return polys;
}

/** Regra par-ímpar, igual ao fill-rule="evenodd" do símbolo. */
export function insidePolygons(polys: Point[][], x: number, y: number): boolean {
  let inside = false;
  for (const p of polys) {
    for (let a = 0, b = p.length - 1; a < p.length; b = a++) {
      const [xa, ya] = p[a];
      const [xb, yb] = p[b];
      if (ya > y !== yb > y && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) inside = !inside;
    }
  }
  return inside;
}

/** Cobertura mínima para a célula fazer parte da forma. */
const MIN = 0.34;
const SUB = 3; // amostras por eixo em cada célula (bordas suaves)

function coverageGrid(test: (cx: number, cy: number) => boolean): Float32Array {
  const out = new Float32Array(COLS * ROWS);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      let hits = 0;
      for (let sy = 0; sy < SUB; sy++)
        for (let sx = 0; sx < SUB; sx++) if (test(x + (sx + 0.5) / SUB, y + (sy + 0.5) / SUB)) hits++;
      out[y * COLS + x] = hits / (SUB * SUB);
    }
  return out;
}

/** Símbolo B7 com meia linha de margem em cima e embaixo, centralizado. */
function symbolCoverage(): Float32Array {
  const polys = pathToPolygons(SYMBOL_PATH);
  const rows = ROWS - 1;
  const cols = (rows * CELL_ASPECT * 1000) / 1136;
  const x0 = (COLS - cols) / 2;
  return coverageGrid((cx, cy) => insidePolygons(polys, ((cx - x0) / cols) * 1000, ((cy - 0.5) / rows) * 1136));
}

function segmentDistance(px: number, py: number, [ax, ay]: Point, [bx, by]: Point): number {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Caractere de linha conforme a inclinação do traço na tela. */
function lineGlyph([ax, ay]: Point, [bx, by]: Point): string {
  const deg = (Math.atan2(by - ay, (bx - ax) * CELL_ASPECT) * 180) / Math.PI;
  const a = ((deg % 180) + 180) % 180;
  if (a < 22.5 || a >= 157.5) return "-";
  if (a < 67.5) return "\\";
  if (a < 112.5) return "|";
  return "/";
}

/**
 * Rede de 7 pontos: contorno de 7 lados, raios até o centro e nós.
 * Coordenadas em unidades de linha (sem distorção da célula).
 */
function heptagramShape(): Shape {
  const r = ROWS / 2 - 0.9;
  const c: Point = [COLS / 2 / CELL_ASPECT, ROWS / 2];
  const v: Point[] = Array.from({ length: 7 }, (_, k) => {
    const a = -Math.PI / 2 + (k * 2 * Math.PI) / 7;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
  });
  const segs: [Point, Point][] = [];
  for (let k = 0; k < 7; k++) segs.push([v[k], v[(k + 1) % 7]], [c, v[k]]);
  const nodes = [...v, c];
  const glyph: string[] = [];
  const cov = coverageGrid((cx, cy) => {
    const px = cx / CELL_ASPECT;
    if (nodes.some(([vx, vy]) => Math.hypot(px - vx, cy - vy) < 0.5)) return true;
    return segs.some(([a, b]) => segmentDistance(px, cy, a, b) < 0.28);
  });
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const px = (x + 0.5) / CELL_ASPECT, py = y + 0.5;
      const near = nodes.some(([vx, vy]) => Math.hypot(px - vx, py - vy) < 0.75);
      let best = segs[0], dist = Infinity;
      for (const s of segs) {
        const d = segmentDistance(px, py, s[0], s[1]);
        if (d < dist) [best, dist] = [s, d];
      }
      glyph.push(near ? "o" : lineGlyph(best[0], best[1]));
    }
  return { cov, glyph };
}

type Shape = { cov: Float32Array; glyph: string[] | null };

let shapes: { symbol: Shape; heptagram: Shape } | undefined;
export function getShapes() {
  shapes ??= { symbol: { cov: symbolCoverage(), glyph: null }, heptagram: heptagramShape() };
  return shapes;
}

/** Ruído determinístico em [0, 1). */
function hash(x: number, y: number, s = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

const ease = (p: number) => p * p * (3 - 2 * p);

/** Em que ponto do ciclo estamos: forma de origem, de destino e progresso. */
export function timeline(t: number): { phase: Phase; from: "symbol" | "heptagram"; progress: number } {
  const c = ((t % CYCLE) + CYCLE) % CYCLE;
  if (c < HOLD) return { phase: "simbolo", from: "symbol", progress: 0 };
  if (c < HOLD + MORPH) return { phase: "transicao", from: "symbol", progress: ease((c - HOLD) / MORPH) };
  if (c < 2 * HOLD + MORPH) return { phase: "heptagrama", from: "heptagram", progress: 0 };
  return { phase: "transicao", from: "heptagram", progress: ease((c - 2 * HOLD - MORPH) / MORPH) };
}

export type Frame = { text: string; phase: Phase };

/**
 * Quadro no instante t (segundos). `animated: false` tira a "chuva" de pontos
 * e serve de composição estática (pausa, movimento reduzido, sem JavaScript).
 */
export function renderFrame(t: number, { animated = true } = {}): Frame {
  const { symbol, heptagram } = getShapes();
  const { phase, from, progress } = timeline(t);
  const a = from === "symbol" ? symbol : heptagram;
  const b = from === "symbol" ? heptagram : symbol;
  const step = Math.floor(t * FPS);
  const rain = Math.floor(t * 4);
  const lines: string[] = [];
  for (let y = 0; y < ROWS; y++) {
    let line = "";
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      const h = hash(x, y);
      const shape = h < progress ? b : a;
      const cov = shape.cov[i];
      const wave = 0.5 + 0.5 * Math.sin(x * 0.5 - y * 0.35 - t * 2.4);
      if (progress > 0 && Math.abs(h - progress) < 0.12 && (a.cov[i] >= MIN || b.cov[i] >= MIN)) {
        line += GLITCH[Math.floor(hash(x, y, step) * GLITCH.length)];
      } else if (cov >= MIN && shape.glyph) {
        const g = shape.glyph[i];
        line += wave > 0.86 ? (g === "o" ? "@" : "#") : g === "o" && wave > 0.5 ? "O" : g;
      } else if (cov >= MIN) {
        const level = (cov >= 0.67 ? 1 : 0.6) * (0.45 + 0.55 * wave);
        line += RAMP[Math.max(2, Math.round(level * (RAMP.length - 1)))];
      } else if (animated && hash(x * 3.1, y - rain, 7) < 0.02) {
        line += ".";
      } else {
        line += " ";
      }
    }
    lines.push(line);
  }
  return { text: lines.join("\n"), phase };
}

/** Composição estática: o símbolo inteiro, sem partes em transição. */
export const STATIC_FRAME = renderFrame(0, { animated: false }).text;
