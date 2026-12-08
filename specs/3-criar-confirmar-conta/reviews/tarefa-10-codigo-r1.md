# Parecer de Código — Tarefa 10

**Veredito:** APROVADO (`npm run test:ci`: 11 arquivos, 103/103 testes passando)

## Apontamentos (bloqueiam)

Nenhum apontamento bloqueante encontrado neste diff.

## Sugestões (não bloqueiam)

- **Três constantes para o mesmo limite de 15 s** — `apps/web/src/app/core/auth/auth.ts:30-32`
  `SIGN_UP_TIMEOUT_MS` soma-se a `CONFIRMATION_TIMEOUT_MS` e `RESEND_TIMEOUT_MS`, todos com `15_000`. Se a política de espera mudar (por exemplo, para 10 s), são três pontos de edição; esquecer um deles deixa operações da mesma história com prazos divergentes. Uma única constante de limite, com nomes de operação mantidos nos pontos de uso, evita a divergência.

- **Fábrica de erro da aplicação exportada pelo adaptador mock** — `apps/web/src/app/core/auth/mock-auth-data.ts:41-47`, `apps/web/src/app/core/auth/auth.ts:22,291-293`
  `createUnknownOutcomeError()` é um erro de contrato da aplicação (`AuthError`), mas vive no arquivo marcado com `// TODO #22` e é importado por `AuthService` para normalizar o timeout. Prejuízo concreto: na migração E3, quando o substituto json-server sair, o Service continuará dependendo de um símbolo do adaptador só para montar sua própria mensagem. A normalização de erros é responsabilidade do Service (§2.1); a fábrica poderia morar em `auth.model.ts` ou no próprio `auth.ts`. O mesmo texto também aparece reduzido em `sign-up.ts:118-119`, reforçando o caso para centralizar a mensagem.

- **`catchError` amplo nos dois ramos de gravação** — `apps/web/src/app/core/auth/mock-auth-data.ts:126,135`
  Qualquer falha depois do GET inicial — inclusive um 500/400 com resposta recebida, ou a falha do GET `/users` em `reconcileUserForAccount`, quando ainda não houve escrita — é convertida em `UNKNOWN_OUTCOME`, descartando o erro original. O §2.1 pede normalização com `code`, `message` e `fieldErrors`, sem exigir a perda da causa. Prejuízo concreto: erros conhecidos passam a ser exibidos como incerteza e o diagnóstico perde status/stack. Vale preservar a causa no `AuthError` ou estreitar o `catchError` às operações de escrita.

- **Teste unitário fixado ao mecanismo de `registrationId`** — `apps/web/src/app/core/auth/auth.spec.ts:297,335`
  A asserção de que o segundo envio repete exatamente o ID gerado no primeiro prende o teste à estratégia interna de correlação. O plano pede a reutilização do identificador, então a checagem é legítima; ainda assim, se a correlação passar a vir do servidor ou do registro persistido, o teste quebra sem que CA12 tenha mudado. O teste de integração já prova o efeito observável (nenhum segundo POST de conta), que é a garantia mais estável.

- **URL literal repetida no novo teste de integração** — `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:721`
  `const baseUrl = 'http://localhost:3000'` replica o literal já usado em `mock-auth-data.spec.ts:23` e `confirm-email.spec.ts:11`. Prejuízo concreto: trocar a porta do json-server no setup exige editar vários testes. Como o próprio teste já injeta `AUTH_API_URL`, bastaria usar o valor padrão do token ou uma constante compartilhada de teste.

## Observações fora do escopo deste diff

- `apps/web/src/app/core/auth/mock-auth-data.ts:20` — o factory de `AUTH_API_URL` já traz `http://localhost:3000` escrito no código; é pré-existente e não foi tocado pelo diff.
- `apps/web/src/app/features/auth/sign-up/sign-up.ts:60-65` — `effect()` escreve em `errorMessage` (sinal de estado), contrariando a orientação de manter `effect()` restrito a efeitos colaterais; pré-existente e já registrado no parecer da Tarefa 9.
- `apps/web/src/app/core/auth/auth.ts:239-250` e `267-279` — montagem duplicada de `failedResult`/estado de falha de entrega; pré-existente e já registrado no parecer da Tarefa 9.
- `apps/web/src/app/core/auth/auth.ts:30-31` — `CONFIRMATION_TIMEOUT_MS` e `RESEND_TIMEOUT_MS` já tinham o mesmo valor antes desta tarefa.
