# Riscos

Escala: probabilidade (P) e impacto (I) de 1 a 3. Este documento não é parecer jurídico; os itens jurídicos devem ser validados por advogado antes do uso com dados reais de atletas.

## Técnicos

| # | Risco | P | I | Mitigação |
|---|---|---|---|---|
| T1 | Internet instável à beira do campo perde eventos | 3 | 3 | Offline-first: fila em IndexedDB, IDs gerados no aparelho, envio idempotente, indicador claro de "N eventos pendentes", teste de modo avião no Playwright |
| T2 | Navegador do celular limpa o armazenamento do PWA ou suspende a aba | 2 | 3 | `navigator.storage.persist()`, sincronizar a cada evento quando houver rede, aviso para não fechar a aba, exportação de emergência da fila em arquivo; app nativo na Fase 6 |
| T3 | iOS Safari com limitações de PWA (sem sincronização em segundo plano) | 2 | 2 | Sincronização ativa em primeiro plano; testar em iPhone real antes do primeiro jogo |
| T4 | Projeções inconsistentes com eventos chegando fora de ordem | 2 | 3 | Função de projeção pura, testes de embaralhamento, recálculo completo ao detectar salto de versão |
| T5 | Esquecer RLS numa tabela nova e vazar dados entre clubes | 2 | 3 | Teste que varre o catálogo e falha se alguma tabela com `tenant_id` não tiver RLS forçado; revisão de migração no CI |
| T6 | Precisão da IA abaixo do útil com câmera única amadora | 3 | 2 | Fase 4 só com gravado, metas por tipo de evento, sugestões ocultas até atingir a meta, foco em eventos de bola parada primeiro |
| T7 | Homografia ruim (linhas apagadas, câmera muito móvel) | 3 | 2 | Calibração por jogo com erro exibido; sem calibração, nada de mapa de posição nem linha assistida |
| T8 | Custo de GPU acima do previsto | 2 | 2 | Serverless com teto mensal por tenant, medir `gpu_seconds` por job, amostragem adaptativa |
| T9 | Cronômetro divergente entre aparelhos | 2 | 2 | Marcos com hora do servidor e correção de deriva do relógio local |
| T10 | Dependência do Supabase | 1 | 2 | Usar SQL e Postgres padrão, interface própria para tempo real e storage; migração possível para Postgres gerenciado comum |
| T11 | Volume e custo de armazenamento de vídeo | 2 | 2 | Política de retenção, proxy 720p, storage sem taxa de saída (R2) |

## Jurídicos

| # | Risco | P | I | Mitigação |
|---|---|---|---|---|
| J1 | **Tratamento de dados de menores sem base adequada (LGPD art. 14)** | 2 | 3 | Consentimento específico e em destaque de pelo menos um dos pais ou responsável legal, por finalidade (cadastro, imagem interna, imagem pública, análise de vídeo, IA); registro de quem, quando, versão do termo; coleta mínima; revogação a qualquer momento; atleta sem consentimento de cadastro não é escalado no sistema. Ver ADR 0012 |
| J2 | Uso de imagem de atletas menores em overlays, relatórios e redes (direito de imagem, ECA) | 2 | 3 | Opções de privacidade por atleta (nome completo, apelido, iniciais, oculto; foto sim ou não), visões públicas que aplicam isso, consentimento separado para imagem pública |
| J3 | Papéis LGPD indefinidos (quem é controlador e operador) | 2 | 3 | Contrato entre ZionHub (operadora) e clube (controlador) com cláusulas de tratamento, suboperadores (Supabase, provedor de GPU, Anthropic) e incidentes; política de privacidade e termos de uso da Central |
| J4 | Transferência internacional de dados (GPU fora do Brasil, API de LLM) | 2 | 2 | Banco e vídeo no Brasil; para GPU serverless e LLM, enviar o mínimo, sem nome nem data de nascimento; cláusulas contratuais conforme regulamento da ANPD sobre transferência internacional; opção de processamento só no Brasil |
| J5 | Imagem de atletas de **outros clubes** (também menores) nos vídeos do VF4 | 3 | 2 | Atletas adversários não são cadastrados com nome; só "Adv 7"; IA não identifica nominalmente o adversário; vídeo restrito ao clube; avaliar com advogado e federação |
| J6 | Violação de termos do YouTube e outras plataformas | 1 | 3 | Nenhum download ou reprocessamento de vídeo de terceiros; link externo só no player oficial incorporado; validador explica os caminhos legítimos |
| J7 | Direitos de transmissão da competição (federação pode deter direitos sobre a imagem do jogo) | 2 | 2 | Confirmar com o clube e a federação se o clube pode gravar e analisar os próprios jogos; ver `perguntas.md` |
| J8 | Licença AGPL ou não comercial em modelo/biblioteca de IA | 2 | 3 | Lista de licenças no CI (license checker para npm e pip), ADR 0008, `MODELS.md` com origem de cada peso |
| J9 | Relatório da IA lido como "decisão oficial" ou análise de arbitragem | 2 | 2 | Avisos visíveis ("sugestão de análise, não é decisão de arbitragem"), linguagem cuidadosa, sem módulo de impedimento sem calibração |
| J10 | Incidente de segurança com dados de menores | 1 | 3 | MFA para admin, logs de acesso, backups, plano de resposta com comunicação à ANPD e aos titulares em prazo regulamentar |

## Produto

| # | Risco | P | I | Mitigação |
|---|---|---|---|---|
| P1 | Operador não consegue acompanhar o jogo e registrar tudo | 3 | 3 | Níveis de registro (essencial, intermediário, completo), dois toques, ensaio com vídeo de jogo antigo antes do primeiro jogo real, possibilidade de dois operadores |
| P2 | Ninguém no clube disponível para operar em dia de jogo | 2 | 3 | Definir responsável antes da Fase 2 (ver `perguntas.md`); treinamento curto; modo "completar depois pelo vídeo" |
| P3 | Desconfiança nos números se aparecer um erro visível | 2 | 3 | Origem, status e autor de cada evento; correção fácil; estatística oficial só com confirmados; precisão da IA sempre exibida |
| P4 | Escopo grande demais (16 módulos) atrasa o primeiro uso real | 3 | 2 | Fases fechadas, cada uma usável; MVP só Fases 1 e 2 |
| P5 | Elenco muda por convocação e o cadastro fica desatualizado | 3 | 1 | Elenco por temporada e convocação por partida; atleta inativo continua no histórico |
| P6 | Produto parece genérico e não convence outros clubes | 2 | 2 | Design próprio com tema por clube, foco em fluxo de campo real, mostrar o caso VF4 (com autorização) |
| P7 | Dependência de uma pessoa (analista) para revisar a IA | 2 | 2 | Fila de revisão priorizada por confiança e importância (gols primeiro) |
| P8 | Expectativa de "IA que faz tudo sozinha" | 3 | 2 | Comunicar desde já: a IA sugere e o operador confirma; números de precisão reais por tipo |
