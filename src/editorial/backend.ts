// Mesma configuração para as leituras no servidor e o encaminhamento no Next.
export function backendURL() {
  const url = new URL(process.env.BASE7_API_URL ?? "http://127.0.0.1:8080");
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" ||
      url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("BASE7_API_URL deve apontar para o serviço Go local.");
  }
  return url.origin;
}
