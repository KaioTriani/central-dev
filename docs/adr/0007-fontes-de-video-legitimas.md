# 0007. Somente fontes de vídeo legítimas

Status: proposta

## Contexto
O clube transmite no YouTube e gostaria de "colar o link e a IA analisar". Os termos do YouTube proíbem baixar ou reprocessar vídeos sem permissão, e a API oficial não entrega os quadros do vídeo.

## Decisão
Caminhos aceitos para vídeo que será processado: (a) o mesmo sinal do OBS enviado também para a Central por RTMP ou SRT, (b) upload do arquivo original pelo dono, (c) câmera ou encoder conectado direto. Links de terceiros (d) são validados: a plataforma é identificada, o vídeo pode ser tocado no player oficial incorporado com eventos manuais sincronizados, e o sistema explica e oferece a, b ou c. Nenhum downloader (yt-dlp ou similar) entra no código.

## Alternativas
- Baixar do YouTube com ferramenta não oficial: viola os termos e expõe o clube e a ZionHub.

## Consequências
- Configurar o OBS do clube com saída dupla antes da Fase 3 (passo a passo no README).
- O validador do link é uma funcionalidade de produto, com texto claro, não um erro.
