"use client";

import { useEffect, useRef, useState } from "react";
import type { SectionRef } from "@/content/sections";
import { Logo } from "./Logo";

type Props = { name: string; sections: SectionRef[] };

/**
 * Cabeçalho fixo com navegação por âncoras.
 * Sem JavaScript, os links ficam sempre visíveis (o botão de menu só
 * aparece quando o elemento <html> recebe a classe `js`).
 */
export function SiteHeader({ name, sections }: Props) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="site-header" data-open={open ? "true" : "false"}>
      <div className="container site-header__inner">
        <a className="site-header__brand" href="#inicio" aria-label={`${name}, início`}>
          <Logo className="site-header__logo" />
          <span aria-hidden="true">{name}</span>
        </a>
        <button
          ref={toggleRef}
          type="button"
          className="site-header__toggle"
          aria-expanded={open}
          aria-controls="menu-principal"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="visually-hidden">{open ? "Fechar menu" : "Abrir menu"}</span>
          <span className="site-header__toggle-icon" aria-hidden="true" />
        </button>
        <nav id="menu-principal" className="site-header__nav" aria-label="Principal">
          <ul role="list">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} onClick={() => setOpen(false)}>
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
