/**
 * Planeta ASCII girando (abertura do site).
 *
 * Função pura do tempo: cada célula da grade lança um "raio" contra uma
 * esfera, lê a superfície (continentes e crateras feitos com ruído
 * determinístico) no ponto já girado e acende com uma luz fixa vinda do alto
 * à esquerda. Resultado: lado iluminado com brilho seco, terminador marcado e
 * lado noturno apagado, só com a borda sugerida. Sem cores: só densidade de
 * caracteres. O mesmo instante sempre gera o mesmo quadro.
 */

export const COLS = 56;
export const ROWS = 28;
export const FPS = 12;
/** Segundos para uma volta completa. */
export const PERIOD = 30;
/** Do mais vazio ao mais denso. */
export const RAMP = " .:-=+*#%@";

/** Proporção da célula em em: largura do caractere monoespaçado e altura da linha. */
const CHAR_W = 0.6;
const LINE_H = 1;
/** Raio da esfera em em (cabe com folga nas 28 linhas). */
const RADIUS = 12;
/** Inclinação do eixo (radianos). */
const TILT = 0.38;
const COS_TILT = Math.cos(TILT);
const SIN_TILT = Math.sin(TILT);
/** Fração de volta já girada em t = 0 (o primeiro quadro mostra um continente). */
const START = 1 / 6;

const norm3 = (x: number, y: number, z: number): [number, number, number] => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};

/** Luz fixa: alto à esquerda, um pouco à frente (y cresce para baixo). */
const LIGHT = norm3(-0.8, -0.4, 0.45);
/** Meio-vetor entre luz e olho, para o brilho especular. */
const HALF = norm3(LIGHT[0], LIGHT[1], LIGHT[2] + 1);

/** Hash inteiro → [0, 1). */
export function hash3(x: number, y: number, z: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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

function fbm(x: number, y: number, z: number) {
  let sum = 0;
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < 4; o++) {
    sum += noise3(x, y, z) * amp;
    total += amp;
    x *= 2.03;
    y *= 2.03;
    z *= 2.03;
    amp *= 0.5;
  }
  return sum / total;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

type Crater = { x: number; y: number; z: number; r: number };

/** Crateras fixas na superfície (centro em vetor unitário, raio em corda). */
const CRATERS: Crater[] = Array.from({ length: 11 }, (_, i) => {
  const lat = (hash3(i, 7, 1) - 0.5) * 2.2;
  const lon = hash3(i, 3, 9) * Math.PI * 2;
  return {
    x: Math.cos(lat) * Math.sin(lon),
    y: Math.sin(lat),
    z: Math.cos(lat) * Math.cos(lon),
    r: 0.1 + hash3(i, 5, 5) * 0.18,
  };
});

/** Refletância da superfície no ponto p (vetor unitário no corpo do planeta). */
export function albedo(x: number, y: number, z: number) {
  const height = fbm(x * 1.7 + 11.3, y * 1.7 + 4.1, z * 1.7 - 7.9);
  const detail = noise3(x * 9 + 3, y * 9, z * 9 - 5);
  const land = smoothstep(0.49, 0.55, height);
  let a = lerp(0.3 + 0.1 * detail, 0.74 + 0.22 * detail, land);
  for (const c of CRATERS) {
    const d = Math.hypot(x - c.x, y - c.y, z - c.z);
    if (d > c.r * 1.08) continue;
    if (d < c.r * 0.78) a *= 0.5 + 0.25 * (d / c.r); // fundo da cratera, escuro
    else a = Math.min(1, a * 1.3 + 0.12); // borda erguida, clara
  }
  return a;
}

/** Brilho de uma célula no instante t: 0 (vazio) a 1 (denso). */
function cellLuminance(col: number, row: number, ca: number, sa: number) {
  const sx = (col + 0.5 - COLS / 2) * CHAR_W;
  const sy = (row + 0.5 - ROWS / 2) * LINE_H;
  const nx = sx / RADIUS;
  const ny = sy / RADIUS;
  const d2 = nx * nx + ny * ny;

  if (d2 > 1) {
    const d = Math.sqrt(d2);
    // Atmosfera fina só do lado da luz.
    if (d < 1.07 && (nx * LIGHT[0] + ny * LIGHT[1]) / d > 0.25) return 0.11;
    // Estrelas fixas e esparsas, longe do planeta.
    if (d > 1.18) {
      const s = hash3(col, row, 41);
      if (s < 0.004) return 0.5;
      if (s < 0.016) return 0.11;
    }
    return 0;
  }

  const nz = Math.sqrt(1 - d2);
  const ndl = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
  if (ndl <= 0) {
    // Lado noturno: apagado, só a borda sugere a esfera.
    return d2 > 0.9 ? 0.11 : 0;
  }

  // Do olhar para o corpo: tira a inclinação do eixo e aplica a rotação.
  const bx = nx * COS_TILT + ny * SIN_TILT;
  const by = -nx * SIN_TILT + ny * COS_TILT;
  const px = bx * ca + nz * sa;
  const pz = -bx * sa + nz * ca;

  const lit = 0.22 + 0.78 * ndl; // salto no terminador: sombra marcada
  const ndh = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]);
  const spec = Math.pow(ndh, 28) * 0.4; // brilho seco
  return Math.min(1, albedo(px, by, pz) * lit + spec);
}

/** Ângulo de rotação no instante t (segundos), periódico. */
export const angleAt = (t: number) => (((((t % PERIOD) + PERIOD) % PERIOD) / PERIOD + START) % 1) * Math.PI * 2;

export function renderFrame(t: number): string {
  const angle = angleAt(t);
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const last = RAMP.length - 1;
  const lines: string[] = [];
  for (let row = 0; row < ROWS; row++) {
    let line = "";
    for (let col = 0; col < COLS; col++) {
      const lum = cellLuminance(col, row, ca, sa);
      line += lum <= 0 ? " " : RAMP[Math.max(1, Math.min(last, Math.round(lum * last)))];
    }
    lines.push(line);
  }
  return lines.join("\n");
}

/** Primeiro quadro: o que aparece sem JavaScript, com movimento reduzido ou pausado. */
export const STATIC_FRAME = renderFrame(0);
