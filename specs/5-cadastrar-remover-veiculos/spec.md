---
issue: 5
status: aprovada
---

# US04 — Cadastrar e remover veículos

## O problema

Pessoas cadastradas na plataforma que desejam oferecer caronas precisam registrar previamente com qual automóvel farão os trajetos, informando placa, cor e capacidade máxima de passageiros, além de poder remover veículos que não utilizam mais sem comprometer viagens futuras já agendadas.

## A história

**Como** pessoa cadastrada, **eu quero** gerenciar meus veículos **para que** eu possa escolher com qual deles oferecerei caronas.

Fonte funcional: US04, RN04 e RN05 de `docs/prd.md`. Esta entrega faz parte do MVP/E2 com dados persistidos no `json-server` (`db.json`), formulários reativos tipados (`ReactiveFormsModule`) e componentes PrimeNG estilizados exclusivamente com os tokens de `docs/design-tokens.md` no `apps/web/src/styles.css`.

### Regras de validação e mensagens do formulário (`/vehicles/new` e `/vehicles`)

| Campo / Regra | Condição de erro | Mensagem exibida na interface |
| :--- | :--- | :--- |
| **Placa (`licensePlate`)** | Campo vazio ou apenas espaços | `"Informe a placa do veículo."` |
| **Placa (`licensePlate`)** | Formato diferente do padrão brasileiro antigo (`AAA1234`) ou Mercosul (`AAA1A23`), após normalizar sem hífen/espaços e em maiúsculas | `"Informe uma placa válida no padrão brasileiro ou Mercosul (ex.: ABC1D23)."` |
| **Cor (`color`)** | Campo vazio ou apenas espaços | `"Informe a cor do veículo."` |
| **Cor (`color`)** | Menos de 3 caracteres úteis | `"A cor deve ter pelo menos 3 caracteres."` |
| **Capacidade (`passengerCapacity`)** | Campo vazio | `"Informe a capacidade de passageiros."` |
| **Capacidade (`passengerCapacity`)** | Valor não inteiro, menor que 1 ou maior que 6 passageiros | `"A capacidade deve ser um número inteiro entre 1 e 6 passageiros."` |
| **Limite da conta (RN05)** | Usuário já possui 3 veículos cadastrados | `"Você já atingiu o limite máximo de 3 veículos cadastrados."` |
| **Placa duplicada** | Placa normalizada já cadastrada para o usuário | `"Esta placa já está cadastrada nos seus veículos."` |
| **Exclusão bloqueada (CA6)** | Veículo possui viagem futura ativa vinculada | `"Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro."` |
| **Servidor indisponível** | Falha de rede ou `json-server` fora do ar no cadastro ou remoção | `"Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."` |

## Critérios de aceite

