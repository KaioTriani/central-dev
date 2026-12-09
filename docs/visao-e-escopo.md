# Visão e escopo

> Nome do produto ainda em aberto (ver `perguntas.md`). Nestes documentos usamos o codinome **Central**.

## O produto em uma frase

A Central é um SaaS de inteligência esportiva que transforma o que acontece no jogo (registrado por um operador e, mais tarde, sugerido pela IA a partir do vídeo) em dados confiáveis, e esses dados em decisões para a comissão técnica.

## O que ela junta numa só plataforma

- Registro de partidas ao vivo pelo celular, com placar, cronômetro e eventos em dois toques.
- Painel ao vivo e overlay para as transmissões do próprio clube.
- Estatísticas coletivas e individuais derivadas dos eventos confirmados.
- Gestão de elenco por temporada e convocação, com proteção de dados de menores.
- Vídeo: upload de jogos, ingestão do sinal ao vivo do clube, revisão de lances e clipes.
- IA de visão que sugere eventos com nível de confiança, sempre revisados por um humano.
- Análise tática, relatórios pós-jogo e pré-jogo e histórico da temporada.

Começa pelo futebol de campo. A arquitetura trata cada modalidade como uma configuração (`SportDefinition`), para receber futsal, vôlei, basquete e handebol sem reescrever o núcleo.

## Para quem

| Público | Onde usa | O que precisa |
|---|---|---|
| Operador de jogo | Celular, à beira do campo, internet instável | Registrar tudo rápido, com uma mão, sob sol, sem perder dado |
| Treinador e auxiliares | Celular/tablet no jogo, computador na semana | Números ao vivo, escalação, substituições, preparação do próximo jogo |
| Analista de desempenho | Computador | Vídeo sincronizado, revisão de lances, mapas, relatórios, correção de eventos |
| Preparador físico | Computador e tablet | Minutos jogados agora; carga e GPS no futuro |
| Diretoria | Computador e celular | Visão geral da temporada, resultados, situação do elenco |
| Observador | Computador | Leitura de relatórios e jogos, sem editar |
| Comunicação do clube | OBS e redes | Overlay e números públicos respeitando a privacidade dos atletas |
| ZionHub (super-admin) | Computador | Gestão de clubes, planos, modalidades e suporte |

## Cliente piloto: VF4 Futebol Clube

- João Pessoa (PB), apelido "Pantera", disputa o Campeonato Paraibano Sub-15 (campeão em 2022 e 2023).
- **Os atletas são menores de idade.** LGPD art. 14 é regra de produto, não detalhe (ver `adr/0012-lgpd-menores.md`).
- **Não há elenco fixo.** O elenco é um cadastro vivo por temporada, categoria e convocação.
- O clube transmite jogos no YouTube. A análise ao vivo usa o mesmo sinal do OBS enviado também para a Central, nunca o vídeo baixado do YouTube.
- O tenant VF4 nasce vazio. Todo dado de demonstração vive no tenant **Clube Demo**, rotulado como demonstração.

## Princípios que guiam o escopo

1. Nada inventado.
2. IA sugere, operador confirma. Estatística oficial só conta evento confirmado.
3. Precisão medida e exibida, nunca presumida.
4. Só fontes de vídeo legítimas.
5. Revisão de lances é análise, não VAR oficial.
6. Proteção de dados de menores desde o primeiro cadastro.
7. Isolamento entre clubes garantido no banco.
8. Licenças comerciais verificadas antes de usar qualquer modelo ou biblioteca.

## MVP: Fases 1 e 2

O MVP termina quando **o VF4 consegue registrar um jogo real inteiro só com o operador** e a comissão vê o painel atualizando ao vivo.

### Entra no MVP

