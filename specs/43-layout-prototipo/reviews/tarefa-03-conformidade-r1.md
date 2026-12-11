# Parecer de Conformidade — Parte 3 (rodada 1)

**Veredito:** APONTAMENTOS (há 1 apontamento: a ordem de leitura do cartão de resultado mudou)

Como é manutenção, não existe spec.md própria. A referência foram os critérios no corpo da Issue #43, item 3 e "Critério de pronto", mais os critérios das specs anteriores em `specs/*/spec.md` que tocam as telas alteradas. Revisei apenas `git diff --cached`: 6 arquivos, `styles.css`, `app-preset.ts` e os HTML de busca, detalhe, oferecer e veículos. Nenhum arquivo foi alterado.

## Critérios verificados
| Critério | Situação | Onde |
| --- | --- | --- |
| Testes passando (Issue #43, "Critério de pronto") | atendido: `npx ng test --watch=false` deu 48 arquivos e 922 testes passando | apps/web |
| Lint passando (Issue #43, "Critério de pronto") | atendido: `npx ng lint` diz "All files pass linting." | apps/web |
| Ajuste fino da tela de entrar | atendido: só CSS (título centralizado, "Esqueci minha senha?" à direita, "Criar conta" centralizado). O HTML não mudou | apps/web/src/styles.css:1226-1290; /tmp/parte3-signin.png |
| Ajuste fino da tela de busca | atendido, com o apontamento 1. Cartão com horário em destaque, rota com marcadores, pílula de vagas e seta. Os textos "De", "para", "Saída às", vagas e "Passa perto de você" continuam todos lá | trips-page.html:66-99; /tmp/parte3-trips.png |
| Ajuste fino do detalhe | atendido. Só entraram classes e um SVG `aria-hidden` no link de voltar. O nome acessível do link continua `backLabel()`. Os rótulos e a ordem do `dl` (Origem, Destino, Data, Horário de saída, Vagas) não mudaram | trip-detail-page.html:1-42 |
| Ajuste fino de oferecer carona | atendido. Os campos foram só agrupados em `div.trip-form-section`. Conferi a ordem no DOM e ela é a mesma de antes: Frequência, Sentido, Origem/Destino, Endereço (CEP, Rua, Número, Bairro, Cidade), Ponto no mapa, Data, Dias da semana, Horário diferente por dia, Horário de saída/por dia, erro de partida, Veículo, Vagas, Calcular rota. Rótulos, `id`, `formControlName`, `role="alert"` e os `@if` estão iguais | trip-form-page.html:25-286 |
| Ajuste fino de veículos | atendido. Entrou só um ícone decorativo (`aria-hidden`, `focusable="false"`). Placa, detalhes, Editar e Remover não mudaram | vehicles-page.html:64-70; /tmp/parte3-vehicles.png |
| Ajuste fino de minhas viagens | atendido: só CSS (estado vazio em caixa suave, situação em pílula, link em negrito) | styles.css:737-786; /tmp/parte3-my-trips.png |
| Nenhuma funcionalidade nova (chat, avaliações, fotos, mapa, estatísticas, notificações) | atendido. Não há componente, rota, serviço nem lógica TS nova; os únicos ícones são SVG decorativos | diff inteiro |
| Nenhuma dependência nova; sem Tailwind ou HTML do Stitch colado | atendido: `package.json` fora do diff, SVGs inline e CSS em `styles.css` | — |
| Mobile-First | atendido. A base é para celular (botões em largura total, colunas) e o `@media (min-width: 768px)` volta para `width: auto` e linha | styles.css:1537-1576; /tmp/parte3-trips-desktop.png |
| Visual próximo do protótipo | atendido nos limites do escopo. Comparei com `buscar_caronas_bora_l_utfpr/screen.png`: horário em destaque à direita/topo, bloco de rota em caixa suave com marcadores e pílulas | /tmp/parte3-*.png |
| US09 CA3 (`specs/9-encontrar-caronas/spec.md:50`): as viagens que passam perto aparecem primeiro, com o selo "Passa perto de você" | atendido. A ordem da lista não foi tocada e o selo continua em cada cartão próximo | trips-page.html:88 |
| US07 (`specs/8-publicar-programacao-recorrente/spec.md:28`): escolha Avulsa/Recorrente no topo de `/trips/new`, demais campos iguais | atendido: Frequência continua sendo o primeiro campo do formulário | trip-form-page.html:26-36 |
| US05 CA4 e CA6 (estado vazio e mensagem de exclusão bloqueada) | atendido: os textos não mudaram, só o fundo do `.vehicles-empty-state` | styles.css:1068-1080 |

## Apontamentos
1. **A ordem de leitura do cartão de resultado da busca mudou, e a ordem visual agora difere da ordem do DOM** (`apps/web/src/app/features/trips/trips-page.html:68-97`; `apps/web/src/styles.css:494-495`)
   Critério violado: Issue #43, "Critério de pronto": "Comportamento igual ao atual". O despacho também pede que a ordem de leitura não mude.
   Evidência:
   - **Antes**, o DOM do link do cartão era: selo "Passa perto de você" → "De X para Y" → "Saída às HH:mm" → "N vagas".
   - **Agora** é: "De X" / "para Y" → "Saída às HH:mm" → "N vagas" → selo "Passa perto de você".
   - O selo passou de primeiro a último item lido. Para quem usa leitor de tela, é ele que distingue as viagens próximas (US09 CA3). O nome acessível do link continua com o mesmo texto, mas em outra sequência.
   - Além disso, `.trip-result-time { order: -1; }` mostra o horário **acima** da rota, enquanto o DOM o lê **depois**. O próprio comentário do CSS admite isso: "Horário em cima (só visual; a leitura segue a ordem do HTML)". Isso cria divergência entre a ordem visual e a de leitura (WCAG 1.3.2 e 2.4.3).
   - Nenhum teste quebrou, porque a suíte não verifica a ordem dentro do cartão.
   - Caminhos possíveis, a decidir na triagem: manter o selo antes da rota no DOM (estilizado no rodapé por CSS, ou reposicionado visualmente) e/ou pôr o horário antes da rota no HTML em vez de usar `order: -1`. A outra opção é recusar o apontamento, justificando que a nova ordem é aceitável.

Observações que não são apontamento:
- Nas capturas de página inteira (/tmp/parte3-trips.png e /tmp/parte3-new.png), a barra inferior fixa aparece por cima do conteúdo no meio da imagem. É efeito da captura de página inteira com um elemento `position: fixed`, e a barra é da Parte 2, que não revisei.
- Nada do diff contradiz o glossário de `docs/architecture.md`, porque não há termos de código novos além de classes CSS.

Arquivos relevantes:
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trips-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-detail/trip-detail-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/trips/trip-form/trip-form-page.html
- /home/user/bora-la-utfpr/apps/web/src/app/features/vehicles/vehicles-page.html
- /home/user/bora-la-utfpr/apps/web/src/styles.css
- /home/user/bora-la-utfpr/apps/web/src/app/core/theme/app-preset.ts
- /home/user/bora-la-utfpr/specs/9-encontrar-caronas/spec.md (CA3)
