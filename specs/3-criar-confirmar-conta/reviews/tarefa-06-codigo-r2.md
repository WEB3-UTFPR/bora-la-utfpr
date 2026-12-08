# Parecer de Código — Tarefa 6 (rodada 2)

**Veredito:** APROVADO

`npm run test:ci` passou: 11 arquivos, 52 testes. `npm run lint` e `npm run build` foram negados por permissão de shell neste harness (também nas variantes `-w apps/web`); o parecer é estático quanto a eles.

O único apontamento aceito na triagem da rodada 1 está resolvido:

- O rótulo “Impedido” usa `var(--color-danger)` em `apps/web/src/app/features/auth/components/account-permissions/account-permissions.css:44`, e o rótulo “Permitido” usa `var(--color-success)` em `account-permissions.css:48`. Não resta nenhum `--p-red-500`, `--p-green-600` ou outro `--p-*` nesse arquivo. Ambos os tokens estão definidos em `apps/web/src/styles.css:10-11` com os valores aprovados em `docs/design-tokens.md:32-33` (`#ba1a1a` e `#16a34a`), de modo que a cor não depende mais do primitivo do tema Aura.
- Os valores literais de espaçamento e tipografia apontados em r1 foram substituídos pelos tokens semânticos: `account-permissions.css:2-7` (`--space-xl`, `--space-md`, `--space-sm`, `--color-disabled`, `--color-surface`, `--color-text`), `:11-13` (`--text-body`, `--space-sm`), `:22`, `:26`, `:28`, `:33` (`--space-*`) e `:37`, `:42`, `:54`, `:60` (`--text-compact`, `--text-caption`, `--color-text-muted`). As definições correspondem à escala e à tipografia aprovadas em `apps/web/src/styles.css:14-18`, `:24-26` e `docs/design-tokens.md:40-46`, `:59-61`. Não há segunda fonte de verdade visual introduzida por este diff.

## Apontamentos (bloqueiam)

Nenhum.

## Sugestões (não bloqueiam)

- Reitero, **sem caráter bloqueante e não promovidas pelo usuário**, as sugestões já registradas em r1: o mock de `PermissionMap` em `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:14-18`, `:41-45`, `:441-450`; a replicação manual das chaves em `apps/web/src/app/features/auth/components/account-permissions/account-permissions.ts:17-24`; e a ambiguidade entre “sem conta” e “conta pendente” em `apps/web/src/app/core/auth/auth.ts:57`.
- `apps/web/src/app/features/auth/components/account-permissions/account-permissions.css:12`, `:38`, `:43`: pesos de fonte permanecem literais (`700`/`600`), como no estilo global (`apps/web/src/styles.css:50`, `:55`, `:118`, `:130`). Não há token de peso declarado em `docs/design-tokens.md`, e o padrão é consistente com o resto da aplicação; apenas observação de padronização futura.

## Observações fora do escopo deste diff

- O padrão `--p-*` com fallback hexadecimal segue presente em `apps/web/src/app/features/auth/sign-up/sign-up.css:11`, `:29`, `:35`, `:44`, `:50`, `:59`, `:67` e `apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.css:4`, `:6`, `:16`, `:22`, `:49`, `:69`, `:75`. Não foi tocado por esta tarefa; continua candidato a Issue de manutenção.
