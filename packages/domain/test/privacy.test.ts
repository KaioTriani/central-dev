import { describe, expect, it } from 'vitest';
import { initials, publicName } from '../src/privacy';

describe('publicName', () => {
  const base = { fullName: 'João Pedro da Silva', displayName: 'Joãozinho' };
  it('mostra o nome completo só quando autorizado', () => {
    expect(publicName({ ...base, mode: 'completo' })).toBe('João Pedro da Silva');
  });
  it('usa o apelido, ou iniciais quando não há apelido', () => {
    expect(publicName({ ...base, mode: 'apelido' })).toBe('Joãozinho');
    expect(publicName({ ...base, displayName: null, mode: 'apelido' })).toBe('J. P. S.');
  });
  it('oculta o atleta', () => {
    expect(publicName({ ...base, mode: 'oculto' })).toBeNull();
  });
  it('ignora partículas como "da" e "de" nas iniciais', () => {
    expect(initials('Maria de Souza')).toBe('M. S.');
  });
});
