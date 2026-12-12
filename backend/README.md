# API editorial local

Use Go 1.26+, PostgreSQL (verificado na versão 17) e o [Node do site](../README.md). Acesse pelo Next.js em `http://127.0.0.1:4173`. Ele encaminha `/api/*` ao Go em `http://127.0.0.1:8080`. O endereço configurado em `BASE7_API_URL` deve ser o mesmo durante o build e a execução. O processo Go só escuta em loopback. A rota `GET /api/health` verifica o processo e independe do banco.

## Preparação local

Em Bash, use um PostgreSQL local vazio e exclusivo. Um exemplo com Podman e senha aleatória segue abaixo. A senha fica no ambiente do terminal. Guarde a conexão em local seguro se precisar reutilizá-la. Não versionar credenciais, contas reais ou dados privados.

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
podman run -d --name base7-pg -e POSTGRES_PASSWORD -e POSTGRES_DB=base7_test \
  -p 127.0.0.1:5432:5432 docker.io/library/postgres:17-alpine
export DATABASE_URL="postgresql://postgres:${POSTGRES_PASSWORD}@127.0.0.1:5432/base7_test"
unset POSTGRES_PASSWORD
podman exec base7-pg pg_isready -U postgres -d base7_test
```

Quando o banco estiver pronto, na pasta `backend/` e no mesmo terminal:

```bash
go run . -migrate
go run . -create-admin editor@example.test
go run .
```

A migração aplica os arquivos SQL pendentes em ordem, numa transação com bloqueio. O provisionamento lê a senha pelo terminal sem eco ou pela entrada padrão (12 a 72 bytes). Não sobrescreve uma conta existente. Não há cadastro HTTP. Para encerrar, use Ctrl+C e `podman stop base7-pg`. Para retomar, use `podman start base7-pg` e a mesma conexão.

Em outro terminal, na raiz, execute `npm ci && npm run build && npm run preview`. Confira `curl -i http://127.0.0.1:4173/api/health`. Se preferir `npm run dev`, defina `SITE_ORIGIN=http://127.0.0.1:3000` no Go. Para trocar as portas, configure `-port` e `-preview-port` no Go, ajuste `BASE7_API_URL` no Next antes do build e use `npx next start -H 127.0.0.1 -p PORTA`. O Go aceita alterações originadas em `SITE_ORIGIN`, que por padrão corresponde à porta da prévia.

## Sessão e contrato

- O cliente usa `@/editorial/auth-client`. `signIn(email, password)` envia JSON em `POST /api/admin/session`. `getSession()` consulta a mesma rota com GET e `signOut()` usa DELETE. Entrada e consulta devolvem e-mail e expiração. O encerramento devolve `null`.
- Antes de renderizar dados privados em `/admin`, use `await getAdminSession()` de `@/editorial/server` no servidor e só prossiga em caso de sucesso. A tela faz parte da entrega de interface. O Go consulta o papel no banco em cada operação privada.
- O SCS guarda a sessão no PostgreSQL por oito horas, com token renovado no login, armazenado como hash e revogado na saída. O cookie usa HttpOnly, SameSite=Lax e Secure em HTTPS. O bcrypt protege as senhas. Por minuto, há até cinco tentativas por e-mail e 50 no serviço local, inclusive logins bem-sucedidos.
- `Result<T>` em `src/editorial/types.ts` diferencia sucesso com `data` de erro com `error.code`, `message` e eventuais `fields`. Códigos HTTP: 400 INVALID, 401 UNAUTHENTICATED, 403 FORBIDDEN, 404 NOT_FOUND, 409 CONFLICT, 429 RATE_LIMITED e 503 UNAVAILABLE. Operações de escrita exigem Origin válido. A API editorial sem conexão configurada responde 503. Sem o Go, os adaptadores sinalizam indisponibilidade.

## Verificação

Use apenas um banco descartável com nome terminado em `_test`. Cada teste de integração cria um esquema aleatório e remove somente esse esquema no fim.

```bash
export TEST_DATABASE_URL="$DATABASE_URL"
go test -count=1 -race ./...
go vet ./...
```

Sem `TEST_DATABASE_URL`, os testes que precisam de PostgreSQL são pulados. Para regressão do site, pare a prévia Node antes de `npm run check` na raiz.
