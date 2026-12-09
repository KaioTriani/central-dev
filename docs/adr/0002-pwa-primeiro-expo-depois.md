# 0002. Next.js PWA primeiro, Expo depois

Status: proposta

## Contexto
A comissão e o operador precisam do celular já na Fase 2. Publicar em lojas leva semanas e exige contas de desenvolvedor; o clube precisa usar logo.

## Decisão
Uma única aplicação Next.js (App Router) responsiva e instalável como PWA (manifesto, service worker, ícones com o escudo do clube). Rotas dedicadas ao operador com layout próprio para uso com uma mão. App nativo Expo/React Native na Fase 6, reaproveitando os pacotes de domínio, quando houver necessidade comprovada: sincronização em segundo plano, câmera, robustez no iOS.

## Alternativas
- Expo desde o início: melhor offline no iOS, mas dobra o esforço de interface no MVP.
- Flutter: não reaproveita os pacotes TypeScript.

## Consequências
- Limitações de PWA no iOS (armazenamento e segundo plano) tratadas em `riscos.md` (T2, T3).
- Testar em Android intermediário e iPhone reais antes do primeiro jogo.
