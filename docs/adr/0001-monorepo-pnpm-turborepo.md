# 0001. Monorepo pnpm + Turborepo, TypeScript estrito

Status: proposta

## Contexto
Web, API, overlay, futuro app nativo e testes precisam das mesmas regras: SportDefinition, motor de estatísticas, matriz de permissões, tipos de evento. Duplicar essas regras entre projetos é a forma mais rápida de ter números diferentes em telas diferentes.

## Decisão
Monorepo com pnpm workspaces e Turborepo. Pacotes de domínio puros (`domain`, `sports`, `stats-engine`, `permissions`) sem dependência de framework. TypeScript com `strict`, `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes`. ESLint e Prettier compartilhados em `packages/config`. O worker de visão em Python fica em `apps/vision-worker` com seu próprio gerenciador (uv), fora do workspace pnpm, e conversa por fila e contrato JSON versionado.

## Alternativas
- Repositórios separados: mais atrito para mudar um tipo de evento em todos os lugares.
- Nx: mais recursos, mais configuração; Turborepo basta para o tamanho do projeto.

## Consequências
- Cache de build e testes por pacote no CI.
- O app Expo da Fase 6 importa os mesmos pacotes sem cópia.
- Exige disciplina para que pacotes de domínio não importem nada de Next ou do banco.