**Fase 1, fundação**
- Multi-tenant com RLS no Postgres e teste automatizado de isolamento.
- Autenticação (e-mail com link mágico e senha), convite de membros.
- Perfis e permissões conforme `permissoes.md`, com testes.
- Tema por clube (escudo, nome, cores, fontes). Tema VF4 com a identidade atual do site.
- Cadastros: modalidades, categorias, temporadas, competições, adversários, calendário, comissão técnica.
- Atletas com responsável legal, consentimento registrado, opções de privacidade e exclusão a pedido.
- Logs de acesso a dados de atletas.
- Painel super-admin básico (clubes e usuários).
- Tenant Clube Demo com seed sintético.
- PWA instalável e responsiva.

**Fase 2, partida manual completa**
- Criar partida, convocação, escalação titular e reservas no campo virtual (arrastar), formação, capitão.
- Operador ao vivo no celular: placar, cronômetro por período, eventos em dois toques, desfazer, correção posterior, fila offline e sincronização.
- Substituições refletidas em minutos jogados.
- Motor de estatísticas derivado dos eventos (recalculável e testado).
- Linha do tempo da partida.
- Painel ao vivo em tempo real (desktop e celular).
- Overlay público para OBS (browser source), respeitando a privacidade.
- Dashboard inicial do clube: próximos jogos, últimos resultados, números acumulados.
- Jogos já disputados (lançamento retroativo): partidas anteriores à plataforma lançadas depois, com o que o clube tiver registrado. O mínimo é data, adversário, competição e placar. Opcionalmente entram quem jogou, minutos, gols, assistências e cartões. Cada jogo mostra o nível de detalhe disponível, e o que não foi registrado aparece como "n/d", nunca como zero.
- Detecção de jogo ao vivo no canal do clube: a Central recebe o aviso do YouTube (WebSub) quando o canal publica ou inicia uma transmissão e confere o feed público a cada poucos minutos como garantia. A confirmação usa a YouTube Data API oficial (videos.list, 1 unidade de cota). Se o horário bater com uma partida agendada, a transmissão é ligada a ela, o início mostra "Ao vivo agora" com o player oficial incorporado, o operador e a comissão recebem aviso com atalho para o registro ao vivo, e ao fim da live o link do vídeo fica salvo na partida. Nenhum vídeo é baixado (ADR 0007).
- Lista de partidas com filtros (temporada, competição, adversário) e página de cada jogo, ao vivo ou retroativo, com súmula, escalação e estatísticas.
- Exportação simples da súmula/estatísticas em PDF.

### Fica para depois

| Fase | Conteúdo |
|---|---|
| 3 | Upload de jogos, ingestão RTMP/SRT, player sincronizado com eventos, revisão de lances com desenho, clipes |
| 4 | IA de visão em jogos gravados, fila de revisão, conjunto rotulado do VF4, métricas de precisão; depois quase tempo real |
| 5 | Mapas de calor e de passes, análise tática, insights em linguagem natural, relatórios automáticos pós e pré-jogo, histórico |
| 6 | Futsal, vôlei, basquete; app nativo Expo; planos e cobrança; preparação física, GPS, scouting |

### Explicitamente fora

- Qualquer alteração no site oficial do VF4 (repositório separado). No máximo um link ou widget futuro.
- Apresentar a Central como arbitragem oficial ou validar decisões de jogo.
- Scraping ou download de vídeo de terceiros contra os termos das plataformas.
- Mapas de calor e posse "por tempo de bola" no MVP: sem vídeo, posse é estimada por eventos e rotulada assim (ver `sport-definition-futebol.md`).

## Como medimos sucesso

| Fase | Indicador |
|---|---|
| 1 | Zero vazamento entre tenants nos testes; VF4 cadastra temporada, categoria e atletas com consentimento |
| 2 | Um jogo oficial do VF4 registrado do apito inicial ao final sem perda de evento, mesmo com queda de internet |
| 2 | Tempo mediano para registrar um evento abaixo de 3 segundos (medido em telemetria do operador) |
| 4 | Precisão por tipo de evento medida contra rótulos manuais, com meta combinada com o clube |
