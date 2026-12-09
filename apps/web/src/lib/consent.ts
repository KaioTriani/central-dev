import type { ConsentScope } from '@central/domain';

/** Rótulos e explicações das finalidades, em linguagem para o responsável. */
export const SCOPE_INFO: Record<ConsentScope, { label: string; text: string }> = {
  cadastro: {
    label: 'Cadastro e dados esportivos',
    text: 'Guardar o cadastro do atleta (nome, data de nascimento, posição) e os dados dele nos jogos e treinos, para uso da comissão técnica do clube.',
  },
  imagem_interna: {
    label: 'Imagem para uso interno',
    text: 'Usar fotos e vídeos em que o atleta aparece dentro do clube, só para a comissão técnica.',
  },
  imagem_publica: {
    label: 'Imagem em telas públicas',
    text: 'Mostrar a foto do atleta em telas públicas da plataforma, como o placar da transmissão dos jogos.',
  },
  video_analise: {
    label: 'Vídeo para análise de desempenho',
    text: 'Usar vídeos dos jogos em que o atleta aparece para a comissão técnica analisar o desempenho.',
  },
  ia_visao: {
    label: 'Análise automática de vídeo',
    text: 'Processar esses vídeos com ferramentas automáticas que reconhecem lances (inteligência artificial). Toda sugestão automática é revisada por uma pessoa antes de valer.',
  },
};
