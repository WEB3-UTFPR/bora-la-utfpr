---
issue: 11
status: aprovado
---

# US02 — Entrar e sair da conta

## O problema

Quem já criou a conta na US01 não tem como voltar a ela: não existe tela de
entrada, a senha do cadastro não fica guardada em lugar nenhum e as telas de
motorista ("Meus veículos" e "Oferecer carona") usam uma pessoa fixa de
demonstração. Sem entrar e sair, ninguém acessa as próprias caronas e viagens, e
as histórias seguintes (como pedir carona, US08) não sabem quem está usando o app.

## A história

**Como** pessoa cadastrada, **eu quero** entrar e sair da minha conta, escolhendo
se desejo permanecer conectada, **para que** eu possa acessar minhas caronas e
viagens.

Fonte funcional: US02, RN03 e RN18 de `docs/prd.md`. Esta entrega é o MVP/E2: a
conta e a sessão são simuladas no json-server, conforme `docs/architecture.md`, e
a demonstração usa só dados fictícios. A tela segue o protótipo do Stitch
"Autenticação de acesso" (aba "Entrar").

### Decisões do entendimento (Gabriel, 2026-12-06)

| Tema                 | Decisão                                                                                                                                                                                                                                                                                           |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Senha**            | O cadastro da US01 passa a guardar, na conta de autenticação simulada (`mockAuthAccounts`), um **resumo** da senha (hash SHA-256 com sal, pela Web Crypto do navegador), nunca a senha em si, e nunca no perfil (`users`). A entrada compara resumos.                                             |
| **"Lembrar de mim"** | Marcado: a sessão fica no `localStorage` e sobrevive a fechar o navegador. Desmarcado: fica no `sessionStorage` e acaba quando a aba fecha. A sessão guarda só a identificação da conta e do perfil, nunca a senha. "Sair" limpa as duas.                                                         |
| **Conta bloqueada**  | A conta ganha o campo opcional `blockedUntil` (data e hora). Enquanto essa data não passou, a conta está bloqueada (RN18). O bloqueio de verdade é aplicado por outra história; aqui só se lê o campo.                                                                                            |
| **Portões (guards)** | "Meus veículos" (`/vehicles`) e "Oferecer carona" (`/trips/new`) exigem login. Quem não entrou vai para `/auth/sign-in` e, depois de entrar, volta para o endereço que queria. A pessoa fixa `user-demo-1` sai: veículos e viagens passam a usar o perfil de quem entrou (fecha o `// TODO #11`). |
| **Mensagens e menu** | E-mail ou senha errados mostram uma mensagem única, sem dizer qual dos dois errou. Desconectado, o menu mostra "Entrar" e "Criar conta"; conectado, mostra o primeiro nome da pessoa e "Sair".                                                                                                    |

### Tela de entrada (`/auth/sign-in`)

Campos "E-mail" e "Senha de acesso", a caixa "Lembrar de mim neste aparelho"
(começa desmarcada) e o botão "Acessar plataforma". Um link leva a "Criar conta".
O link "Esqueci minha senha?" do protótipo fica para a US03 e não aparece agora.

### Depois de entrar

- Volta para o endereço guardado pelo portão; sem endereço guardado, vai para a
  busca (`/trips`).
- **E-mail pendente** (RN03): aparece o aviso "Confirme seu e-mail para solicitar
  ou oferecer caronas. Enquanto isso, você pode consultar viagens." com o botão
  "Reenviar link de confirmação" (o mesmo reenvio da US01), e a pessoa vai para a
  busca.
- **Conta bloqueada** (RN18): aparece o aviso "Sua conta está suspensa até
  <DD/MM/AAAA HH:mm>. Enquanto isso, você só pode consultar viagens." e a pessoa
  vai para a busca.
- Pendente ou bloqueada, a pessoa que tentar abrir "Meus veículos" ou "Oferecer
  carona" é levada para a busca com o aviso correspondente, em vez da tela.

### Mensagens exibidas

| Situação                    | Mensagem                                                                                                |
| :-------------------------- | :------------------------------------------------------------------------------------------------------ |
| E-mail vazio                | `"Informe seu e-mail."`                                                                                 |
| E-mail com formato inválido | `"Informe um e-mail válido."`                                                                           |
| Senha vazia                 | `"Informe sua senha."`                                                                                  |
| E-mail ou senha incorretos  | `"E-mail ou senha incorretos. Confira e tente de novo."`                                                |
| Falha no serviço de acesso  | `"Não foi possível entrar agora. Verifique sua conexão e toque em \"Acessar plataforma\" de novo."`     |
| Defeito interno             | `"Algo deu errado ao entrar. Confira os dados e toque em \"Acessar plataforma\" de novo."`              |
| E-mail pendente             | `"Confirme seu e-mail para solicitar ou oferecer caronas. Enquanto isso, você pode consultar viagens."` |
| Conta bloqueada             | `"Sua conta está suspensa até <DD/MM/AAAA HH:mm>. Enquanto isso, você só pode consultar viagens."`      |
| Saiu da conta               | `"Você saiu da sua conta."`                                                                             |

## Critérios de aceite

