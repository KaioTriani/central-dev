# 0003. Postgres com RLS hospedado no Brasil

Status: proposta

## Contexto
Isolamento entre clubes precisa ser garantido no banco, não só na interface. Os dados são de menores e o clube prefere que fiquem no Brasil.

## Decisão
PostgreSQL gerenciado pelo Supabase na região São Paulo (`sa-east-1`), com Row Level Security ligado e forçado em toda tabela com `tenant_id`. Autenticação do Supabase (JWT com `auth.uid()`) usada nas políticas. Migrações em SQL puro versionadas em `packages/db/migrations`. Chave de serviço só no servidor, em rotas auditadas.

## Alternativas
- Postgres comum (RDS, Neon) + Auth.js: mais peças para montar o mesmo resultado; RLS funciona, mas a integração com tokens fica por nossa conta.
- Schema por tenant ou banco por tenant: isolamento forte, mas migrações e relatórios cruzados (super-admin) ficam caros. Pode ser opção futura para um cliente grande.
- Isolamento só na aplicação: descartado pelo princípio 7.

## Consequências
- Teste automatizado de isolamento e teste que falha se alguma tabela ficar sem RLS.
- Dependência do Supabase mitigada por usar SQL padrão; dá para migrar para Postgres gerenciado comum.
- Plano Pro necessário em produção (backups, sem pausa por inatividade).
