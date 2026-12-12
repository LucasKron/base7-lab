// Servidor mínimo para a prévia local do export estático (sem dependências).
// Só escuta na interface local e só entrega arquivos de dentro da pasta exportada.
import { createServer } from "node:http";
import { readFile, realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const HOST = "127.0.0.1";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

/** Verdadeiro só se `target` for a própria pasta `root` ou estiver dentro dela. */
export function isInside(root, target) {
  const rel = relative(root, target);
  return rel === "" || (!rel.startsWith(`..${sep}`) && rel !== ".." && !isAbsolute(rel));
}

/**
 * Converte a URL pedida em caminho de arquivo dentro de `root`.
 * Devolve `null` para URL malformada e `false` para caminho fora da pasta.
 */
export function resolveRequestPath(root, rawUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(rawUrl ?? "/", "http://localhost").pathname);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;
  const target = resolve(root, `.${pathname}`);
  return isInside(root, target) ? target : false;
}

async function findFile(root, target) {
  let path = target;
  try {
    if ((await stat(path)).isDirectory()) path = join(path, "index.html");
  } catch {
    if (!extname(path)) path += ".html";
  }
  return containedFile(root, path);
}

/**
 * Caminho real de `path` se ele existir e ficar dentro de `root`; senão `null`.
 * Links simbólicos não podem levar para fora da pasta exportada.
 */
export async function containedFile(root, path) {
  const real = await realpath(path).catch(() => null);
  return real && isInside(root, real) ? real : null;
}

/** Corpo da resposta 404: a página `404.html` da pasta, ou texto padrão se ela não estiver disponível lá dentro. */
export async function notFoundResponse(root) {
  const page = await containedFile(root, join(root, "404.html"));
  const body = page && (await readFile(page).catch(() => null));
  return body
    ? { type: types[".html"], body }
    : { type: "text/plain; charset=utf-8", body: "Not found" };
}

export function createPreviewServer(rootDir) {
  const root = resolve(rootDir);
  const realRootPromise = realpath(root);

  const notFound = async (res, realRoot) => {
    const { type, body } = await notFoundResponse(realRoot);
    res.writeHead(404, { "content-type": type });
    res.end(body);
  };

  return createServer(async (req, res) => {
    try {
      const realRoot = await realRootPromise;
      const target = resolveRequestPath(realRoot, req.url);
      if (target === null) {
        res.writeHead(400, { "content-type": "text/plain; charset=utf-8" }).end("Bad request");
        return;
      }
      if (target === false) {
        res.writeHead(403, { "content-type": "text/plain; charset=utf-8" }).end("Forbidden");
        return;
      }
      const file = await findFile(realRoot, target).catch(() => null);
      if (!file) {
        await notFound(res, realRoot);
        return;
      }
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      // Qualquer falha inesperada vira 500 sem derrubar a prévia.
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
}

const isCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) {
  const root = process.argv[2] ?? "out";
  const port = Number(process.argv[3] ?? 4173);
  createPreviewServer(root).listen(port, HOST, () => {
    console.log(`Prévia local: http://${HOST}:${port}`);
  });
}
