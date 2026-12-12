"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  approach,
  chooseMode,
  isSettled,
  pointerToVars,
  REST,
  scrollToVars,
  type BackgroundMode,
  type MotionVars,
} from "@/lib/backgroundMotion";
import { isMotionPaused, subscribeMotionPaused } from "@/lib/motionPreference";
import type { NetworkHandle } from "@/lib/networkCanvas";

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE = "(hover: hover) and (pointer: fine)";

function apply(el: HTMLElement, v: MotionVars) {
  el.style.setProperty("--bg-x", `${v.x.toFixed(2)}%`);
  el.style.setProperty("--bg-y", `${v.y.toFixed(2)}%`);
  el.style.setProperty("--bg-dx", `${v.dx.toFixed(2)}px`);
  el.style.setProperty("--bg-dy", `${v.dy.toFixed(2)}px`);
}

/** Espera a página carregar e o navegador ficar ocioso (o efeito nunca disputa com o conteúdo). */
export function afterContent(run: () => void): () => void {
  let idle = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(run, { timeout: 1500 });
    else timer = setTimeout(run, 200);
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle) window.cancelIdleCallback?.(idle);
    clearTimeout(timer);
  };
}

/**
 * Fundo decorativo em camadas. O HTML gerado já traz a versão estática
 * (rede de pontos em SVG, recebida em `children`), que vale sem JavaScript,
 * com movimento reduzido ou se o efeito falhar. No navegador, acrescenta:
 * - rede animada em Canvas 2D, carregada depois do conteúdo;
 * - ponteiro fino (mouse/caneta): luz que segue o cursor + profundidade;
 * - toque: variação leve guiada pela rolagem (ouvintes passivos, sem capturar gestos).
 * Se a pessoa pausar o movimento (MotionToggle), volta à versão estática até reativar.
 */
export function InteractiveBackground({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window.matchMedia !== "function") return;

    const reduced = window.matchMedia(REDUCED);
    const fine = window.matchMedia(FINE);
    let cleanup = () => {};

    const startNetworkLater = (pointer: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return () => {};
      let handle: NetworkHandle | null = null;
      let cancelled = false;
      const cancelWait = afterContent(() => {
        import("@/lib/networkCanvas")
          .then(({ startNetwork }) => {
            if (cancelled) return;
            handle = startNetwork({ canvas, host: el, pointer });
          })
          .catch(() => {
            // Efeito indisponível: a versão estática continua visível.
            el.dataset.network = "static";
          });
      });
      return () => {
        cancelled = true;
        cancelWait();
        handle?.stop();
      };
    };

    const start = () => {
      cleanup();
      const paused = !reduced.matches && isMotionPaused();
      const mode: BackgroundMode = chooseMode({ reducedMotion: reduced.matches || paused, finePointer: fine.matches });
      el.dataset.mode = mode;
      if (paused) el.dataset.paused = "true";
      else delete el.dataset.paused;
      // Os desenhos ASCII ficam fora do fundo; os atributos na raiz também os
      // controlam. data-motion-live é o sinal explícito de movimento ativo: sem
      // ele (sem JS, scripts bloqueados, pausa ou movimento reduzido) o CSS não
      // anima nada.
      const root = document.documentElement;
      root.toggleAttribute("data-motion-paused", paused);
      root.toggleAttribute("data-motion-live", mode !== "static");
      let current = { ...REST };
      let target = { ...REST };
      let frame = 0;

      const tick = () => {
        current = approach(current, target);
        apply(el, current);
        frame = isSettled(current, target) ? 0 : requestAnimationFrame(tick);
      };
      const schedule = () => {
        if (!frame) frame = requestAnimationFrame(tick);
      };

      if (mode === "static") {
        apply(el, REST);
        el.dataset.network = "static";
        cleanup = () => {};
        return;
      }

      const stopNetwork = startNetworkLater(mode === "pointer");

      if (mode === "pointer") {
        const onMove = (e: PointerEvent) => {
          if (e.pointerType === "touch") return;
          target = pointerToVars(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
          schedule();
        };
        const onLeave = () => {
          target = { ...REST };
          schedule();
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        document.documentElement.addEventListener("pointerleave", onLeave);
        cleanup = () => {
          window.removeEventListener("pointermove", onMove);
          document.documentElement.removeEventListener("pointerleave", onLeave);
          cancelAnimationFrame(frame);
          stopNetwork();
        };
        return;
      }

      const onScroll = () => {
        const doc = document.documentElement;
        target = scrollToVars(window.scrollY, doc.scrollHeight, window.innerHeight);
        schedule();
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
      cleanup = () => {
        window.removeEventListener("scroll", onScroll);
        cancelAnimationFrame(frame);
        stopNetwork();
      };
    };

    start();
    reduced.addEventListener("change", start);
    fine.addEventListener("change", start);
    const unsubscribe = subscribeMotionPaused(start);
    return () => {
      unsubscribe();
      cleanup();
      document.documentElement.removeAttribute("data-motion-paused");
      document.documentElement.removeAttribute("data-motion-live");
      reduced.removeEventListener("change", start);
      fine.removeEventListener("change", start);
    };
  }, []);

  return (
    <div ref={ref} className="bg" aria-hidden="true" data-mode="static" data-network="static">
      <div className="bg__base" />
      {children}
      <canvas ref={canvasRef} className="bg__canvas" />
      <div className="bg__light" />
      <div className="bg__vignette" />
    </div>
  );
}
