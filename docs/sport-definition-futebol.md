# SportDefinition: futebol de campo

Cada modalidade é um objeto declarativo em `packages/sports/<id>`. O núcleo (partida, eventos, projeções, permissões) não conhece regras de futebol; ele lê esta definição. A partida guarda `sport_definition_version` para que mudanças futuras não alterem estatísticas de jogos antigos.

## Formato (TypeScript, resumido)

```ts
interface SportDefinition {
  id: 'football' | 'futsal' | 'volleyball' | 'basketball' | 'handball';
  version: string;
  clock: { mode: 'running' | 'stopped'; direction: 'up' | 'down' };
  periods: PeriodDef[];              // tempos, prorrogação, pênaltis, sets
  squad: { onField: number; maxBench: number; maxSubstitutions: number | null; rollingSubs: boolean };
  positions: PositionDef[];
  formations: FormationDef[];
  surface: { lengthM: [number, number]; widthM: [number, number]; svg: 'football-pitch' };
  events: EventTypeDef[];
  stats: StatDef[];                  // fórmulas puras sobre eventos
  rules: RuleHook[];                 // ex.: segundo amarelo gera vermelho
  quickPanel: QuickPanelDef;         // botões do operador em ordem
}
```

Competição pode sobrescrever parâmetros (duração dos tempos, número de substituições) via `competitions.rules_overrides`.

## Períodos

| Código | Nome | Duração padrão | Observação |
|---|---|---|---|
| `1T` | Primeiro tempo | Configurável | No sub-15 a duração depende do regulamento da federação; **não fixamos valor**, o clube informa por competição |
| `INT` | Intervalo | Configurável | Não conta minutos |
| `2T` | Segundo tempo | Igual ao 1T | |
| `P1`, `P2` | Prorrogação | Opcional | Só se a competição usar |
| `PEN` | Disputa de pênaltis | Opcional | Gols de pênalti da disputa não entram no placar do jogo nem nas estatísticas de gols |

Cronômetro corrido, progressivo. Acréscimos são registrados como tempo além do nominal (ex.: `45+2`), calculados pelos marcos do período.

## Posições

| Código | Posição | Setor |
|---|---|---|
| GOL | Goleiro | Defesa |
| LD / LE | Lateral direito / esquerdo | Defesa |
| ZAG | Zagueiro | Defesa |
| ALD / ALE | Ala direito / esquerdo | Meio |
| VOL | Volante | Meio |
| MC | Meia central | Meio |
| MEI | Meia ofensivo | Meio |
| PD / PE | Ponta direita / esquerda | Ataque |
| SA | Segundo atacante | Ataque |
| CA | Centroavante | Ataque |

Formações iniciais: 4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 3-4-3, 5-3-2, 4-1-4-1. Cada formação define coordenadas normalizadas (0 a 1) de cada vaga no campo virtual.

## Eventos

Campos comuns a todos: equipe, atleta (opcional), período, tempo de jogo, tempo do vídeo, coordenada no campo (opcional), origem, confiança, status. O "2 toques" do operador é tipo + atleta; o resto é opcional e pode ser completado depois.

| Tipo | Payload específico | Efeitos automáticos |
|---|---|---|
| `goal` | `body_part` (pé direito, pé esquerdo, cabeça, outro), `situation` (jogada, contra-ataque, bola parada, pênalti), `assist_athlete_id`, `own_goal` (bool) | Placar; cria `shot` com `outcome=gol` implícito na projeção |
| `shot` | `outcome` (no_gol_defendido, fora, trave, bloqueado), `body_part`, `inside_box` | |
| `pass` | `outcome` (certo, errado), `type` (curto, longo, enfiado, lateral), `receiver_athlete_id` | Opcional no MVP: registrar todo passe ao vivo é inviável para um operador só (ver nota) |
| `cross` | `outcome` (certo, errado) | |
| `corner` | `side` (direito, esquerdo) | |
| `free_kick` | `type` (direto, indireto), `zone` | |
| `penalty` | `outcome` (gol, defendido, fora) | Se gol, gera `goal` com `situation=pênalti` |
| `throw_in` | | Opcional |
| `goal_kick` | | Opcional |
| `foul` | `committed_by` equipe e atleta, `suffered_by_athlete_id` | |
| `offside` | | Registro do que o árbitro marcou; não é análise da Central |
| `yellow_card` | `reason` | Segundo amarelo do mesmo atleta gera `red_card` derivado |
| `red_card` | `reason`, `direct` (bool) | Atleta sai; equipe fica com um a menos |
| `substitution` | `athlete_out_id`, `athlete_in_id` | Minutos jogados; valida limite de substituições da competição |
| `tackle` | `outcome` (ganho, perdido) | Desarme |
| `interception` | | |
| `recovery` | `zone` (terço defensivo, médio, ofensivo) | Recuperação de posse |
| `loss` | `zone` | Perda de posse |
| `save` | `type` (defesa simples, difícil, pênalti) | Atleta é o goleiro |
| `clearance` | | Opcional |
| `duel` | `type` (chão, aéreo), `outcome` | Opcional |
| `injury_stop` | | Não identifica condição médica (dado sensível fora do escopo) |
| `possession_change` | `team` que passa a ter a bola | Usado só pelo modo "posse por toques" (ver abaixo) |
| `period_start` / `period_end` / `pause` / `resume` | | Marcos do cronômetro |
| `correction` / `void` | `supersedes_event_id`, campos novos | Auditoria; não é tipo esportivo |

