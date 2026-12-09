/** Como o nome do atleta aparece em telas públicas e overlays (LGPD, ADR 0012). */
export const PUBLIC_NAME_MODES = ['completo', 'apelido', 'iniciais', 'oculto'] as const;
export type PublicNameMode = (typeof PUBLIC_NAME_MODES)[number];

/** Finalidades de consentimento do responsável legal. */
export const CONSENT_SCOPES = [
  'cadastro',
  'imagem_interna',
  'imagem_publica',
  'video_analise',
  'ia_visao',
] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];

export interface PublicNameInput {
  fullName: string;
  displayName: string | null;
  mode: PublicNameMode;
}

/** Nome que pode ser mostrado em público. Retorna null quando o atleta deve ficar oculto. */
export function publicName({ fullName, displayName, mode }: PublicNameInput): string | null {
  switch (mode) {
    case 'completo':
      return fullName.trim();
    case 'apelido':
      return (displayName ?? '').trim() || initials(fullName);
    case 'iniciais':
      return initials(fullName);
    case 'oculto':
      return null;
  }
}

export function initials(fullName: string): string {
  return fullName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 2 || /^[A-ZÀ-Ý]/.test(part))
    .map((part) => `${part[0]?.toUpperCase() ?? ''}.`)
    .join(' ');
}
