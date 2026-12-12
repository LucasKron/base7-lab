/**
 * Rede de pontos do fundo: cálculos puros (sem DOM), usados pela camada
 * Canvas e pela versão estática em SVG. Testáveis isoladamente.
 *
 * Ideia: pontos claros se movem devagar; quando dois ficam mais perto que
 * `linkDistance`, surge uma linha fina cuja opacidade cresce suavemente
 * conforme se aproximam e some do mesmo jeito quando se afastam.
 * Perto do texto (retângulos de leitura) tudo fica bem mais apagado.
 */

export type NetworkConfig = {
  /** Quantidade de pontos. */
  count: number;
  /** Distância máxima (px) para existir conexão. */
  linkDistance: number;
  /** Teto de linhas desenhadas por quadro. */
  maxLinks: number;
  /** Velocidade máxima de cada ponto (px/s). */
  speed: number;
  /** Quadros por segundo alvo. */
  fps: number;
  /** Limite de densidade de pixels do canvas. */
  dprCap: number;
  /** Opacidade mínima (perto do texto ou no centro da versão estática). */
  minWeight: number;
  pointAlpha: number;
  linkAlpha: number;
  /** Liga linhas discretas até o ponteiro (só com mouse). */
  pointerLinks: boolean;
};

export type Point = { x: number; y: number; vx: number; vy: number; r: number };
export type Rect = { left: number; top: number; right: number; bottom: number };
export type Link = { a: number; b: number; alpha: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Curva suave 0→1 (derivada zero nas pontas): conexões sem "estalo". */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Densidade e conexões limitadas pelo tamanho da tela; celular mais simples. */
export function configFor(width: number, height: number, opts: { coarse: boolean }): NetworkConfig {
  const area = Math.max(0, width) * Math.max(0, height);
  if (width < 768 || opts.coarse) {
    return {
      count: clamp(Math.round(area / 15000), 14, 32),
      linkDistance: clamp(width * 0.28, 90, 125),
      maxLinks: 60,
      speed: 10,
      fps: 30,
      dprCap: 1.5,
      minWeight: 0.08,
      pointAlpha: 0.55,
      linkAlpha: 0.38,
      pointerLinks: false,
    };
  }
  return {
    count: clamp(Math.round(area / 15000), 36, 96),
    linkDistance: clamp(width * 0.1, 120, 165),
    maxLinks: 220,
    speed: 14,
    fps: 60,
    dprCap: 1.5,
    minWeight: 0.06,
    pointAlpha: 0.6,
    linkAlpha: 0.42,
    pointerLinks: true,
  };
}

/** Gerador pseudoaleatório determinístico (mulberry32), só operações inteiras. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createPoints(count: number, width: number, height: number, speed: number, random: () => number): Point[] {
  return Array.from({ length: count }, () => ({
    x: random() * width,
    y: random() * height,
    vx: (random() * 2 - 1) * speed,
    vy: (random() * 2 - 1) * speed,
    r: 0.8 + random() * 0.9,
  }));
}

/**
 * Move os pontos e dá a volta nas bordas de um campo maior que a tela
 * (margem = distância de conexão), para a volta acontecer fora da vista.
 */
export function stepPoints(points: Point[], dt: number, width: number, height: number, margin: number): void {
  const w = width + margin * 2;
  const h = height + margin * 2;
  for (const p of points) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < -margin) p.x += w;
    else if (p.x > width + margin) p.x -= w;
    if (p.y < -margin) p.y += h;
    else if (p.y > height + margin) p.y -= h;
  }
}

/** Opacidade relativa de uma conexão: 1 colado, 0 na distância máxima, suave no meio. */
export function linkStrength(distance: number, maxDistance: number): number {
  if (maxDistance <= 0 || distance >= maxDistance) return 0;
  return smoothstep(1 - distance / maxDistance);
}

