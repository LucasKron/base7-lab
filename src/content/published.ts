import type { Contact, Project, SiteFields } from "@/editorial/types";
import { site, type SiteContent } from "./site";

function destination({ type, address }: Contact) {
  switch (type) {
    case "email": return "mailto:" + address;
    case "whatsapp": return "https://wa.me/" + address.slice(1);
    case "url": return address;
  }
}

/** O servidor já validou o canal e ordenou as publicações por data. */
export function publishedContent(fields: SiteFields | null, projects: Project[]): SiteContent {
  const channel = fields?.contact;
  return {
    ...site,
    meta: { ...site.meta, description: fields?.metaDescription ?? site.meta.description },
    hero: {
      ...site.hero,
      title: fields?.heroTitle ?? site.hero.title,
      lead: fields?.heroLead ?? site.hero.lead,
    },
    about: {
      ...site.about,
      title: fields?.aboutTitle ?? site.about.title,
      lead: fields?.aboutLead ?? site.about.lead,
    },
    projects: { ...site.projects, items: projects },
    contact: {
      ...site.contact,
      channels: channel ? [{ label: channel.label, href: destination(channel) }] : [],
    },
  };
}