- [ ] **CA1 — Dado** um e-mail e uma senha corretos de uma conta confirmada e sem bloqueio, **quando** eu entrar em `/auth/sign-in`, **então** acessarei a conta com as permissões correspondentes: o menu mostra meu primeiro nome e "Sair", e "Meus veículos" e "Oferecer carona" usam o meu perfil, não uma pessoa fixa.
- [ ] **CA2 — Dado** que marquei "Lembrar de mim neste aparelho", **quando** eu fechar e reabrir a aplicação, **então** continuarei conectado.
- [ ] **CA3 — Dado** que não marquei "Lembrar de mim neste aparelho", **quando** eu fechar e reabrir a aplicação, **então** precisarei entrar novamente; enquanto a aba continuar aberta, recarregar a página não me desconecta.
- [ ] **CA4 — Dado** que estou conectado, **quando** eu escolher "Sair", **então** minha sessão será encerrada mesmo que eu tenha marcado "Lembrar de mim", verei "Você saiu da sua conta." e o menu voltará a mostrar "Entrar" e "Criar conta".
- [ ] **CA5 — Dado** um e-mail não cadastrado ou uma senha incorreta, **quando** eu tentar entrar, **então** verei a mesma mensagem "E-mail ou senha incorretos.", sem saber qual dos dois errou, os campos continuarão preenchidos e poderei tentar novamente.
- [ ] **CA6 — Dado** que meu e-mail está pendente ou minha conta está bloqueada, **quando** eu entrar, **então** continuarei limitado à consulta de viagens: verei o aviso correspondente e, se tentar abrir "Meus veículos" ou "Oferecer carona", serei levado à busca com esse aviso.
- [ ] **CA7 — Dado** que ocorreu uma falha no serviço de acesso, **quando** eu tentar entrar, **então** o sistema informará a falha, manterá os campos preenchidos e permitirá uma nova tentativa; enquanto a entrada estiver em andamento, "Acessar plataforma" fica desabilitado.
- [ ] **CA8 — Dado** que não entrei, **quando** eu abrir "Meus veículos" ou "Oferecer carona" (pelo menu ou pela URL), **então** serei levado para `/auth/sign-in` e, depois de entrar, voltarei para a tela que eu queria abrir.
- [ ] **CA9 — Dado** que faltam e-mail ou senha, ou o e-mail tem formato inválido, **quando** eu preencher ou tentar entrar, **então** cada campo mostra sua mensagem e "Acessar plataforma" fica desabilitado.
- [ ] **CA10 — Dado** que criei a conta pela US01, **quando** eu entrar com o e-mail e a senha do cadastro, **então** a entrada funciona; a senha nunca aparece no perfil (`users`) nem é guardada em texto claro, e a sessão guardada no navegador não contém a senha.

> CA8, CA9 e CA10 não estão no PRD como texto: detalham o portão das telas de
> motorista, a validação do formulário e a ligação com o cadastro da US01, que
> passa a guardar o resumo da senha.

## Fora de escopo

- Supabase Auth real, JWT, expiração de sessão e RLS (E3, `// TODO #22`).
- Redefinir a senha e o link "Esqueci minha senha?" (US03, #15).
- Aplicar ou contar o bloqueio, infrações e a tela "Minha conta" (US12, #14); aqui só se lê `blockedUntil`.
- Limitar tentativas de senha, CAPTCHA ou entrar com Google.
- Os cartões de "simulações de regras de negócio" do protótipo.
- Contas criadas pela US01 antes desta história, que não têm resumo de senha: não conseguem entrar e devem ser criadas de novo na demonstração.

## Abandono no meio

Se a pessoa sair da tela de entrada antes de enviar, nada é guardado: nenhuma
sessão é criada. Se a conexão cair ou a resposta não chegar, a tela sai do estado
de carregamento, mostra a mensagem de falha, mantém os campos e permite tentar de
novo (CA7). Como entrar não grava nada no servidor, repetir a tentativa não
duplica nada.

Se a pessoa fechar o navegador conectada, o que acontece depende de "Lembrar de
mim" (CA2 e CA3). Se a conta for apagada ou a sessão guardada estiver estragada
quando o app reabrir, o app descarta essa sessão e a pessoa aparece desconectada,
sem erro na tela.

## Assume que

| Premissa                                                                                                                                                                                | Issue que fecha                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Conta, resumo da senha e sessão são simulados no json-server e no navegador; na E3, o Supabase Auth guarda a senha e emite a sessão (JWT). O código do substituto recebe `// TODO #22`. | [#22 — Migração para Supabase Auth na E3](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| O bloqueio é lido de `blockedUntil`, preenchido à mão nos dados de demonstração até existir a história que aplica o bloqueio.                                                           | #14 (US12, avisos e bloqueios)                                                                   |
| Os dados de demonstração ganham contas com senha conhecida: uma confirmada ligada aos veículos e viagens que já existem (`user-demo-1`), uma pendente e uma bloqueada.                  | —                                                                                                |

## Depende de

- #3 (US01, criar e confirmar conta), já na `develop`.

## Dúvidas em aberto

| #   | Dúvida | Quem responde |
| --- | ------ | ------------- |
