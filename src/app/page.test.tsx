import { renderToStaticMarkup } from "react-dom/server";
import { getPublishedProjects } from "@/editorial/public-projects";
import { getPublishedSite } from "@/editorial/public-site";
import type { Contact, SiteFields } from "@/editorial/types";
import { site } from "@/content/site";
import Page, { generateMetadata } from "./page";

vi.mock("@/editorial/public-projects", () => ({ getPublishedProjects: vi.fn() }));
vi.mock("@/editorial/public-site", () => ({ getPublishedSite: vi.fn() }));

const fields: SiteFields = {
  heroTitle: "Abertura", heroLead: "Apoio", aboutTitle: "Sobre o teste",
  aboutLead: "Descrição de teste", metaDescription: "Busca", contact: null,
};
const unavailable = { ok: false, error: { code: "UNAVAILABLE", message: "" } } as const;
async function html() {
  return new DOMParser().parseFromString(renderToStaticMarkup(await Page()), "text/html");
}

beforeEach(() => {
  vi.mocked(getPublishedProjects).mockResolvedValue({ ok: true, data: [] });
  vi.mocked(getPublishedSite).mockResolvedValue({ ok: true, data: null });
});

it("sem publicações mantém a apresentação e omite o catálogo e o orçamento", async () => {
  const doc = await html();
  expect(doc.querySelector("h1")?.textContent).toBe(site.hero.title);
  expect(doc.querySelector('#projetos, #contato, a[href="#projetos"], a[href="#contato"]')).toBeNull();
  expect(doc.body.textContent).not.toMatch(/indisponível|Pedir orçamento/i);
});

it("na falha mantém os textos locais e sinaliza indisponibilidade sem criar âncoras", async () => {
  vi.mocked(getPublishedSite).mockResolvedValue(unavailable);
  vi.mocked(getPublishedProjects).mockResolvedValue(unavailable);
  const doc = await html();
  expect(doc.body.textContent).toContain("Catálogo temporariamente indisponível");
  expect(doc.querySelector("h1")?.textContent).toBe(site.hero.title);
  expect(doc.querySelector('#projetos, a[href="#projetos"]')).toBeNull();
});

it.each<[Contact["type"], string, string]>([
  ["email", "qa@example.test", "mailto:qa@example.test"],
  ["whatsapp", "+5511000000000", "https://wa.me/5511000000000"],
  ["url", "https://example.test/", "https://example.test/"],
])("usa apenas a publicação e monta o canal %s", async (type, address, href) => {
  const contact = { type, address, label: "Teste" };
  vi.mocked(getPublishedSite).mockResolvedValue({ ok: true, data: { ...fields, contact } });
  const doc = await html();
  expect(doc.querySelector("h1")?.textContent).toBe(fields.heroTitle);
  expect(doc.querySelector("#sobre p")?.textContent).toBe(fields.aboutLead);
  expect((await generateMetadata()).description).toBe(fields.metaDescription);
  expect(doc.querySelectorAll('a[href="#contato"]')).toHaveLength(2);
  expect(doc.querySelector("#contato a")?.getAttribute("href")).toBe(href);
  expect(doc.querySelector("#contato a")?.textContent).toContain("Pedir orçamento");
});

it("entrega a ordem da API, descrições, imagens responsivas e link opcional sem JS", async () => {
  const image = { id: "1", src: "/api/public/images/1", width: 1200, height: 900, alt: "Tela" };
  const first = {
    id: "a", title: "A", description: "Texto", publishedAt: "2026-12-01", url: null,
    images: [image, { ...image, id: "2", src: "/api/public/images/2", width: 400, alt: "Outra" }],
  };
  vi.mocked(getPublishedProjects).mockResolvedValue({ ok: true, data: [
    first, { ...first, id: "b", title: "B", publishedAt: "2026-11-01", url: "https://example.test" },
  ] });
  const doc = await html();
  const cards = doc.querySelectorAll("#projetos article");
  expect(Array.from(cards, card => card.querySelector("h3")?.textContent)).toEqual(["A", "B"]);
  expect(cards[0].querySelector("p")?.textContent).toBe("Texto");
  expect(cards[0].querySelector("a")).toBeNull();
  expect(cards[1].querySelector("a")?.getAttribute("href")).toBe("https://example.test");
  const imgs = cards[0].querySelectorAll("img");
  expect(imgs[0].srcset).toContain("?w=640 640w");
  expect(imgs[1].srcset).toBe("");
  expect(Array.from(imgs, img => img.alt)).toEqual(["Tela", "Outra"]);
  expect(doc.querySelectorAll('a[href="#projetos"]')).toHaveLength(2);
});
