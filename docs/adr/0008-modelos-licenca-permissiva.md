# 0008. Modelos de visão com licença permissiva

Status: proposta

## Contexto
A família YOLO da Ultralytics (v5, v8, 11 e posteriores) é distribuída sob AGPL-3.0; usá-la num SaaS fechado exige licença comercial paga. Vários datasets de futebol têm termos não comerciais.

## Decisão
Usar apenas componentes com licença permissiva (Apache 2.0, MIT, BSD): detecção com RT-DETR, RF-DETR, YOLOX ou D-FINE; rastreamento com ByteTrack ou OC-SORT; OCR com PaddleOCR; homografia com OpenCV; utilidades com `supervision`. Ajuste fino com jogos do próprio VF4 rotulados, com consentimento de `ia_visao`. Cada modelo, versão, licença e origem dos pesos registrados em `apps/vision-worker/MODELS.md`. CI com verificador de licenças (npm e pip) que falha em AGPL, GPL e licenças não comerciais.

## Alternativas
- Ultralytics com licença Enterprise: válido se a precisão justificar; o custo deve ser cotado e um novo ADR registra a decisão.
- APIs de visão de terceiros: dados de menores saindo para mais um fornecedor, custo por quadro alto.

## Consequências
- Algum esforço a mais de integração.
- Precisão comparada entre candidatos no conjunto rotulado antes da escolha final.
