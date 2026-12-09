# 0010. Claude para relatórios, com citação do dado de origem

Status: proposta

## Contexto
Relatórios em linguagem natural ajudam a comissão, mas um número inventado destrói a confiança no produto.

## Decisão
Usar Claude pela API da Anthropic (proposta: `claude-sonnet-5-5` no dia a dia, `claude-opus-5-5` no pré-jogo). A entrada é um pacote JSON de fatos confirmados, cada um com ID estável (ex.: `stat:match:123:team:shots_on_target`). A saída é estruturada (tool use / JSON) com frases e a lista de IDs que sustentam cada frase. Um validador no servidor confere que todo número citado existe nos fatos; se falhar, o relatório não é publicado. Dados pessoais desnecessários (nascimento, responsáveis) nunca entram no prompt; atletas aparecem pelo nome de exibição.

## Alternativas
- Templates sem LLM: seguros, mas pobres; ficam como fallback.
- Outros LLMs: possíveis, mas a decisão de produto é usar Claude.

## Consequências
- Cada afirmação na interface tem "de onde veio isso".
- Custo por relatório baixo; acompanhar tokens por tenant.
- Envio de dados à Anthropic entra no contrato e na política de privacidade como suboperador.
