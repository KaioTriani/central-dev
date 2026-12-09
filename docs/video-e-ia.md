# Vídeo e IA

> Todos os números de precisão e custo abaixo são **estimativas iniciais para planejamento**, baseadas no estado da arte publicado e em preços públicos de provedores em 2026. Eles serão substituídos por medições nos jogos do VF4 na Fase 4. Preços de nuvem mudam: confirmar antes de contratar.

## 1. Caminhos de ingestão

| Caminho | Como funciona | Ao vivo | Gravado | Fase |
|---|---|---|---|---|
| **a. Sinal próprio ao vivo** | No OBS do clube, uma segunda saída (plugin "Multiple RTMP outputs" ou um serviço de restream) envia o **mesmo sinal** para o MediaMTX da Central via RTMP ou SRT, com chave de ingestão por partida. O YouTube continua recebendo normalmente | Sim | Sim, a ingestão grava em segmentos | 3 |
| **b. Upload de arquivo próprio** | O clube envia o arquivo original (da câmera ou baixado pelo próprio dono no YouTube Studio, que permite baixar os vídeos do próprio canal). Upload resumível (protocolo tus), aceita arquivos grandes em 4G | Não | Sim | 3 |
| **c. Câmera direta** | Câmera IP ou encoder no estádio enviando RTSP/SRT para a Central | Sim | Sim | 3, se houver equipamento |
| **d. Link de terceiros** | O sistema reconhece a plataforma (YouTube, Instagram, Twitch, outra) e **não baixa nem processa** o vídeo. Explica o motivo e oferece a, b ou c. O link pode ser salvo como referência e tocado no **player oficial incorporado**; o operador registra eventos manualmente e a Central guarda o tempo do player (`getCurrentTime` da IFrame Player API do YouTube) em cada evento | Assistir sim, IA não | Assistir sim, IA não | 2 (sincronização manual) e 3 |

Mensagem do validador para o caminho d (texto proposto):

> "Este link é do YouTube. Podemos tocar o vídeo aqui e você registra os lances sincronizados, mas a análise automática por IA não usa vídeos baixados de plataformas, porque os termos delas não permitem. Para a IA analisar: envie o arquivo original (no YouTube Studio, menu do vídeo, Baixar) ou conecte o seu OBS à Central na próxima transmissão."

Observação: o caminho d com YouTube só funciona se o vídeo permitir incorporação. Vídeos de outros clubes servem para assistir e marcar manualmente, nunca para IA.

## 2. Infraestrutura de vídeo (Fase 3)

| Componente | Escolha | Licença |
|---|---|---|
| Servidor de ingestão | MediaMTX (RTMP, SRT, RTSP, WebRTC → HLS) | MIT |
| Transcodificação e recortes | ffmpeg em build LGPL (sem `--enable-gpl` e sem codificadores GPL como x264; usar codificador de hardware ou build própria verificada) | LGPL 2.1+ |
| Player | hls.js | Apache 2.0 |
| Upload | tus (tus-js-client e servidor tusd) | MIT |
| Armazenamento | S3 compatível (Supabase Storage no MVP; Cloudflare R2 ou Backblaze B2 se o volume crescer, por causa do custo de saída) | n/a |

Volume estimado: um jogo de 70 a 90 min em 1080p a 6 Mbps gera de 3 a 4 GB no original e cerca de 1,2 GB no proxy 720p. Política sugerida: original por 90 dias, proxy e clipes pela temporada inteira (confirmar com o clube).

## 3. Pipeline de visão (Fase 4)

1. **Decodificação e amostragem:** quadros a 10 a 25 fps conforme a tarefa (detecção de eventos rápidos pede mais).
2. **Detecção:** jogadores, goleiros, árbitros e bola.
3. **Rastreamento multiobjeto:** IDs estáveis por jogador ao longo dos quadros.
4. **Separação de equipes:** agrupamento por cor da camisa (embeddings de recorte + k-means), sem treino por clube.
5. **Homografia do campo:** detecção de pontos-chave das linhas do campo para mapear pixels em metros. Exige que as linhas estejam visíveis e que exista calibração aceitável. Erro de reprojeção é guardado e exibido.
6. **Identificação de jogador:** OCR do número da camisa quando legível, agregado ao longo do rastro (votação). Sem leitura confiável, o evento fica "jogador não identificado".
7. **OCR de placar/cronômetro** da arte da transmissão, quando existir, para alinhar tempo de vídeo e tempo de jogo.
8. **Classificador de eventos:** a partir dos rastros e da posição da bola, sugere eventos com confiança.
9. **Fila de revisão:** tudo entra como `status=sugerido`, `origin=ia`. O analista confirma, corrige ou descarta com um toque, vendo o clipe do momento.

### Modelos e licenças (decisão em `adr/0008-modelos-licenca-permissiva.md`)

