# 0012. Proteção de dados de menores (LGPD art. 14)

Status: proposta (validar com advogado)

## Contexto
Os atletas do VF4 são sub-15. A LGPD exige que o tratamento de dados de crianças e adolescentes seja feito no seu melhor interesse e, para crianças, com consentimento específico e em destaque de pelo menos um dos pais ou responsável legal; há também imagem e voz em vídeo.

## Decisão
- Consentimento por finalidade (`cadastro`, `imagem_interna`, `imagem_publica`, `video_analise`, `ia_visao`), registrado com responsável, método, documento, data e versão do termo; revogável a qualquer momento, com efeito imediato no sistema.
- Coleta mínima: sem CPF, endereço, dados de saúde ou biometria no MVP. A IA não cria perfil biométrico nem reconhecimento facial; identifica pelo número da camisa.
- Privacidade pública por atleta: nome completo, apelido, iniciais ou oculto; foto sim ou não. Overlays e páginas públicas leem só visões que aplicam isso.
- Acesso por perfil (ver `permissoes.md`) e log de cada acesso a perfil de atleta.
- Exclusão a pedido por anonimização: o atleta vira "Atleta removido", estatísticas da equipe continuam corretas, fotos e vídeos ligados são removidos ou desvinculados conforme o pedido.
- Dados hospedados no Brasil; transferências internacionais (GPU, LLM) minimizadas e previstas em contrato.
- Atletas adversários sem cadastro nominal.

## Consequências
- Atleta sem consentimento de `cadastro` ativo não pode ser escalado.
- Termos de consentimento precisam ser redigidos pelo clube com apoio jurídico antes de cadastrar atletas reais.
- Fluxo de consentimento digital (link para o responsável) entra na Fase 1.
