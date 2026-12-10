# Plano da Fase 1: fundação

Objetivo: o VF4 entra na Central com seu tema, cadastra temporada, categoria, competições, adversários, comissão e atletas com consentimento, e cada clube só vê os próprios dados, com isso provado por teste. O Clube Demo existe com dados sintéticos rotulados.

Pré-requisitos (de `perguntas.md`): nome do produto (1), escudo (2), orçamento e hospedagem (5, 6), modelo de consentimento (23, 24) e lista de usuários (29). Sem eles, as tarefas 1 a 9 andam e as que dependem ficam marcadas.

Cada tarefa vira um ou mais commits pequenos. "Pronto" significa: critério atendido, lint e typecheck verdes, testes da tarefa passando no CI.

## Bloco A: base do repositório

| # | Tarefa | Critério de pronto |
|---|---|---|
| 1 | Criar monorepo pnpm + Turborepo com `apps/web`, `packages/config`, `domain`, `permissions`, `db`, `ui`, `api` | `pnpm install && pnpm build` funciona do zero; TypeScript estrito ativo em todos os pacotes |
| 2 | Lint, formatação e typecheck compartilhados; hooks de pré-commit | `pnpm lint` e `pnpm typecheck` passam; um erro de tipo proposital quebra o comando |
| 3 | CI (GitHub Actions): instalar, lint, typecheck, testes unitários, testes de banco com Supabase local em Docker | Pipeline verde num PR de exemplo; falha se qualquer etapa falhar |
| 4 | Verificador de licenças de dependências no CI | Falha ao adicionar um pacote AGPL de teste; relatório gerado como artefato |
| 5 | `README.md` com como rodar local, variáveis de ambiente (`.env.example` sem valores) e esqueleto de deploy | Alguém sem contexto sobe o projeto seguindo só o README |

## Bloco B: banco, tenants e isolamento

| # | Tarefa | Critério de pronto |
|---|---|---|
| 6 | Supabase local + migração inicial: `tenants`, `users`, `memberships`, `platform_admins`, `plans`, `subscriptions`, `sports`, `tenant_sports`, `audit_log` | `supabase db reset` aplica tudo sem erro |
| 7 | Funções `app.is_member` e `app.has_role`, RLS forçado nas tabelas de tenant | Políticas criadas; consultas sem login retornam zero linhas |
| 8 | **Teste de isolamento entre tenants** (CRUD cruzado em todas as tabelas) + teste que falha se tabela com `tenant_id` estiver sem RLS forçado | Teste verde; criar uma tabela nova sem RLS faz o teste falhar |
| 9 | Gatilhos de integridade cruzada (FK de outro tenant é rejeitada) | Teste que tenta ligar um registro a uma entidade de outro tenant recebe erro |

## Bloco C: autenticação, perfis e permissões

| # | Tarefa | Critério de pronto |
|---|---|---|
| 10 | Login por link mágico e senha, sessão no Next (SSR) | Usuário entra, sai e volta; rotas do clube exigem login |
| 11 | Seleção de clube quando o usuário pertence a mais de um; rota `/{slug}/...` | Trocar de clube muda dados e tema sem vazar nada do anterior |
| 12 | `packages/permissions`: matriz de `permissoes.md` e `can()` | Teste com um caso por célula da matriz, todos verdes |
| 13 | Políticas RLS por perfil para as ações de escrita da Fase 1 | `rls-roles.test.ts` compara banco e matriz para cada perfil |
| 14 | Convite de membros por e-mail com perfil; aceitar, suspender, remover | Admin convida; convidado entra com o perfil certo; não admin não vê a tela |
| 15 | MFA opcional para todos e obrigatório para admin | Admin sem MFA é levado a configurar antes de acessar dados de atletas |

## Bloco D: tema e interface base

| # | Tarefa | Critério de pronto |
|---|---|---|
| 16 | Tokens de tema (cores, fontes, raio, densidade) lidos de `tenants.theme`; tema VF4: preto #000000, carbono #141414/#1d1d1d, branco #ffffff, cinza #a3a3a3, dourado #c8902f/#e0ad55, ao vivo #e5241b, Saira e Source Serif 4 | Trocar de tenant troca o tema sem recarregar; contraste AA verificado por teste automático (axe) nas telas principais |
| 17 | Layout da aplicação: navegação lateral no desktop, barra inferior no celular, foco visível | Navegável só por teclado; alvos de toque de 44 px ou mais no celular |
| 18 | PWA: manifesto com escudo do clube, service worker, tela offline | Instalável no Android e no iPhone; abre sem rede mostrando a tela offline |
| 19 | Biblioteca de componentes base (tabela densa, formulário, número grande, selo de status, banner de demonstração) | Página de catálogo interna mostra todos os componentes nos temas VF4 e Demo |

## Bloco E: cadastros do clube

