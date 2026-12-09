# 0005. Event sourcing leve na partida

Status: proposta

## Contexto
O operador erra, desfaz e corrige; a IA sugere eventos que serão confirmados ou descartados; precisamos de auditoria completa e de estatísticas que sempre fechem.

## Decisão
`match_events` é append-only (sem política de UPDATE ou DELETE no banco). Correções e anulações são novos eventos que apontam para o original (`supersedes_event_id`). Placar (`match_state`), estatísticas (`match_stats`) e minutos (`player_minutes`) são projeções calculadas por uma função pura `project(events, sportDefinition)`. Projeções são atualizadas de forma incremental e podem ser reconstruídas do zero a qualquer momento.

Não adotamos um framework de event sourcing completo: não há event store separado, nem snapshots, nem barramento. Só a partida segue esse modelo; cadastros são CRUD comum com auditoria.

## Alternativas
- CRUD com UPDATE nos eventos: simples, mas perde histórico e torna a auditoria frágil.
- Event store dedicado (EventStoreDB): pesado demais para o volume.

## Consequências
- Teste de determinismo obrigatório: embaralhar e recalcular dá o mesmo resultado.
- Mudança de fórmula exige recálculo controlado; a versão da SportDefinition fica gravada na partida.
