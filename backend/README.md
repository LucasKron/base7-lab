# Servidor local da Base7

O processo Go responde em `127.0.0.1:8080`. Ele reserva `/api` e `/api/*` e encaminha as demais rotas à prévia existente. Para o navegador, site e API têm a mesma origem. A API não depende de banco nem de serviços externos nesta etapa.

## Execução

Com Go 1.23 ou mais recente, na pasta `backend/`:

```bash
go test ./...
go vet ./...
go run .
```

`GET /api/health` confirma que o processo Go responde, inclusive se a prévia estiver desligada. Retorna HTTP 200, JSON `{"status":"ok"}` e `Cache-Control: no-store`. Rotas de API inexistentes retornam 404. Se a prévia estiver fora do ar, uma consulta à página retorna 502.

## Conferir a prévia integrada

Em outro terminal, na raiz do repositório, siga os [requisitos do site](../README.md#requisitos) e execute:

```bash
npm ci
npm run build
npm run preview
```

Abra `http://127.0.0.1:8080/`. Confira a abertura, o movimento da rede de pontos, a arte ASCII e a navegação sem JavaScript. Na raiz, compare o HTML com a exportação e verifique a API:

```bash
curl -fsS http://127.0.0.1:8080/api/health
curl -fsS http://127.0.0.1:8080/ | cmp out/index.html -
grep -o 'name="robots" content="noindex, nofollow"' out/index.html
```

Se as portas estiverem ocupadas, use `node scripts/serve-static.mjs out 4189` na raiz e `go run . -port 8187 -preview-port 4189` em `backend/`. Acesse a porta 8187 nos exemplos acima. Encerre os processos com Ctrl+C antes de rodar `npm run check`, que inicia sua própria prévia na porta 4173.
