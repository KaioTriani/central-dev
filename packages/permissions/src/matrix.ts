import type { Role } from '@central/domain';

/**
 * Matriz perfil x ação. Fonte única de docs/permissoes.md.
 * 'sim' = permitido, 'leitura' = só leitura (para ações de leitura equivale a sim),
 * 'designado' = só nas partidas para as quais o operador foi designado, 'nao' = negado.
 */
export type Grant = 'sim' | 'leitura' | 'designado' | 'nao';

type Row = readonly [Grant, Grant, Grant, Grant, Grant, Grant, Grant, Grant];
// Ordem das colunas: admin, treinador, auxiliar, analista, preparador, diretor, observador, operador
const S = 'sim',
  L = 'leitura',
  D = 'designado',
  N = 'nao';

const TABLE = {
  // Clube
  'club.settings.edit': [S, N, N, N, N, N, N, N],
  'club.members.manage': [S, N, N, N, N, N, N, N],
  'club.audit.view': [S, N, N, N, N, L, N, N],
  // Cadastros
  'catalog.seasons.view': [S, S, L, L, L, L, L, N],
  'catalog.seasons.edit': [S, S, N, N, N, N, N, N],
  'catalog.opponents.view': [S, S, S, S, L, L, L, L],
  'catalog.opponents.edit': [S, S, S, S, N, N, N, N],
  'catalog.calendar.view': [S, S, S, S, S, L, L, L],
  'catalog.calendar.edit': [S, S, S, S, S, N, N, N],
  'catalog.staff.view': [S, L, L, L, L, L, N, N],
  'catalog.staff.edit': [S, N, N, N, N, N, N, N],
  // Atletas
  'athletes.public.view': [S, S, S, S, S, S, L, D],
  'athletes.sport.view': [S, S, S, S, S, S, N, D],
  'athletes.personal.view': [S, L, N, N, N, N, N, N],
  'athletes.edit': [S, S, N, N, N, N, N, N],
  'athletes.consent.manage': [S, N, N, N, N, N, N, N],
  'athletes.privacy.manage': [S, N, N, N, N, N, N, N],
  'athletes.erasure.handle': [S, N, N, N, N, N, N, N],
  'athletes.squad.manage': [S, S, S, N, N, N, N, N],
  'athletes.export': [S, N, N, N, N, S, N, N],
  // Partida
  'match.create': [S, S, S, S, N, N, N, N],
  'match.callup.manage': [S, S, S, N, N, N, N, N],
  'match.lineup.edit': [S, S, S, N, N, N, N, N],
  'match.lineup.view': [S, S, S, S, S, S, L, L],
  'match.operators.assign': [S, S, N, S, N, N, N, N],
  'match.clock.control': [S, N, N, S, N, N, N, D],
  'match.events.record': [S, S, S, S, N, N, N, D],
  'match.events.undo_own': [S, S, S, S, N, N, N, D],
  'match.events.review_any': [S, N, N, S, N, N, N, N],
  'match.close': [S, S, N, S, N, N, N, N],
  'match.reopen': [S, N, N, S, N, N, N, N],
  'match.live.view': [S, S, S, S, S, S, S, S],
  'match.overlay.manage': [S, N, N, S, N, N, N, N],
  'match.publish': [S, N, N, N, N, N, N, N],
  // Vídeo e IA
  'video.ingest.manage': [S, N, N, S, N, N, N, N],
  'video.view': [S, S, S, S, S, S, L, N],
  'video.review.annotate': [S, S, S, S, N, N, N, N],
  'ai.vision.run': [S, N, N, S, N, N, N, N],
  'ai.suggestions.review': [S, N, N, S, N, N, N, N],
  'ai.ground_truth.label': [S, N, N, S, N, N, N, N],
  // Relatórios
  'reports.generate': [S, S, S, S, S, S, N, N],
  'reports.export_pdf': [S, S, S, S, S, S, L, N],
  // Dados físicos
  'physical.edit': [S, N, N, N, S, N, N, N],
} as const satisfies Record<string, Row>;

export type Action = keyof typeof TABLE;
export const ACTIONS = Object.keys(TABLE) as Action[];

const COLUMNS: readonly Role[] = [
  'admin',
  'treinador',
  'auxiliar',
  'analista',
  'preparador',
  'diretor',
  'observador',
  'operador',
];

export function grantFor(role: Role, action: Action): Grant {
  const row: Row = TABLE[action];
  const grant = row[COLUMNS.indexOf(role)];
  if (grant === undefined) throw new Error(`Perfil desconhecido: ${role}`);
  return grant;
}

/** Ações de leitura aceitam 'leitura'; ações de escrita não. */
export function isReadAction(action: Action): boolean {
  return action.endsWith('.view');
}
