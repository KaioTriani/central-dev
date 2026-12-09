# Permissões

Fonte única: `packages/permissions/matrix.ts`. A mesma matriz alimenta a interface (esconder botões), a API (`can(user, action, resource)`) e as políticas RLS (`app.has_role`). Um teste gera um caso por célula desta tabela e verifica API e banco.

## Perfis

| Código | Perfil | Resumo |
|---|---|---|
| `admin` | Administrador do clube | Tudo dentro do clube, inclusive membros e privacidade |
| `treinador` | Treinador | Decide escalação e lê tudo do esporte; não mexe em membros nem em dados de responsáveis |
| `auxiliar` | Auxiliar técnico | Como treinador, sem fechar partida e sem excluir |
| `analista` | Analista de desempenho | Dono dos eventos, vídeo, revisão de IA e relatórios |
| `preparador` | Preparador físico | Lê partidas e atletas; edita dados físicos (Fase 6) |
| `diretor` | Diretor | Lê tudo, exporta relatórios, vê auditoria; não edita jogo |
| `observador` | Observador | Só leitura de partidas e relatórios liberados, sem dados pessoais de atletas |
| `operador` | Operador de jogo | Registra eventos nas partidas para as quais foi designado |
| `super_admin` | ZionHub | Fora do clube; acesso de suporte só com motivo registrado e auditado |

## Matriz perfil x ação

Legenda: ✅ permitido · 👁 só leitura · ⚙ só nas partidas designadas · ❌ negado

| Ação | admin | treinador | auxiliar | analista | preparador | diretor | observador | operador |
|---|---|---|---|---|---|---|---|---|
| **Clube** | | | | | | | | |
| Editar nome, escudo, tema | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Convidar e remover membros, mudar perfil | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Ver logs de auditoria e acesso | ✅ | ❌ | ❌ | ❌ | ❌ | 👁 | ❌ | ❌ |
| **Cadastros** | | | | | | | | |
| Temporadas, categorias, competições | ✅ | ✅ | 👁 | 👁 | 👁 | 👁 | 👁 | ❌ |
| Adversários e locais | ✅ | ✅ | ✅ | ✅ | 👁 | 👁 | 👁 | 👁 |
| Calendário | ✅ | ✅ | ✅ | ✅ | ✅ | 👁 | 👁 | 👁 |
| Comissão técnica | ✅ | 👁 | 👁 | 👁 | 👁 | 👁 | ❌ | ❌ |
| **Atletas** | | | | | | | | |
| Ver atleta pelo nome público (respeita a privacidade) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 👁¹ | ⚙² |
| Ver perfil esportivo completo (nome, posição, números) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ⚙² |
| Ver data de nascimento e responsáveis | ✅ | 👁 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Criar e editar atleta | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Registrar e revogar consentimento | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Configurar privacidade pública do atleta | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Atender pedido de exclusão (anonimizar) | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Montar elenco da temporada e números | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Exportar dados de atletas | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| **Partida** | | | | | | | | |
| Criar e agendar partida | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Convocação | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Escalação e formação | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | 👁 |
| Designar operadores | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Controlar cronômetro e períodos | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ⚙ |
| Registrar evento ao vivo | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ⚙ |
| Desfazer o próprio evento (até 2 min) | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ⚙ |
| Corrigir ou descartar evento de outro | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Encerrar partida | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Reabrir partida encerrada | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Ver painel ao vivo e estatísticas | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Gerar e revogar link de overlay | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Tornar partida pública | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Vídeo e IA (Fases 3 e 4)** | | | | | | | | |
| Enviar vídeo e configurar ingestão | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Assistir vídeo | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 👁¹ | ❌ |
| Revisar lances, desenhar, criar clipe | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Rodar IA de visão (consome horas de GPU) | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Revisar sugestões da IA | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Rotular jogos para medir precisão | ✅ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Relatórios (Fase 5)** | | | | | | | | |
| Gerar relatório | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| Exportar PDF | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | 👁¹ | ❌ |
| **Dados físicos (Fase 6)** | | | | | | | | |
| Editar carga, GPS, wearables | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ |

¹ Observador vê atletas só pelo nome de exibição público (respeita `privacy_public_name`), sem foto se `privacy_public_photo = false`, e só relatórios marcados como compartilháveis.
² Operador vê nome de exibição, número e posição dos convocados da partida designada, nada além.

## Regras transversais

- Um usuário pode ter perfis diferentes em clubes diferentes. O perfil vale por tenant.
- Toda ação de escrita grava `author_user_id`; toda leitura de perfil de atleta grava `access_logs`.
- Super-admin não aparece na matriz: entra no clube por "acesso de suporte", que pede motivo, expira em 60 minutos e fica no log visível ao admin do clube.
- Overlay e páginas públicas não usam perfil: usam token por partida, revogável, e as visões públicas do banco.

## Testes

- `packages/permissions/test/matrix.test.ts`: um caso por célula (perfil x ação) na função `can()`.
- `packages/db/test/rls-roles.test.ts`: para cada ação de escrita, tenta executar no banco com um usuário de cada perfil e compara com a matriz.
- Playwright: operador não designado não vê o botão "Registrar" e recebe erro se chamar a API.
