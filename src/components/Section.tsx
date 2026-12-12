import type { ReactNode } from "react";

type Props = {
  id: string;
  index: number;
  title: string;
  lead?: string;
  children?: ReactNode;
};

export function Section({ id, index, title, lead, children }: Props) {
  const headingId = `${id}-titulo`;
  return (
    <section id={id} className="section" aria-labelledby={headingId}>
      <div className="container section__grid">
        <header className="section__head">
          <span className="section__index" aria-hidden="true">
            {String(index).padStart(2, "0")}
          </span>
          <h2 id={headingId} className="section__title">
            {title}
          </h2>
          {lead ? <p className="section__lead">{lead}</p> : null}
        </header>
        {children ? <div className="section__body">{children}</div> : null}
      </div>
    </section>
  );
}
