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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
