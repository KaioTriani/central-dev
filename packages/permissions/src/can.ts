import type { Role } from '@central/domain';
import { grantFor, isReadAction, type Action } from './matrix';

export interface Context {
  /** Para ações de partida: o usuário foi designado operador desta partida? */
  assignedToMatch?: boolean;
}

/**
 * Decide se um perfil pode executar uma ação. A mesma regra é aplicada no banco (RLS);
 * a interface usa esta função só para esconder o que não pode ser feito.
 */
export function can(role: Role, action: Action, ctx: Context = {}): boolean {
  const grant = grantFor(role, action);
  switch (grant) {
    case 'sim':
      return true;
    case 'leitura':
      return isReadAction(action) || action === 'reports.export_pdf';
    case 'designado':
      return ctx.assignedToMatch === true;
    case 'nao':
      return false;
  }
}

/** Perfis que podem executar a ação sem depender de designação. Usado para gerar políticas RLS. */
export function rolesAllowed(action: Action): Role[] {
  const all: Role[] = [
    'admin',
    'treinador',
    'auxiliar',
    'analista',
    'preparador',
    'diretor',
    'observador',
    'operador',
  ];
  return all.filter((role) => can(role, action));
}
