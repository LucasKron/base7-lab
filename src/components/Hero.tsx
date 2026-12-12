import type { SiteContent } from "@/content/site";
import { AsciiArt } from "./AsciiArt";
import { Logo } from "./Logo";

export function Hero({ hero }: { hero: SiteContent["hero"] }) {
  return (
    <section id="inicio" className="hero" aria-labelledby="inicio-titulo">
      <div className="container hero__inner">
        <div className="hero__text">
          <p className="hero__eyebrow">{hero.eyebrow}</p>
          <h1 id="inicio-titulo" className="hero__title">
            {hero.title}
          </h1>
          <p className="hero__lead">{hero.lead}</p>
          <a className="button" href={hero.cta.href}>
            {hero.cta.label}
            <span className="button__arrow" aria-hidden="true">
              →
            </span>
          </a>
        </div>
        <div className="hero__mark" aria-hidden="true">
          <Logo className="hero__symbol" />
          <AsciiArt variant="hero" className="hero__ascii" />
        </div>
      </div>
    </section>
  );
}
