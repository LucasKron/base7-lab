import { expect, test } from "@playwright/test";

const sections = ["sobre", "solucoes", "contato"];

test.describe("estrutura institucional", () => {
  test("metadados e idioma", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page).toHaveTitle(/Base7/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.+/);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", /Base7/);
    await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute("content", "pt_BR");
    // Conteúdo provisório não deve ser indexado.
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });

  test("hierarquia de títulos", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main h2")).toHaveCount(sections.length);
  });

  test("cada link interno leva a uma seção existente", async ({ page }) => {
    await page.goto("/");
    const hrefs = await page.locator('a[href^="#"]').evaluateAll((els) =>
      els.map((el) => el.getAttribute("href")!),
    );
    for (const href of new Set(hrefs)) {
      await expect(page.locator(`[id="${href.slice(1)}"]`), href).toHaveCount(1);
    }
  });

  test("a chamada principal leva ao contato", async ({ page }) => {
    await page.goto("/");
    await page.locator(".hero .button").click();
    await expect(page).toHaveURL(/#contato$/);
    await expect(page.locator("#contato h2")).toBeInViewport();
  });

  test("navegação pelo menu", async ({ page, isMobile }) => {
    await page.goto("/");
    for (const id of sections) {
      if (isMobile) {
        await page.getByRole("button", { name: "Abrir menu" }).click();
      }
      await page.getByRole("navigation", { name: "Principal" }).locator(`a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id} h2`)).toBeInViewport();
      if (isMobile) {
        await expect(page.getByRole("button", { name: "Abrir menu" })).toHaveAttribute("aria-expanded", "false");
      }
    }
  });

  test("teclado: o primeiro Tab mostra o atalho para o conteúdo", async ({ page, isMobile, browserName }) => {
    test.skip(isMobile, "teclado não se aplica ao perfil de toque");
    test.skip(browserName === "webkit", "Safari só foca links com Tab quando a opção do sistema está ligada");
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#conteudo$/);
  });

  for (const width of [320, 768, 1280]) {
    test(`sem rolagem horizontal em ${width}px`, async ({ page, isMobile }) => {
      test.skip(isMobile, "larguras fixas rodam nos perfis de desktop");
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("o conteúdo e a navegação ficam disponíveis", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".site-header__toggle")).toBeHidden();
    for (const id of sections) {
      await expect(page.getByRole("navigation", { name: "Principal" }).locator(`a[href="#${id}"]`)).toBeVisible();
    }
  });
});
