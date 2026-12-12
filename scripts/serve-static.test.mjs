// @vitest-environment node
import { request } from "node:http";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  HOST,
  containedFile,
  createPreviewServer,
  isInside,
  notFoundResponse,
  resolveRequestPath,
} from "./serve-static.mjs";

// Requisição crua: o cliente não normaliza "..", como faria um navegador.
function get(port, path) {
  return new Promise((done, fail) => {
    const req = request({ host: HOST, port, path, method: "GET" }, (res) => {
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => done({ status: res.statusCode, body, type: res.headers["content-type"] }));
    });
    req.on("error", fail);
    req.end();
  });
}

describe("isInside / resolveRequestPath", () => {
  it("compara pelo limite da pasta, não pelo prefixo do nome", () => {
    expect(isInside("/srv/out", "/srv/out")).toBe(true);
    expect(isInside("/srv/out", "/srv/out/a/b.html")).toBe(true);
    expect(isInside("/srv/out", "/srv/out-segredo/x.txt")).toBe(false);
    expect(isInside("/srv/out", "/srv/outro")).toBe(false);
    expect(isInside("/srv/out", "/srv")).toBe(false);
    expect(isInside("/srv/out", "/srv/out/..arquivo")).toBe(true);
  });

  it("recusa travessia codificada e trata URL malformada", () => {
    expect(resolveRequestPath("/srv/out", "/..%2fout-segredo%2fx.txt")).toBe(false);
    expect(resolveRequestPath("/srv/out", "/%2e%2e%2f%2e%2e%2fetc%2fpasswd")).toBe(false);
    expect(resolveRequestPath("/srv/out", "/%E0%A4%A")).toBeNull();
    expect(resolveRequestPath("/srv/out", "/a%00.html")).toBeNull();
    expect(resolveRequestPath("/srv/out", "/sobre")).toBe("/srv/out/sobre");
  });
});

describe("servidor da prévia", () => {
  let base;
  let server;
  let port;

  beforeAll(async () => {
    base = await mkdtemp(join(tmpdir(), "b7-preview-"));
    const root = join(base, "out");
    await mkdir(join(root, "dir"), { recursive: true });
    await mkdir(join(base, "out-segredo"));
    await writeFile(join(root, "index.html"), "<h1>inicio</h1>");
    await writeFile(join(root, "pagina.html"), "pagina");
    await writeFile(join(root, "dir", "index.html"), "dir");
    await writeFile(join(root, "404.html"), "nao encontrado");
    await writeFile(join(base, "out-segredo", "x.txt"), "SEGREDO");
    await symlink(join(base, "out-segredo", "x.txt"), join(root, "atalho.txt"));
    server = createPreviewServer(root);
    await new Promise((ok) => server.listen(0, HOST, ok));
    port = server.address().port;
  });

  afterAll(async () => {
    await new Promise((ok) => server.close(ok));
    await rm(base, { recursive: true, force: true });
  });

  it("escuta só na interface local", () => {
    expect(server.address().address).toBe("127.0.0.1");
  });

  it("entrega index, páginas sem extensão e pastas", async () => {
    expect(await get(port, "/")).toMatchObject({ status: 200, body: "<h1>inicio</h1>" });
    expect(await get(port, "/pagina")).toMatchObject({ status: 200, body: "pagina" });
    expect(await get(port, "/dir/")).toMatchObject({ status: 200, body: "dir" });
    expect((await get(port, "/")).type).toMatch(/text\/html/);
  });

  it("não sai da pasta por pasta vizinha com o mesmo prefixo", async () => {
    const res = await get(port, "/..%2fout-segredo%2fx.txt");
    expect(res.status).toBe(403);
    expect(res.body).not.toContain("SEGREDO");
    const raw = await get(port, "/../out-segredo/x.txt");
    expect(raw.body).not.toContain("SEGREDO");
  });

  it("não segue link simbólico para fora da pasta", async () => {
    const res = await get(port, "/atalho.txt");
    expect(res.status).toBe(404);
    expect(res.body).not.toContain("SEGREDO");
  });

  it("URL malformada responde 400 e a prévia continua no ar", async () => {
    expect((await get(port, "/%E0%A4%A")).status).toBe(400);
    expect((await get(port, "/pagina")).status).toBe(200);
  });

  it("arquivo inexistente usa a página 404", async () => {
    const res = await get(port, "/nao-existe");
    expect(res).toMatchObject({ status: 404, body: "nao encontrado" });
    expect(res.type).toMatch(/text\/html/);
  });
});

describe("página 404 fora do alcance", () => {
  let base;

  // Sobe um servidor com `prepare(root)` aplicado à pasta e devolve a resposta de /nao-existe.
  async function notFoundWith(prepare) {
    const root = await mkdtemp(join(base, "out-"));
    await writeFile(join(root, "index.html"), "inicio");
    await prepare(root);
    const server = createPreviewServer(root);
    await new Promise((ok) => server.listen(0, HOST, ok));
    try {
      return await get(server.address().port, "/nao-existe");
    } finally {
      await new Promise((ok) => server.close(ok));
    }
  }

  beforeAll(async () => {
    base = await mkdtemp(join(tmpdir(), "b7-404-"));
    await mkdir(join(base, "segredo"));
    await writeFile(join(base, "segredo", "pagina.html"), "SEGREDO");
  });

  afterAll(async () => {
    await rm(base, { recursive: true, force: true });
  });

  it("sem 404.html responde o texto padrão", async () => {
    const res = await notFoundWith(async () => {});
    expect(res).toMatchObject({ status: 404, body: "Not found" });
    expect(res.type).toMatch(/text\/plain/);
  });

  it("404.html como link simbólico para fora da pasta não é lido", async () => {
    const res = await notFoundWith((root) => symlink(join(base, "segredo", "pagina.html"), join(root, "404.html")));
    expect(res).toMatchObject({ status: 404, body: "Not found" });
    expect(res.body).not.toContain("SEGREDO");
    expect(res.type).toMatch(/text\/plain/);
  });

  it("404.html que não é arquivo responde o texto padrão", async () => {
    const res = await notFoundWith((root) => mkdir(join(root, "404.html")));
    expect(res).toMatchObject({ status: 404, body: "Not found" });
  });

  it("404.html por link simbólico dentro da pasta continua valendo", async () => {
    const res = await notFoundWith(async (root) => {
      await writeFile(join(root, "erro.html"), "erro interno");
      await symlink(join(root, "erro.html"), join(root, "404.html"));
    });
    expect(res).toMatchObject({ status: 404, body: "erro interno" });
  });
});

describe("containedFile / notFoundResponse", () => {
  it("recusa caminho inexistente e aceita arquivo dentro da pasta", async () => {
    const root = await mkdtemp(join(tmpdir(), "b7-cf-"));
    try {
      await writeFile(join(root, "404.html"), "ok");
      expect(await containedFile(root, join(root, "nada.html"))).toBeNull();
      expect(await containedFile(root, join(root, "404.html"))).toMatch(/404\.html$/);
      expect(String((await notFoundResponse(root)).body)).toBe("ok");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
