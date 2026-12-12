# Conteúdo institucional e contato

Execute as [migrações e a prévia](README.md). O registro único começa com `version: 0`, sem rascunho ou publicação. A interface preenche o editor com o conteúdo local se ainda não houver valores salvos. Somente um administrador autenticado pode ler ou alterar o rascunho.

| Operação | Rota | Adaptador |
| --- | --- | --- |
| Ler o editor | GET /api/admin/site | `getSite()` |
| Salvar no painel | PUT /api/admin/site | `saveSite(version, draft)` |
| Aplicar o rascunho salvo | POST /api/admin/site | `publishSite(version)` |
| Ler os campos publicados | GET /api/public/site | `getPublishedSite()` |

O cliente usa `@/editorial/site-client`. No servidor use `@/editorial/public-site`. As escritas recebem objetos JSON com os nomes da tabela e devolvem o estado atualizado do editor. A cada gravação use a nova versão. Em conflito HTTP 409, recarregue antes de reaplicar a edição. O PUT preserva o conteúdo público anterior. O POST troca todos os campos juntos.

Abertura, apoio, título do Sobre, texto do Sobre e descrição de busca são textos simples obrigatórios de até 120, 500, 120, 2000 e 300 caracteres. Para o contato, use `null` ou um rótulo de até 80 caracteres e um destes tipos com endereço simples:

- `email` aceita endereço sem prefixo nem parâmetros.
- `whatsapp` aceita + e 8 a 15 dígitos internacionais.
- `url` aceita HTTPS em domínio válido, sem credenciais, na porta padrão.

A consulta pública retorna apenas a versão aplicada ou `null`. Sem canal, omita a chamada e os links de contato. Uma falha de leitura usa UNAVAILABLE e permite manter a apresentação local. O servidor valida o formato. O responsável editorial deve confirmar o destino antes de publicá-lo. Não há formulário ou envio.