| # | Tarefa | Critério de pronto |
|---|---|---|
| 20 | Configurações do clube: nome, escudo, cores (admin) | Admin troca o escudo e o tema atualiza; outros perfis não veem a tela |
| 21 | Modalidades habilitadas (futebol ativo) e `packages/sports/football` com períodos, posições e formações (sem eventos ainda) | Testes da definição verdes; categoria só aceita modalidade habilitada |
| 22 | Temporadas e categorias | CRUD com permissões; uma temporada marcada como atual |
| 23 | Competições com `rules_overrides` (duração dos tempos, substituições) | Valores vazios por padrão; formulário pede ao clube, sem valor presumido |
| 24 | Adversários e locais | CRUD com escudo opcional do adversário |
| 25 | Comissão técnica (com ou sem usuário vinculado) | Membro da comissão aparece ligado ao usuário quando houver |
| 26 | Calendário (jogos e treinos) com visão de mês e lista no celular | Evento criado aparece no dashboard em "próximos" |

## Bloco F: atletas e LGPD

| # | Tarefa | Critério de pronto |
|---|---|---|
| 27 | Migração de `athletes`, `guardians`, `guardian_links`, `consents`, `squads`, `squad_entries`, `access_logs`, `data_subject_requests` com RLS | Teste de isolamento cobre as novas tabelas automaticamente |
| 28 | Cadastro de atleta com coleta mínima e responsável legal | Formulário não pede CPF nem endereço; responsável obrigatório para menor de 18 |
| 29 | Consentimento por finalidade: registro manual (termo digitalizado) e fluxo por link para o responsável | Atleta sem `cadastro` ativo aparece como "pendente" e não pode entrar em convocação; revogar tem efeito imediato |
| 30 | Opções de privacidade pública e visão `public_athlete_view` | Teste: atleta com nome "oculto" nunca aparece pelo nome na visão pública |
| 31 | Elenco vivo: elencos por temporada e categoria, entrada e saída, número da camisa por elenco | Atleta sai de um elenco e o histórico continua; o mesmo atleta pode estar em dois elencos |
| 32 | Log de acesso ao perfil do atleta e tela de auditoria (admin, diretor leitura) | Abrir um perfil gera linha no log; observador não vê dados pessoais |
| 33 | Pedido de exclusão com anonimização | Atleta anonimizado vira "Atleta removido"; foto apagada; teste confirma que nenhuma coluna pessoal permanece |

## Bloco G: super-admin, demo e dashboard

| # | Tarefa | Critério de pronto |
|---|---|---|
| 34 | Painel super-admin: listar e criar clubes, ver usuários, acesso de suporte com motivo e expiração | Acesso de suporte aparece no log do clube; expira em 60 min |
| 35 | Criar tenant VF4 vazio por migração (só nome, tema e escudo) | Banco de produção tem o tenant VF4 sem atletas, partidas ou números |
| 36 | Seed do Clube Demo com atletas e calendário sintéticos e banner "DEMONSTRAÇÃO" | Script recusa rodar em tenant com `is_demo = false` (teste) |
| 37 | Dashboard inicial do clube: próximos jogos, situação do elenco (pendências de consentimento), atalhos; blocos de resultados preparados e vazios até a Fase 2 | VF4 vazio mostra estados vazios com orientação, sem números fictícios |

## Bloco H: entrega

| # | Tarefa | Critério de pronto |
|---|---|---|
| 38 | Playwright: login, troca de clube, cadastro de temporada, categoria e atleta com consentimento, isolamento visto pela interface | Suíte verde no CI |
| 39 | Deploy de staging e produção (após resposta da hospedagem) com Supabase `sa-east-1` | URL de staging com o Clube Demo; produção com VF4 vazio; segredos só em variáveis de ambiente |
| 40 | Demonstração ao Kaio e ao clube e coleta de ajustes | Lista de ajustes registrada; aprovação para iniciar a Fase 2 |

## Situação em 09/12/2026

Feito e testado (unitários, banco e Playwright): tarefas 1 a 38, com estas observações:
- 21: as posições do futebol ficaram em `packages/domain/src/football.ts`; o pacote `packages/sports/football` com eventos entra na Fase 2.
- 24: escudo do adversário ainda não tem campo de envio (aguarda upload de arquivos).
- 25: a comissão técnica ainda não se liga a uma conta de usuário.
- 29: a regra "pendente não entra em convocação" será aplicada quando a convocação existir (Fase 2).

Pendente:
- 39: deploy de staging e produção. Hospedagem decidida em 10/12/2026: Vercel (região São Paulo) e Supabase em São Paulo, com homologação e produção separadas. Código pronto; falta criar contas, projetos e chaves seguindo `docs/deploy.md`.
- 40: demonstração ao Kaio e ao clube.

## Estimativa

Com uma pessoa em tempo integral: 4 a 6 semanas. Os blocos A a C são o caminho crítico; D e E podem andar em paralelo depois da tarefa 13.
