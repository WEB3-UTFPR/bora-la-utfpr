# Parecer de Conformidade — Tarefa 5

**Veredito:** APROVADO

## Critérios verificados
| Critério (da spec) | Situação | Onde |
| --- | --- | --- |
| CA1 (menu): conectado, o menu mostra o primeiro nome e "Sair" (e esconde "Entrar" e "Criar conta") | atendido | `apps/web/src/app/shared/layout/navigation/navigation.html` (bloco `@if (isSignedIn())`), `navigation.ts` (`firstName` computado de `currentUser().firstName`); provado em `navigation.spec.ts` (o nome "Ana" aparece e o sobrenome "Souza" não, os links ficam só em Caronas, Oferecer carona e Meus veículos) e em `app.spec.ts` (sessão real criada por `AuthService.signIn`) |
| Decisão "Mensagens e menu": desconectado, o menu mostra "Entrar" e "Criar conta" | atendido | `navigation.html` (bloco `@else`, com `/auth/sign-in` e `/auth/sign-up`); provado em `navigation.spec.ts` (textos e `href`, sem botão "Sair") e nas asserções atualizadas de `app.spec.ts` |
| CA4: "Sair" encerra a sessão mesmo com "Lembrar de mim" marcado | atendido | `navigation.ts` `onSignOut()` chama `AuthService.signOut()`, que limpa o `sessionStore` e o estado; `app.spec.ts` entra com `rememberMe: true`, confirma que a chave está no `localStorage`, clica em "Sair" e verifica que `SESSION_KEY` sumiu de `localStorage` e de `sessionStorage`, com `isSignedIn()` falso e `currentUser()` nulo |
| CA4: verei "Você saiu da sua conta." | atendido | `apps/web/src/app/features/trips/trips-page.ts` (`SIGNED_OUT_MESSAGE` e `signedOut` lido de `lastSuccessfulNavigation().extras.state`), `trips-page.html` (`role="status"`); provado em `trips-page.spec.ts` (chegando de "Sair", já estando na busca e abrindo a busca de outro jeito) e em `app.spec.ts` (o texto aparece em `main [role="status"]` depois do clique) |
| CA4: o menu volta a mostrar "Entrar" e "Criar conta" | atendido | `app.spec.ts` (depois de "Sair": os links incluem "Entrar" e "Criar conta", o botão "Sair" some e "Ana" some do menu); `navigation.spec.ts` ("should go back to..." reage à mudança dos signals) |
| Texto exato da mensagem "Saiu da conta" da tabela de mensagens | atendido | `trips-page.ts`: `'Você saiu da sua conta.'`, igual à spec |
| CA1 (parte "Meus veículos"/"Oferecer carona" usam o meu perfil), CA6, CA8 (portões e avisos) | fora desta tarefa | Tarefas 6 e 7, conforme o despacho |

Testes: `npm run test:ci` deu 32 arquivos e 444 testes passando. Lint: `npx ng lint` deu "All files pass linting."

Escopo: o diff mexe só nos 7 arquivos que o plano previa. Não achei comportamento além do que a spec pede. Levar para `/trips` depois de "Sair" é como a mensagem chega à tela da busca, que o plano escolheu (`features/trips/trips-page.*`). A spec não diz em que tela a mensagem aparece, então isso não conflita com ela.

## Apontamentos

