# 0006. SportDefinition por configuração

Status: proposta

## Contexto
O produto começa no futebol, mas deve receber futsal, vôlei, basquete e handebol sem reescrever o núcleo.

## Decisão
Cada modalidade é um objeto TypeScript versionado em `packages/sports/<id>` descrevendo cronômetro, períodos, elenco, posições, formações, geometria, tipos de evento (com esquema Zod do payload), estatísticas (funções puras) e regras derivadas. Componentes visuais por modalidade (campo, quadra) ficam em `packages/ui/surfaces`. O banco guarda o `sport_id` e a `sport_definition_version` de cada partida. Competições podem sobrescrever parâmetros (duração, substituições).

## Alternativas
- Definição em JSON no banco, editável pelo super-admin: flexível, mas fórmulas viram uma linguagem própria difícil de testar.
- Código específico por esporte espalhado: o caminho que o princípio quer evitar.

## Consequências
- Adicionar esporte = definição + componentes visuais + testes das fórmulas.
- Regras muito diferentes (rotação no vôlei) entram como `RuleHook`, ainda puras e testáveis.
