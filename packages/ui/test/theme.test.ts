import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME,
  VF4_THEME,
  contrastFailures,
  contrastRatio,
  resolveTheme,
  themeToCssVars,
} from '../src/theme';

describe('tema', () => {
  it('calcula contraste conhecido (preto x branco = 21)', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  it('tema do VF4 passa AA em todos os pares usados', () => {
    expect(contrastFailures(VF4_THEME)).toEqual([]);
  });

  it('tema padrão passa AA em todos os pares usados', () => {
    expect(contrastFailures(DEFAULT_THEME)).toEqual([]);
  });

  it('selo ao vivo (texto branco sobre vermelho) é legível', () => {
    expect(contrastRatio(VF4_THEME.onLive, VF4_THEME.live)).toBeGreaterThanOrEqual(4.5);
  });

  it('ignora cores inválidas e chaves desconhecidas vindas do banco', () => {
    const t = resolveTheme({ accent: 'red', bg: '#101010', hack: '#ffffff' });
    expect(t.accent).toBe(DEFAULT_THEME.accent);
    expect(t.bg).toBe('#101010');
    expect('hack' in t).toBe(false);
  });

  it('gera variáveis CSS', () => {
    expect(themeToCssVars(VF4_THEME)['--c-accent']).toBe('#c8902f');
  });
});
