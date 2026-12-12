"use client";

import { useEffect, useRef } from "react";
import { FPS, renderFrame, STATIC_FRAME } from "@/lib/asciiFigure";
import { isMotionPaused, subscribeMotionPaused } from "@/lib/motionPreference";

const REDUCED = "(prefers-reduced-motion: reduce)";

/**
 * Figura ASCII animada da abertura (símbolo B7 ⇄ rede de 7 pontos).
 * Decorativa: o desenho é conteúdo gerado por CSS (data-art), fora dos
 * leitores de tela e da seleção, sem capturar toques, com tamanho fixo.
 * Só anima quando o botão de pausa existe (há matchMedia e não há movimento
 * reduzido) e a pessoa não pausou; senão mostra a composição estática.
 * Fora da tela ou com a aba oculta, para de desenhar.
 */
export function AsciiFigure({ className }: { className?: string }) {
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
      const frame = renderFrame(t);
      el.dataset.art = frame.text;
      el.dataset.phase = frame.phase;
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
        el.dataset.phase = "simbolo";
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
      className={["ascii-figure", className].filter(Boolean).join(" ")}
      aria-hidden="true"
      data-art={STATIC_FRAME}
      data-state="static"
      data-phase="simbolo"
    />
  );
}
