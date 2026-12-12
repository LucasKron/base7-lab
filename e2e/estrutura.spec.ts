import { expect, test, type Page } from "@playwright/test";

// Sem canal validado, a seção de contato fica oculta (decisão do CMO); sem a
// API, o catálogo de projetos também. Serviços e processo são textos locais.
const sections = ["sobre", "solucoes", "processo"];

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

  test("ordem: abertura com o planeta, Sobre, serviços e processo", async ({ page }) => {
    await page.goto("/");
    const ids = await page.locator("main > section[id]").evaluateAll((els) => els.map((el) => el.id));
    expect(ids).toEqual(["inicio", ...sections]);
    await expect(page.locator("#inicio .hero__planet pre.ascii-planet")).toHaveCount(1);
    await expect(page.locator("#solucoes .card")).toHaveCount(4);
    await expect(page.locator("#processo ol > li")).toHaveCount(3);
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

  test("sem canal validado, não há seção nem links de contato", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#contato")).toHaveCount(0);
    await expect(page.locator('a[href="#contato"]')).toHaveCount(0);
    await expect(page.getByText(/sendo preparados|em breve/i)).toHaveCount(0);
  });

  test("a chamada principal leva à apresentação", async ({ page }) => {
    await page.goto("/");
    await page.locator(".hero .button").click();
    await expect(page).toHaveURL(/#sobre$/);
    await expect(page.locator("#sobre h2")).toBeInViewport();
  });

  test("navegação pelo menu", async ({ page, isMobile }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Principal" });
    const toggle = page.getByRole("button", { name: "Menu" });
    for (const id of sections) {
      if (isMobile) {
        await toggle.click();
        await expect(nav).toBeVisible();
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
      }
      await nav.locator(`a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id} h2`)).toBeInViewport();
      if (isMobile) {
        await expect(nav).toBeHidden();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
      }
    }
  });

  test("menu em tela estreita: Esc fecha e devolve o foco ao botão", async ({ page, isMobile }) => {
    test.skip(isMobile, "teclado roda nos perfis de desktop, em largura de celular");
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Menu" });
    const nav = page.getByRole("navigation", { name: "Principal" });
    await toggle.click();
    await expect(page.getByRole("button", { name: "Fechar" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
    await expect(toggle).toBeFocused();
    await toggle.click();
    await page.getByRole("button", { name: "Fechar" }).click();
    await expect(nav).toBeHidden();
  });

  test("em tela larga os links ficam em linha, sem botão de menu", async ({ page, isMobile }) => {
    test.skip(isMobile, "largura fixa roda nos perfis de desktop");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
    await expect(page.locator(".site-header__close")).toBeHidden();
    for (const id of sections) {
      await expect(page.getByRole("navigation", { name: "Principal" }).locator(`a[href="#${id}"]`)).toBeVisible();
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

// Em tela estreita o menu precisa funcionar mesmo que o JavaScript da página
// não carregue: o controle é nativo do HTML (popover).
async function menuNativoFunciona(page: Page) {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await expect(page.locator("h1")).toBeVisible();
  const toggle = page.getByRole("button", { name: "Menu" });
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(toggle).toBeVisible();
  await expect(nav).toBeHidden();
  for (const id of sections) {
    await toggle.click();
    await expect(nav.locator(`a[href="#${id}"]`)).toBeVisible();
    await nav.locator(`a[href="#${id}"]`).click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(page.locator(`#${id} h2`)).toBeInViewport();
    // Sem o JavaScript, o painel fica aberto até a pessoa fechar.
    await page.getByRole("button", { name: "Fechar" }).click();
    await expect(nav).toBeHidden();
  }
  await toggle.click();
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
}

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("o conteúdo aparece e o menu nativo funciona em tela estreita", async ({ page }) => {
    await menuNativoFunciona(page);
  });
});

test.describe("JavaScript principal indisponível", () => {
  test("o menu nativo funciona mesmo com os scripts da página bloqueados", async ({ page }) => {
    let blocked = 0;
    await page.route("**/_next/static/**/*.js", (route) => {
      blocked += 1;
      return route.abort();
    });
    await menuNativoFunciona(page);
    expect(blocked).toBeGreaterThan(0);
    // Sem hidratação, o React não chegou a marcar aria-expanded.
    await expect(page.getByRole("button", { name: "Menu" })).not.toHaveAttribute("aria-expanded", /.*/);
  });
});
