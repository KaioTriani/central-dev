# 0004. Tempo real com Supabase Realtime atrás de interface própria

Status: proposta

## Contexto
Painel, overlay e outros aparelhos precisam ver eventos em menos de 1 segundo. A sugestão inicial era um servidor Node com WebSockets.

## Decisão
No MVP, Supabase Realtime com um canal por partida (`match:{id}`), usando broadcast disparado pela API após gravar o evento. O código de domínio só conhece a interface `LiveChannel` (`publish`, `subscribe`, `presence`) em `packages/live`. Clientes que recebem um evento com versão de projeção fora de sequência recarregam a projeção pela API.

## Alternativas
- Servidor WebSocket próprio (Socket.IO ou `ws`): controle total, mas exige processo sempre ligado, sticky sessions e escala horizontal com Redis. Fica como plano B atrás da mesma interface.
- Server-Sent Events direto do Next: simples, mas funções serverless não seguram conexões longas.

## Consequências
- Menos infraestrutura no MVP.
- Limites de conexões simultâneas do plano Supabase precisam ser acompanhados quando houver vários clubes e overlays.
- O overlay público usa token próprio e só recebe a carga já filtrada pela privacidade.
