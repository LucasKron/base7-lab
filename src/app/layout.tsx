import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { site } from "@/content/site";
import "./globals.css";

const { meta } = site;

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
  applicationName: site.name,
  ...(meta.url ? { metadataBase: new URL(meta.url), alternates: { canonical: "/" } } : {}),
  openGraph: {
    type: "website",
    locale: meta.locale,
    siteName: site.name,
    title: meta.title,
    description: meta.description,
  },
  twitter: { card: "summary", title: meta.title, description: meta.description },
  // Enquanto o conteúdo for provisório, a página não deve ser indexada.
  robots: site.isPlaceholder ? { index: false, follow: false } : { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#07080a",
  colorScheme: "dark",
};

// Marca o <html> com `js` antes da pintura, para o CSS aplicar o menu recolhível
// só quando o JavaScript estiver disponível.
const jsFlag = "document.documentElement.classList.add('js')";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlag }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
