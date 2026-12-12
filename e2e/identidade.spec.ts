import { expect, test } from "@playwright/test";

/** Razão de contraste WCAG entre duas cores rgb()/rgba() computadas. */
function contrast(fg: string, bg: string) {
  const parse = (c: string) => c.match(/[\d.]+/g)!.slice(0, 3).map(Number);
  const lum = (rgb: number[]) => {
    const [r, g, b] = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [a, b] = [lum(parse(fg)), lum(parse(bg))].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

test.describe("identidade", () => {
  test("símbolo só no cabeçalho e no rodapé, com proporção preservada", async ({ page }) => {
    await page.goto("/");
    // A abertura não repete a logo no centro: lá fica o planeta.
    await expect(page.locator(".hero__symbol, #inicio img, #inicio svg")).toHaveCount(0);
    for (const selector of [".site-header__logo", ".site-footer__logo"]) {
      const logo = page.locator(selector);
      await expect(logo).toBeVisible();
      const box = (await logo.boundingBox())!;
      expect(box.width / box.height, selector).toBeCloseTo(1000 / 1136, 2);
    }
  });

  test("símbolos decorativos ficam fora dos leitores de tela", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("svg:not([aria-hidden='true']):not([role='img'])")).toHaveCount(0);
  });

  test("ícones e metadados de compartilhamento", async ({ page, request }) => {
    await page.goto("/");
    const icon = await page.locator('link[rel="icon"]').first().getAttribute("href");
    expect(icon).toBeTruthy();
    expect((await request.get(icon!)).ok()).toBe(true);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);
    expect((await request.get("/og.png")).ok()).toBe(true);
    // Sem domínio definido, a imagem de compartilhamento ainda não é anunciada (URL absoluta inválida).
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
  });

  test("contraste AA dos textos principais sobre o fundo", async ({ page }) => {
    await page.goto("/");
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    for (const selector of ["h1", ".hero__lead", ".hero__eyebrow", ".section__lead", ".site-footer__note", ".preview-notice"]) {
      const color = await page.locator(selector).first().evaluate((el) => getComputedStyle(el).color);
      expect(contrast(color, bg), selector).toBeGreaterThanOrEqual(4.5);
    }
  });
});
