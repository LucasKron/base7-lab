# Catálogo e imagens

Use a [configuração local de banco e acesso](README.md) e execute novamente `go run . -migrate` em `backend/`. Não há dados iniciais. O catálogo recebe apenas registros publicados, do mais recente para o mais antigo.

## Operações

No cliente, importe de `@/editorial/projects-client`. No componente de servidor use `getPublishedProjects()` de `@/editorial/public-projects`. O [contrato TypeScript](../src/editorial/types.ts) inclui os dados e erros comuns.

| Método e caminho | Função |
| --- | --- |
| GET /api/public/projects | `getPublishedProjects()` |
| GET /api/admin/projects | `listProjects()` |
| POST /api/admin/projects | `createProject(input)` |
| PUT /api/admin/projects/{id} | `updateProject(id, version, input)` |
| POST /api/admin/projects/{id} | `publishProject(id, version)` ou `unpublishProject(id, version)` |
| DELETE /api/admin/projects/{id} | `deleteProject(id, version, true)` |

Cada operação privada exige sessão administrativa. Alterações exigem a origem configurada. O editor recebe o rascunho atual, a versão numérica e a indicação de alterações pendentes. O estado `published` significa que existe uma versão pública, inclusive quando há uma nova edição ainda privada.

Criação e edição usam multipart/form-data. O campo `project` é um objeto JSON com título, descrição, URL HTTPS opcional (ou null), lista de imagens e, na edição, versão. Use `title` de até 120 caracteres, `description` de até 4000 e `alt` de até 200. A ordem da lista define a exibição. Cada item leva `alt` e, para uma imagem já no rascunho, `id`. Para cada imagem nova envie um arquivo no campo `file0`, `file1` ou `file2` conforme a posição. O adaptador cria esses campos a partir de `ProjectInput`.

O POST no item recebe JSON com `version` e `action` igual a `publish` ou `unpublish`. O DELETE exige `version` e `confirmed: true` após confirmação na interface. Em conflito 409, recarregue os dados. Uma escrita bem-sucedida incrementa a versão. A remoção elimina o projeto e suas imagens na mesma transação.

## Arquivos e visibilidade

- Até três imagens por versão. É possível preparar um rascunho sem imagens. Para publicar, associe pelo menos uma.
- JPEG, PNG e WebP de até 8 MiB por entrada, 8000 pixels por lado e 16 megapixels. O servidor decodifica os pixels, reprocessa sem metadados e limita a largura a 2400 pixels. Cada saída JPEG ou PNG deve caber em 2 MiB.
- Os binários ficam em tabela separada no PostgreSQL e integram o mesmo backup. O JSON traz ID, largura, altura, texto alternativo e `src`. Acesse `src` diretamente. Para imagens maiores que 640 pixels, acrescente `?w=640` ao endereço para a miniatura.
- GET /api/admin/images/{id} consulta o rascunho com sessão. GET /api/public/images/{id} exige que a imagem esteja na versão publicada. As duas rotas usam no-store. Evite intermediários que guardem cópias.
- Salvar mantém as imagens da publicação anterior. Republicar troca texto e imagens juntos. Retirar ou remover corta o acesso público na próxima leitura. Arquivos sem referência são excluídos. Uma resposta pública vazia deve ocultar o catálogo. Em UNAVAILABLE, preserve a apresentação local e sinalize a indisponibilidade.

## Conferência

Com `TEST_DATABASE_URL` configurada conforme o guia, rode `go test -count=1 -race ./...`. A suíte usa imagens sintéticas e cobre formato falso, dimensões, limite de tamanho, metadados, ordenação, troca, revogação de URL, autorização, conflito simultâneo e falha durante gravação.
