# Arquitetura

## Resumo da stack

| Camada | Escolha | Por quê | ADR |
|---|---|---|---|
| Repositório | Monorepo pnpm + Turborepo, TypeScript estrito | Pacotes de domínio (esportes, estatísticas, permissões) compartilhados entre web, API e futuro app nativo | 0001 |
| Web | Next.js (App Router) como PWA, Tailwind com tokens de tema por tenant | Uma base para desktop e celular já na Fase 2, sem esperar lojas de aplicativo | 0002 |
| App nativo | Expo/React Native (Fase 6) reaproveitando `packages/domain` | Modo operador com mais robustez offline e câmera, quando o PWA não bastar | 0002 |
| API | Next.js Route Handlers + tRPC (tipos ponta a ponta), validação com Zod | Menos infraestrutura no MVP; os pacotes de domínio ficam fora do Next e podem migrar para um serviço separado | 0001 |
| Banco | PostgreSQL gerenciado em São Paulo (Supabase `sa-east-1`) com RLS | RLS nativo, auth, storage e realtime no mesmo lugar, dados no Brasil | 0003 |
| Tempo real | Supabase Realtime (canais por partida) atrás de uma interface própria | Evita manter servidor WebSocket no MVP; trocável por Socket.IO/WS próprio sem mexer no domínio | 0004 |
| Modelo de partida | Event sourcing leve: eventos são a verdade, placar e estatísticas são projeções | Correções e auditoria naturais; recalcular dá sempre o mesmo resultado | 0005 |
| Multiesporte | `SportDefinition` declarativa por modalidade | Novo esporte = nova definição + componentes visuais | 0006 |
| Offline | IndexedDB no cliente, IDs UUIDv7 gerados no aparelho, envio idempotente | Internet instável à beira do campo não pode perder evento | 0011 |
| Vídeo (Fase 3) | MediaMTX (RTMP/SRT → HLS), armazenamento S3 compatível, hls.js no player | Componentes com licença permissiva, ingestão do sinal próprio do clube | 0007 |
| Fila | Redis + BullMQ (Fase 3 em diante) | Jobs de transcodificação, recorte de clipes, envio para a IA | 0009 |
| Visão computacional (Fase 4) | Worker Python (FastAPI) em GPU sob demanda; detectores e trackers com licença permissiva | Hospedagem web comum não roda GPU; pagar por jogo processado | 0008, 0009 |
| IA de linguagem (Fase 5) | Claude via API, alimentado só com dados confirmados e com citação da origem | Relatórios legíveis sem números inventados | 0010 |
| Observabilidade | Sentry (erros), logs estruturados, auditoria em tabela própria | Rastrear perda de evento e acessos a dados de menores | 0012 |
| Testes | Vitest (unidade e integração com Postgres real), Playwright (ponta a ponta) | Motor de estatísticas, RLS e permissões testados de verdade | n/a |

### Onde contestei a sugestão inicial

- **WebSocket próprio em Node no MVP:** troquei por Supabase Realtime atrás de uma interface `LiveChannel`. Um servidor WS dedicado exige processo sempre ligado, sticky sessions e escala horizontal; o volume do MVP (poucas partidas simultâneas, dezenas de espectadores) não justifica isso agora. A interface permite trocar depois.
- **Hospedagem da web:** a Hostinger que serve o site do VF4 tem limitações (GLIBC antiga, build com webpack forçado). Para a Central recomendo Vercel com funções na região `gru1` (São Paulo) ou uma VPS com Docker no Brasil. Decisão final depende de orçamento (`perguntas.md`).

## Estrutura do monorepo

```
vf4-analise/
├─ apps/
│  ├─ web/                 Next.js: área do clube, operador, painel, overlay, super-admin
│  ├─ mobile/              (Fase 6) Expo
│  └─ vision-worker/       (Fase 4) Python FastAPI, fora do workspace pnpm
├─ packages/
│  ├─ domain/              tipos de entidade, regras puras, sem I/O
│  ├─ sports/              SportDefinition de cada modalidade (football, futsal...)
│  ├─ stats-engine/        projeções: placar, estatísticas, minutos jogados
│  ├─ permissions/         matriz perfil x ação e helpers `can()`
│  ├─ db/                  schema, migrações SQL, políticas RLS, seeds (só Clube Demo)
│  ├─ api/                 roteadores tRPC
│  ├─ live/                interface LiveChannel + adaptador Supabase
│  ├─ offline/             fila IndexedDB e sincronização
│  ├─ ui/                  componentes, tokens de tema, campo SVG
│  └─ config/              tsconfig, eslint, prettier compartilhados
├─ e2e/                    Playwright
├─ docs/                   esta documentação
└─ infra/                  docker-compose local, MediaMTX, scripts de deploy
```

## Visão geral

```mermaid
flowchart LR
  subgraph Clientes
    OP[Operador PWA\ncelular]
    AN[Analista / Comissão\ndesktop e tablet]
    OV[Overlay OBS\nbrowser source]
    SA[Super-admin]
  end

  subgraph Web[apps/web Next.js]
    UI[Páginas e componentes]
    API[tRPC + Route Handlers]
  end

  subgraph Dados[Supabase sa-east-1]
    PG[(Postgres + RLS)]
    RT[Realtime]
    AUTH[Auth]
    ST[(Storage S3)]
  end

  subgraph Video[Fase 3+]
    MTX[MediaMTX\nRTMP / SRT → HLS]
    Q[Redis + BullMQ]
    FF[Workers ffmpeg]
  end

  subgraph IA[Fase 4+]
    VW[vision-worker\nGPU sob demanda]
    LLM[Claude API\nrelatórios]
  end

  OBS[OBS do clube] -- RTMP/SRT --> MTX
  OBS -- RTMP --> YT[YouTube do clube]

  OP -- eventos idempotentes --> API
  AN --> UI
  SA --> UI
  UI --> API
  API --> PG
  API --> AUTH
  PG -- mudanças --> RT
  RT --> AN
  RT --> OV
  RT --> OP

  MTX --> ST
  API --> Q
  Q --> FF --> ST
  Q --> VW
  VW -- eventos sugeridos --> API
  API -- dados confirmados --> LLM
```