/** Distância de (x, y) até o retângulo (0 dentro dele). */
export function distanceToRect(x: number, y: number, r: Rect): number {
  const dx = Math.max(r.left - x, 0, x - r.right);
  const dy = Math.max(r.top - y, 0, y - r.bottom);
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Peso de visibilidade num ponto da tela: `minWeight` sobre o texto, sobe
 * suavemente até 1 a partir de `pad` px de distância, ao longo de `fade` px.
 */
export function readingWeight(x: number, y: number, rects: Rect[], minWeight: number, pad = 14, fade = 90): number {
  let weight = 1;
  for (const r of rects) {
    const d = distanceToRect(x, y, r);
    const w = minWeight + (1 - minWeight) * smoothstep((d - pad) / fade);
    if (w < weight) weight = w;
  }
  return weight;
}

/**
 * Conexões entre pontos próximos, com opacidade pela distância e pelo peso
 * de leitura das pontas e do meio da linha. Para no teto `maxLinks`.
 */
export function computeLinks(
  points: Point[],
  maxDistance: number,
  maxLinks: number,
  baseAlpha: number,
  weightAt: (x: number, y: number) => number = () => 1,
): Link[] {
  const links: Link[] = [];
  const max2 = maxDistance * maxDistance;
  const weights = points.map((p) => weightAt(p.x, p.y));
  for (let a = 0; a < points.length; a++) {
    const pa = points[a];
    for (let b = a + 1; b < points.length; b++) {
      const pb = points[b];
      const dx = pa.x - pb.x;
      if (dx > maxDistance || dx < -maxDistance) continue;
      const dy = pa.y - pb.y;
      if (dy > maxDistance || dy < -maxDistance) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 >= max2) continue;
      const strength = linkStrength(Math.sqrt(d2), maxDistance);
      const mid = weightAt((pa.x + pb.x) / 2, (pa.y + pb.y) / 2);
      const alpha = baseAlpha * strength * Math.min(weights[a], weights[b], mid);
      if (alpha < 0.004) continue;
      links.push({ a, b, alpha });
      if (links.length >= maxLinks) return links;
    }
  }
  return links;
}

/**
 * Faixa de opacidade (0..levels) para desenhar em lote: um traço por faixa
 * em vez de um por linha. Com 20 faixas o degrau é imperceptível.
 */
export function alphaLevel(alpha: number, maxAlpha: number, levels: number): number {
  if (maxAlpha <= 0 || alpha <= 0) return 0;
  return Math.min(levels, Math.round((alpha / maxAlpha) * levels));
}

export type StaticNetwork = {
  width: number;
  height: number;
  /** Caminhos SVG agrupados por faixa de opacidade (poucos elementos no HTML). */
  lines: { opacity: number; d: string }[];
  dots: { opacity: number; d: string }[];
};

const fmt = (n: number) => n.toFixed(1);

/**
 * Versão estática da rede, para o HTML gerado (sem JavaScript, movimento
 * reduzido ou efeito indisponível). Determinística: o mesmo resultado no
 * servidor e no navegador (sem funções trigonométricas). O escurecimento
 * sobre a coluna de leitura é feito por máscara CSS, que conhece a tela.
 */
export function buildStaticNetwork(seed = 7, width = 1600, height = 1000, count = 78, linkDistance = 175): StaticNetwork {
  const random = seededRandom(seed);
  const points = createPoints(count, width, height, 0, random);
  const links = computeLinks(points, linkDistance, 400, 1);

  const bucket = (v: number) => Math.min(3, Math.floor(v * 4));
  const lineOpacity = [0.08, 0.14, 0.2, 0.28];
  const dotOpacity = [0.24, 0.32, 0.41, 0.5];
  const lineParts: string[][] = [[], [], [], []];
  const dotParts: string[][] = [[], [], [], []];

  for (const l of links) {
    const a = points[l.a];
    const b = points[l.b];
    lineParts[bucket(l.alpha)].push(`M${fmt(a.x)} ${fmt(a.y)}L${fmt(b.x)} ${fmt(b.y)}`);
  }
  for (const p of points) {
    dotParts[bucket((p.r - 0.8) / 0.9)].push(`M${fmt(p.x)} ${fmt(p.y)}h0`);
  }

  return {
    width,
    height,
    lines: lineParts.map((parts, i) => ({ opacity: lineOpacity[i], d: parts.join("") })).filter((g) => g.d),
    dots: dotParts.map((parts, i) => ({ opacity: dotOpacity[i], d: parts.join("") })).filter((g) => g.d),
  };
}
