import type { Link } from "@/content/site";

/** Lista de canais validados (a seção só é exibida quando há pelo menos um). */
export function ContactChannels({ channels }: { channels: Link[] }) {
  return (
    <ul className="contact__list" role="list">
      {channels.map((channel) => {
        const external = /^https?:\/\//.test(channel.href);
        return (
          <li key={channel.href}>
            <p>{channel.label}</p>
            <a
              className="button"
              href={channel.href}
              {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            >
              Pedir orçamento <span aria-hidden="true">↗</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
