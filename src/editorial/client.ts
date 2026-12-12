import type { Result } from "./types";

export async function request<T>(path: string, method = "GET", data?: unknown): Promise<Result<T>> {
  try {
    const form = data instanceof FormData;
    const response = await fetch("/api/admin/" + path, {
      method,
      cache: "no-store",
      headers: form || data === undefined ? {} : { "Content-Type": "application/json" },
      body: form ? data : JSON.stringify(data),
    });
    if (response.status === 413) {
      return { ok: false, error: { code: "INVALID", message: "Envio grande demais." } };
    }
    const result = await response.json();
    if (result?.ok === response.ok) return result;
  } catch {
    // Erro de conexão ou resposta incompleta.
  }
  return { ok: false, error: { code: "UNAVAILABLE", message: "Serviço indisponível. Tente novamente." } };
}
