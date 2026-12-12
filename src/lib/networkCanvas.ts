/**
 * Camada animada da rede de pontos (Canvas 2D). Carregada sob demanda,
 * depois do conteúdo, por `InteractiveBackground`; fica fora do pacote
 * principal. Os cálculos ficam em `network.ts`.
 */
import {
  alphaLevel,
  computeLinks,
  configFor,
  createPoints,
  readingWeight,
  stepPoints,
  type Link,
  type NetworkConfig,
  type Point,
  type Rect,
} from "./network";

/** Elementos de leitura: perto deles a rede fica quase apagada. */
export const READING_SELECTOR = [
  ".preview-notice",
  ".site-header__inner",
  ".hero__text > *",
  ".section__head > *",
  ".section__body",
  ".site-footer__inner > *",
].join(",");

/** Folga do canvas além da tela, para o deslocamento de profundidade. */
export const BLEED = 16;

/** Faixas de opacidade para desenhar em lote. */
const LEVELS = 20;

/** Intervalo entre amostras de conexões publicadas no elemento (ms). */
const SAMPLE_MS = 500;

export type NetworkOptions = {
  canvas: HTMLCanvasElement;
  /** Elemento que recebe os atributos de diagnóstico (data-links etc.). */
  host: HTMLElement;
  /** Ponteiro fino (mouse/caneta) disponível. */
  pointer: boolean;
  random?: () => number;
};

export type NetworkHandle = { stop: () => void };

const keyOf = (l: Link) => l.a * 4096 + l.b;

