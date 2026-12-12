import { defineConfig, devices } from "@playwright/test";

const port = 4173;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${port}` },
  webServer: {
    command: `node scripts/serve-static.mjs out ${port}`,
    url: `http://127.0.0.1:${port}`,
    // Sempre sobe um servidor novo da pasta out/ atual (evita testar uma prévia antiga presa na porta).
    reuseExistingServer: false,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    // WebKit (Safari) precisa de bibliotecas do sistema; ative com PW_WEBKIT=1.
    ...(process.env.PW_WEBKIT
      ? [
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
          { name: "mobile-webkit", use: { ...devices["iPhone 13"] } },
        ]
      : []),
  ],
});
