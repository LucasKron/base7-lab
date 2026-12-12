import "server-only";
import { cookies } from "next/headers";
import { backendURL } from "./backend";
import type { Admin, Result } from "./types";

async function read<T>(path: string, headers?: HeadersInit): Promise<Result<T>> {
  try {
    const response = await fetch(backendURL() + path, {
      headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    });
    const result = await response.json();
    if (result?.ok === response.ok) return result;
  } catch {
    // O site pode renderizar o conteúdo básico mesmo com a API fora do ar.
  }
  return { ok: false, error: { code: "UNAVAILABLE", message: "Serviço indisponível." } };
}

export function readPublic<T>(resource: "site" | "projects") {
  return read<T>("/api/public/" + resource);
}

export async function getAdminSession(): Promise<Result<Admin>> {
  const token = (await cookies()).get("base7_session")?.value;
  if (!token) return { ok: false, error: { code: "UNAUTHENTICATED", message: "Entre novamente." } };
  return read<Admin>("/api/admin/session", { Cookie: "base7_session=" + encodeURIComponent(token) });
}