export function startNetwork({ canvas, host, pointer, random = Math.random }: NetworkOptions): NetworkHandle {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("Canvas 2D indisponível");

  let cfg: NetworkConfig;
  let points: Point[] = [];
  let width = 0;
  let height = 0;
  let rects: Rect[] = [];
  let rectsDirty = true;
  let frame = 0;
  let last = 0;
  let lastDraw = 0;
  let lastSample = 0;
  let prevKeys = new Set<number>();
  let formed = 0;
  let broken = 0;
  let pointerAt: { x: number; y: number } | null = null;
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;

  const coarse = () => !pointer;

  const setup = () => {
    // Tamanho do próprio fundo (sem a barra de rolagem), não da janela.
    width = host.clientWidth || window.innerWidth;
    height = host.clientHeight || window.innerHeight;
    cfg = configFor(width, height, { coarse: coarse() });
    const dpr = Math.min(window.devicePixelRatio || 1, cfg.dprCap);
    canvas.width = Math.round((width + BLEED * 2) * dpr);
    canvas.height = Math.round((height + BLEED * 2) * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, BLEED * dpr, BLEED * dpr);
    if (points.length > cfg.count) points.length = cfg.count;
    else points.push(...createPoints(cfg.count - points.length, width, height, cfg.speed, random));
    host.dataset.points = String(points.length);
    rectsDirty = true;
  };

  const readRects = () => {
    rects = Array.from(document.querySelectorAll(READING_SELECTOR), (el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0 && r.bottom > -100 && r.top < height + 100)
      .map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }));
    rectsDirty = false;
  };

  const linkBuckets: number[][] = Array.from({ length: LEVELS + 1 }, () => []);
  const dotBuckets: number[][] = Array.from({ length: LEVELS + 1 }, () => []);

  /** Desenha em lote: um traço/preenchimento por faixa de opacidade. */
  const flush = (buckets: number[][], maxAlpha: number, kind: "line" | "dot") => {
    for (let level = 1; level <= LEVELS; level++) {
      const coords = buckets[level];
      if (!coords.length) continue;
      ctx.globalAlpha = (level / LEVELS) * maxAlpha;
      ctx.beginPath();
      if (kind === "line") {
        for (let i = 0; i < coords.length; i += 4) {
          ctx.moveTo(coords[i], coords[i + 1]);
          ctx.lineTo(coords[i + 2], coords[i + 3]);
        }
        ctx.stroke();
      } else {
        for (let i = 0; i < coords.length; i += 3) {
          ctx.moveTo(coords[i] + coords[i + 2], coords[i + 1]);
          ctx.arc(coords[i], coords[i + 1], coords[i + 2], 0, Math.PI * 2);
        }
        ctx.fill();
      }
      coords.length = 0;
    }
  };

  const draw = () => {
    if (rectsDirty) readRects();
    const weightAt = (x: number, y: number) => readingWeight(x, y, rects, cfg.minWeight);
    const links = computeLinks(points, cfg.linkDistance, cfg.maxLinks, cfg.linkAlpha, weightAt);

    for (const l of links) {
      const a = points[l.a];
      const b = points[l.b];
      const level = alphaLevel(l.alpha, cfg.linkAlpha, LEVELS);
      if (level) linkBuckets[level].push(a.x, a.y, b.x, b.y);
    }
    if (cfg.pointerLinks && pointerAt) {
      const reach = cfg.linkDistance * 1.1;
      for (const p of points) {
        const d = Math.hypot(p.x - pointerAt.x, p.y - pointerAt.y);
        if (d >= reach) continue;
        const t = 1 - d / reach;
        const level = alphaLevel(cfg.linkAlpha * 0.6 * t * t * weightAt(p.x, p.y), cfg.linkAlpha, LEVELS);
        if (level) linkBuckets[level].push(pointerAt.x, pointerAt.y, p.x, p.y);
      }
    }
    for (const p of points) {
      const level = alphaLevel(cfg.pointAlpha * weightAt(p.x, p.y), cfg.pointAlpha, LEVELS);
      if (level) dotBuckets[level].push(p.x, p.y, p.r);
    }

    ctx.globalAlpha = 1;
    ctx.clearRect(-BLEED, -BLEED, width + BLEED * 2, height + BLEED * 2);
    ctx.lineWidth = 0.75;
    ctx.strokeStyle = "#fff";
    ctx.fillStyle = "#fff";
    flush(linkBuckets, cfg.linkAlpha, "line");
    flush(dotBuckets, cfg.pointAlpha, "dot");
    return links;
  };

  /** Publica quantas conexões surgiram e sumiram (usado nos testes e2e). */
  const sample = (links: Link[]) => {
    const keys = new Set(links.map(keyOf));
    for (const k of keys) if (!prevKeys.has(k)) formed++;
    for (const k of prevKeys) if (!keys.has(k)) broken++;
    prevKeys = keys;
    host.dataset.links = String(links.length);
    host.dataset.linksFormed = String(formed);
    host.dataset.linksBroken = String(broken);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (now - lastDraw < 1000 / cfg.fps - 2) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    lastDraw = now;
    stepPoints(points, dt, width, height, cfg.linkDistance);
    const links = draw();
    if (now - lastSample >= SAMPLE_MS) {
      lastSample = now;
      sample(links);
    }
  };

  const play = () => {
    if (frame || document.hidden) return;
    last = lastDraw = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const pause = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const onVisibility = () => {
    host.dataset.network = document.hidden ? "paused" : "live";
    if (document.hidden) pause();
    else play();
  };
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(setup, 150);
  };
  const markRects = () => {
    rectsDirty = true;
  };
  const onPointer = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    // O canvas se desloca levemente (profundidade); compensa para a linha nascer no cursor.
    const dx = parseFloat(host.style.getPropertyValue("--bg-dx")) || 0;
    const dy = parseFloat(host.style.getPropertyValue("--bg-dy")) || 0;
    pointerAt = { x: e.clientX - dx, y: e.clientY - dy };
  };
  const onLeave = () => {
    pointerAt = null;
  };

  setup();
  sample(draw());
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("scroll", markRects, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  if (pointer) {
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }
  host.dataset.network = document.hidden ? "paused" : "live";
  play();

  return {
    stop() {
      pause();
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", markRects);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      ctx.clearRect(-BLEED, -BLEED, width + BLEED * 2, height + BLEED * 2);
      host.dataset.network = "static";
    },
  };
}
