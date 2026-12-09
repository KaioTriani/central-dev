# Central (codinome)

Plataforma SaaS de inteligência esportiva da ZionHub. Cliente piloto: VF4 Futebol Clube.
Toda a arquitetura e as decisões estão em [`docs/`](docs/); comece por [`docs/visao-e-escopo.md`](docs/visao-e-escopo.md).

> Regras que valem para qualquer contribuição: nada de dado inventado no clube VF4 (dados sintéticos só no tenant "Clube Demo"), estatística oficial só conta evento confirmado, isolamento entre clubes garantido no banco, dados de menores tratados conforme o [ADR 0012](docs/adr/0012-lgpd-menores.md).

## Estrutura

```
apps/web               Next.js (PWA): área do clube, operador, painel, overlay, super-admin
packages/domain        tipos e regras puras (perfis, privacidade)
packages/permissions   matriz perfil x ação (docs/permissoes.md) e can()
packages/db            migrações SQL, políticas RLS, helpers de teste com PGlite
packages/config        tsconfig e ESLint compartilhados
docs/                  arquitetura, modelo de dados, ADRs, plano das fases
```

## Rodar localmente

Requisitos: Node 22 ou superior e pnpm (`npm i -g pnpm`).

```bash
pnpm install
pnpm test        # inclui migrações, RLS e isolamento entre clubes em Postgres (PGlite)
pnpm lint
pnpm typecheck
pnpm dev         # aplicação web em http://localhost:3100
```

Os testes de banco não precisam de Docker: rodam num Postgres real compilado para WebAssembly (PGlite), com um shim mínimo do Supabase (`packages/db/supabase-shim.sql`: papéis `anon`, `authenticated`, `service_role` e `auth.uid()`).

## Variáveis de ambiente

Copie `.env.example` para `apps/web/.env.local` e preencha. Segredos nunca entram no código nem no Git.

| Variável                        | Onde                 | Para quê                                         |
| ------------------------------- | -------------------- | ------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | navegador e servidor | URL do projeto Supabase (região São Paulo)       |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | navegador e servidor | chave pública; o acesso real é decidido pelo RLS |
| `SUPABASE_SERVICE_ROLE_KEY`     | só servidor          | operações de super-admin e jobs auditados        |
| `NEXT_PUBLIC_APP_URL`           | navegador e servidor | links de convite e de consentimento              |

## Banco de dados

- Migrações em `packages/db/migrations`, aplicadas em ordem de nome.
- `0002_role_grants.sql` é **gerada** a partir da matriz de permissões. Depois de mudar `packages/permissions/src/matrix.ts`, rode `pnpm --filter @central/db gen:grants`. Um teste falha se o arquivo estiver desatualizado.
- Toda tabela com `tenant_id` precisa de RLS ligado e forçado e de uma linha de exemplo em `seedTenant()` (`packages/db/src/testing.ts`). Os testes de isolamento varrem o catálogo e falham se alguma tabela nova ficar de fora.

## Licenças

`pnpm run licenses` falha se alguma dependência for AGPL, GPL, SSPL, não comercial ou de licença desconhecida ([ADR 0008](docs/adr/0008-modelos-licenca-permissiva.md)). O relatório completo fica em `licenses-report.txt`.

## Deploy

Ainda depende da escolha de hospedagem (ver `docs/perguntas.md`, itens 5 e 6). Proposta: web na Vercel (região `gru1`) ou VPS no Brasil, banco no Supabase `sa-east-1`. Passos detalhados entram aqui na tarefa 39 do plano da Fase 1.

## Testes de ponta a ponta

`pnpm --filter @central/web e2e` roda o Playwright contra o Supabase configurado em `apps/web/.env.local`. O teste cria os clubes `e2e-a` e `e2e-b` e contas `@e2e.central.invalid`, e apaga tudo no final. Use só com um projeto Supabase de teste, nunca com o de produção. Na primeira vez, instale o navegador com `pnpm --filter @central/web exec playwright install chromium`.

No GitHub, o job `e2e` só roda se os segredos `E2E_SUPABASE_URL`, `E2E_SUPABASE_ANON_KEY` e `E2E_SUPABASE_SERVICE_ROLE_KEY` existirem.

## Super-admin

`pnpm --filter @central/db member:add <email> --super-admin` (a pessoa precisa ter entrado uma vez). O painel fica em `/admin` e exige verificação em duas etapas.

