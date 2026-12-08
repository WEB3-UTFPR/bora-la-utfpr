# Parecer de Código: Tarefa 9, rodada 1

**Veredito:** APROVADO

Diff revisado: `git diff --cached fe6a2d51213b923f5a8c37bf72ea283569b7a742`. Ele altera 3 arquivos: `apps/web/src/app/core/auth/auth.model.ts` (+1 linha), `docs/architecture.md` (1 linha trocada) e `specs/11-entrar-sair-conta/plan.md` (+5 linhas, só o texto da Tarefa 9). Não há outra mudança.

O que verifiquei:
- **Marcador `// TODO #14`:** está em `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts:41`, logo acima de `blockedUntil?: string | null;`. O texto diz que o campo é preenchido à mão e que a US12 vai aplicar o bloqueio, o que bate com a premissa "Assume que" da spec (`spec.md:115`, #14 = US12). Ele segue o padrão dos marcadores que já existem no repo, como `// TODO #22` em `auth.model.ts:1` e `:36`, `session-store.ts:3` e `trip.service.ts:282`. A busca `grep "TODO #14" apps/web/src` encontra o marcador.
- **Arquitetura §6:** em `/home/user/bora-la-utfpr/docs/architecture.md:426`, `SignInPage` passou a `SignIn`. O nome confere com a classe real, `export class SignIn` em `apps/web/src/app/features/auth/sign-in/sign-in.ts:59`. Não resta nenhuma menção a `SignInPage` em `docs/` nem em `apps/web/src`.
- **Camadas e sintaxe:** o diff não mexe em código executável, então não há regra de camada, sintaxe, segredo ou tratamento de erro do architecture.md a avaliar.
- **Testes:** `npm run test:ci` passou com 33 arquivos e 471 testes verdes.
- **Lint:** `npx ng lint` em `apps/web` retornou "All files pass linting."

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- Em `auth.model.ts:40-42`, o comentário `// TODO #14` ficou entre o JSDoc (`/** Data e hora (ISO) ... (RN18). */`) e a propriedade. O TypeScript continua associando o JSDoc ao campo, então a dica no editor não se perde. Mesmo assim, pôr o `// TODO` acima do `/** */` deixaria o JSDoc colado à declaração, que é a leitura mais comum. É só arrumação; nada quebra do jeito que está.

## Observações fora do escopo deste diff
- Nenhuma.
