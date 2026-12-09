# 0011. Operador offline-first com IndexedDB e IDs idempotentes

Status: proposta

## Contexto
A internet à beira do campo é instável. Perder um gol registrado é inaceitável.

## Decisão
Cada evento nasce no aparelho com ID UUIDv7, `device_id`, `device_seq` e tempo de jogo calculado localmente a partir dos marcos do cronômetro. Ele é gravado primeiro em IndexedDB (via Dexie) e mostrado na hora como pendente. Um sincronizador envia lotes à API, que faz `INSERT ... ON CONFLICT (id) DO NOTHING`, tornando reenvios inofensivos. Desfazer gera um evento `void`. O aparelho guarda uma cópia da escalação e dos convocados para funcionar sem rede desde o início do jogo. `navigator.storage.persist()` é solicitado na instalação.

## Alternativas
- Só online com retentativa: perde dados se a aba fechar.
- Sincronização via CRDT: desnecessária porque eventos são append-only e ninguém edita o evento do outro.

## Consequências
- Indicador permanente de pendências e última sincronização.
- Teste ponta a ponta em modo offline e com reenvio duplicado.
- Relógio do aparelho corrigido pela diferença medida em relação ao servidor.
