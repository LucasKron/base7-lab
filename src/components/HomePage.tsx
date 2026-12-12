import { ContactChannels } from "@/components/Contact";
import { Hero } from "@/components/Hero";
import { InteractiveBackground } from "@/components/InteractiveBackground";
import { ItemGrid } from "@/components/ItemGrid";
import { PreviewNotice } from "@/components/PreviewNotice";
import { Section } from "@/components/Section";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { getSections } from "@/content/sections";
import type { SiteContent } from "@/content/site";

export function HomePage({ content }: { content: SiteContent }) {
  const sections = getSections(content);
  const indexOf = (id: string) => sections.findIndex((s) => s.id === id) + 1;
  const hasSolutions = content.solutions.items.length > 0;
  const hasProjects = content.projects.items.length > 0;
  const hasContact = content.contact.channels.length > 0;

  return (
    <>
      <InteractiveBackground />
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      {content.isPlaceholder ? <PreviewNotice text={content.previewNotice} /> : null}
      <SiteHeader name={content.name} sections={sections} />
      <main id="conteudo" tabIndex={-1}>
        <Hero hero={content.hero} />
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
        {hasProjects ? (
          <Section
            id="projetos"
            index={indexOf("projetos")}
            title={content.projects.title}
            lead={content.projects.lead}
          >
            <ItemGrid items={content.projects.items} />
          </Section>
        ) : null}
        {hasContact ? (
          <Section id="contato" index={indexOf("contato")} title={content.contact.title} lead={content.contact.lead}>
            <ContactChannels channels={content.contact.channels} />
          </Section>
        ) : null}
      </main>
      <SiteFooter name={content.name} note={content.footer.note} sections={sections} />
    </>
  );
}
