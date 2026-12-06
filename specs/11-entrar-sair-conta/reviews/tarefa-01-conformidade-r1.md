# Parecer de Conformidade — Tarefa 1

**Veredito:** APROVADO

Escopo revisado: Tarefa 1 da Issue #11 (US02), rodada 1, "Guardar o resumo da senha no cadastro e preparar as contas de demonstração". Cobre a parte do cadastro do CA10. Diff staged (`git diff --cached`, base HEAD 9e02492) com 9 arquivos. Rodei a suíte com `npm run test:ci` e tudo passou: **29 arquivos, 349 testes, 0 falhas**.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Decisão "Senha": o cadastro da US01 grava na conta simulada (`mockAuthAccounts`) um resumo SHA-256 com sal, calculado pela Web Crypto | atendido | `apps/web/src/app/core/auth/password-hash.ts:5-10`; `apps/web/src/app/core/auth/mock-auth-data.ts:68-80`; `apps/web/src/app/core/auth/auth.ts:200,207` |
| CA10 (cadastro): a senha nunca é guardada em texto claro | atendido. O corpo do `POST /mockAuthAccounts` não tem `password` e não contém a senha em nenhum campo (verificado com `JSON.stringify`) | `apps/web/src/app/core/auth/mock-auth-data.spec.ts:75-88`; `apps/web/src/app/core/auth/auth.spec.ts:149-190` |
| CA10 (cadastro): a senha nunca aparece no perfil (`users`) | atendido. O `POST /users` não tem `password`, `passwordHash` nem `passwordSalt` | `apps/web/src/app/core/auth/mock-auth-data.spec.ts:517-520`; `apps/web/src/app/core/auth/auth.spec.ts` (bloco `postUser`) |
| Resumo correto e determinístico: mesmo sal e mesma senha dão o mesmo resumo; senha ou sal diferentes dão outro | atendido. Há também um vetor conhecido do FIPS 180-2 (SHA-256 de "abc"), que prova a ordem `salt + senha` e a saída em hexadecimal | `apps/web/src/app/core/auth/password-hash.spec.ts:3-38` |
| Sal gerado por conta | atendido | `apps/web/src/app/core/auth/mock-auth-data.ts:68`; `apps/web/src/app/core/auth/mock-auth-data.spec.ts:90-101` |
| Contrato: `MockAuthAccount` ganha `passwordSalt`, `passwordHash` e `blockedUntil`. Os dois primeiros são opcionais, como diz o "Ajuste técnico registrado na execução" | atendido | `apps/web/src/app/core/auth/auth.model.ts:36-41` |
| Premissa "Assume que": a demonstração tem uma conta confirmada ligada a `user-demo-1`, uma pendente e uma bloqueada, todas com senha conhecida | atendido. As três contas e os três perfis existem. A conta confirmada liga o perfil `user-demo-1`, dono de `vehicle-1` e da viagem já existente. A pendente tem `emailConfirmedAt: null` e a bloqueada tem `blockedUntil` em 2099. Recalculei os três resumos fora do app e todos batem com a mesma senha comum de demonstração (`demo1234`) | `db.json:2-63` |
| `// TODO #22` no substituto da Web Crypto e do resumo | atendido | `apps/web/src/app/core/auth/password-hash.ts:1`; `apps/web/src/app/core/auth/mock-auth-data.ts:67`; `apps/web/src/app/core/auth/auth.model.ts:36` |
| Não regressão da US01, CA7 e CA12 (e-mail já cadastrado ou retomada sem duplicar a conta) | atendido. O ramo de conta existente não é alterado e o teste integrado de retomada do cadastro continua passando; a única mudança nele é esperar o cálculo assíncrono, como o ajuste técnico prevê | `apps/web/src/app/core/auth/mock-auth-data.ts:145-151`; `apps/web/src/app/features/auth/sign-up/sign-up.spec.ts:768-777` |
| Não regressão da US01, CA8 (quem abandona antes de enviar não cria conta) | atendido. O resumo é calculado dentro de `defer`, então só acontece quando há inscrição; nada é calculado nem gravado antes do envio | `apps/web/src/app/core/auth/mock-auth-data.ts:70` |
| Não regressão da US01 (demais critérios, CA1 a CA17) | atendido. Os testes da US01 seguem verdes; as únicas mudanças neles são passar `password` e esperar o `POST` | suíte completa: 349 de 349 |
| Fora de escopo: contas antigas da US01 sem resumo | respeitado. Os campos opcionais não quebram a leitura dessas contas; tratá-las como credencial inválida fica com a Tarefa 2 | `apps/web/src/app/core/auth/auth.model.ts:38-39` |
| CA1 a CA9, CA10 de ponta a ponta (entrar, sessão, tela, menu, portões, pessoa da sessão) | fora desta tarefa (Tarefas 2 a 8) | — |

Escopo: não encontrei comportamento além do que a spec e o plano pedem. `blockedUntil` está previsto no contrato do plano ("Contrato do `db.json`") e é necessário para a conta bloqueada de demonstração desta tarefa. Nenhum termo diverge do glossário: `mockAuthAccounts`, `users`, `authUserId` e `registrationId` seguem os nomes já em uso.

## Apontamentos

(nenhum)

Observações que não bloqueiam e não são apontamentos:
- Por enquanto a senha comum de demonstração não está escrita em lugar nenhum do repositório. Pelo plano, ela entra em `docs/architecture.md` §6 só na atualização de documentos do fim da história, então não é falha desta tarefa. Fica o lembrete para não esquecer esse registro.
- Nenhum teste automatizado prova que os resumos do `db.json` batem com uma senha conhecida. Conferi isso à mão e o plano não pede esse teste na Tarefa 1. A prova virá quando as Tarefas 2 e 8 entrarem com essas contas.

Arquivos relevantes:
- /home/user/bora-la-utfpr/specs/11-entrar-sair-conta/spec.md
- /home/user/bora-la-utfpr/specs/11-entrar-sair-conta/plan.md
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/password-hash.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/password-hash.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/mock-auth-data.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.model.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-up/sign-up.spec.ts
- /home/user/bora-la-utfpr/db.json
