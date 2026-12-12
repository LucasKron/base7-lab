# base7-lab

Site institucional da Base7 em React com Next.js, exportado como HTML estático.

## Requisitos

- Node.js 20 ou mais recente

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm install` | Instala as dependências |
| `npm run dev` | Servidor de desenvolvimento em `http://localhost:3000` |
| `npm run build` | Gera o site estático na pasta `out/` |
| `npm run preview` | Serve a pasta `out/` em `http://127.0.0.1:4173` (prévia local) |
| `npm run lint` | Verificação de tipos (TypeScript) |
| `npm test` | Testes unitários (Vitest + Testing Library) |
| `npm run test:e2e` | Testes no navegador (Playwright) sobre a pasta `out/` |
| `npm run check` | Tudo acima em sequência |

Na primeira execução dos testes no navegador: `npx playwright install chromium firefox`.
Para incluir o WebKit (Safari), instale as dependências do sistema e rode com `PW_WEBKIT=1`.

## Estrutura

- `src/content/site.ts`: fonte única de textos e dados institucionais. Serviços, diferenciais, projetos e canais só entram com fatos aprovados; listas vazias escondem a seção.
- `src/brand/`: símbolo oficial da Base7 vetorizado. Não alterar desenho nem proporção (1000 × 1136).
- `public/og.png`: imagem de compartilhamento (1200 × 630), anunciada quando a URL oficial for definida em `site.meta.url`.
- `src/components/`: componentes da página.
- `src/app/`: layout, metadados e estilos globais.
- `e2e/`: testes de navegação, responsividade e acessibilidade básica.

Enquanto `site.isPlaceholder` for `true`, a página mostra o aviso de prévia e pede para não ser indexada.
