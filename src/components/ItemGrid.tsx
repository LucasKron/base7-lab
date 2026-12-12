import type { Item } from "@/content/site";

export function ItemGrid({ items }: { items: Item[] }) {
  return (
    <ul className="item-grid" role="list">
      {items.map((item) => (
        <li key={item.title} className="card">
          <h3 className="card__title">{item.title}</h3>
          <p className="card__text">{item.text}</p>
        </li>
      ))}
    </ul>
  );
}
