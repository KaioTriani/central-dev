# Modelo de dados

Convenções: Postgres, chaves `uuid` (UUIDv7, ordenáveis por tempo), `created_at`/`updated_at` em todas as tabelas, exclusão lógica (`deleted_at`) onde houver histórico esportivo. Toda tabela de dados de clube tem `tenant_id NOT NULL`.

## Mapa de entidades

```mermaid
erDiagram
  TENANT ||--o{ MEMBERSHIP : tem
  USER ||--o{ MEMBERSHIP : participa
  TENANT ||--o{ TENANT_SPORT : habilita
  SPORT ||--o{ TENANT_SPORT : ""
  TENANT ||--o{ SEASON : tem
  TENANT ||--o{ CATEGORY : tem
  TENANT ||--o{ COMPETITION : disputa
  TENANT ||--o{ OPPONENT : enfrenta
  TENANT ||--o{ STAFF_MEMBER : tem
  TENANT ||--o{ ATHLETE : cadastra
  ATHLETE ||--o{ GUARDIAN_LINK : tem
  GUARDIAN ||--o{ GUARDIAN_LINK : ""
  ATHLETE ||--o{ CONSENT : tem
  ATHLETE ||--o{ SQUAD_ENTRY : "inscrito em"
  SQUAD ||--o{ SQUAD_ENTRY : ""
  SEASON ||--o{ SQUAD : ""
  CATEGORY ||--o{ SQUAD : ""
  TENANT ||--o{ MATCH : joga
  SQUAD ||--o{ MATCH : ""
  COMPETITION ||--o{ MATCH : ""
  OPPONENT ||--o{ MATCH : ""
  MATCH ||--o{ MATCH_CALLUP : convoca
  MATCH ||--o{ LINEUP_SLOT : escala
  MATCH ||--o{ MATCH_EVENT : registra
  MATCH ||--|| MATCH_STATE : projeta
  MATCH ||--o{ MATCH_STAT : projeta
  MATCH ||--o{ VIDEO_ASSET : tem
  MATCH_EVENT ||--o{ MATCH_EVENT : "corrige/anula"
  TENANT ||--o{ AUDIT_LOG : registra
```

## Plataforma e acesso

| Tabela | Campos principais | Notas |
|---|---|---|
| `tenants` | id, slug, name, short_name, crest_url, theme (jsonb de tokens), plan_id, status, data_region, is_demo | `is_demo = true` só para o Clube Demo; banner "DEMONSTRAÇÃO" obrigatório na UI |
| `users` | id (= `auth.users.id`), name, email, phone, locale | Dados pessoais de adultos (comissão) |
| `memberships` | tenant_id, user_id, role, status (convidado, ativo, suspenso), invited_by | Um usuário pode estar em vários clubes com papéis diferentes |
| `platform_admins` | user_id | Super-admin da ZionHub; acesso cruzado sempre auditado |
| `plans` / `subscriptions` | limites (partidas simultâneas, armazenamento de vídeo, horas de GPU) | Cobrança fica para a Fase 6; tabelas nascem na Fase 1 com plano "piloto" |
| `sports` | id (`football`, `futsal`...), definition_version | A definição em si mora no código (`packages/sports`); o banco guarda a versão usada por partida |
| `tenant_sports` | tenant_id, sport_id | Modalidades habilitadas no clube |

## Cadastros do clube

| Tabela | Campos principais |
|---|---|
| `seasons` | tenant_id, name ("2027"), starts_on, ends_on, is_current |
| `categories` | tenant_id, sport_id, name ("Sub-15"), birth_year_min/max, gender |
| `competitions` | tenant_id, name, organizer, season_id, category_id, format, rules_overrides (jsonb: duração dos tempos, nº de substituições) |
| `opponents` | tenant_id, name, short_name, crest_url, city, notes |
| `venues` | tenant_id, name, city, pitch_dimensions (m), surface, calibration_id (Fase 4) |
| `staff_members` | tenant_id, user_id opcional, name, function, license_number opcional |
| `calendar_events` | tenant_id, type (jogo, treino, reunião), starts_at, match_id opcional |

## Atletas e menores (LGPD)

