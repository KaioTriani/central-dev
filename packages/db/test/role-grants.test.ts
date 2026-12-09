import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS_DIR, renderRoleGrantsSql } from '../src';

describe('migração gerada da matriz', () => {
  it('0002_role_grants.sql está atualizada', () => {
    const onDisk = readFileSync(MIGRATIONS_DIR + '0002_role_grants.sql', 'utf8');
    expect(onDisk, 'rode: pnpm --filter @central/db gen:grants').toBe(renderRoleGrantsSql());
  });
});
