# Parecer de Código: Tarefa 1, Issue #11 (US02), rodada 1

**Veredito:** APROVADO

## Integridade do diff
- `git diff --cached` sobre a base HEAD `9e02492` tem 9 arquivos, +279/−29. São exatamente os arquivos previstos na Tarefa 1 mais o `sign-up.spec.ts` do ajuste técnico registrado. Não há mudança fora do stage, arquivo não rastreado nem `git stash list` pendente. O `git stash`/`pop` não deixou resíduo.
- Em `apps/web`, `npx ng test --watch=false` passou: 29 arquivos, 349 testes. `npx ng lint` não acusou nada. `npx ng build` gerou o pacote. `prettier --check` nos arquivos do diff está limpo.

## Apontamentos (bloqueiam)
Nenhum.

Conferi os critérios de reprovação um a um:
- **Camada (§2.1 "Componente não fala com o servidor", §3 dependências):** o hash fica em `core/auth/password-hash.ts` e só é chamado por `MockAuthData` (`core/`). Nenhuma tela foi tocada além da espera assíncrona no `sign-up.spec.ts`.
- **Sintaxe e padrões (§2):** `inject()` mantido, nenhuma injeção por construtor, e RxJS fica nas operações assíncronas (§2.1 "Assíncrono ↔ reativo"). Para ligar a Promise ao Observable foi usado `defer(() => from(...))`, que é o idioma correto.
- **Segredos (§5.3; §2 "dados de exemplo não incluem credenciais reais"):** o `db.json` guarda só sal e resumo das contas de demonstração, com e-mails no domínio fictício `demo.boralautfpr.com.br`. Não há chave nem URL de ambiente nova.
- **Senha fora do perfil (§2.1 "Autenticação e sessão"; §5.1 "Senhas não são atributos do perfil"):** o `POST /users` continua sem senha, resumo ou sal, e isso é provado em `mock-auth-data.spec.ts` e `auth.spec.ts`.
- **Abstração e duplicação:** `hashPassword` é uma função pura de 4 linhas. Ela não é indireção para um caso só, porque será reusada pela entrada na Tarefa 2. Procurei outro hash ou digest no repositório e não existe.
- **TODO #22 (§2 "Divisão por fase", spec §Dívidas):** está presente em `password-hash.ts:1`, `mock-auth-data.ts:67` e `auth.model.ts:36`.
- **Testes:** `password-hash.spec.ts` usa o vetor conhecido do FIPS 180-2 (`SHA-256("abc")`), então testa o comportamento e não a implementação. O `vi.waitFor(() => httpMock.expectOne(...))` só espera a requisição e não depende de quantos microtasks o hash leva.

## Sugestões (não bloqueiam)
- **Falha da Web Crypto vira `UNKNOWN_OUTCOME`** (`apps/web/src/app/core/auth/mock-auth-data.ts:70` e `:141`). Se o resumo falhasse, nada teria sido gravado. Mesmo assim a pessoa leria "Não foi possível confirmar se o cadastro foi concluído. Verifique sua conexão...", e o defeito não chegaria ao `ErrorHandler`. Isso diverge da decisão do próprio plan.md ("defeito interno vai para o `ErrorHandler`") e do padrão da US05 citado no architecture.md §6.
  - Não bloqueia porque não achei caminho real até essa falha. `crypto.subtle` e `crypto.randomUUID` exigem os mesmos requisitos (contexto seguro, navegadores de 2021 em diante). O `randomUUID` roda antes, de forma síncrona, nas linhas 65 e 68 e em `auth.ts:312`, então ambiente sem `subtle` já falharia ali.
  - Se a equipe quiser fechar a brecha, basta deixar a exceção do `hashPassword` passar sem disfarce, antes do `catchError` do cadastro.
- **O resumo e o sal sobem até a camada de estado** (`apps/web/src/app/core/auth/auth.ts:118`, `:225`, `:242`, `:270`). Eles agora fazem parte do `MockAuthAccount` que fica em `AuthService.currentAccount` e em `SignUpResult.authAccount`, que a tela de cadastro recebe. O architecture.md §2.1 só proíbe isso no perfil, então não há violação. Mas a Tarefa 3 vai gravar a sessão a partir desses sinais, e o CA10 exige que a sessão não tenha o resumo. Vale o implementador da Tarefa 3 gravar só `{ accountId, userId }`, como o plano já prevê, e não serializar a conta.
- **A senha comum das contas de demonstração não está anotada em lugar nenhum do repositório.** Os resumos em `db.json` (linhas ~39, ~49, ~59) só podem ser conferidos por quem souber a senha. O plano deixa a anotação para o fim da história (§6 do architecture.md), mas a Tarefa 2 vai precisar dela antes. Sugiro registrá-la já no `tarefa-01-decisoes-r1.md` ou no corpo do PR.
- **`blockedUntil?: string | null`** (`auth.model.ts:41`): tem dois estados para "sem bloqueio" (ausente e `null`). Fica a critério da Tarefa 2 tratar os dois igualmente. É só um registro.

## Observações fora do escopo deste diff
- **Todas as contas, agora com sal e resumo, chegam ao navegador:** `registerOrReconcileAccount`, `confirmEmail` e `resendConfirmationByToken` (`mock-auth-data.ts:112`, `:198`, `:249`) fazem `GET /mockAuthAccounts` sem filtro. É um padrão anterior, já marcado com TODO #22 nos dois últimos e aceito pelo §2 ("O MVP não oferece as garantias de segurança... da E3"). Com o resumo nas contas, o problema fica mais sério. Candidato a manutenção: filtrar por `?email=` onde der.
- **Reinscrição de conta pendente não atualiza a senha** (`mock-auth-data.ts:145-151`). Uma conta antiga da US01 sem resumo continua sem resumo se a pessoa se cadastrar de novo. A spec (§Fora do escopo, linha 95) já aceita isso, mas o revisor de conformidade pode querer confirmar.
- **Orçamento do pacote inicial estourado:** `ng build` avisa 633,92 kB para o limite de 500 kB, e o architecture.md §6 registra como aceitos cerca de 510 kB. Este diff não muda dependências, então a causa é anterior. Candidato a Issue de manutenção ou atualização do registro.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/password-hash.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/password-hash.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts
- /home/user/bora-la-utfpr/db.json
