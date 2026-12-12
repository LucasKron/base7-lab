/**
 * Planeta em caracteres girando (abertura do site).
 *
 * Função pura do tempo: cada célula da grade lança um "raio" contra uma
 * esfera, lê a superfície no ponto já girado (continentes por ruído em
 * camadas, calotas de gelo, nuvens que giram em outro ritmo) e acende com uma
 * luz fixa vinda da esquerda. Monocromático: só a densidade do caractere
 * muda. Como não há cor para separar terra e mar, cada material tem um teto
 * de densidade (terra █, nuvem ▓, mar ▒) e a luz desce esse teto até ░ no
 * terminador. No lado noturno ficam só as luzes das cidades (· .) e a borda.
 * Fora do planeta: atmosfera fina do lado da luz e estrelas que piscam.
 * O mesmo instante sempre gera o mesmo quadro.
 */

export const COLS = 96;
export const ROWS = 40;
export const FPS = 12;
/** Velocidade de rotação (radianos por segundo): uma volta em ~21 s. */
export const SPIN = 0.3;
/** Ângulo inicial: o primeiro quadro mostra um continente de frente. */
const START = 3;

/** Do vazio ao cheio; o índice é o nível de densidade. */
export const LEVELS = [" ", "░", "▒", "▓", "█"] as const;
export const CITY = { dim: ".", bright: "·" } as const;
export const STARS = [".", "·", "+"] as const;
export const LIMB = ".";
/** Todo caractere que pode aparecer num quadro. */
export const CHARSET = new Set<string>([...LEVELS, CITY.dim, CITY.bright, ...STARS, LIMB]);

/** Proporção da célula em em: largura do caractere monoespaçado e altura da linha. */
const CHAR_W = 0.6;
const LINE_H = 1;
/** Raio da esfera em em (37 das 40 linhas). */
const RADIUS = 18.5;
/** Inclinação do eixo (radianos). */
const TILT = 0.4;

const norm3 = (x: number, y: number, z: number): [number, number, number] => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

/** Luz fixa: da esquerda, um pouco acima e à frente (y cresce para baixo). */
const LIGHT = norm3(-0.78, -0.28, 0.56);

/** Hash inteiro → [0, 1). */
export function hash3(x: number, y: number, z: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (a: number, b: number, x: number) => fade(Math.min(1, Math.max(0, (x - a) / (b - a))));

/** Ruído de valor 3D, contínuo, em [0, 1). */
export function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const w = fade(z - zi);
  const c = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz);
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
    w,
  );
}

/** Ruído em camadas (oitavas). */
export function fbm(x: number, y: number, z: number, octaves: number) {
  let sum = 0;
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise3(x, y, z) * amp;
    total += amp;
    x *= 2.07;
    y *= 2.07;
    z *= 2.07;
    amp *= 0.5;
  }
  return sum / total;
}

export type Surface = "sea" | "land" | "ice";

/** Material da superfície no ponto p (vetor unitário no corpo do planeta). */
export function surfaceAt(x: number, y: number, z: number): Surface {
  if (Math.abs(y) > 0.88 - 0.08 * noise3(x * 4, y * 4, z * 4)) return "ice";
  return fbm(x * 1.5 + 11.3, y * 1.5 + 4.1, z * 1.5 - 7.9, 4) > 0.48 ? "land" : "sea";
}

/** Cobertura de nuvens no ponto q no instante t (as nuvens também mudam de forma). */
export function cloudAt(x: number, y: number, z: number, t: number) {
  return fbm(x * 2.3 - 3.7, y * 3.4 + 1.9, z * 2.3 + t * 0.035, 3);
}

/** Teto de densidade de cada material a plena luz. */
const CEILING: Record<Surface | "cloud", number> = { land: 4, ice: 4, cloud: 3, sea: 2 };
const CLOUD_MIN = 0.6;
/** As nuvens giram a 82% da velocidade da superfície (andam por conta própria). */
const CLOUD_SPIN = 0.82;

type Cell =
  | { kind: "space"; star: number; speed: number; phase: number; glow: boolean }
  | { kind: "disc"; bx: number; by: number; nz: number; light: number; edge: boolean };

