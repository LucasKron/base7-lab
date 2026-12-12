import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { buildMetadata } from "@/content/metadata";
import { site } from "@/content/site";
import "./globals.css";

export const metadata: Metadata = buildMetadata(site);

export const viewport: Viewport = {
  themeColor: "#000000",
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
