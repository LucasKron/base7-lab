import { buildMetadata } from "./metadata";
import { site } from "./site";

describe("buildMetadata", () => {
  it("usa título e descrição da fonte de conteúdo", () => {
    const meta = buildMetadata(site);
    expect(meta.title).toBe(site.meta.title);
    expect(meta.description).toBe(site.meta.description);
    expect(meta.openGraph?.title).toBe(site.meta.title);
  });

  it("sem domínio, não gera imagem nem endereço canônico (evita URLs inválidas)", () => {
    const meta = buildMetadata(site);
    expect(meta.metadataBase).toBeUndefined();
    expect(meta.alternates).toBeUndefined();
    expect(meta.openGraph).not.toHaveProperty("images");
  });

  it("com domínio, inclui canônico e imagem de compartilhamento 1200×630", () => {
    const meta = buildMetadata({ ...site, meta: { ...site.meta, url: "https://exemplo.test" } });
    expect(meta.metadataBase?.toString()).toBe("https://exemplo.test/");
    expect(meta.alternates?.canonical).toBe("/");
    expect(meta.openGraph).toMatchObject({
      images: [{ url: "/og.png", width: 1200, height: 630 }],
    });
    expect(meta.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("pede para não indexar enquanto a redação estiver em revisão", () => {
    expect(buildMetadata(site).robots).toEqual({ index: false, follow: false });
    expect(buildMetadata({ ...site, isPlaceholder: false }).robots).toEqual({ index: true, follow: true });
  });
});
