# Parecer de Código: Tarefa 2, rodada 2

**Veredito:** APROVADO

Revisei o diff `git diff adead6448f28e7d7ce48eb18e2ca1d2999dfb88c -- apps`. São 5 arquivos em `/home/user/bora-la-utfpr/apps/web/src/app/core/auth/`: `auth.model.ts`, `auth.ts`, `auth.spec.ts`, `mock-auth-data.ts` e `mock-auth-data.spec.ts`.
- `npx ng test --watch=false`: os 33 arquivos e os 505 testes passaram. Na rodada 1 eram 502; os 3 novos são do ajuste.
- `npx ng lint`: nenhum problema ("All files pass linting").

## O apontamento aceito na rodada 1 foi resolvido
`checkPasswordResetToken` (`/home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.ts`, por volta da linha 458) agora:
- tem `timeout(RESET_CHECK_TIMEOUT_MS)`, de 15 s, declarado junto com as outras constantes de tempo;
- transforma `HttpErrorResponse` e `TimeoutError` em `createResetCheckFailedError()`, com o código `RESET_CHECK_FAILED` e exatamente a mensagem que Gabriel definiu;
- deixa um defeito interno passar sem disfarce.

Isso cumpre o `docs/architecture.md` §2.1 ("Respostas e erros"). O código segue o mesmo padrão de `requestPasswordReset` e de `normalizeSignInError`, que já existem, e não cria nenhuma abstração nova.

Os testes cobrem quatro casos: erro 500, conexão caída (status 0), tempo esgotado no limite exato (nenhum erro aos 14.999 ms, erro aos 15.000 ms, com a requisição cancelada) e um defeito interno que passa adiante. Também confirmam que nada é gravado.

## Apontamentos (bloqueiam)
Nenhum.

## Sugestões (não bloqueiam)
- O teste "should let an internal defect through without disguising it" (`auth.spec.ts`, por volta da linha 2200) troca o resultado de `MockAuthData.findUsablePasswordResetLink` por um `vi.spyOn`, e é o único teste do arquivo que faz isso. Ele depende do nome do método da camada de dados, então um renomeio ou uma troca de método no Service quebra o teste. Mesmo assim, a camada de dados é o ponto de troca natural, e não há outro jeito de simular um defeito que não venha do HTTP. Não exige mudança.
- Não repito as sugestões da rodada 1 que Gabriel decidiu não aplicar: o comentário de `resetPassword` sobre "qualquer falha antes do PATCH", o link emitido entre a conferência e o PATCH, e a regra de validade repetida. As três continuam no código como estavam.

## Pontos conferidos sem problema
- **Camadas:** `AuthService` usa `MockAuthData`, o `HttpClient` fica só na camada de dados, as dependências entram por `inject()` e o endereço base vem de `AUTH_API_URL`. Não há URL nem segredo escritos no código.
- **Marcações `// TODO #22`:** estão presentes no código simulado.
- **Erros:** nenhum erro é escondido em `resetPassword` nem em `checkPasswordResetToken`.

## Observações fora do escopo deste diff
- Continua valendo a observação da rodada 1: `AuthError.code` aceita qualquer `string` (`auth.model.ts`). Restringir a uma lista fixa de códigos pode virar uma Issue de manutenção.
