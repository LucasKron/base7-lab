import type { Project } from "@/editorial/types";

export function Catalog({ projects }: { projects: Project[] }) {
  return (
    <ul className="catalog" role="list">
      {projects.map(({ id, title, description, images, url }) => (
        <li key={id}>
          <article>
            <div className="catalog__images">
              {images.map(({ id, src, width, height, alt }) => (
                <img
                  key={id}
                  src={src}
                  srcSet={width > 640 ? `${src}?w=640 640w, ${src} ${width}w` : undefined}
                  sizes="auto, (min-width: 56rem) 60vw, 92vw"
                  width={width}
                  height={height}
                  alt={alt}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            {url && (
              <a href={url} className="contact__link">
                Ver projeto<span className="visually-hidden"> {title}</span> <span aria-hidden="true">↗</span>
              </a>
            )}
          </article>
        </li>
      ))}
    </ul>
  );
}