| Tabela | Campos principais | Notas |
|---|---|---|
| `athletes` | tenant_id, full_name, display_name (apelido), dominant_foot, primary_position, secondary_positions[], height_cm, characteristics (texto), photo_url, **privacy_public_name** (completo, apelido, iniciais, oculto), **privacy_public_photo** (bool), status (ativo, inativo, exclusão solicitada) | Sem CPF, endereço ou dados de saúde no MVP (coleta mínima) |
| `athlete_private` | id (= athlete_id), tenant_id, birth_date | Dados pessoais separados do perfil esportivo: o RLS é por linha, então a restrição por perfil (`athletes.personal.view`) é feita por tabela |
| `guardians` | tenant_id, full_name, email, phone | Responsável legal |
| `guardian_links` | athlete_id, guardian_id, relationship, is_legal_guardian | |
| `consents` | tenant_id, athlete_id, guardian_id, scope (cadastro, imagem_interna, imagem_publica, video_analise, ia_visao), granted (bool), method (assinatura digital, termo físico digitalizado), document_url, granted_at, revoked_at, version_of_terms | Uma linha por escopo e versão do termo. Sem consentimento de `cadastro`, o atleta não pode ser escalado |
| `squads` | tenant_id, season_id, category_id, competition_id opcional, name | **Elenco vivo**: o mesmo atleta pode estar em vários elencos e sair de um sem perder histórico |
| `squad_entries` | squad_id, athlete_id, shirt_number, joined_on, left_on, status | Número da camisa é por elenco, não do atleta |
| `data_subject_requests` | tenant_id, athlete_id, type (acesso, correção, exclusão), requested_by, status, resolved_at | Exclusão anonimiza: estatísticas da equipe continuam, o atleta vira "Atleta removido" |
| `access_logs` | tenant_id, user_id, athlete_id, action (view, export, update), at, ip_hash | Todo acesso a perfil de atleta é registrado |

## Partida

| Tabela | Campos principais | Notas |
|---|---|---|
| `matches` | tenant_id, sport_id, sport_definition_version, season_id, category_id, competition_id, squad_id, opponent_id, venue_id, home_or_away, kickoff_at, status (agendada, aquecimento, em_andamento, intervalo, encerrada, cancelada), entry_mode (ao_vivo, retroativo), detail_level (placar, participacao, eventos), final_score_home, final_score_away (preenchidos direto no retroativo; no ao vivo, derivados dos eventos), source_note (de onde veio o dado retroativo: súmula, planilha, anotação), youtube_video_id e broadcast_status (agendada, ao_vivo, encerrada; preenchidos pela detecção de transmissão), rules (jsonb: períodos e duração efetivos), overlay_token, public_visibility | |
| `match_callups` | match_id, athlete_id, status (convocado, presente, ausente) | |
| `lineup_slots` | match_id, team (nós, adversário), athlete_id opcional, opponent_player_label opcional, role (titular, reserva), position_code, pitch_x, pitch_y, is_captain, formation_code | Adversário pode ter só número ("Adv 7") |
| `broadcast_channels` | tenant_id, platform (youtube), channel_id, display_name, websub_lease_expires_at, last_checked_at, active | Canais monitorados pela detecção de jogo ao vivo |
| `broadcast_detections` | tenant_id, channel_id, video_id, status (upcoming, live, ended), scheduled_start_at, actual_start_at, actual_end_at, match_id (nulo até casar com uma partida), detected_at | Histórico do que foi detectado; casar com partida pode ser automático (horário) ou manual |
| `match_events` | **id (gerado no aparelho)**, tenant_id, match_id, type, team, athlete_id, secondary_athlete_id, period, game_clock_ms, video_time_ms, pitch_x, pitch_y, payload (jsonb por tipo), **origin** (ia, manual, importado), **confidence** (0..1, só IA), **status** (sugerido, confirmado, corrigido, descartado), author_user_id, device_id, device_seq, client_created_at, server_received_at, supersedes_event_id | Append-only. Nunca UPDATE de conteúdo esportivo |
| `match_event_reviews` | event_id, reviewer_id, from_status, to_status, diff (jsonb), at, reason | Histórico de alterações (auditoria do princípio 2) |
| `match_state` | match_id, version, score_us, score_them, current_period, clock_anchor (jsonb), last_event_id | Projeção; pode ser apagada e reconstruída |
| `match_stats` | match_id, scope (team ou athlete), subject_id, stat_key, value, computed_version | Projeção das fórmulas do `SportDefinition` |
| `player_minutes` | match_id, athlete_id, minutes_played, entered_at_ms, left_at_ms | Projeção a partir de escalação e substituições |

