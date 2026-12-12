"use client";

import { useEffect, useRef } from "react";
import { FPS, renderFrame, STATIC_FRAME } from "@/lib/asciiPlanet";
import { isMotionPaused, subscribeMotionPaused } from "@/lib/motionPreference";

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Planeta ASCII girando na abertura (tema distópico, monocromático).
 * Decorativo: o desenho é conteúdo gerado por CSS (data-art), fora dos
 * leitores de tela e da seleção, sem capturar toques, com tamanho fixo.
 * Só anima quando o botão de pausa existe (há matchMedia e não há movimento
 * reduzido) e a pessoa não pausou; senão mostra o primeiro quadro, parado.
 * Fora da tela ou com a aba oculta, para de desenhar.
 */
export function AsciiPlanet({ className }: { className?: string }) {
  const ref = useRef<HTMLPreElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = typeof window.matchMedia === "function" ? window.matchMedia(REDUCED) : null;
    let raf = 0;
    let visible = true;
    let origin = 0;
    let lastStep = -1;
    let frames = 0;

    const loop = (now: number) => {
      raf = window.requestAnimationFrame(loop);
      if (!origin) origin = now;
      const t = (now - origin) / 1000;
      const step = Math.floor(t * FPS);
      if (step === lastStep) return;
      lastStep = step;
      el.dataset.art = renderFrame(t);
      el.dataset.frames = String(++frames);
    };

    const stop = () => {
      window.cancelAnimationFrame(raf);
      raf = 0;
    };

    const sync = () => {
      const animate = !!reduced && !reduced.matches && !isMotionPaused();
      el.dataset.state = animate ? "animated" : "static";
      if (!animate) {
        stop();
        origin = 0;
        lastStep = -1;
        el.dataset.art = STATIC_FRAME;
        return;
      }
      const shown = visible && !document.hidden;
      if (shown && !raf) raf = window.requestAnimationFrame(loop);
      if (!shown) stop();
    };

    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
          })
        : null;
    observer?.observe(el);

    const unsubscribe = subscribeMotionPaused(sync);
    reduced?.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      stop();
      observer?.disconnect();
      unsubscribe();
      reduced?.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return (
    <pre
      ref={ref}
      className={["ascii-planet", className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-art={STATIC_FRAME}
      data-state="static"
    />
  );
}
