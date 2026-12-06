# Parecer de Código: Tarefa 8, rodada 1

**Veredito:** APROVADO

O diff (`git diff --cached b5d3bfb707182a9faa9cf6aa08e65216c54bb4c4`) mexe em um arquivo só, o de teste: /home/user/bora-la-utfpr/apps/web/src/app/core/auth/auth.spec.ts, com +188 linhas e um novo `describe('US02 — Do cadastro à entrada, ponta a ponta (CA10, CA2, CA3)')`. Nenhum código de produção mudou.

Verificação executada:
- `npm run test:ci`: 33 arquivos, 471 testes, todos passando.
- `cd apps/web && npx ng lint`: "All files pass linting."

## Apontamentos (bloqueiam)
Nenhum.

Itens conferidos contra o `docs/architecture.md`:
- **Camada:** o teste entra pelo `AuthService` e passa pelo `MockAuthData` real e pelo `HttpClient` simulado com `HttpTestingController`. Assim, o caminho cadastro → `db.json` → entrada passa de verdade pelo hash de senha e pela camada de dados (§2.1). Os outros blocos usam dublês de `MockAuthData` e não fazem isso.
- **URLs e segredos:** `http://localhost:3000` vem pelo token `AUTH_API_URL` dentro do teste, e não há segredo nenhum. A senha é um valor fictício de teste, o que está de acordo com §5.3 ("dados de exemplo não incluem credenciais reais").
- **Erros:** o caminho de erro (`INVALID_CREDENTIALS`) é verificado com `rejects.toMatchObject({ code })`, no formato normalizado de §2.1. Nenhuma falha é engolida.
- **Acoplamento:** as asserções finais olham comportamento observável: os signals `isSignedIn`, `currentUser` e `currentAccount`, e o conteúdo das gavetas `localStorage`/`sessionStorage`. A ordem das requisições HTTP é seguida, mas é esse o meio que a própria tarefa pede ("com o `HttpTestingController`").
- **Limpeza:** o `afterEach` de fora (linhas 51–54) limpa `SESSION_KEY` nas duas gavetas, então os testes novos não vazam estado. Isso importa porque o Vitest roda com `isolate: false` (§6).

## Sugestões (não bloqueiam)
- **`reopenApp()` tem um `if` na lógica do teste** (`auth.spec.ts`, cerca da linha 1776: `if (pending.length === 1) { ... }`). Hoje as asserções finais compensam: em CA2, se não houver requisição o teste falha em `expectSignedInAsAna`; em CA3, se houver, `httpMock.verify()` ou `expectSignedOut` pegam. Mesmo assim, o helper não diz qual dos dois caminhos espera. Fica mais legível tornar isso explícito: em CA3 (aba fechada), afirmar que nenhuma requisição foi feita; em CA2 e no recarregamento, usar `expectOne`.
- **`expectSignedOut()` agora existe em três cópias** no mesmo arquivo: cerca da linha 952 (bloco de entrada), cerca da linha 1392 (bloco de sessão) e no bloco novo (cerca da linha 1794), quase iguais. A duplicação já vinha de antes, e cópias locais em testes são aceitáveis. Se mudar o que significa "desconectado", porém, três lugares precisam mudar juntos. Uma opção é subir o helper para o escopo do `describe('AuthService')`.
- **Arquivo pendente no plano:** o plano citava `app.spec.ts` "ou" `auth.spec.ts`. O implementador escolheu só o segundo, e o próprio texto da tarefa permite isso. O revisor de conformidade deve conferir se o plano ainda conta com uma mudança em `app.spec.ts`.

## Observações fora do escopo deste diff
- O `auth.spec.ts` passa de 1.860 linhas e reúne cadastro, confirmação, entrada, sessão e agora o fluxo ponta a ponta. Separar por assunto (por exemplo `auth.sign-in.spec.ts` e `auth.session.spec.ts`) daria uma Issue de manutenção útil. Isso não muda o veredito desta tarefa.
