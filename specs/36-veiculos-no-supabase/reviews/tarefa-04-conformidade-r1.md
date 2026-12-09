# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

Os testes rodaram com o comando do despacho: 1 arquivo, 3 testes, todos passaram.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA7: um endereço que não existe no app abre a página "Página não encontrada" | atendido | `apps/web/src/app/app.routes.ts` (rota `**`, a última filha); `apps/web/src/app/features/not-found/not-found-page.html:2` |
| CA7: a página tem um link para voltar ao início | atendido | `apps/web/src/app/features/not-found/not-found-page.html:4` (`routerLink="/"`) |
| Teste primeiro: abrir `/nao-existe` mostra o título e o link para o início | atendido | `apps/web/src/app/features/not-found/not-found-page.spec.ts:20-32`. O teste usa as rotas reais (`provideRouter(routes)`) e confere o texto do `h1` e `href="/"` |
| CA7: uma viagem que não existe leva à página não encontrada | fora desta tarefa (Tarefa 5) | — |

## Apontamentos

## Observações (não são apontamentos)
- A rota nomeada `/not-found` não é escopo inflado. A decisão 4 da spec ("se o resolver não achar a viagem, manda para a página 404") precisa de um destino para onde redirecionar, e o próprio teste cobre essa rota.
- O teste "mantém o cabeçalho do layout" confere a estrutura da página e não acrescenta nenhum comportamento que a spec não tenha pedido.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/app.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.css
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.spec.ts
