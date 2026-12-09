import { ROLES, type Role } from '@central/domain';
import { describe, expect, it } from 'vitest';
import { ACTIONS, can, rolesAllowed, type Action } from '../src';

/**
 * Espelho literal da tabela de docs/permissoes.md, escrito à parte da matriz do código.
 * Se alguém mudar a matriz sem mudar o documento (ou o contrário), este teste falha.
 * Legenda: S permitido, L leitura, D designado, N negado.
 */
const DOC: Record<Action, string> = {
  'club.settings.edit': 'S N N N N N N N',
  'club.members.manage': 'S N N N N N N N',
  'club.audit.view': 'S N N N N L N N',
  'catalog.seasons.view': 'S S L L L L L N',
  'catalog.seasons.edit': 'S S N N N N N N',
  'catalog.opponents.view': 'S S S S L L L L',
  'catalog.opponents.edit': 'S S S S N N N N',
  'catalog.calendar.view': 'S S S S S L L L',
  'catalog.calendar.edit': 'S S S S S N N N',
  'catalog.staff.view': 'S L L L L L N N',
  'catalog.staff.edit': 'S N N N N N N N',
  'athletes.public.view': 'S S S S S S L D',
  'athletes.sport.view': 'S S S S S S N D',
  'athletes.personal.view': 'S L N N N N N N',
  'athletes.edit': 'S S N N N N N N',
  'athletes.consent.manage': 'S N N N N N N N',
  'athletes.privacy.manage': 'S N N N N N N N',
  'athletes.erasure.handle': 'S N N N N N N N',
  'athletes.squad.manage': 'S S S N N N N N',
  'athletes.export': 'S N N N N S N N',
  'match.create': 'S S S S N N N N',
  'match.callup.manage': 'S S S N N N N N',
  'match.lineup.edit': 'S S S N N N N N',
  'match.lineup.view': 'S S S S S S L L',
  'match.operators.assign': 'S S N S N N N N',
  'match.clock.control': 'S N N S N N N D',
  'match.events.record': 'S S S S N N N D',
  'match.events.undo_own': 'S S S S N N N D',
  'match.events.review_any': 'S N N S N N N N',
  'match.close': 'S S N S N N N N',
  'match.reopen': 'S N N S N N N N',
  'match.live.view': 'S S S S S S S S',
  'match.overlay.manage': 'S N N S N N N N',
  'match.publish': 'S N N N N N N N',
  'video.ingest.manage': 'S N N S N N N N',
  'video.view': 'S S S S S S L N',
  'video.review.annotate': 'S S S S N N N N',
  'ai.vision.run': 'S N N S N N N N',
  'ai.suggestions.review': 'S N N S N N N N',
  'ai.ground_truth.label': 'S N N S N N N N',
  'reports.generate': 'S S S S S S N N',
  'reports.export_pdf': 'S S S S S S L N',
  'physical.edit': 'S N N N S N N N',
};

describe('matriz de permissões', () => {
  it('cobre exatamente as ações documentadas', () => {
    expect([...ACTIONS].sort()).toEqual(Object.keys(DOC).sort());
  });

  for (const action of ACTIONS) {
    const cells = DOC[action].split(' ');
    ROLES.forEach((role: Role, i) => {
      const cell = cells[i];
      const expected = cell === 'S' || cell === 'L';
      it(`${role} ${expected ? 'pode' : 'não pode'} ${action}`, () => {
        expect(can(role, action)).toBe(expected);
        if (cell === 'D') {
          expect(can(role, action, { assignedToMatch: true })).toBe(true);
        }
      });
    });
  }

  it('rolesAllowed lista só perfis com permissão incondicional', () => {
    expect(rolesAllowed('match.events.record')).toEqual([
      'admin',
      'treinador',
      'auxiliar',
      'analista',
    ]);
  });
});
