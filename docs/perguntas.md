# Perguntas em aberto

Marcadas por quem responde: **[Kaio]** ZionHub, **[Clube]** VF4, **[Jurídico]** advogado. As marcadas com ⚠ bloqueiam a Fase 1.

## Produto e identidade

1. ⚠ **[Kaio]** Qual o nome do produto? (estava como `[PREENCHER]`; nos documentos usamos o codinome "Central")
2. ⚠ **[Clube]** Escudo do VF4 em alta resolução, de preferência SVG ou PNG transparente com 1024 px ou mais (estava como `[PREENCHER]`).
3. **[Kaio]** A Central é produto da ZionHub para vender a outros clubes desde já, ou exclusiva do VF4 no primeiro ano? Muda prioridade de planos e cobrança.
4. **[Kaio]** O tema do VF4 (preto, carbono, dourado, Saira e Source Serif 4) vale também como tema padrão da Central, ou a Central tem identidade própria (ZionHub)?

## Hospedagem e custos

5. ⚠ **[Kaio]** Orçamento mensal de infraestrutura nas Fases 1 e 2 (estimativa: US$ 25 a 45)?
6. ✅ Respondida em 10/12/2026: Vercel (região São Paulo) com Supabase em São Paulo. Pergunta original: Web na Vercel (região São Paulo) ou numa VPS própria? A Hostinger do site do VF4 não é recomendada para este sistema.
7. **[Kaio]** Domínio da Central (ex.: subdomínio da ZionHub ou domínio próprio)?
8. **[Kaio]** Orçamento de GPU para a Fase 4 (estimativa: US$ 5 a 30 por mês no piloto) e se aceita processamento fora do Brasil ou exige `sa-east-1`.
9. **[Kaio]** Existe um PC com placa de vídeo (RTX 3060 ou superior) disponível que poderia servir de worker local?

## Operação em dia de jogo

10. ⚠ **[Clube]** Quem vai operar ao vivo nos jogos? Uma pessoa ou duas (uma por equipe)? Fica no banco, na arquibancada ou na cabine da transmissão?
11. **[Clube]** Que celulares serão usados (Android ou iPhone, modelo aproximado)?
12. **[Clube]** Como é a internet nos campos onde o VF4 joga (4G de qual operadora, Wi-Fi da transmissão)?
13. **[Clube]** Qual nível de registro querem no primeiro jogo: essencial, intermediário ou completo (com passes)? Sugestão: essencial.
14. **[Clube]** Duração dos tempos e número de substituições no Paraibano Sub-15 e nas outras competições que disputam (para configurar, não vamos presumir).
15. **[Clube]** Quando é o próximo jogo oficial ou amistoso que poderia ser o primeiro teste da Fase 2?
15a. **[Clube]** Quais jogos anteriores querem lançar na Central (quais temporadas e competições)? Onde estão os dados: súmulas oficiais, planilha, anotações da comissão ou vídeos? Têm escalação e autores dos gols, ou só o placar?
15b. **[Clube + Kaio]** Para a detecção de jogo ao vivo: o canal a monitorar é o VF4 TV (@vf4futebolclube)? Quem cria a chave gratuita da YouTube Data API (pode ser a mesma do site do VF4)? Quem recebe o aviso de "jogo começou" e por qual canal (notificação do app, e-mail, WhatsApp)?

## Vídeo e transmissão

16. **[Clube]** Como é feita a transmissão hoje: OBS em notebook? Quem opera? Qual câmera, quantas, de onde filmam?
17. **[Clube]** O notebook do OBS aguenta enviar um segundo sinal (upload da internet do local)?
18. **[Clube]** Os arquivos originais dos jogos ficam guardados (cartão da câmera, HD) ou só no YouTube?
19. ⚠ para Fase 3 **[Clube]** A federação ou a organização da competição detém direitos de imagem/transmissão que limitem gravar e analisar os jogos?

## IA e precisão

20. **[Clube + Kaio]** Meta de precisão para liberar sugestões da IA (proposta: precisão acima de 85% e recall acima de 60% por tipo de evento, em 3 jogos rotulados)?
21. **[Clube]** O analista consegue rotular 3 a 5 jogos completos para formar o conjunto de medição? Quanto tempo por semana ele tem?
22. **[Clube]** Quais 3 eventos são mais valiosos para automatizar primeiro? (sugestão: gols, finalizações, escanteios)

## LGPD, consentimento e imagem

23. ⚠ **[Clube + Jurídico]** O clube já coleta termo de autorização dos responsáveis? Cobre uso de imagem e análise de vídeo? Precisamos do texto para adaptar as finalidades da Central.
24. ⚠ **[Clube]** Consentimento digital (link enviado ao responsável por WhatsApp ou e-mail) é aceitável, ou só termo em papel digitalizado?
25. **[Clube]** Padrão de privacidade pública para atletas: nome completo, apelido ou iniciais? Foto liberada por padrão ou não?
26. **[Jurídico]** Quem é o encarregado de dados (DPO) do clube e da ZionHub?
27. **[Jurídico]** Validar o contrato controlador (clube) x operador (ZionHub) e a lista de suboperadores (Supabase, Vercel, provedor de GPU, Anthropic).
28. **[Clube]** Por quanto tempo guardar vídeos originais e clipes?

## Pessoas e acesso

29. ⚠ **[Clube]** Lista inicial de usuários e perfis (nome, e-mail, função) para o tenant VF4.
30. **[Clube]** O diretor deve poder exportar dados de atletas? (a matriz permite; confirmar)
31. **[Clube]** Haverá categorias além do Sub-15 na Central (Sub-13, Sub-17)?
