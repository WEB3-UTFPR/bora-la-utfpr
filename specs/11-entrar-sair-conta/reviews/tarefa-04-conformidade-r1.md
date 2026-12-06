# Parecer de Conformidade — Tarefa 4

**Veredito:** APROVADO

Testes: `cd apps/web && npx ng test --watch=false` passou: 32 arquivos, 436 testes, nenhuma falha. Olhei o diff preparado (`git diff --cached`, base c923d8a) inteiro, com 5 arquivos. Não alterei nada.

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| Tela de entrada: campos "E-mail" e "Senha de acesso", "Lembrar de mim neste aparelho" começa desmarcada, botão "Acessar plataforma", link para "Criar conta", sem "Esqueci minha senha?" | atendido | `apps/web/src/app/features/auth/sign-in/sign-in.html:11-65`; teste `sign-in.spec.ts:94-114` |
| A rota `/auth/sign-in` existe (filha de `auth`, pública, como em architecture §rotas) | atendido | `apps/web/src/app/features/auth/auth.routes.ts:7`; teste `sign-in.spec.ts:88-92` |
| CA9: "Informe seu e-mail.", "Informe um e-mail válido.", "Informe sua senha.", e "Acessar plataforma" desabilitado | atendido | `sign-in.ts:14-16, 80-107`; testes `sign-in.spec.ts:116-157` |
| CA5: uma única mensagem "E-mail ou senha incorretos. Confira e tente de novo.", os campos continuam preenchidos, dá para tentar de novo | atendido (na tela). O serviço já prova que e-mail desconhecido e senha errada geram o mesmo código, na Tarefa 2. | `sign-in.ts:121-131, 141-148`; teste `sign-in.spec.ts:178-201` |
| CA7: mensagem de falha do serviço, campos mantidos, nova tentativa, botão desabilitado durante o envio (e um segundo clique não reenvia) | atendido | `sign-in.ts:80-83, 109-132`; testes `sign-in.spec.ts:203-240` |
| Defeito interno: vai ao `ErrorHandler` e a tela mostra "Algo deu errado ao entrar. Confira os dados e toque em \"Acessar plataforma\" de novo." | atendido. A mensagem é a mesma da spec, caractere por caractere. Erros previstos não vão ao `ErrorHandler`. | `sign-in.ts:17-18, 37-44, 141-148`; testes `sign-in.spec.ts:242-276` |
| CA1 e "Depois de entrar": volta para o endereço guardado se for interno; sem endereço, vai para `/trips` | atendido | `sign-in.ts:33-35, 134-139`; testes `sign-in.spec.ts:278-306` |
| "Depois de entrar": e-mail pendente ou conta bloqueada vai para a busca | atendido (o destino é `/trips`). Os avisos são da Tarefa 6. | `sign-in.ts:134-139`; teste `sign-in.spec.ts:308-318` |
| Abandono: sair da tela antes de enviar não guarda nada; com a rede caindo, a tela sai do carregamento e mantém os campos | atendido | `sign-in.ts:126-129` (`isSubmitting` volta a falso no erro); teste `sign-in.spec.ts:221-240` |
| Glossário (`docs/architecture.md` §5.1) | atendido. Só aparecem `User`, `authUserId` e `AuthService`, sem termo divergente. | — |
| CA1 (menu com o primeiro nome), CA6 (avisos), CA8 (portões) | fora desta tarefa (Tarefas 5, 6 e 7) | — |

## Apontamentos

## Decisões do implementador que conferi (nenhuma é escopo inflado)
- **h1 "Entrar" e "Ainda não tem conta?":** só texto ao redor do link "Criar conta" que a spec pede. Seguem o protótipo (aba "Entrar") e não acrescentam comportamento.
- **`returnUrl` por `input()`:** funciona porque `app.config.ts:20` já usa `withComponentInputBinding()`.
- **Filtro que recusa também `/\`:** está dentro do que o plano pede ("só caminhos internos começando com `/`"). É a proteção contra redirecionamento aberto, não uma função nova.
- **`canDrive()` falso manda para `/trips` antes de olhar o `returnUrl`:** é o que a spec diz em "Depois de entrar" (pendente ou bloqueada "vai para a busca") e em CA6.
- **Só `INVALID_CREDENTIALS` e `SIGN_IN_FAILED` como erros previstos:** são os dois códigos que o `signIn` do serviço produz. O resto é tratado como defeito interno, como pede o plano.

## Observações para a Tarefa 6 (não reprovam a Tarefa 4)
- Os testes desta tarefa passam o `returnUrl` direto com `setInput`. Nenhum deles prova que o parâmetro `?returnUrl=` da URL chega ao componente. Isso tem de ficar provado no `app.spec.ts` da Tarefa 6, que o plano já prevê ("voltam ao destino depois de entrar").
- A parte "verei o aviso correspondente" do CA6, logo depois de entrar com conta pendente ou bloqueada, depende de a `TripsPage` ler o estado do `AuthService`, porque esta tela navega para `/trips` sem passar aviso no `state`. Vale conferir na revisão da Tarefa 6.

Arquivos revisados:
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/sign-in/sign-in.spec.ts
- /home/user/bora-la-utfpr/apps/web/src/app/features/auth/auth.routes.ts
- /home/user/bora-la-utfpr/apps/web/src/styles.css

Este parecer ainda não está gravado. Pela regra 7, precisa ir sem edição para `/home/user/bora-la-utfpr/specs/11-entrar-sair-conta/reviews/tarefa-04-conformidade-r1.md`. Não gravei porque sou somente leitura.
