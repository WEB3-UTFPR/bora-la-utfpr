# Parecer de Código: Tarefa 4

**Veredito:** APROVADO

Testes do not-found: 3 de 3 passam. `npm run lint` na raiz: "All files pass linting."

## Apontamentos (bloqueiam)
Nenhum.

Itens conferidos contra `docs/architecture.md`:
- **Componente:** standalone, sem `standalone: true` e sem estado, como pede o §2.
- **Lazy loading:** a página carrega por `loadComponent`, como pedem o §2 e o §4.
- **Pasta:** fica em `features/not-found/` e não importa outra feature (§3).
- **Rota `**`:** é filha do `AppShell` e é a última da lista, então o cabeçalho continua aparecendo. O §4 diz "Rotas desconhecidas exibem página de não encontrado".
- **Servidor e segredos:** a página não acessa o servidor e não tem segredo nem URL de ambiente no código.
- **Rota nomeada `not-found`:** está prevista no `plan.md` (linha 8) para o resolver da Tarefa 5, que manda para a 404 quando a viagem não existe.

## Sugestões (não bloqueiam)
- `apps/web/src/app/app.routes.ts:36-46`: o `loadComponent` aparece igual em `not-found` e em `**`. Hoje o custo é baixo. Não troque `**` por `redirectTo: 'not-found'`, porque isso mudaria a URL que a pessoa digitou. Se quiser tirar a repetição, use uma `const` local com o import.
- `apps/web/src/app/features/not-found/not-found-page.spec.ts:24`: o teste procura o conteúdo dentro de `main`, então depende de o `AppShell` continuar usando `<main>`. Isso é aceitável, porque também confirma que a página aparece dentro do layout. Se o shell trocar essa tag, o teste quebra sem que o CA7 tenha mudado.

## Observações fora do escopo deste diff
- O §6 de `docs/architecture.md` (mapa de domínios e rotas) ainda não tem uma linha para `**` e `/not-found` → `NotFoundPage`. Vale incluir no fechamento da #36, junto com o resto da história.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/app.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.css
- /home/user/bora-la-utfpr/apps/web/src/app/features/not-found/not-found-page.spec.ts
