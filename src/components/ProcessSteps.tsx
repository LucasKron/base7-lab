import type { Item } from "@/content/site";

/** Etapas do jeito de trabalhar: lista ordenada, uma etapa por cartão. */
export function ProcessSteps({ steps }: { steps: Item[] }) {
  return (
    <ol className="item-grid process" role="list">
      {steps.map((step, i) => (
        <li key={step.title} className="card process__step">
          <span className="process__number" aria-hidden="true">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="card__title">{step.title}</h3>
          <p className="card__text">{step.text}</p>
        </li>
      ))}
    </ol>
  );
}
