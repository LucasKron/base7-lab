import type { Metadata } from "next";
import type { SiteContent } from "./site";

/**
 * Metadados da página. A imagem de compartilhamento e o endereço canônico
 * só entram quando a URL oficial estiver definida: sem domínio, os
 * endereços absolutos exigidos pelas prévias de redes sociais seriam inválidos.
 */
export function buildMetadata(content: SiteContent): Metadata {
  const { meta } = content;
  const image = meta.url
    ? [{ url: meta.image.path, width: meta.image.width, height: meta.image.height, alt: meta.image.alt }]
    : undefined;

  return {
    title: meta.title,
    description: meta.description,
    applicationName: content.name,
    ...(meta.url ? { metadataBase: new URL(meta.url), alternates: { canonical: "/" } } : {}),
    openGraph: {
      type: "website",
      locale: meta.locale,
      siteName: content.name,
      title: meta.title,
      description: meta.description,
      ...(image ? { images: image } : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: meta.title,
      description: meta.description,
      ...(image ? { images: image } : {}),
    },
    robots: content.isPlaceholder ? { index: false, follow: false } : { index: true, follow: true },
  };
}
