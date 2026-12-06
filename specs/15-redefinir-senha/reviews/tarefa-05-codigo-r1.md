# Parecer de Código: Tarefa 5

**Veredito:** APROVADO

Revisei o diff contra `77a8ec381df3082b9acf41353dd2a1aa8c249b07` com a régua de `docs/architecture.md`. Rodei a suíte (`npx ng test --watch=false`): 36 arquivos e 549 testes passaram. Rodei também o lint (`npx ng lint`): "All files pass linting." Não alterei nenhum arquivo.

## Apontamentos (bloqueiam)
Nenhum.

- **Camadas:** a única mudança de produção está em `/home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.html`. É um `<a routerLink="/auth/forgot-password">`, sem acesso a dados, e usa o caminho previsto no §4 do architecture.md (`/auth/forgot-password`, US03). A rota já existe em `features/auth/auth.routes.ts`.
- **Sintaxe e segredos:** o diff não traz sintaxe legada nem segredos. A URL `http://localhost:3000` só aparece nos testes, como já acontecia no arquivo.
- **Erros:** nenhum tratamento de erro engole falhas.
- **Testes:** passam pelo comportamento visível (texto do link, `href`, URL do roteador, mensagens na tela e requisições HTTP simuladas), e não por detalhes internos dos componentes. A posição do link (abaixo da senha, acima de "Lembrar de mim") é verificada porque está na spec (linha 28), então não é um detalhe de implementação.
- **Teste trocado:** o teste da US02 que exigia que o link não existisse foi substituído, como o plano manda (plan.md:24).

## Sugestões (não bloqueiam)
- **Nome de classe:** `sign-in.html:46` coloca o novo link num `<p class="sign-in-sign-up">`, a mesma classe do parágrafo "Ainda não tem conta? Criar conta" (`styles.css:640-649`). Visualmente funciona, mas o nome engana. Se alguém mudar depois o estilo do bloco de cadastro, o link de recuperação muda junto sem ninguém notar. Uma classe própria (por exemplo `sign-in-forgot-password`) evita isso.
- **Funções repetidas no teste:** `/home/user/bora-la-utfpr/apps/web/src/app/app.spec.ts` agora tem duas cópias idênticas de `settle` (no describe "driver screens gate", perto da linha 358, e no novo describe US03, perto da linha 491). Além disso, o novo `fill` + `submitForm` faz o mesmo que o `submitSignIn` já existente. Como o código fica só no arquivo de teste, não reprova. Mesmo assim, subir `settle` para o nível do arquivo, ao lado de `answerSignIn`, evita que as cópias se afastem com o tempo.
- **Verificação depois do clique:** em `sign-in.spec.ts`, o teste "goes to /auth/forgot-password when tapped" usa `forgotPasswordLink()?.click()`. Se o link sumir, o clique não acontece e a falha só aparece depois, em `toHaveBeenCalledTimes(1)`, com uma mensagem menos clara. O teste vizinho já usa `link!`. Verificar o link antes do clique deixaria a falha mais fácil de entender.

## Observações fora do escopo deste diff
- O §6 de `docs/architecture.md` ainda não tem as linhas da US03 (`/auth/forgot-password` e `/auth/reset-password`). Isso não pertence a esta tarefa, mas precisa entrar antes de fechar a Issue #15, como foi feito nas histórias anteriores.