/** Geometria fixa de cada célula (calculada uma vez). */
const CELLS: Cell[] = (() => {
  const cells: Cell[] = [];
  const ct = Math.cos(TILT);
  const st = Math.sin(TILT);
  for (let row = 0; row < ROWS; row++)
    for (let col = 0; col < COLS; col++) {
      const nx = ((col + 0.5 - COLS / 2) * CHAR_W) / RADIUS;
      const ny = ((row + 0.5 - ROWS / 2) * LINE_H) / RADIUS;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) {
        const d = Math.sqrt(d2);
        const s = hash3(col, row, 41);
        cells.push({
          kind: "space",
          // ~3% das células longe do planeta têm estrela.
          star: d > 1.08 && s < 0.03 ? 1 : 0,
          speed: 0.7 + hash3(col, row, 7) * 1.6,
          phase: hash3(col, row, 13) * Math.PI * 2,
          glow: d < 1.045 && (nx * LIGHT[0] + ny * LIGHT[1]) / d > 0.2,
        });
        continue;
      }
      const nz = Math.sqrt(1 - d2);
      cells.push({
        kind: "disc",
        // Do olhar para o corpo: tira a inclinação do eixo (a rotação vem por quadro).
        bx: nx * ct + ny * st,
        by: -nx * st + ny * ct,
        nz,
        light: nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2],
        edge: d2 > 0.93,
      });
    }
  return cells;
})();

/** Luz direta na célula (≤ 0 é noite) ou `null` fora do planeta. Para testes. */
export function lightAt(col: number, row: number) {
  const cell = CELLS[row * COLS + col];
  return cell.kind === "disc" ? cell.light : null;
}

/** Fração de luz (0 no terminador, 1 no lado iluminado). */
const daylight = (light: number) => smoothstep(0, 0.42, light);

function discChar(cell: Extract<Cell, { kind: "disc" }>, ca: number, sa: number, cc: number, cs: number, t: number) {
  const { bx, by, nz, light } = cell;
  // Superfície gira com o planeta.
  const px = bx * ca + nz * sa;
  const pz = -bx * sa + nz * ca;
  const surface = surfaceAt(px, by, pz);

  if (light <= 0) {
    // Lado noturno: só luzes de cidades em terra e a borda.
    if (surface === "land") {
      const city = noise3(px * 16 + 5, by * 16, pz * 16 - 2);
      if (city > 0.76) return CITY.bright;
      if (city > 0.62) return CITY.dim;
    }
    return cell.edge ? LIMB : LEVELS[0];
  }

  // Nuvens giram em outro ritmo que a superfície.
  const qx = bx * cc + nz * cs;
  const qz = -bx * cs + nz * cc;
  const cloudy = cloudAt(qx, by, qz, t) > CLOUD_MIN;
  const ceiling = cloudy ? CEILING.cloud : CEILING[surface];
  // A luz desce o teto até ░ perto do terminador.
  const f = 0.22 + 0.78 * daylight(light);
  return LEVELS[Math.max(1, Math.round(ceiling * f))];
}

function spaceChar(cell: Extract<Cell, { kind: "space" }>, t: number) {
  if (cell.glow) return LEVELS[1];
  if (!cell.star) return LEVELS[0];
  const v = 0.5 + 0.5 * Math.sin(t * cell.speed + cell.phase);
  return STARS[v > 0.82 ? 2 : v > 0.4 ? 1 : 0];
}

export function renderFrame(t: number): string {
  const spin = t * SPIN + START;
  const cloud = spin * CLOUD_SPIN + 0.9;
  const ca = Math.cos(spin);
  const sa = Math.sin(spin);
  const cc = Math.cos(cloud);
  const cs = Math.sin(cloud);
  const lines: string[] = [];
  let i = 0;
  for (let row = 0; row < ROWS; row++) {
    const chars: string[] = [];
    for (let col = 0; col < COLS; col++, i++) {
      const cell = CELLS[i];
      chars.push(cell.kind === "disc" ? discChar(cell, ca, sa, cc, cs, t) : spaceChar(cell, t));
    }
    lines.push(chars.join(""));
  }
  return lines.join("\n");
}

/** Primeiro quadro: o que aparece sem JavaScript, com movimento reduzido ou pausado. */
export const STATIC_FRAME = renderFrame(0);
