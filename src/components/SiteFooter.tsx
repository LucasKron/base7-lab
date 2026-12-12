import type { SectionRef } from "@/content/sections";
import { Logo } from "./Logo";

type Props = { name: string; note: string; sections: SectionRef[] };

export function SiteFooter({ name, note, sections }: Props) {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p className="site-footer__brand">
          <Logo className="site-footer__logo" />
          {name}
        </p>
        <nav aria-label="Rodapé">
          <ul className="site-footer__nav" role="list">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.label}</a>
              </li>
            ))}
            <li>
              <a href="#inicio">Voltar ao topo</a>
            </li>
          </ul>
        </nav>
        <p className="site-footer__note">{note}</p>
      </div>
    </footer>
  );
}
