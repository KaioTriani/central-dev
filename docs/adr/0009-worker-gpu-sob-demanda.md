# 0009. Worker de visão em GPU sob demanda

Status: proposta

## Contexto
Processar vídeo exige GPU, que a hospedagem web não oferece. O volume do piloto é de poucos jogos por mês.

## Decisão
`apps/vision-worker` em Python (FastAPI) empacotado em container. Jobs enviados por BullMQ (Redis) e consumidos por um despachante que chama GPU serverless (RunPod Serverless ou Modal) para jogos gravados. O worker lê o proxy do storage por URL assinada de curta duração, grava sugestões via API autenticada e reporta `gpu_seconds`. Teto mensal de GPU por tenant. Se o clube exigir processamento no Brasil, trocar o executor por instância GPU em `sa-east-1` ligada só durante o lote.

## Alternativas
- GPU dedicada 24 horas: caro e ociosa.
- GPU própria em PC local: barata por jogo, mas depende de manutenção; pode virar opção para quase tempo real.

## Consequências
- Partida a frio de segundos a minutos: aceitável para gravado.
- Quase tempo real exigirá GPU aquecida durante o jogo (novo ADR).