| Função | Candidatos permissivos | Licença | Evitar ou licenciar |
|---|---|---|---|
| Detecção | RT-DETR (versão da Hugging Face Transformers ou PaddleDetection), RF-DETR (Roboflow), YOLOX (Megvii), D-FINE | Apache 2.0 | Ultralytics YOLOv5/v8/11 e posteriores: **AGPL-3.0**, exige licença comercial (Enterprise) para SaaS fechado |
| Rastreamento | ByteTrack, OC-SORT | MIT | Implementações embutidas no pacote `ultralytics` (herdam AGPL) |
| OCR | PaddleOCR (PP-OCR) | Apache 2.0 | |
| Pontos do campo / homografia | Modelo próprio de keypoints treinado sobre detector permissivo; OpenCV para a homografia | Apache 2.0 (OpenCV 4.5+) | Pesos treinados em datasets de pesquisa (ver abaixo) |
| Ferramentas | `supervision` (Roboflow) para anotação e utilidades | MIT | |

**Cuidado com dados de treino:** os pesos pré-treinados (COCO) dos modelos acima são de uso amplo, mas vários datasets de futebol (como SoccerNet e similares) têm termos de uso para pesquisa ou não comerciais. Antes de usar pesos ajustados nesses dados em produção, ler os termos; o caminho limpo é ajustar com **jogos do próprio VF4 rotulados**, com consentimento de `ia_visao` dos responsáveis. Registrar cada modelo, versão, licença e origem dos pesos em `apps/vision-worker/MODELS.md`.

## 4. Precisão esperada com câmera única de transmissão

Cenário: uma câmera de transmissão amadora, elevada na lateral, com zoom e panorâmica manuais, 720p a 1080p, campo de grama de base, jogadores sub-15. É o cenário mais difícil comum: câmera que se move (homografia por quadro), jogadores pequenos no plano aberto, closes que tiram o campo de vista, camisas de número pouco legível.

| Tarefa / evento | Estimativa inicial | Por quê | Uso recomendado |
|---|---|---|---|
| Detectar jogadores no plano aberto | Alta (por quadro, acima de 85 a 90%) | Problema maduro | Base do pipeline |
| Detectar a bola | Média a baixa (bola visível em 50 a 80% dos quadros, cai muito em bola alta, oclusão e baixa resolução) | Objeto pequeno e rápido | Interpolação por trajetória; não usar isolado |
| Separar equipes por cor | Alta quando os uniformes contrastam; cai com cores parecidas e com o goleiro | | Analista confirma as cores no início |
| Identificar o jogador pelo número | Baixa por quadro; moderada por rastro agregado (estimativa de 30 a 60% dos rastros identificados) | Número aparece pouco e pequeno; costas viradas para a câmera em parte do tempo | Mostrar "não identificado" e deixar o analista atribuir |
| Gol | Alta se houver placar na arte (OCR) ou replay; média sem isso | Mudança de placar é sinal forte | Sugerir com confiança, quase sempre confirmar |
| Finalização | Média | Bola rápida, mas trajetória em direção ao gol é característica | Boa candidata a sugestão |
| Escanteio, tiro de meta, lateral | Média a alta | Padrões de posição da bola e dos jogadores bem definidos | Boa candidata |
| Falta | Baixa a média | Depende do apito e da parada, não do contato visto | Sugerir "parada de jogo" e o analista classifica |
| Cartões | Baixa | Cartão pequeno no quadro, às vezes fora de cena | Manual |
| Passe certo/errado | Média para passes longos visíveis; baixa no total | Depende do rastreamento da bola e do jogador | Só depois de medir; marcar como estimado |
| Desarme, interceptação | Baixa | Contato curto e ambíguo | Manual na Fase 4 |
| Impedimento por linha | **Não oferecer** com câmera única móvel sem calibração | Exige homografia precisa no quadro exato do passe e posição de vários jogadores; erro de 1 m muda a decisão | Só com calibração validada e margem de erro na tela, como sugestão de análise |
| Mapa de calor | Média, com homografia | Erro de posição de alguns metros é aceitável para mapa | Fase 5, com aviso de precisão |
| Distância percorrida | Baixa com câmera móvel (jogador sai do quadro) | | Esperar GPS (Fase 6) |

Metas de Fase 4 são acertadas com o clube (ver `perguntas.md`). Proposta de partida: só mostrar sugestões de um tipo de evento quando a precisão medida desse tipo passar de 85% com recall acima de 60% em pelo menos 3 jogos rotulados.

**Como medir:** o analista rotula manualmente 3 a 5 jogos completos (tabela `ground_truth_labels`). Para cada tipo de evento, um evento da IA conta como acerto se o rótulo do mesmo tipo e equipe estiver a até ±3 s. Calcula precisão, recall e F1 por tipo e por versão do modelo; o painel mostra esses números ao lado de cada sugestão.

## 5. Ao vivo versus gravado

