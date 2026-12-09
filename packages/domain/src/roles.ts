/** Perfis de um membro dentro de um clube (tenant). Ver docs/permissoes.md. */
export const ROLES = [
  'admin',
  'treinador',
  'auxiliar',
  'analista',
  'preparador',
  'diretor',
  'observador',
  'operador',
] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  treinador: 'Treinador',
  auxiliar: 'Auxiliar técnico',
  analista: 'Analista de desempenho',
  preparador: 'Preparador físico',
  diretor: 'Diretor',
  observador: 'Observador',
  operador: 'Operador de jogo',
};

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}
