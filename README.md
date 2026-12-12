# base7-lab

Site institucional da Base7 em React com Next.js, executado em Node. A API editorial usa Go e PostgreSQL. Veja o [guia de acesso local](backend/README.md).

## Requisitos

- Node.js **22.22.2+ (linha 22)**, **24.15+ (linha 24)** ou **26+**. É a faixa que todas as
  dependências do `package-lock.json` aceitam (o jsdom dos testes exige no mínimo essas versões;
  Node 20 não funciona). A faixa também está em `engines` no `package.json`.
- `npm run check` verificado em: Node 22.24.0 (npm 10.9), 24.24.0 e 26.15.0 (npm 11.21).

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Servidor de desenvolvimento em `http://127.0.0.1:3000` |
| `npm run build` | Compila a aplicação Next.js |
| `npm run preview` | Inicia o Next.js em `http://127.0.0.1:4173` (prévia local) |
| `npm run lint` | Verificação de tipos (TypeScript) |
| `npm test` | Testes unitários (Vitest + Testing Library) |
| `npm run test:e2e` | Testes no navegador (Playwright) sobre a prévia Node |
| `npm run check` | Tudo acima em sequência |

Na primeira execução dos testes no navegador: `npx playwright install chromium firefox`.
Para incluir o WebKit (Safari), rode com `PW_WEBKIT=1`. Ele precisa de bibliotecas do Ubuntu; em
outras distribuições, use o contêiner oficial do Playwright (depois de `npm run build`):

```bash
podman run --rm --ipc=host --security-opt label=disable -v "$PWD":/work -w /work \
  -e PW_WEBKIT=1 mcr.microsoft.com/playwright:v1.66.0-noble \
  npx playwright test --project=webkit --project=mobile-webkit
```

A prévia local (`npm run preview`) só escuta em `127.0.0.1` e encaminha `/api/*` para o Go. A página institucional funciona sem banco.

## Estrutura

- `src/content/site.ts`: fonte única de textos e dados institucionais. Serviços, diferenciais, projetos e canais só entram com fatos aprovados; listas vazias escondem a seção.
- `src/brand/`: símbolo oficial da Base7 vetorizado. Não alterar desenho nem proporção (1000 × 1136).
- `public/og.png`: imagem de compartilhamento (1200 × 630), anunciada quando a URL oficial for definida em `site.meta.url`.
- `src/components/`: componentes da página.
- `src/app/`: layout, metadados e estilos globais.
- `e2e/`: testes de navegação, responsividade e acessibilidade básica.

Enquanto `site.isPlaceholder` for `true`, a página mostra o aviso de prévia e pede para não ser indexada.
