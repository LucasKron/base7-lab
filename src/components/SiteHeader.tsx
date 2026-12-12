"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SectionRef } from "@/content/sections";
import { Logo } from "./Logo";

type Props = {
  name: string;
  sections: SectionRef[];
  /** Controles extras no fim da barra (ex.: pausar o movimento do fundo). */
  children?: ReactNode;
};

const MENU_ID = "menu-principal";

/**
 * Cabeçalho fixo com navegação por âncoras.
 *
 * Em telas estreitas o menu é um popover nativo do HTML: o botão abre e fecha
 * o painel sem depender do JavaScript da página (Esc, toque fora e devolução
 * do foco também são do navegador). O React só acrescenta melhorias:
 * aria-expanded explícito, foco no botão "Fechar" ao abrir e fechamento ao
 * escolher um link. Em navegadores sem popover e em telas largas, os links
 * ficam sempre visíveis (regras em globals.css).
 */
export function SiteHeader({ name, sections, children }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [hydrated, setHydrated] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setHydrated(true);
    const nav = navRef.current;
    if (!nav) return;
    const onToggle = (event: Event) => {
      const isOpen = (event as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (isOpen) closeRef.current?.focus();
    };
    nav.addEventListener("toggle", onToggle);
    return () => nav.removeEventListener("toggle", onToggle);
  }, []);

  const closeMenu = () => {
    if (open) navRef.current?.hidePopover?.();
  };

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="site-header__brand" href="#inicio" aria-label={`${name}, início`}>
          <Logo className="site-header__logo" />
          <span aria-hidden="true">{name}</span>
        </a>
        <button
          type="button"
          className="site-header__toggle"
          popoverTarget={MENU_ID}
          aria-controls={MENU_ID}
          // Antes da hidratação o navegador informa o estado do popover sozinho.
          aria-expanded={hydrated ? open : undefined}
        >
          <span className="visually-hidden">Menu</span>
          <span className="site-header__toggle-icon" aria-hidden="true" />
        </button>
        <nav ref={navRef} id={MENU_ID} className="site-header__nav" aria-label="Principal" popover="auto">
          <button
            ref={closeRef}
            type="button"
            className="site-header__close"
            popoverTarget={MENU_ID}
            popoverTargetAction="hide"
          >
            Fechar
          </button>
          <ul role="list">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} onClick={closeMenu}>
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {children}
      </div>
    </header>
  );
}
