# Parecer de Código — Tarefa 7

**Veredito:** APONTAMENTOS

## Apontamentos (bloqueiam)

1. **Falha de rede/servidor vira "link inválido", sem erro normalizado nem retentativa** — `apps/web/src/app/features/auth/confirm-email/confirm-email.ts:27-30` e `apps/web/src/app/core/auth/auth.ts:65-73`
   ```ts
   this.authService.confirmEmail(token).subscribe({
     next: (result) => this.status.set(result.status),
     error: () => this.status.set('invalid'),   // qualquer erro → "link inválido"
   });
   ```
   Regra violada: `docs/architecture.md` §2.1 (linha 118) — "Services entregam dados tipados e **normalizam erros com `code`, `message` em português e `fieldErrors`**… A interface não interpreta formatos específicos… mostra a mensagem e permite nova tentativa quando aplicável"; e `plan.md` linha 6 — "**Erros terão `code`, `message` e `fieldErrors`**, conforme a arquitetura."
   Prejuízo concreto: `AuthService.confirmEmail` não tem `catchError`, ao contrário do `signUp` no mesmo arquivo (linhas 130-137). Um `GET` que falha (json-server parado) ou um `PATCH` que falha **depois** de o servidor já ter confirmado faz a tela afirmar "Este link de confirmação é inválido ou expirou. Solicite outro link" — informação falsa, sem mensagem de erro real e sem caminho de nova tentativa. Além de violar o contrato de erro, engole a falha silenciosamente, o que está na lista de reprovação do agente revisor.

2. **A nova operação não tem o limite de espera de 15 s declarado; a tela pode ficar presa em "Confirmando..."** — `apps/web/src/app/features/auth/confirm-email/confirm-email.ts:26-30` e `apps/web/src/app/core/auth/auth.ts:65-73`
   Regra violada: `plan.md` linha 27 — "**Cada operação terá limite de espera de 15 segundos.** Falha de rede ou timeout encerrará o carregamento e permitirá retomada." (nenhum `timeout()`/`Timeout` existe em `apps/web/src`).
   Prejuízo concreto: se o `GET /mockAuthAccounts` (ou o `PATCH`) ficar pendurado sem resposta — servidor travado, proxy — o `Observable` nunca emite nem erra, o `status` permanece `'loading'` e o usuário vê "Confirmando seu e-mail..." indefinidamente, sem retomada. O `signUp` tem o mesmo buraco de forma pré-existente, mas `confirmEmail` nasce agora com ele.

## Sugestões (não bloqueiam)

