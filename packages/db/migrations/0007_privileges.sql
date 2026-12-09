-- Endurecimento dos privilégios padrão do Supabase (que dão ALL em toda tabela nova para
-- anon e authenticated). O RLS já bloqueia as linhas; aqui negamos também o privilégio,
-- para que um erro numa política futura não vire vazamento.

-- Visitante sem login: nenhum acesso a tabelas, visões ou sequências.
-- (O overlay público da Fase 2 terá visões próprias, liberadas uma a uma.)
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

-- Tabelas que o usuário logado só lê (escrita é do servidor ou de gatilhos).
revoke insert, update, delete, truncate on
  public.plans, public.sports, public.subscriptions, public.audit_log, public.access_logs
  from authenticated;
revoke all on public.platform_admins from authenticated;
revoke truncate on all tables in schema public from authenticated;
revoke delete on public.consents, public.data_subject_requests from authenticated;

-- Funções do schema app: nada para PUBLIC/anon; authenticated precisa delas nas políticas.
revoke execute on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated;
alter default privileges in schema app revoke execute on functions from public;
alter default privileges in schema app grant execute on functions to authenticated;
