---
issue: 22
status: aprovada   # rascunho | aprovada
---

# #22 — Entrar e criar conta com o Supabase Auth (US01 e US02 na E3)

## O problema

Hoje o login é de mentira: as contas e as senhas ficam no json-server (`mockAuthAccounts`), qualquer pessoa que abra o `db.json` vê tudo, e não existe token nenhum. Ninguém prova quem é. A Entrega 3 pede autenticação real (JWT) num BaaS, e a Atividade 14 pede que isso chegue ao app com um guard na porta das telas que pedem conta e um interceptor que leva o token de quem entrou em cada requisição.

## A história

Mesmo texto das histórias no `docs/prd.md`, agora com o Supabase Auth por trás:

- **US02:** **Como** pessoa cadastrada, **eu quero** entrar e sair da minha conta, escolhendo se desejo permanecer conectada, **para que** eu possa acessar minhas caronas e viagens.
- **US01 (parte do cadastro):** **Como** pessoa interessada em caronas, **eu quero** criar uma conta **para que** eu possa participar das viagens.

## Critérios de aceite

- [ ] **CA1 — Dado** um e-mail e uma senha corretos de uma conta do Supabase, **quando** eu entrar, **então** fico conectado com o meu perfil (nome) e as minhas permissões, e vou para a tela que eu queria abrir (`returnUrl`) ou, se não havia nenhuma, para a busca (`/trips`).
- [ ] **CA2 — Dado** um e-mail ou uma senha incorretos, **quando** eu tentar entrar, **então** vejo "E-mail ou senha incorretos. Confira e tente de novo." e posso tentar de novo.
- [ ] **CA3 — Dado** que o Supabase não respondeu ou deu erro, **quando** eu tentar entrar ou criar conta, **então** vejo uma mensagem em português dizendo que o serviço falhou, o botão volta a funcionar e posso tentar de novo.
- [ ] **CA4 — Dado** que entrei marcando "Lembrar de mim", **quando** eu fechar e reabrir o app, **então** continuo conectado. **Dado** que entrei sem marcar, **quando** eu fechar a aba e abrir de novo, **então** preciso entrar outra vez.
- [ ] **CA5 — Dado** que estou conectado, **quando** eu escolher "Sair", **então** a sessão é encerrada no Supabase e no navegador, mesmo com "Lembrar de mim", e as telas que pedem conta voltam a me mandar para a tela de entrar.
- [ ] **CA6 — Dado** nome, sobrenome, e-mail válido ainda não cadastrado e senha válida, **quando** eu criar a conta, **então** a conta nasce no Supabase, o meu perfil nasce no json-server ligado a ela (`users.authUserId` = id do Supabase) e eu já fico conectado.
- [ ] **CA7 — Dado** um e-mail que já tem conta no Supabase, **quando** eu tentar criar outra conta com ele, **então** vejo "Este e-mail já está cadastrado." no campo do e-mail, com o caminho para entrar.
- [ ] **CA8 — Dado** que não entrei, **quando** eu abrir `/vehicles` ou `/my-trips`, **então** o guard me leva para `/auth/sign-in` guardando em `returnUrl` o endereço que eu queria.
- [ ] **CA9 — Dado** que estou conectado, **quando** o app fizer qualquer requisição ao nosso servidor de dados (`API_BASE_URL`), **então** ela leva o cabeçalho `Authorization: Bearer <token do Supabase>`. Requisições para fora (ViaCEP, mapas) **não** levam o token, e sem ninguém conectado nenhuma requisição leva.
- [ ] **CA10 — Dado** que a conta foi criada no Supabase mas o perfil não chegou a ser gravado no json-server (servidor fora do ar, aba fechada), **quando** eu entrar com essa conta depois, **então** o perfil que faltava é criado com o nome informado no cadastro e eu entro normalmente.

## Fora de escopo

- Confirmação de e-mail e reenvio do link (US01 CA2, CA4, CA5): ficam simulados. Durante o desenvolvimento a confirmação de e-mail está **desligada** no Supabase, então toda conta nova já nasce confirmada.
- Redefinir a senha (US03): continua simulada, só para as contas de demonstração do json-server.
- Tabelas no Supabase, regras por linha (RLS) e troca dos outros Services: Atividade 15.
- Login social (Google etc.), troca de e-mail, excluir conta.
- Publicação (Vercel) e PWA: Atividade 16.

## Abandono no meio

- **Fechou a aba no meio do cadastro, antes de enviar:** nada foi enviado, nenhuma conta nasce (já é assim hoje).
- **Enviou o cadastro e a conta nasceu no Supabase, mas o perfil não foi gravado** (json-server fora do ar ou aba fechada entre as duas gravações): o nome vai junto com a conta no Supabase (metadados do usuário), e o perfil é criado na próxima entrada (CA10). Sem isso a pessoa ficaria com uma conta "sem nome" para sempre.
- **O Supabase não responde:** o pedido tem tempo limite; passou disso, mensagem de falha e nova tentativa (CA3). A tela nunca fica carregando para sempre.
- **A sessão expirou com o app aberto:** o cliente do Supabase renova o token sozinho; se não conseguir, a pessoa passa a ser tratada como quem não entrou e o guard a leva para entrar (CA8).
- **Fechou a aba sem "Lembrar de mim":** a sessão estava guardada só na aba, então ela some (CA4).

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| Os perfis (`users`) e todos os outros dados continuam no json-server; o token vai junto, mas o json-server não confere nada. | Atividade 15 (Issue a abrir: dados no Supabase com RLS) |
| Confirmação de e-mail e redefinição de senha continuam simuladas (`// TODO #22`). | #22 (segunda parte) |
| O bloqueio de conta (RN18) não tem fonte real: para contas do Supabase ele vem vazio. | #14 (US12) |
| As contas de demonstração do `db.json` (`mockAuthAccounts`) deixam de entrar pelo login; para demonstrar, cria-se uma conta nova. | #22 (segunda parte) |

## Depende de

- Projeto do Supabase da equipe criado (região São Paulo, Site URL `http://localhost:4200`, confirmação de e-mail desligada). Feito pelo Gabriel em 08/12/2026.

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |
