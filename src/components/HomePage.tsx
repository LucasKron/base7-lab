import { AsciiTransition } from "@/components/AsciiArt";
import { Catalog } from "@/components/Catalog";
import { ContactChannels } from "@/components/Contact";
import { Hero } from "@/components/Hero";
import { InteractiveBackground } from "@/components/InteractiveBackground";
import { ItemGrid } from "@/components/ItemGrid";
import { MotionToggle } from "@/components/MotionToggle";
import { ProcessSteps } from "@/components/ProcessSteps";
import { PreviewNotice } from "@/components/PreviewNotice";
import { Section } from "@/components/Section";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { StaticNetwork } from "@/components/StaticNetwork";
import { getSections } from "@/content/sections";
import type { SiteContent } from "@/content/site";

export function HomePage({ content, projectsUnavailable = false }: { content: SiteContent; projectsUnavailable?: boolean }) {
  const sections = getSections(content);
  const indexOf = (id: string) => sections.findIndex((s) => s.id === id) + 1;
  const hasSolutions = content.solutions.items.length > 0;
  const hasProcess = content.process.steps.length > 0;
  const hasProjects = content.projects.items.length > 0;
  const hasContact = content.contact.channels.length > 0;

  return (
    <>
      <InteractiveBackground>
        <StaticNetwork />
      </InteractiveBackground>
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      {content.isPlaceholder ? <PreviewNotice text={content.previewNotice} /> : null}
      <SiteHeader name={content.name} sections={sections}>
        <MotionToggle />
      </SiteHeader>
      <main id="conteudo" tabIndex={-1}>
        <Hero hero={content.hero} />
        <AsciiTransition variant="transition-a" />
        <Section id="sobre" index={indexOf("sobre")} title={content.about.title} lead={content.about.lead}>
          {content.about.highlights.length > 0 ? <ItemGrid items={content.about.highlights} /> : null}
        </Section>
        {hasSolutions ? (
          <Section
            id="solucoes"
            index={indexOf("solucoes")}
            title={content.solutions.title}
            lead={content.solutions.lead}
          >
            <ItemGrid items={content.solutions.items} />
          </Section>
        ) : null}
        {hasProcess ? (
          <Section id="processo" index={indexOf("processo")} title={content.process.title} lead={content.process.lead}>
            <ProcessSteps steps={content.process.steps} />
          </Section>
        ) : null}
        {hasProjects ? (
          <Section
            id="projetos"
            index={indexOf("projetos")}
            title={content.projects.title}
            lead={content.projects.lead}
          >
            <Catalog projects={content.projects.items} />
          </Section>
        ) : null}
        {projectsUnavailable && (
          <p className="container catalog__notice" role="status">Catálogo temporariamente indisponível.</p>
        )}
        {hasContact ? (
          <Section id="contato" index={indexOf("contato")} title={content.contact.title} lead={content.contact.lead}>
            <ContactChannels channels={content.contact.channels} />
          </Section>
        ) : null}
        <AsciiTransition variant="transition-b" />
      </main>
      <SiteFooter name={content.name} note={content.footer.note} sections={sections} />
    </>
  );
}