| Aspecto | Gravado (Fase 4) | Quase tempo real (depois da meta) |
|---|---|---|
| Latência | Minutos a horas após o jogo | 5 a 20 s atrás do sinal |
| Custo de GPU | Paga por jogo processado | GPU ligada durante todo o jogo |
| Modelos | Maiores e mais precisos, pode reprocessar | Menores, mais rápidos |
| Revisão | Analista revisa com calma | Operador confirma sugestões no celular em tempo real |
| Risco | Baixo | Rede do estádio, sinal caindo, GPU fria no início |

Conclusão: a Fase 4 começa **só com gravado**. Quase tempo real entra quando a precisão gravada atingir a meta e houver orçamento para GPU dedicada em dia de jogo.

## 6. Infraestrutura de GPU

A hospedagem web comum (incluindo a Hostinger do site) não roda GPU. Opções:

| Opção | Como | Custo estimado (2026, confirmar) | Prós | Contras |
|---|---|---|---|---|
| **GPU sob demanda serverless** (RunPod Serverless, Modal, Replicate) | Container do worker escala de zero; paga por segundo | GPU de 24 GB (classe L4/A10/RTX 4090) entre US$ 0,40 e US$ 1,20 por hora de uso | Zero custo parado; ideal para jogos gravados | Partida a frio de 30 s a alguns minutos; dados saem do Brasil |
| **Instância GPU por hora** (AWS `g6` em `sa-east-1`, GCP L4 em São Paulo) | Liga a máquina para o lote e desliga | L4 em região Brasil na faixa de US$ 1 a 2 por hora | Dados ficam no Brasil | Gestão de máquina; mais caro |
| **GPU própria** (PC com RTX 4070/4090 no clube ou na ZionHub) | Worker local puxa jobs da fila | Compra única de R$ 6 mil a R$ 18 mil + energia | Custo marginal baixo, dados locais | Manutenção, disponibilidade, banda de upload |

Estimativa de processamento por jogo gravado (90 min, 1080p, amostrando 10 a 15 fps com detector médio + rastreamento + OCR em GPU de 24 GB): entre 0,5 e 1,5 hora de GPU. **Custo por jogo estimado entre US$ 0,50 e US$ 3** em serverless, sem contar armazenamento. Para 30 jogos por temporada, algo entre US$ 15 e US$ 90 de GPU, mais o trabalho de revisão.

Quase tempo real: uma GPU dedicada durante 2 horas por jogo (aquecimento, jogo, folga), US$ 2 a US$ 5 por jogo.

Recomendação: começar com **serverless** para o gravado, com consentimento de `ia_visao` cobrindo processamento fora do Brasil, ou instância em `sa-east-1` se o clube exigir dados no país. Decisão em `adr/0009-worker-gpu-sob-demanda.md`.

## 7. IA de linguagem (Fase 5)

- Modelo: Claude via API da Anthropic. Proposta: **Claude Sonnet 5.5** (`claude-sonnet-5-5`) para relatórios do dia a dia e **Claude Opus 5.5** (`claude-opus-5-5`) para o relatório pré-jogo mais elaborado. Confirmar preços vigentes antes de definir o plano.
- Entrada: só dados estruturados confirmados (JSON das projeções), com um ID por fato. Nunca vídeo bruto nem dados pessoais desnecessários (data de nascimento, responsáveis).
- Saída estruturada: cada frase do relatório carrega a lista de IDs de fatos que a sustentam. Um validador rejeita o relatório se algum número citado não existir nos fatos de entrada.
- Na interface, cada afirmação tem um link "de onde veio isso" que abre o dado (ou o clipe).
- Custo estimado: um relatório pós-jogo usa da ordem de 20 a 60 mil tokens de entrada e 3 a 6 mil de saída; custo por relatório na casa de centavos de dólar. Detalhe em `adr/0010-claude-relatorios-com-citacao.md`.

## 8. Custos mensais estimados por fase (piloto VF4)

| Item | Fases 1 e 2 | Fase 3 | Fase 4 | Fase 5 |
|---|---|---|---|---|
| Supabase (Pro, sa-east-1) | US$ 25 | US$ 25 + armazenamento | idem | idem |
| Web (Vercel Pro ou VPS) | US$ 0 a 20 | idem | idem | idem |
| Armazenamento de vídeo (100 a 300 GB) | n/a | US$ 2 a 10 (R2/B2) | idem | idem |
| Servidor MediaMTX (VPS 2 a 4 vCPU) | n/a | US$ 10 a 30 | idem | idem |
| GPU | n/a | n/a | US$ 5 a 30 | idem |
| Claude API | n/a | n/a | n/a | US$ 5 a 30 |
| **Total aproximado** | **US$ 25 a 45** | **US$ 40 a 90** | **US$ 50 a 120** | **US$ 60 a 150** |

Sem contar horas de desenvolvimento e do analista que rotula e revisa.
