"use client";

import { useEffect, useState } from "react";
import { isMotionPaused, setMotionPaused, subscribeMotionPaused } from "@/lib/motionPreference";

const REDUCED = "(prefers-reduced-motion: reduce)";

export const PAUSE_LABEL = "Pausar animação do fundo";
export const RESUME_LABEL = "Reativar animação do fundo";

/**
 * Botão discreto para pausar ou reativar o movimento do fundo.
 * Só aparece quando o fundo pode se mover: some sem JavaScript e com
 * movimento reduzido, porque nesses casos o fundo já é estático.
 */
export function MotionToggle() {
  const [available, setAvailable] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setPaused(isMotionPaused());
    const unsubscribe = subscribeMotionPaused(() => setPaused(isMotionPaused()));
    if (typeof window.matchMedia !== "function") return unsubscribe;
    const reduced = window.matchMedia(REDUCED);
    const update = () => setAvailable(!reduced.matches);
    update();
    reduced.addEventListener("change", update);
    return () => {
      unsubscribe();
      reduced.removeEventListener("change", update);
    };
  }, []);

  const label = paused ? RESUME_LABEL : PAUSE_LABEL;

  return (
    <button
      type="button"
      className="motion-toggle"
      hidden={!available}
      title={label}
      data-paused={paused ? "true" : "false"}
      onClick={() => setMotionPaused(!paused)}
    >
      <span className="visually-hidden">{label}</span>
      <svg className="motion-toggle__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        {paused ? <path d="M5 3.5v9l7.5-4.5z" /> : <path d="M4.5 3.5h2.5v9H4.5zM9 3.5h2.5v9H9z" />}
      </svg>
    </button>
  );
}
