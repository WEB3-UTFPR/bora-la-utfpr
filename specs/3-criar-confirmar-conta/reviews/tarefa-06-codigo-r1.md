# Parecer de Código — Tarefa 6

**Veredito:** REPROVADO

`npm run test:ci` passou: 11 arquivos, 52 testes. `npm run lint` e `npm run build` não puderam ser executados neste harness (permissão de shell negada), então o parecer é estático quanto a eles.

Conformidades observadas: a feature `account-permissions` injeta `AuthService` de `core/` via `inject()` (`apps/web/src/app/features/auth/components/account-permissions/account-permissions.ts:13`), não há import de feature em `core/`/`shared/`, nem acesso a servidor no componente. `permissions` é `computed()` (`apps/web/src/app/core/auth/auth.ts:57`) e o template consome os sinais com `@if` e `@for ... track` (`apps/web/src/app/features/auth/components/account-permissions/account-permissions.html:8-10`), compatível com Angular 21 e zoneless.

## Apontamentos (bloqueiam)

1. **O painel usa token primitivo do PrimeNG e valores literais em vez dos tokens semânticos aprovados** — `apps/web/src/app/features/auth/components/account-permissions/account-permissions.css:44`
   Regra violada: `docs/architecture.md:57` (“Os tokens visuais vêm de `docs/design-tokens.md`”) e `docs/design-tokens.md:21-26`, `:36-38`, `:50-61` (cores com prefixo `--color-`, escala única de espaçamento e tipografia). O preset da aplicação amarra apenas `primary`, `text`, `content` e `formField` aos tokens do projeto (`apps/web/src/app/core/theme/app-preset.ts:14-35`); ele não redefine `red`. Assim, `var(--p-red-500, #ba1a1a)` resolve para o vermelho primitivo do Aura (`#ef4444`), e o fallback `#ba1a1a` nunca é usado. O mesmo caminho vale para `--p-green-600` em `:48` — hoje coincide com `--color-success`, mas não é o token semântico — e para os valores literais de espaçamento/tipografia em `:2-7`, `:11-13`, `:22`, `:26`, `:37`, `:42`, `:54`, `:60`.
   Prejuízo concreto: o rótulo “Impedido” fica fora da paleta aprovada (`#ba1a1a`) e, quando a equipe alterar `--color-danger`, `--space-*` ou `--text-*` em `styles.css`, este painel não acompanha o resto da aplicação. É uma segunda fonte de verdade visual introduzida por este diff.

## Sugestões (não bloqueiam)

- `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:14-18`, `:41-45`, `:441-450`: a suíte redeclara `PermissionMap` e faz o mock de `signUp` gravar manualmente o mesmo resultado que a página exibe. Importar `AccountPermissions` de `core/auth/auth` — ou derivar `permissionsSignal` de `currentAccountSignal`, como faz o serviço real — evita que o teste de página continue verde com uma regra de derivação divergente da produção.
- `apps/web/src/app/features/auth/components/account-permissions/account-permissions.ts:17-24`: `permissionRows` replica manualmente as chaves de `AccountPermissions`. O `keyof` impede chave inválida, mas não impede omissão: se uma quarta permissão entrar no serviço, o painel simplesmente não a mostrará. Vale considerar derivar as linhas do próprio contrato.
- `apps/web/src/app/core/auth/auth.ts:57`: com `currentAccount() === null`, `permissions()` já devolve ações bloqueadas com a explicação de confirmação. O painel esconde isso (`account-permissions.html:8`), mas guards das próximas histórias podem confundir “sem conta” com “conta pendente”. Distinguir esses estados na US02 reduzirá ambiguidade.

## Observações fora do escopo deste diff

- O mesmo padrão de `--p-*` com fallback hexadecimal já existe em `apps/web/src/app/features/auth/sign-up/sign-up.css:11`, `:29`, `:35`, `:44`, `:50`, `:59`, `:67` e em `apps/web/src/app/features/auth/components/demo-mailbox/demo-mailbox.css:4`, `:6`, `:16`, `:22`, `:49`, `:69`, `:75`. Não foi introduzido pela Tarefa 6, mas é candidato a Issue de manutenção para migrar toda a feature ao token semântico.