- **`input()` lido uma única vez no `ngOnInit`** (`confirm-email.ts:15,18-19`): com `withComponentInputBinding()` (`app.config.ts:13`), mudança apenas de query param **reutiliza a instância** — o `token` atualiza, o `ngOnInit` não roda e o `status` fica velho. Hoje é teórico; na Tarefa 8 (novo link oferecido nesta mesma página) vira bug: clicar no link novo mantém "link inválido". O padrão do Angular 21 para derivar estado de `input()` com efeito colateral é `effect()` sobre o input (architecture §2, linhas 79-82), não leitura pontual no ciclo de vida.
- **Estado `'idle'` sem `@case` e `@switch` sem `@default`** (`confirm-email.ts:5,16`; `confirm-email.html:4-30`): `'idle'` nunca é renderizado (é só o valor inicial) e qualquer valor fora da união deixa a página em branco abaixo do `<h1>`, silenciosamente.
- **Teste de componente substituiu o `AuthService` inteiro** (`confirm-email.spec.ts:19-23,69-72`), contrariando a decisão de testes do plano (linha 29): "os cenários de integração manterão componentes, `AuthService` e adaptador reais no teste, substituindo somente a fronteira HTTP e o relógio". O CA4 é verificado contra um mock que **ele mesmo** atualiza `currentAccount`/`permissions` (linhas 85-89); se o `AuthService` real deixasse de atualizar as permissões, este teste continuaria verde. A cobertura existe em outro arquivo (`auth.spec.ts`), mas o cenário de integração prometido não.
- **`render()` chama `detectChanges()` duas vezes** (`confirm-email.spec.ts:78-82`): compensa a emissão síncrona do `of()` dentro do `ngOnInit`. Funciona, mas esconde o comportamento zoneless real e torna o teste sensível ao momento da notificação.
- **Asserções redundantes ou que não podem falhar**: `expect(Object.keys(service.permissions()).sort())` (`auth.spec.ts:264-268`) repete o `toEqual` da linha 259 e acopla o teste ao formato do objeto; `expect(permissionsPanel?.textContent).not.toContain('Motorista')` e `expect(element.textContent).not.toContain('Motorista')` (`confirm-email.spec.ts:104-105`) não têm como falhar, porque o painel e a página nunca renderizam essa palavra em nenhum estado — o critério "sem me tornar motorista" não fica realmente provado.
- **Contrato duplicado no teste**: `PermissionMap` (`confirm-email.spec.ts:8-12`) redefine `AccountPermissions`, que já é exportado por `core/auth/auth.ts`; um novo campo no contrato quebraria o teste por motivo errado.
- **Tipos do contrato morando no adaptador**: `ConfirmationStatus`/`ConfirmationResult` estão em `mock-auth-data.ts:11-16` e são reexportados por `auth.ts:13`, enquanto todos os demais contratos vivem em `auth.model.ts`. Isso acopla a API pública do `AuthService` ao módulo do mock e obriga a mexer em `auth.ts` na migração da E3 (TODO #22). Mover para `auth.model.ts` mantém a organização existente.
- **Busca duplicada e ramo morto** (`mock-auth-data.ts:100-113`): o `.find` da conta já garante que existe link com o token, então `if (!link)` nunca é verdadeiro; dá para resolver em uma passada (`flatMap`/`find` que devolve conta+link).
- **Over-fetch**: `confirmEmail` faz `GET /mockAuthAccounts` inteiro (`mock-auth-data.ts:100`) para achar um token. É limitação do json-server para arrays aninhados e o MVP não promete segurança, mas o navegador passa a ter todas as contas em memória; vale registrar a intenção no código/TODO #22.
- **Link ativo em conta já confirmada reescreve `emailConfirmedAt`** (`mock-auth-data.ts:115-138`): só o link usado vira `used`; um segundo link `active` da mesma conta confirmaria de novo e alteraria o carimbo da conta. O CA10 fala de reabrir o link consumido, e a invalidação dos demais está na Tarefa 8 — mas o teste correspondente não existe e o comportamento atual não é o esperado.
- **`input<string>('')`** parece deliberado (token ausente → `invalid`), mas `input.required<string>()` deixaria o contrato explícito e o caso "sem token" continuaria coberto pelo `@case ('invalid')` vindo da rota. Preferência de projeto; não bloqueia.

## Observações fora do escopo deste diff

- `.vscode/` está não rastreado no working tree (`git status --porcelain`). Não pertence a esta entrega e **não deve ser commitado** — ou entra no `.gitignore`, ou é Issue de manutenção.
- `AUTH_API_URL` com `http://localhost:3000` fixo no factory (`mock-auth-data.ts:18-21`) é pré-existente; a arquitetura pede URL configurável na camada de dados — candidata a Issue.
- Ausência de limite de espera em `signUp` é pré-existente (mesmo item 2, para a Tarefa 10).
- `db.json` está com `mockAuthAccounts: []`, então o fluxo de confirmação só é exercitado pelos testes; para a validação manual prevista no plano, falta semear uma conta com link.

## Pontos verificados e aprovados

- **Camadas**: só `MockAuthData` fala HTTP; `AuthService` não conhece coleções; `ConfirmEmail` não conhece coleção nem URL — `@switch` consome apenas `status()` e o `AuthService` injetado.
- **Reatividade**: Signals no estado de apresentação, `computed()` nas permissões (`auth.ts:58-59`), RxJS nas operações, sem `effect()` usado como substituto de estado derivado.
- **Relógio injetado**: `AUTH_CLOCK` usado em `confirmEmail` (`mock-auth-data.ts:123`) e provido nos testes (`mock-auth-data.spec.ts:27`), permitindo o limite exato das 24 h sem espera real — coerente com `plan.md` linha 25.
- **Tipo discriminado**: `ConfirmationStatus` como união literal e `ConfirmationResult` com `account: MockAuthAccount | null`, tratando `superseded` como inválido pelo `!== 'active'`.
- **Escopo**: o diff toca exatamente `auth.{ts,spec.ts}`, `mock-auth-data.{ts,spec.ts}` e `confirm-email.{ts,html,spec.ts}`; `account-permissions` não precisou mudar (o painel já reflete `permissions()`).
- **Inscrição sem vazamento**: HTTP de uma emissão, completa sozinho; o `subscribe` do componente não deixa recurso aberto. Não usar `takeUntilDestroyed` está alinhado com o restante do repositório (ex.: `sign-up.ts:86`).

## Resultado do comando de testes

`npm run test:ci` (raiz, `ng test --watch=false`): **11 arquivos de teste, 64 testes, todos passaram** (Vitest 4.1.12, ~4,4 s).

**Lacuna de ambiente:** `npm run lint`, `npm run format:check` e `npx prettier --check` foram **negados pela allowlist de shell desta sessão** (só `git` e `npm run test:ci` executam). Não há evidência de violação de formatação na inspeção manual (printWidth 100, aspas simples, padrão de quebra idêntico ao código já commitado), mas a conferência automática de lint/formatação **não foi executada** e deve ser refeita no ciclo antes do PR.