Como a correção funciona sem UPDATE: o operador edita o atleta de uma finalização. O sistema grava um novo evento `type=correction`, `supersedes_event_id = original`, com os campos novos, e uma linha em `match_event_reviews`. A projeção ignora eventos que foram substituídos e usa o mais recente da cadeia. O original continua visível no histórico.

## Vídeo e IA (tabelas criadas nas Fases 3 e 4)

| Tabela | Campos principais |
|---|---|
| `video_sources` | tenant_id, match_id, kind (rtmp, srt, upload, camera, referencia_externa), ingest_key (hash), external_url, platform, status |
| `video_assets` | tenant_id, match_id, source_id, storage_key, duration_ms, fps, resolution, offset_to_game_clock_ms, retention_until |
| `clips` | tenant_id, match_id, asset_id, start_ms, end_ms, annotations (jsonb de desenhos), created_by, export_key |
| `pitch_calibrations` | tenant_id, venue_id ou asset_id, homography (matriz), reprojection_error_px, error_margin_m, method |
| `vision_jobs` | tenant_id, asset_id, model_versions (jsonb), status, gpu_seconds, cost_estimate |
| `ground_truth_labels` | tenant_id, asset_id, event_type, video_time_ms, labeled_by | Conjunto rotulado do VF4 para medir precisão |
| `precision_reports` | tenant_id, model_version, event_type, precision, recall, n_samples, computed_at |

## Como o multi-tenant é garantido

1. **Coluna obrigatória:** toda tabela de clube tem `tenant_id NOT NULL` com chave estrangeira para `tenants`. Tabelas filhas (ex.: `match_events`) repetem o `tenant_id` para a política não depender de JOIN.
2. **RLS ligado e forçado** em todas essas tabelas (`ENABLE` + `FORCE ROW LEVEL SECURITY`).
3. **Função de pertença:**
   ```sql
   create function app.is_member(t uuid) returns boolean
   language sql stable security definer set search_path = '' as $$
     select exists (
       select 1 from public.memberships m
       where m.tenant_id = t and m.user_id = auth.uid() and m.status = 'ativo'
     );
   $$;
   ```
4. **Políticas por tabela e ação**, combinando tenant e papel:
   ```sql
   create policy events_select on match_events for select
     using (app.is_member(tenant_id));
   create policy events_insert on match_events for insert
     with check (app.has_role(tenant_id, array['admin','treinador','analista','operador']));
   -- sem policy de UPDATE/DELETE: append-only garantido pelo banco
   ```
5. **Integridade cruzada:** gatilhos verificam que `athlete_id`, `match_id` etc. de uma linha pertencem ao mesmo `tenant_id` (impede apontar para atleta de outro clube).
6. **Serviço com chave privilegiada** (`service_role`) só em jobs de servidor auditados (workers de vídeo, super-admin), nunca no navegador.
7. **Teste automatizado de isolamento** (`packages/db/test/rls.test.ts`): cria dois tenants e um usuário em cada; para cada tabela com `tenant_id`, tenta SELECT, INSERT, UPDATE e DELETE cruzados e exige zero linhas ou erro. Um teste extra lista todas as tabelas com `tenant_id` no catálogo e falha se alguma não tiver RLS forçado, para ninguém esquecer uma tabela nova.
8. **Visões públicas** (`public_match_view`, `public_lineup_view`) aplicam as regras de privacidade dos atletas e expõem só partidas com `public_visibility = true`.

## Dados do Clube Demo

Seeds em `packages/db/seed/demo/` geram atletas e partidas sintéticos com nomes claramente fictícios e o selo `is_demo`. O script de seed recusa rodar contra qualquer tenant com `is_demo = false`. O tenant VF4 é criado vazio por migração e preenchido pelo clube.
