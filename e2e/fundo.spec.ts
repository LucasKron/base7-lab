import { expect, test, type Page } from "@playwright/test";

const varOf = (page: Page, name: string) =>
  page.locator(".bg").evaluate((el, n) => parseFloat(getComputedStyle(el).getPropertyValue(n)), name);

test.describe("fundo interativo", () => {
  test("é decorativo: fora da acessibilidade e não bloqueia cliques", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".bg")).toHaveAttribute("aria-hidden", "true");
    const hit = await page.evaluate(() => {
      const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return el?.closest(".bg") ? "bg" : "conteúdo";
    });
    expect(hit).toBe("conteúdo");
  });

  test("ponteiro fino: a luz segue o cursor e a grade ganha profundidade", async ({ page, isMobile }) => {
    test.skip(isMobile, "perfil de toque testado à parte");
    await page.goto("/");
    await expect(page.locator(".bg")).toHaveAttribute("data-mode", "pointer");
    const vp = page.viewportSize()!;
    await page.mouse.move(vp.width * 0.05, vp.height * 0.05, { steps: 5 });
    await expect.poll(() => varOf(page, "--bg-x")).toBeLessThan(15);
    await expect.poll(() => varOf(page, "--bg-dx")).toBeGreaterThan(8);
    await page.mouse.move(vp.width * 0.95, vp.height * 0.9, { steps: 5 });
    await expect.poll(() => varOf(page, "--bg-x")).toBeGreaterThan(85);
    // Navegação continua funcionando com o efeito ativo.
    await page.getByRole("navigation", { name: "Principal" }).locator('a[href="#contato"]').click();
    await expect(page).toHaveURL(/#contato$/);
  });

  test("toque: variação por rolagem, sem atrapalhar menu nem rolagem", async ({ page, isMobile, browserName }) => {
    test.skip(!isMobile, "só no perfil de toque");
    await page.goto("/");
    await expect(page.locator(".bg")).toHaveAttribute("data-mode", "scroll");
    const before = await varOf(page, "--bg-y");
    if (browserName === "chromium") {
      // Gesto de rolagem real por toque (arrastar o dedo para cima).
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 200, y: 700 }] });
      for (let i = 1; i <= 20; i++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 200, y: 700 - i * 25 }] });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await page.evaluate(() => window.scrollTo(0, 600));
    }
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await expect.poll(() => varOf(page, "--bg-y")).toBeGreaterThan(before + 1);
    // Espera a inércia da rolagem terminar (um toque durante a inércia só a interrompe).
    await expect
      .poll(async () => {
        const a = await page.evaluate(() => window.scrollY);
        await page.waitForTimeout(150);
        return (await page.evaluate(() => window.scrollY)) - a;
      })
      .toBe(0);
    await page.getByRole("button", { name: "Abrir menu" }).tap();
    await expect(page.getByRole("button", { name: "Fechar menu" })).toHaveAttribute("aria-expanded", "true");
  });

  test.describe("movimento reduzido", () => {
    test.use({ reducedMotion: "reduce" });
    test("fica estático e ignora o ponteiro", async ({ page, isMobile }) => {
      await page.goto("/");
      await expect(page.locator(".bg")).toHaveAttribute("data-mode", "static");
      if (!isMobile) await page.mouse.move(5, 5, { steps: 5 });
      await page.evaluate(() => window.scrollTo(0, 500));
      await page.waitForTimeout(300);
      expect(await varOf(page, "--bg-x")).toBeCloseTo(70, 1);
      expect(await varOf(page, "--bg-y")).toBeCloseTo(28, 1);
    });
  });

  test.describe("sem JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("o fundo estático já vem no HTML", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".bg")).toHaveAttribute("data-mode", "static");
      await expect(page.locator(".bg__light")).toHaveCount(1);
    });
  });

  test("custo da interação com CPU 4× mais lenta", async ({ page, browserName, isMobile }) => {
    test.skip(browserName !== "chromium" || isMobile, "medição via CDP no Chromium desktop");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.waitForTimeout(1000); // fora da janela de carregamento/hidratação
    await page.evaluate(() => {
      const w = window as unknown as { __long: number[]; __frames: number[] };
      w.__long = [];
      w.__frames = [];
      new PerformanceObserver((list) => list.getEntries().forEach((e) => w.__long.push(e.duration))).observe({
        type: "longtask",
      });
      let last = performance.now();
      const loop = (t: number) => {
        w.__frames.push(t - last);
        last = t;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(50, 50, { steps: 30 });
      await page.mouse.move(1200, 650, { steps: 30 });
    }
    const result = await page.evaluate(() => {
      const w = window as unknown as { __long: number[]; __frames: number[] };
      const frames = w.__frames.slice(2).sort((a, b) => a - b);
      return {
        longTasks: w.__long.length,
        maxLongTask: Math.max(0, ...w.__long),
        p95Frame: frames[Math.floor(frames.length * 0.95)] ?? 0,
        frames: frames.length,
      };
    });
    console.log("interação (CPU 4×):", JSON.stringify(result));
    // Limite folgado: a máquina de teste roda outros testes em paralelo.
    expect(result.maxLongTask).toBeLessThan(100);
  });
});
