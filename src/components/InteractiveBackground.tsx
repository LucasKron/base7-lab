"use client";

import { useEffect, useRef } from "react";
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

const REDUCED = "(prefers-reduced-motion: reduce)";
const FINE = "(hover: hover) and (pointer: fine)";

function apply(el: HTMLElement, v: MotionVars) {
  el.style.setProperty("--bg-x", `${v.x.toFixed(2)}%`);
  el.style.setProperty("--bg-y", `${v.y.toFixed(2)}%`);
  el.style.setProperty("--bg-dx", `${v.dx.toFixed(2)}px`);
  el.style.setProperty("--bg-dy", `${v.dy.toFixed(2)}px`);
}

/**
 * Fundo decorativo em camadas. O HTML gerado já traz a versão estática
 * (funciona sem JavaScript). No navegador, acrescenta:
 * - ponteiro fino (mouse/caneta): luz que segue o cursor + profundidade;
 * - toque: variação leve guiada pela rolagem (ouvintes passivos, sem capturar gestos);
 * - movimento reduzido: permanece estático.
 */
export function InteractiveBackground() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window.matchMedia !== "function") return;

    const reduced = window.matchMedia(REDUCED);
    const fine = window.matchMedia(FINE);
    let cleanup = () => {};

    const start = () => {
      cleanup();
      const mode: BackgroundMode = chooseMode({ reducedMotion: reduced.matches, finePointer: fine.matches });
      el.dataset.mode = mode;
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
        cleanup = () => {};
        return;
      }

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
      };
    };

    start();
    reduced.addEventListener("change", start);
    fine.addEventListener("change", start);
    return () => {
      cleanup();
      reduced.removeEventListener("change", start);
      fine.removeEventListener("change", start);
    };
  }, []);

  return (
    <div ref={ref} className="bg" aria-hidden="true" data-mode="static">
      <div className="bg__base" />
      <div className="bg__grid" />
      <div className="bg__light" />
      <div className="bg__vignette" />
    </div>
  );
}
