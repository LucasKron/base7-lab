/**
 * Cálculos puros do fundo interativo (sem DOM), para testar isoladamente.
 * As saídas viram variáveis CSS: posição da luz em % e deslocamento de
 * profundidade em px.
 */

export type BackgroundMode = "static" | "pointer" | "scroll";

export type MotionVars = {
  /** Posição horizontal da luz, 0–100 (%). */
  x: number;
  /** Posição vertical da luz, 0–100 (%). */
  y: number;
  /** Deslocamento de profundidade, px (sinal oposto ao ponteiro). */
  dx: number;
  dy: number;
};

/** Repouso: o mesmo ponto usado pelo CSS estático. */
export const REST: MotionVars = { x: 70, y: 28, dx: 0, dy: 0 };

/** Amplitude máxima da camada de profundidade, em px. */
export const DEPTH_PX = 14;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function chooseMode(opts: { reducedMotion: boolean; finePointer: boolean }): BackgroundMode {
  if (opts.reducedMotion) return "static";
  return opts.finePointer ? "pointer" : "scroll";
}

/** Ponteiro (mouse/caneta): a luz segue o cursor e a grade se desloca em sentido oposto. */
export function pointerToVars(px: number, py: number, width: number, height: number): MotionVars {
  if (width <= 0 || height <= 0) return REST;
  const nx = clamp(px / width, 0, 1);
  const ny = clamp(py / height, 0, 1);
  return {
    x: nx * 100,
    y: ny * 100,
    dx: -(nx - 0.5) * 2 * DEPTH_PX,
    dy: -(ny - 0.5) * 2 * DEPTH_PX,
  };
}

/**
 * Toque: variação leve guiada pela rolagem. A luz desce e oscila de lado
 * conforme o progresso da página, sem capturar gestos.
 */
export function scrollToVars(scrollY: number, scrollHeight: number, viewportHeight: number): MotionVars {
  const max = Math.max(1, scrollHeight - viewportHeight);
  const t = clamp(scrollY / max, 0, 1);
  const sway = Math.sin(t * Math.PI * 2);
  return {
    x: REST.x - sway * 25,
    y: REST.y + t * 50,
    dx: sway * DEPTH_PX * 0.5,
    dy: -t * DEPTH_PX,
  };
}

/** Aproxima `current` de `target` (suavização por quadro). */
export function approach(current: MotionVars, target: MotionVars, factor = 0.12): MotionVars {
  const step = (a: number, b: number) => a + (b - a) * factor;
  return {
    x: step(current.x, target.x),
    y: step(current.y, target.y),
    dx: step(current.dx, target.dx),
    dy: step(current.dy, target.dy),
  };
}

export function isSettled(a: MotionVars, b: MotionVars, epsilon = 0.05): boolean {
  return (
    Math.abs(a.x - b.x) < epsilon &&
    Math.abs(a.y - b.y) < epsilon &&
    Math.abs(a.dx - b.dx) < epsilon &&
    Math.abs(a.dy - b.dy) < epsilon
  );
}
