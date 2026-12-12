import { expect, test, type Page } from "@playwright/test";
import { STATIC_FRAME } from "../src/lib/asciiPlanet";

const varOf = (page: Page, name: string) =>
  page.locator(".bg").evaluate((el, n) => parseFloat(getComputedStyle(el).getPropertyValue(n)), name);

const data = (page: Page, key: string) =>
  page.locator(".bg").evaluate((el, k) => Number((el as HTMLElement).dataset[k] ?? NaN), key);

const TEXT = "h1, h2, p, a, button, .button, .hero__eyebrow, .section__index";

const luminance = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/**
 * Pior contraste WCAG entre a cor de cada texto e o pixel mais claro do
 * fundo atrás dele (rede, luz e tudo mais), capturado com o texto escondido.
 */
async function worstContrasts(page: Page, selectors: string[]) {
  const result: Record<string, number> = {};
  for (const sel of selectors) {
    // Cada texto é medido onde a pessoa o vê: dentro da tela.
    const el = page.locator(sel).first();
    await el.scrollIntoViewIfNeeded();
    const fg = await el.evaluate((e) => getComputedStyle(e).color.match(/[\d.]+/g)!.slice(0, 3).map(Number));
    const box = (await el.boundingBox())!;
    const hide = await page.addStyleTag({
      content: "*{color:transparent!important;text-shadow:none!important;transition:none!important}",
    });
    const png = await page.screenshot({ clip: box });
    await hide.evaluate((node) => node.parentNode?.removeChild(node));
    const peak = await page.evaluate(async (b64) => {
      const blob = await (await fetch(`data:image/png;base64,${b64}`)).blob();
      const img = await createImageBitmap(blob);
      const c = new OffscreenCanvas(img.width, img.height);
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const px = ctx.getImageData(0, 0, img.width, img.height).data;
      let max = 0;
      for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
      return max;
    }, png.toString("base64"));
    const lf = 0.2126 * luminance(fg[0]) + 0.7152 * luminance(fg[1]) + 0.0722 * luminance(fg[2]);
    result[sel] = +((lf + 0.05) / (luminance(peak) + 0.05)).toFixed(2);
  }
  return result;
}

const expectAA = (contrasts: Record<string, number>) => {
  console.log("contraste no pior pixel:", JSON.stringify(contrasts));
  for (const [sel, ratio] of Object.entries(contrasts)) expect(ratio, sel).toBeGreaterThanOrEqual(4.5);
};

const READ = [".hero__title", ".hero__lead", ".hero__eyebrow"];

async function waitLive(page: Page) {
  await expect(page.locator(".bg")).toHaveAttribute("data-network", "live", { timeout: 10_000 });
}

/** Nome da animação CSS dos desenhos ASCII de transição. */
const asciiAnimation = (page: Page) =>
  page.locator("pre.ascii").first().evaluate((el) => getComputedStyle(el).animationName);

/** Desenhos de transição parados: sem animação CSS e com opacidade plena. */
async function expectAsciiStill(page: Page) {
  const all = page.locator("pre.ascii");
  expect(await all.count()).toBeGreaterThan(0);
  for (const el of await all.all()) {
    expect(await el.evaluate((n) => getComputedStyle(n).animationName)).toBe("none");
    expect(await el.evaluate((n) => getComputedStyle(n).opacity)).toBe("1");
  }
}

const planetArt = (page: Page) => page.locator("pre.ascii-planet").getAttribute("data-art");

/** Planeta parado no primeiro quadro: estado estático e o mesmo desenho depois de um tempo. */
async function expectPlanetFrozen(page: Page) {
  const planet = page.locator("pre.ascii-planet");
  await expect(planet).toHaveAttribute("data-state", "static");
  expect(await planetArt(page)).toBe(STATIC_FRAME);
  await page.waitForTimeout(800);
  expect(await planetArt(page)).toBe(STATIC_FRAME);
}

/** Simula a aba oculta/visível (document.hidden + visibilitychange). */
const hideTab = (page: Page, hidden: boolean) =>
  page.evaluate((h) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);