- [ ] **CA1 — Dado** que estou autenticado com e-mail confirmado e possuo menos de três veículos cadastrados, **quando** eu preencher placa válida (`AAA1234` ou `AAA1A23`), cor com pelo menos 3 caracteres e capacidade inteira entre 1 e 6 passageiros e enviar o formulário, **então** o veículo será salvo com a placa normalizada em maiúsculas sem hífen, passará a aparecer na minha lista de veículos formatado por Pipe e minha conta ficará habilitada a oferecer caronas como motorista.
- [ ] **CA2 — Dado** que já possuo três veículos cadastrados (ou tento cadastrar uma placa já existente na minha lista), **quando** eu tentar registrar um novo veículo, **então** o sistema impedirá o cadastro, exibirá a mensagem correspondente (`"Você já atingiu o limite máximo de 3 veículos cadastrados."` ou `"Esta placa já está cadastrada nos seus veículos."`) e não criará um quarto registro nem duplicará a placa.
- [ ] **CA3 — Dado** que o sistema consulta os veículos disponíveis para oferta de viagem do usuário ativo, **quando** eu possuir veículos cadastrados, **então** o serviço disponibilizará exclusivamente os veículos pertencentes ao meu usuário.
- [ ] **CA4 — Dado** que ainda não possuo nenhum veículo cadastrado, **quando** eu acessar a área de veículos ou consultar minha elegibilidade para oferecer viagens, **então** o sistema exibirá a orientação de estado vazio informando que é necessário cadastrar ao menos um veículo primeiro para atuar como motorista.
- [ ] **CA5 — Dado** um veículo cadastrado que não possui nenhuma viagem futura ativa vinculada a ele, **quando** eu acionar sua remoção e a operação concluir com sucesso, **então** o veículo será excluído do servidor, deixará de aparecer na listagem e liberará espaço no limite de três veículos.
- [ ] **CA6 — Dado** um veículo cadastrado que possui ao menos uma viagem futura ativa vinculada (`status` diferente de cancelada/concluída e `departureAt` no futuro), **quando** eu tentar excluí-lo, **então** o sistema recusará a exclusão, manterá o veículo na lista e exibirá a mensagem `"Não é possível remover este veículo porque ele possui viagens futuras vinculadas. Troque o veículo dessas viagens ou cancele-as primeiro."`.
- [ ] **CA7 — Dado** que faltam campos obrigatórios, a placa está fora do padrão brasileiro/Mercosul, a cor tem menos de 3 caracteres ou a capacidade não é um número inteiro entre 1 e 6 passageiros, **quando** eu interagir com os campos ou tentar submeter o formulário, **então** o sistema exibirá as mensagens de validação específicas de cada campo inválido e manterá o botão de envio desabilitado enquanto o formulário for inválido.
- [ ] **CA8 — Dado** que comecei a preencher o formulário de veículo mas saí da tela ou limpei o fluxo antes de concluir o envio, **quando** a navegação ocorrer, **então** nenhum veículo será criado no servidor.
- [ ] **CA9 — Dado** que enviei um cadastro ou solicitei a remoção de um veículo, **quando** a requisição estiver em andamento ou o servidor (`json-server`) estiver fora do ar, **então** o botão de envio ficará desabilitado durante a requisição para impedir cliques duplos e, em caso de falha de rede, o sistema encerrará o estado de carregamento, preservará todos os valores digitados no formulário e exibirá `"Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente."`, permitindo nova tentativa sem perda de dados.

## Fora de escopo

- Verificação de CNH ou comprovação documental do veículo junto a órgãos de trânsito (RN04).
- Edição de placa ou capacidade de um veículo já cadastrado (o fluxo previsto no PRD é cadastrar e remover).
- Fluxo completo de criação, alteração ou cancelamento de viagens avulsas e recorrentes (pertencem às histórias US05, US06, US10 e US11).
- Autenticação real com JWT e políticas RLS no Supabase (pertencem à Entrega 3).

## Abandono no meio

Se a pessoa preencher parcialmente os campos de placa, cor ou capacidade e atualizar a página ou navegar para outra rota antes de enviar, os dados em memória são descartados sem nenhuma requisição `POST` ao servidor (CA8).

Se a conexão cair ou o `json-server` (`npm run api`) estiver desligado no momento do envio do formulário, a aplicação não limpa os controles do `FormGroup`, encerra o indicador de carregamento, reabilita o botão para nova tentativa e informa a falha de comunicação de forma clara (CA9). Da mesma forma, se a remoção de um veículo falhar por indisponibilidade do servidor, o veículo permanece visível na lista e o usuário é avisado do erro. Durante qualquer requisição em voo, cliques repetidos no botão de envio ou remoção são bloqueados para evitar duplicidade.

## Assume que

| Premissa | Issue que fecha |
| --- | --- |
| No MVP (E2), a persistência de `vehicles` e a consulta de `trips` futuras vinculadas ao veículo ocorrem no `json-server` (`db.json`) usando um usuário ativo de demonstração com e-mail confirmado; na E3, serão migradas para tabelas reais do Supabase com RLS e sessão JWT. Os pontos substitutos receberão `// TODO #22`. | [#22 — Migração para Supabase na E3](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/22) |
| A publicação completa de viagens que consomem os veículos cadastrados será implementada nas histórias de viagens avulsas e recorrentes, referenciadas com `// TODO #6` e `// TODO #8`. | [#6 — US05 Publicar viagem avulsa](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/6) e [#8 — US06 Programação recorrente](https://github.com/WEB3-UTFPR/bora-la-utfpr/issues/8) |

## Dúvidas em aberto

| # | Dúvida | Quem responde |
| --- | --- | --- |