## Fluxo de dados ao vivo (Fase 2)

```mermaid
sequenceDiagram
  autonumber
  participant O as Operador (PWA)
  participant IDB as IndexedDB
  participant API as API tRPC
  participant DB as Postgres (RLS)
  participant RT as Realtime
  participant P as Painel / Overlay

  O->>IDB: toca "Finalização" + atleta 10
  Note over O,IDB: evento recebe id UUIDv7, seq do aparelho,<br/>tempo de jogo e relógio local
  IDB-->>O: aparece na hora na linha do tempo (pendente)
  loop enquanto houver fila
    IDB->>API: match.events.append([lote])
    API->>DB: INSERT ... ON CONFLICT (id) DO NOTHING
    DB-->>API: ok (idempotente)
    API->>DB: atualiza projeção match_state (placar, versão)
    API-->>IDB: confirma ids gravados
  end
  DB-->>RT: broadcast no canal match:{id}
  RT-->>P: novo evento + versão da projeção
  P->>P: aplica evento; se versão pular, recarrega projeção
```

Pontos de projeto:

- **Uma fonte de verdade:** a tabela `match_events` é append-only. Correção, desfazer e descarte são novos eventos (`correction`, `void`) que apontam para o original. A projeção aplica tudo em ordem.
- **Cronômetro:** o servidor guarda marcos (`period_start`, `pause`, `resume`, `period_end`) com hora do servidor; todos os clientes calculam o tempo a partir desses marcos, sem tique enviado pela rede.
- **Ordem:** a ordem canônica é (`game_clock`, `server_received_at`, `id`). Evento atrasado de um aparelho offline entra no lugar certo e a projeção é recalculada.
- **Vários operadores:** permitido (ex.: um por equipe). Cada aparelho tem `device_id` e sequência própria; não há conflito porque ninguém edita o evento de outro, só cria correções.
- **Overlay público:** lê uma visão pública (`public_match_view`) que já aplica a privacidade dos atletas; não tem token de usuário, só um token de overlay por partida, revogável.

## Pipeline de vídeo e IA (Fases 3 e 4)

```mermaid
flowchart TB
  subgraph Entrada
    A[a. Sinal ao vivo do OBS\nRTMP/SRT para MediaMTX]
    B[b. Upload de arquivo próprio\nupload resumível tus]
    C[c. Câmera IP / encoder\nRTSP ou SRT]
    D[d. Link de terceiros\nsó referência e embed]
  end

  A --> REC[Gravação em segmentos\n+ HLS ao vivo]
  C --> REC
  B --> TR[Transcodificação ffmpeg\nproxy 720p + keyframes]
  REC --> TR
  D --> EMB[Player incorporado oficial\neventos manuais sincronizados]

  TR --> STO[(Storage S3\noriginal + proxy + miniaturas)]
  STO --> PLY[Player hls.js\nsincronizado com eventos]
  STO --> JOB{Job de visão?}
  JOB -- sim --> GPU[vision-worker GPU]

  subgraph GPU_Pipeline[vision-worker]
    G1[Extrair quadros] --> G2[Detectar jogadores, bola, árbitros]
    G2 --> G3[Rastreamento multiobjeto]
    G3 --> G4[Times por cor da camisa]
    G4 --> G5[Homografia do campo\nse calibrado]
    G5 --> G6[OCR de número e placar\nquando legível]
    G6 --> G7[Classificador de eventos\ncom confiança]
  end
  GPU --> G1
  G7 --> SUG[match_events status=sugerido\norigem=ia, confiança]
  SUG --> REV[Fila de revisão do analista]
  REV -->|confirma / corrige / descarta| CONF[Eventos confirmados\nentram nas estatísticas]
```

Detalhes e números em `video-e-ia.md`.

## Ambientes e deploy

| Ambiente | Web | Banco | Observação |
|---|---|---|---|
| Local | `pnpm dev` | Supabase CLI (Docker) | Seeds do Clube Demo |
| Preview | Deploy por PR | Branch de banco do Supabase ou projeto de staging | Sem dados do VF4 |
| Produção | Vercel `gru1` ou VPS Brasil | Supabase `sa-east-1` | Backups diários, PITR no plano pago |

Segredos só em variáveis de ambiente (`.env.example` sem valores). CI: lint, typecheck, testes unitários, testes de RLS contra Postgres real, Playwright no fluxo principal.

## Requisitos não funcionais

| Item | Meta MVP |
|---|---|
| Latência evento → painel | Mediana abaixo de 1 s com internet normal |
| Perda de evento | Zero, inclusive com o operador offline por até 90 min |
| Disponibilidade em dia de jogo | Monitorada; plano de contingência é o próprio modo offline |
| Acessibilidade | Contraste AA, foco visível, gráficos com rótulos |
| Desempenho mobile | Tela do operador interativa em menos de 2 s em Android intermediário com 4G |