test.describe("fundo: rede de pontos e ASCII", () => {
  test("é decorativo: fora da acessibilidade e não bloqueia cliques nem toques", async ({ page }) => {
    await page.goto("/");
    await waitLive(page);
    await expect(page.locator(".bg")).toHaveAttribute("aria-hidden", "true");
    const hit = await page.evaluate(() => {
      const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return el?.closest(".bg") ? "bg" : "conteúdo";
    });
    expect(hit).toBe("conteúdo");
    const pe = await page.evaluate(() =>
      [".bg", ".bg__canvas", ".ascii", ".ascii-planet"].map(
        (s) => getComputedStyle(document.querySelector(s)!).pointerEvents,
      ),
    );
    expect(pe).toEqual(["none", "none", "none", "none"]);
    // A chamada principal segue funcionando com o efeito ativo.
    await page.getByRole("link", { name: /Conheça a Base7/ }).click();
    await expect(page).toHaveURL(/#sobre$/);
  });

  test("a rede carrega depois do conteúdo e os pontos conectam e desconectam", async ({ page, isMobile }) => {
    await page.goto("/");
    // O conteúdo já está visível antes da rede animada.
    await expect(page.locator("h1")).toBeVisible();
    await waitLive(page);
    const points = await data(page, "points");
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThanOrEqual(isMobile ? 32 : 96);
    const formed0 = await data(page, "linksFormed");
    const broken0 = await data(page, "linksBroken");
    await expect.poll(() => data(page, "linksFormed"), { timeout: 15_000 }).toBeGreaterThan(formed0);
    await expect.poll(() => data(page, "linksBroken"), { timeout: 15_000 }).toBeGreaterThan(broken0);
    // A versão estática some suavemente quando a animada entra.
    await expect.poll(() => page.locator(".bg__static").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  });

  test("pausa com a aba oculta e retoma ao voltar", async ({ page }) => {
    await page.goto("/");
    await waitLive(page);
    const setHidden = (hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);
    await setHidden(true);
    await expect(page.locator(".bg")).toHaveAttribute("data-network", "paused");
    await page.waitForTimeout(600); // fecha a amostra em andamento
    const frozen = await data(page, "linksFormed");
    await page.waitForTimeout(1500);
    expect(await data(page, "linksFormed")).toBe(frozen);
    await setHidden(false);
    await expect(page.locator(".bg")).toHaveAttribute("data-network", "live");
  });

  test.describe("pausar o movimento do fundo", () => {
    const PAUSE = "Pausar animação do fundo";
    const RESUME = "Reativar animação do fundo";
    const setHidden = (page: Page, hidden: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, "hidden", { configurable: true, get: () => h });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);

    async function expectPaused(page: Page) {
      const bg = page.locator(".bg");
      await expect(bg).toHaveAttribute("data-paused", "true");
      await expect(bg).toHaveAttribute("data-mode", "static");
      await expect(bg).toHaveAttribute("data-network", "static");
      // Visual estático preservado: canvas some, a rede em SVG volta.
      await expect.poll(() => page.locator(".bg__canvas").evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
      await expect
        .poll(() => page.locator(".bg__static").evaluate((el) => Number(getComputedStyle(el).opacity)))
        .toBeGreaterThan(0);
      const anim = await page.locator("pre.ascii").first().evaluate((el) => getComputedStyle(el).animationName);
      expect(anim).toBe("none");
      await expectPlanetFrozen(page);
    }

    test("pelo teclado: foco visível, pausa, continua pausado ao rolar e voltar à aba, e reativa", async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, "toque testado à parte");
      await page.goto("/");
      await waitLive(page);
      const toggle = page.getByRole("button", { name: PAUSE });
      await expect(toggle).toBeVisible();
      await toggle.focus();
      // Mesmo contorno de foco do resto do site.
      const outline = await toggle.evaluate((el) => {
        const cs = getComputedStyle(el);
        return { style: cs.outlineStyle, width: parseFloat(cs.outlineWidth) };
      });
      expect(outline.style).not.toBe("none");
      expect(outline.width).toBeGreaterThanOrEqual(2);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("button", { name: RESUME })).toBeFocused();
      await expectPaused(page);

      // Rolar, mover o ponteiro e trocar de aba não religam o movimento.
      await page.mouse.move(10, 10, { steps: 5 });
      await page.mouse.wheel(0, 900);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
      await setHidden(page, true);
      await setHidden(page, false);
      await page.waitForTimeout(1500);
      await expectPaused(page);
      expect(await varOf(page, "--bg-x")).toBeCloseTo(70, 1);

      // A escolha vale ao recarregar: a rede animada nem começa.
      await page.reload({ waitUntil: "load" });
      await page.waitForTimeout(2000);
      await expectPaused(page);
      expect(await page.locator(".bg").getAttribute("data-points")).toBeNull();

      await page.getByRole("button", { name: RESUME }).focus();
      await page.keyboard.press("Space");
      await expect(page.getByRole("button", { name: PAUSE })).toBeFocused();
      await waitLive(page);
      await expect(page.locator(".bg")).not.toHaveAttribute("data-paused", "true");
    });

    test("pelo toque: pausa, continua pausado ao rolar e voltar à aba, e reativa", async ({ page, isMobile }) => {
      test.skip(!isMobile, "só no perfil de toque");
      await page.goto("/");
      await waitLive(page);
      const toggle = page.getByRole("button", { name: PAUSE });
      const box = (await toggle.boundingBox())!;
      // Alvo de toque confortável (≥ 44 px).
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
      await toggle.tap();
      await expectPaused(page);
      await page.evaluate(() => window.scrollTo(0, 700));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
      await setHidden(page, true);
      await setHidden(page, false);
      await page.waitForTimeout(1500);
      await expectPaused(page);
      // O botão fica no cabeçalho fixo: continua à mão depois de rolar, e o menu segue funcionando.
      await page.getByRole("button", { name: RESUME }).tap();
      await waitLive(page);
      const menu = page.getByRole("button", { name: "Menu" });
      await menu.tap();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
    });

    test("o botão não cobre textos nem o menu", async ({ page }) => {
      await page.goto("/");
      const toggle = page.getByRole("button", { name: PAUSE });
      await expect(toggle).toBeVisible();
      const overlaps = await page.evaluate(() => {
        const t = document.querySelector(".motion-toggle")!.getBoundingClientRect();
        return Array.from(document.querySelectorAll<HTMLElement>(".site-header a, .site-header__toggle"))
          .filter((el) => el.offsetParent !== null)
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return t.left < r.right && r.left < t.right && t.top < r.bottom && r.top < t.bottom;
          })
          .map((el) => el.className || el.tagName);
      });
      expect(overlaps).toEqual([]);
    });
  });

  test.describe("planeta ASCII da abertura", () => {
    const overlap = (a: Box, b: Box) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    type Box = { x: number; y: number; width: number; height: number };

    /** Leva o planeta ao meio da tela (ele fica logo abaixo do texto da abertura). */
    const showPlanet = (page: Page) =>
      page.locator("pre.ascii-planet").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    /** Largura do disco do planeta em px: 37 linhas de altura = 37 em. */
    const discWidth = (page: Page) =>
      page.locator("pre.ascii-planet").evaluate((el) => 37 * parseFloat(getComputedStyle(el).fontSize));

    test("abertura sem a logo no centro: a marca fica só no cabeçalho e no rodapé", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".hero__symbol, .hero__mark, #inicio img, #inicio svg")).toHaveCount(0);
      await expect(page.locator(".site-header__logo")).toBeVisible();
      await expect(page.locator(".site-footer__logo")).toHaveCount(1);
    });

    test("faixa própria, centralizada, com espaço em volta e sem cobrir textos nem controles", async ({ page, isMobile }) => {
      await page.goto("/");
      const planet = page.locator("pre.ascii-planet");
      await expect(planet).toHaveAttribute("data-state", "animated");
      const vp = page.viewportSize()!;
      const band = page.locator(".hero__planet");
      const bandBox = (await band.boundingBox())!;
      // Faixa de largura total, depois do texto da abertura.
      expect(Math.abs(bandBox.width - vp.width)).toBeLessThanOrEqual(1);
      const lead = (await page.locator(".hero__lead").boundingBox())!;
      expect(bandBox.y).toBeGreaterThanOrEqual(lead.y + lead.height);
      // Espaço generoso acima e abaixo do desenho.
      const pad = await band.evaluate((el) => {
        const cs = getComputedStyle(el);
        return [parseFloat(cs.paddingTop), parseFloat(cs.paddingBottom)];
      });
      for (const p of pad) expect(p).toBeGreaterThanOrEqual(48);

      await showPlanet(page);
      const box = (await planet.boundingBox())!;
      // Centralizado na horizontal.
      expect(Math.abs(box.x + box.width / 2 - vp.width / 2)).toBeLessThanOrEqual(2);
      // Inteiro na altura da tela, abaixo do cabeçalho fixo.
      const header = (await page.locator(".site-header").boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
      // Destaque: no desktop o desenho inteiro cabe e é grande; no celular o
      // disco ocupa quase a largura toda (só o céu das laterais fica de fora).
      const disc = await discWidth(page);
      if (isMobile) {
        expect(disc).toBeGreaterThan(vp.width * 0.8);
        expect(disc).toBeLessThanOrEqual(vp.width);
      } else {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
        expect(box.width).toBeGreaterThan(640);
        expect(box.height).toBeGreaterThan(440);
      }
      for (const sel of ["h1", ".hero__lead", ".hero .button"]) {
        const other = (await page.locator(sel).first().boundingBox())!;
        expect(overlap(box, other), sel).toBe(false);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      // Tamanho estável enquanto os caracteres mudam.
      await page.waitForTimeout(1500);
      expect(await planet.boundingBox()).toEqual(box);
    });

    test("em 320 px o disco inteiro cabe, segue legível e não há rolagem lateral", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto("/");
      const planet = page.locator("pre.ascii-planet");
      await expect(planet).toBeVisible();
      await showPlanet(page);
      const fontSize = await planet.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      expect(fontSize).toBeGreaterThanOrEqual(7.5);
      const disc = await discWidth(page);
      expect(disc).toBeGreaterThan(250);
      expect(disc).toBeLessThanOrEqual(320);
      const box = (await planet.boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - 160)).toBeLessThanOrEqual(2);
      expect(box.height).toBeLessThanOrEqual(640);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBe(true);
    });

    test("blocos e pontos têm a mesma largura dos outros caracteres (grade não entorta)", async ({ page }) => {
      await page.goto("/");
      const widths = await page.locator("pre.ascii-planet").evaluate((pre) => {
        const probe = document.createElement("span");
        const cs = getComputedStyle(pre);
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-family:${cs.fontFamily};font-size:${cs.fontSize};letter-spacing:0`;
        pre.parentElement!.appendChild(probe);
        const out: Record<string, number> = {};
        for (const ch of ["0", "█", "▓", "▒", "░", "·", ".", "+", " "]) {
          probe.textContent = ch.repeat(40);
          out[ch] = probe.getBoundingClientRect().width;
        }
        probe.remove();
        return out;
      });
      console.log("largura de 40 caracteres:", JSON.stringify(widths));
      for (const [ch, w] of Object.entries(widths)) expect(Math.abs(w - widths["0"]), ch).toBeLessThanOrEqual(widths["0"] * 0.02);
    });

    test("gira: a superfície muda entre dois instantes e o contorno fica no lugar", async ({ page }) => {
      await page.goto("/");
      await showPlanet(page);
      const planet = page.locator("pre.ascii-planet");
      await expect(planet).toHaveAttribute("data-state", "animated");
      await expect(planet).toHaveAttribute("data-frames", /\d+/);
      const a = (await planetArt(page))!;
      await page.waitForTimeout(1200);
      const b = (await planetArt(page))!;
      expect([...a].filter((ch, i) => ch !== b[i]).length).toBeGreaterThan(60);
      const rows = (art: string) => art.split("\n").map((r) => r.length);
      expect(rows(b)).toEqual(rows(STATIC_FRAME));
    });

    test("leve: no máximo ~12 quadros por segundo e para com a aba oculta", async ({ page }) => {
      await page.goto("/");
      await showPlanet(page);
      const planet = page.locator("pre.ascii-planet");
      await expect(planet).toHaveAttribute("data-frames", /\d+/);
      const frames = async () => Number(await planet.getAttribute("data-frames"));
      const f0 = await frames();
      await page.waitForTimeout(2000);
      const perSecond = ((await frames()) - f0) / 2;
      expect(perSecond).toBeGreaterThan(1); // só confirma que anda; o limite que importa é o de cima
      expect(perSecond).toBeLessThanOrEqual(14);
      await hideTab(page, true);
      const f1 = await frames();
      await page.waitForTimeout(600);
      expect(await frames()).toBe(f1);
      await hideTab(page, false);
      await expect.poll(frames).toBeGreaterThan(f1);
    });

    test("fora da tela para de desenhar", async ({ page }) => {
      await page.goto("/");
      await showPlanet(page);
      const planet = page.locator("pre.ascii-planet");
      await expect(planet).toHaveAttribute("data-frames", /\d+/);
      const frames = async () => Number(await planet.getAttribute("data-frames"));
      // Rola até o fim da página: o planeta sai da tela.
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect.poll(() => planet.evaluate((el) => el.getBoundingClientRect().bottom < 0)).toBe(true);
      await page.waitForTimeout(400);
      const f1 = await frames();
      await page.waitForTimeout(800);
      expect(await frames()).toBe(f1);
      await showPlanet(page);
      await expect.poll(frames).toBeGreaterThan(f1);
    });

    test("CPU 4× mais lenta: o planeta girando não gera tarefas longas", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "medição via CDP no Chromium");
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
      await page.goto("/", { waitUntil: "networkidle" });
      await showPlanet(page);
      const planet = page.locator("pre.ascii-planet");
      await expect(planet).toHaveAttribute("data-frames", /\d+/);
      await page.waitForTimeout(1000);
      const f0 = Number(await planet.getAttribute("data-frames"));
      await page.evaluate(() => {
        const w = window as unknown as { __long: number[] };
        w.__long = [];
        new PerformanceObserver((list) => list.getEntries().forEach((e) => w.__long.push(e.duration))).observe({
          type: "longtask",
        });
      });
      await page.waitForTimeout(4000);
      const long = await page.evaluate(() => (window as unknown as { __long: number[] }).__long);
      const perSecond = (Number(await planet.getAttribute("data-frames")) - f0) / 4;
      console.log("planeta (CPU 4×):", JSON.stringify({ long, perSecond }));
      expect(long).toEqual([]);
      expect(perSecond).toBeGreaterThan(6);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    });
  });

  test("ASCII em mais de uma área, sem cruzar o texto", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("pre.ascii:visible")).toHaveCount(2);
    await expect(page.locator("pre.ascii-planet")).toBeVisible();
    for (const el of await page.locator("pre.ascii, pre.ascii-planet").all()) {
      await expect(el.locator("xpath=ancestor-or-self::*[@aria-hidden='true']").first()).toBeAttached();
    }
    const overlaps = await page.evaluate((textSel) => {
      const boxes = (sel: string) =>
        Array.from(document.querySelectorAll<HTMLElement>(sel))
          .filter((el) => !el.closest(".bg, .ascii, .ascii-planet, [popover]:not(:popover-open)") && el.offsetParent !== null)
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width > 0 && r.height > 0);
      const hit = (a: DOMRect, b: DOMRect) =>
        a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const out: string[] = [];
      for (const art of boxes("pre.ascii, pre.ascii-planet"))
        for (const t of boxes(textSel))
          if (hit(art.r, t.r)) out.push(`${art.el.className} × ${t.el.tagName}.${t.el.className}`);
      return out;
    }, TEXT);
    expect(overlaps).toEqual([]);
  });

  test("contraste AA no pior pixel atrás dos textos (rede animada)", async ({ page }) => {
    await page.goto("/");
    await waitLive(page);
    await page.waitForTimeout(1500);
    expectAA(await worstContrasts(page, READ));
    await page.reload();
    await waitLive(page);
    await page.locator("#sobre").scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    expectAA(await worstContrasts(page, [".section__index", ".section__title", ".section__lead"]));
  });

  test("ponteiro fino: a luz segue o cursor e a rede ganha profundidade", async ({ page, isMobile }) => {
    test.skip(isMobile, "perfil de toque testado à parte");
    await page.goto("/");
    await expect(page.locator(".bg")).toHaveAttribute("data-mode", "pointer");
    const vp = page.viewportSize()!;
    // A luz se aproxima do cursor quadro a quadro; com CPU disputada (testes em
    // paralelo, WebKit em contêiner) a convergência pode levar mais que 5 s.
    const settle = { timeout: 12_000 };
    await page.mouse.move(vp.width * 0.05, vp.height * 0.05, { steps: 5 });
    await expect.poll(() => varOf(page, "--bg-x"), settle).toBeLessThan(20);
    await expect.poll(() => varOf(page, "--bg-dx"), settle).toBeGreaterThan(8);
    await page.mouse.move(vp.width * 0.95, vp.height * 0.9, { steps: 5 });
    await expect.poll(() => varOf(page, "--bg-x"), settle).toBeGreaterThan(80);
    // Navegação continua funcionando com o efeito ativo.
    await page.getByRole("navigation", { name: "Principal" }).locator('a[href="#sobre"]').click();
    await expect(page).toHaveURL(/#sobre$/);
  });

  test("toque: rolagem e menu funcionam com a rede ativa", async ({ page, isMobile, browserName }) => {
    test.skip(!isMobile, "só no perfil de toque");
    await page.goto("/");
    await expect(page.locator(".bg")).toHaveAttribute("data-mode", "scroll");
    await waitLive(page);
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
    const toggle = page.getByRole("button", { name: "Menu" });
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await page.locator("#menu-principal").getByRole("link", { name: "Sobre" }).tap();
    await expect(page).toHaveURL(/#sobre$/);
  });

  test.describe("movimento reduzido", () => {
    test.use({ reducedMotion: "reduce" });
    test("mostra a rede estática, não anima e ignora o ponteiro", async ({ page, isMobile }) => {
      await page.goto("/", { waitUntil: "load" });
      await expect(page.locator(".bg")).toHaveAttribute("data-mode", "static");
      if (!isMobile) await page.mouse.move(5, 5, { steps: 5 });
      await page.evaluate(() => window.scrollTo(0, 500));
      await page.waitForTimeout(2500);
      await expect(page.locator(".bg")).toHaveAttribute("data-network", "static");
      expect(await page.locator(".bg").getAttribute("data-points")).toBeNull();
      await expect(page.locator(".bg__canvas")).toBeHidden();
      expect(Number(await page.locator(".bg__static").evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0);
      expect(await varOf(page, "--bg-x")).toBeCloseTo(70, 1);
      expect(await varOf(page, "--bg-y")).toBeCloseTo(28, 1);
      const anim = await page.locator("pre.ascii").first().evaluate((el) => getComputedStyle(el).animationName);
      expect(anim).toBe("none");
      await expectPlanetFrozen(page);
      // Nada se move sozinho, então o botão de pausa não aparece.
      await expect(page.locator(".motion-toggle")).toBeHidden();
    });

    test("contraste AA no pior pixel atrás dos textos (rede estática)", async ({ page }) => {
      await page.goto("/");
      expectAA(await worstContrasts(page, READ));
    });
  });

  test.describe("sem JavaScript", () => {
    test.use({ javaScriptEnabled: false });
    test("a rede estática e o ASCII já vêm no HTML", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator(".bg")).toHaveAttribute("data-mode", "static");
      await expect(page.locator(".bg")).toHaveAttribute("data-network", "static");
      expect(await page.locator(".bg__static path").count()).toBeGreaterThan(1);
      expect(Number(await page.locator(".bg__static").evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0);
      await expect(page.locator("pre.ascii:visible")).toHaveCount(2);
      // O planeta já vem desenhado no primeiro quadro e não gira.
      await expect(page.locator("pre.ascii-planet")).toBeVisible();
      await expectPlanetFrozen(page);
      // Sem JavaScript não há animação nem como pausar: o botão fica oculto.
      await expect(page.locator(".motion-toggle")).toBeHidden();
      await expectAsciiStill(page);
    });
  });

  test("scripts da página bloqueados: o ASCII não anima e não há botão de pausa", async ({ page }) => {
    let blocked = 0;
    await page.route("**/_next/static/**/*.js", (route) => {
      blocked += 1;
      return route.abort();
    });
    await page.goto("/", { waitUntil: "load" });
    expect(blocked).toBeGreaterThan(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-live", /.*/);
    await expect(page.locator(".motion-toggle")).toBeHidden();
    await expectAsciiStill(page);
    await expectPlanetFrozen(page);
  });

  test("com movimento ativo o ASCII respira; pausado, para", async ({ page, isMobile }) => {
    await page.goto("/");
    await waitLive(page);
    await expect(page.locator("html")).toHaveAttribute("data-motion-live", "");
    expect(await asciiAnimation(page)).toBe("ascii-breathe");
    const pause = page.getByRole("button", { name: "Pausar animação do fundo" });
    if (isMobile) await pause.tap();
    else await pause.click();
    await expect(page.locator("html")).not.toHaveAttribute("data-motion-live", /.*/);
    await expectAsciiStill(page);
  });

  test("se o Canvas falhar, fica a versão estática", async ({ page }) => {
    await page.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(2500);
    await expect(page.locator(".bg")).toHaveAttribute("data-network", "static");
    expect(Number(await page.locator(".bg__static").evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0);
  });

  test("custo com CPU 4× mais lenta: rede animada + interação", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "medição via CDP no Chromium");
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto("/", { waitUntil: "networkidle" });
    await waitLive(page);
    await page.waitForTimeout(1000);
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
    const vp = page.viewportSize()!;
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(50, 50, { steps: 30 });
      await page.mouse.move(vp.width - 50, vp.height - 50, { steps: 30 });
    }
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(500);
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
    console.log("rede + interação (CPU 4×):", JSON.stringify(result));
    // Limite folgado: a máquina de teste roda outros testes em paralelo.
    expect(result.maxLongTask).toBeLessThan(100);
  });
});
