/** Posições do futebol de campo (docs/sport-definition-futebol.md). */
export const FOOTBALL_POSITIONS = [
  { code: 'GOL', label: 'Goleiro', sector: 'Defesa' },
  { code: 'LD', label: 'Lateral direito', sector: 'Defesa' },
  { code: 'LE', label: 'Lateral esquerdo', sector: 'Defesa' },
  { code: 'ZAG', label: 'Zagueiro', sector: 'Defesa' },
  { code: 'ALD', label: 'Ala direito', sector: 'Meio' },
  { code: 'ALE', label: 'Ala esquerdo', sector: 'Meio' },
  { code: 'VOL', label: 'Volante', sector: 'Meio' },
  { code: 'MC', label: 'Meia central', sector: 'Meio' },
  { code: 'MEI', label: 'Meia ofensivo', sector: 'Meio' },
  { code: 'PD', label: 'Ponta direita', sector: 'Ataque' },
  { code: 'PE', label: 'Ponta esquerda', sector: 'Ataque' },
  { code: 'SA', label: 'Segundo atacante', sector: 'Ataque' },
  { code: 'CA', label: 'Centroavante', sector: 'Ataque' },
] as const;

export type FootballPosition = (typeof FOOTBALL_POSITIONS)[number]['code'];

export function positionLabel(code: string | null | undefined): string {
  return FOOTBALL_POSITIONS.find((p) => p.code === code)?.label ?? '';
}
