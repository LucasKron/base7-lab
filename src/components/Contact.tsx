import type { SiteContent } from "@/content/site";

export function ContactChannels({ contact }: { contact: SiteContent["contact"] }) {
  if (contact.channels.length === 0) {
    return <p className="contact__pending">{contact.pending}</p>;
  }
  return (
    <ul className="contact__list" role="list">
      {contact.channels.map((channel) => {
        const external = /^https?:\/\//.test(channel.href);
        return (
          <li key={channel.href}>
            <a
              className="contact__link"
              href={channel.href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              {channel.label}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
