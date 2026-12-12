/**
 * Preferência da pessoa para pausar o movimento do fundo (WCAG 2.2.2).
 * Fica na memória e no localStorage, para valer depois de rolar, trocar de
 * aba ou recarregar. Sem acesso ao armazenamento, vale só na sessão atual.
 */

export const MOTION_KEY = "base7:fundo-movimento";
const PAUSED = "pausado";

type Listener = () => void;

const listeners = new Set<Listener>();
let paused: boolean | undefined;

export function isMotionPaused(): boolean {
  if (paused === undefined) {
    try {
      paused = window.localStorage.getItem(MOTION_KEY) === PAUSED;
    } catch {
      paused = false;
    }
  }
  return paused;
}

export function setMotionPaused(value: boolean): void {
  paused = value;
  try {
    if (value) window.localStorage.setItem(MOTION_KEY, PAUSED);
    else window.localStorage.removeItem(MOTION_KEY);
  } catch {
    // Armazenamento indisponível: a pausa vale até recarregar.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeMotionPaused(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Só para testes: esquece o valor em memória e os ouvintes. */
export function resetMotionPreference(): void {
  paused = undefined;
  listeners.clear();
}
