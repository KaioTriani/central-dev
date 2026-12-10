# Deploy: Vercel + Supabase em São Paulo

Plano da Fase 1, tarefa 39. Dois ambientes:

| Ambiente | Supabase | Vercel | Conteúdo |
|---|---|---|---|
| **Homologação** | projeto `central-homologacao` (São Paulo) | Preview, branch `homologacao` | Clube Demo e clubes de teste; roda o e2e |
| **Produção** | projeto `central-producao` (São Paulo) | Production, branch `main` | VF4 vazio. Nunca recebe dados sintéticos |

O projeto de teste atual (`pgjfedjtykywvpklngwf`, us-east-1) pode ser apagado depois que a homologação estiver no ar. Troque todas as chaves que passaram pelo chat.

Tudo o que envolve criar conta, projeto ou chave é feito por você nos painéis. O código já está pronto: região `gru1` (São Paulo) em `apps/web/vercel.json` e scripts de banco que aceitam o arquivo de cada ambiente.

## 1. Supabase (repita para os dois projetos)

1. Em supabase.com, **New project**. Nome `central-producao` (depois `central-homologacao`), região **South America (São Paulo)**, senha forte do banco (guarde no gerenciador de senhas).
2. **Project Settings > API Keys**: copie a *publishable key* e a *secret key*.
3. **Connect > Session pooler**: copie a connection string e troque `[YOUR-PASSWORD]` pela senha do banco. Se a senha tiver símbolos, use a versão codificada para URL.
4. **Authentication > URL Configuration**:
   - Site URL: o domínio do ambiente (ex.: `https://central.seudominio.com.br` em produção).
   - Redirect URLs: `https://<domínio>/auth/callback` e, em homologação, também `https://*-<seu-time>.vercel.app/auth/callback`.
5. **Authentication > Sign In / Providers > Email**: deixe "Allow new users to sign up" **ligado**. O app só deixa criar conta quem tem convite pendente (checado no servidor).
6. **Authentication > Emails > SMTP Settings**: configure um SMTP próprio (Resend, Brevo, Amazon SES). O e-mail padrão do Supabase manda só **2 e-mails por hora**, o que não serve para o clube entrar. Remetente sugerido: `nao-responda@<seu domínio>`.
7. **Authentication > Multi-Factor**: confirme que **TOTP** está habilitado (vem ligado). Admins são obrigados a usar.

## 2. Arquivos de ambiente no seu computador (fora do git)

Crie `apps/web/.env.homologacao` e `apps/web/.env.producao` a partir do `.env.example`:

```
CENTRAL_ENV=producao            # ou homologacao
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
DATABASE_URL=postgresql://postgres.<ref>:<senha>@aws-<n>-sa-east-1.pooler.supabase.com:5432/postgres
NEXT_PUBLIC_APP_URL=https://<domínio do ambiente>
```

O `.gitignore` já bloqueia `.env.*`. Confira com `git status` que eles não aparecem.

## 3. Banco: migrações, clubes e primeiro admin

Na raiz do repositório (PowerShell):

```powershell
$env:DB_ENV_FILE='apps/web/.env.homologacao'; pnpm --filter @central/db migrate; pnpm --filter @central/db seed:demo
```

```powershell
$env:DB_ENV_FILE='apps/web/.env.producao'; pnpm --filter @central/db migrate
```

Cada script mostra o banco e o ambiente antes de agir (`Banco: ... · ambiente: producao`). Confira antes de seguir. Em produção, o `seed:demo` é recusado.

As migrações criam o clube VF4 vazio. Depois, dê o acesso de admin (o convite vira acesso no primeiro login):

```powershell
$env:DB_ENV_FILE='apps/web/.env.producao'; pnpm --filter @central/db member:add kaiotriani777@gmail.com vf4 admin
```

Para virar super-admin, entre uma vez no app e rode `member:add <email> --super-admin` com o mesmo `DB_ENV_FILE`.

Ao terminar, feche o PowerShell ou rode `Remove-Item Env:DB_ENV_FILE`, para o próximo comando não ir para produção sem querer.

## 4. Vercel

1. Em vercel.com, **Add New > Project** e importe `KaioTriani/central-dev` do GitHub.
2. **Root Directory**: `apps/web`. Framework: Next.js (detectado). Deixe ligado "Include files outside the root directory" (o app usa os pacotes do monorepo).
3. **Environment Variables**:

   | Variável | Production | Preview |
   |---|---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | produção | homologação |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | produção | homologação |
   | `SUPABASE_SERVICE_ROLE_KEY` (marque *Sensitive*) | produção | homologação |
   | `NEXT_PUBLIC_APP_URL` | domínio de produção | deixe vazio (o app usa o domínio do branch) |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` | `1` |

   `ENABLE_EXPERIMENTAL_COREPACK=1` faz a Vercel usar o pnpm 12 fixado no `package.json`. **Não** cadastre `DATABASE_URL` na Vercel: o app não usa, só os scripts locais.
4. Deploy. A região já vem como São Paulo (`gru1`) pelo `vercel.json`.
5. **Settings > Domains**: adicione o domínio de produção (ex.: subdomínio da ZionHub) e, se quiser, um fixo para o branch `homologacao`.
6. Crie o branch de homologação e envie: `git switch -c homologacao` e `git push -u origin homologacao`. Cada push nele atualiza a homologação; cada push na `main` atualiza a produção.

## 5. Testes automáticos contra a homologação

No GitHub, **Settings > Secrets and variables > Actions**, crie `E2E_SUPABASE_URL`, `E2E_SUPABASE_ANON_KEY` e `E2E_SUPABASE_SERVICE_ROLE_KEY` com os dados da **homologação** (nunca da produção). O job `e2e` passa a rodar a cada push e apaga o que cria.

## 6. Conferência final

- [ ] Produção abre em `https://<domínio>/entrar` e o link por e-mail chega (SMTP próprio).
- [ ] Primeiro login como admin pede a verificação em duas etapas.
- [ ] `/vf4` mostra o clube vazio, sem nenhum número de exemplo.
- [ ] `/clube-demo` **não existe** em produção.
- [ ] Homologação tem o Clube Demo com a faixa "Demonstração".
- [ ] Projeto de teste antigo (us-east-1) apagado e chaves trocadas.