Nota sobre passes: em scout manual profissional, passes são registrados por analista dedicado ou depois, no vídeo. O MVP oferece três níveis por partida, escolhidos antes do jogo: **essencial** (gols, finalizações, cartões, faltas, escanteios, impedimentos, substituições, defesas), **intermediário** (+ desarmes, interceptações, cruzamentos, recuperações, perdas) e **completo** (+ passes). A interface do operador mostra só os botões do nível escolhido, e as estatísticas indicam qual nível foi usado.

## Estatísticas e fórmulas

Notação: `count(tipo, filtro)` conta eventos **confirmados**, não substituídos, da equipe ou atleta. Disputa de pênaltis fica fora, salvo indicação.

### Coletivas

| Chave | Nome | Fórmula |
|---|---|---|
| `goals` | Gols | `count(goal, own_goal=false, equipe)` + `count(goal, own_goal=true, adversário)` |
| `shots` | Finalizações | `count(shot)` + `count(goal)` (gol conta como finalização no gol) |
| `shots_on_target` | Finalizações no gol | `count(shot, outcome=no_gol_defendido)` + `count(goal, own_goal=false)` |
| `shot_accuracy` | Precisão de finalização | `shots_on_target / shots` |
| `conversion` | Aproveitamento | `goals_sem_contra / shots` |
| `passes`, `passes_ok` | Passes, passes certos | `count(pass)`, `count(pass, certo)` (só nível completo) |
| `pass_accuracy` | Acerto de passe | `passes_ok / passes` |
| `crosses`, `crosses_ok` | Cruzamentos | análogo |
| `corners` | Escanteios | `count(corner)` |
| `fouls_committed` | Faltas cometidas | `count(foul, committed_by=equipe)` |
| `offsides` | Impedimentos | `count(offside)` |
| `yellow`, `red` | Cartões | `count(yellow_card)`, `count(red_card)` incluindo derivados |
| `tackles_won` | Desarmes certos | `count(tackle, ganho)` |
| `interceptions` | Interceptações | `count(interception)` |
| `recoveries_by_third` | Recuperações por terço | `count(recovery)` agrupado por `zone` |
| `saves` | Defesas | `count(save)` |
| `possession_est` | Posse estimada | Ver abaixo |

**Posse.** Sem vídeo não há como medir posse por tempo real com honestidade. Dois modos, sempre rotulados na tela:
- **Posse por toques (estimada):** se o operador registrar `possession_change`, a posse é a soma do tempo de jogo em que cada equipe esteve com a bola dividida pelo tempo total com bola, descontando paradas registradas. Rótulo: "posse estimada pelo operador".
- **Posse por ações (proxy):** `(passes + finalizações + cruzamentos) da equipe / mesmo total das duas equipes`. Rótulo: "proporção de ações, não é posse por tempo".
- Na Fase 4, com rastreamento da bola, a posse por tempo vira medida, com a confiança do pipeline exibida.

Toda razão com denominador zero exibe "n/d", nunca 0%.

### Individuais

| Chave | Fórmula |
|---|---|
| `minutes` | Soma dos intervalos em campo: entrada (início do período ou substituição) até saída (fim do período, substituição ou expulsão), em minutos de jogo, arredondamento para baixo |
| `goals`, `assists` | `count(goal, athlete)`, `count(goal, assist_athlete_id=athlete)` |
| `shots`, `shots_on_target` | Como na equipe, filtrado pelo atleta |
| `per90(stat)` | `stat / minutes * 90`, exibido só com `minutes >= 90` acumulados para evitar números distorcidos |
| `pass_accuracy` | `passes_ok / passes` do atleta |
| `tackles_won`, `interceptions`, `recoveries` | Contagens |
| `fouls_committed`, `fouls_suffered` | Contagens |
| `cards` | Amarelos e vermelhos |
| `saves`, `goals_conceded` | Para goleiros; `goals_conceded` = gols do adversário enquanto o atleta estava em campo como GOL |
| `games`, `starts` | Partidas com minutos > 0; partidas como titular |

### Regras derivadas

- Segundo amarelo do mesmo atleta na partida gera vermelho derivado.
- Atleta expulso ou substituído não pode receber eventos posteriores (alerta, não bloqueio: o operador pode ter errado o atleta).
- Substituição acima do limite da competição gera alerta.
- Evento com tempo de jogo fora de qualquer período gera alerta.

## Garantias testadas

1. Cada fórmula tem casos conhecidos em `packages/stats-engine/test/football/*.test.ts` (ex.: partida com gol contra, com segundo amarelo, com substituição no intervalo, com pênaltis na disputa).
2. **Determinismo:** a função `project(events, definition)` é pura. Um teste embaralha a ordem de chegada dos eventos e exige o mesmo resultado; outro recalcula do zero e compara com a projeção incremental.
3. Eventos `sugerido` e `descartado` nunca entram nas estatísticas oficiais; existe uma projeção separada "sugestões da IA" para comparação.

## Como outra modalidade se encaixa

| Modalidade | O que muda na definição |
|---|---|
| Futsal | Cronômetro parado, 2 períodos, substituições ilimitadas e volantes, faltas acumuladas por período (regra que gera tiro livre sem barreira a partir da 6ª), quadra 40x20 |
| Vôlei | Sem cronômetro de jogo, sets e pontos, rotação obrigatória, eventos de saque, recepção, ataque, bloqueio |
| Basquete | Cronômetro parado, 4 quartos, faltas individuais com limite e de equipe, pontos de 1, 2 e 3 |
| Handebol | Cronômetro corrido, exclusão de 2 minutos com contagem regressiva |
