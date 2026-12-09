/**
 * Gera migrations/0002_role_grants.sql a partir da matriz de packages/permissions.
 * Rode `pnpm --filter @central/db gen:grants` sempre que a matriz mudar.
 * O teste role-grants.test.ts falha se o arquivo estiver desatualizado.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderRoleGrantsSql } from '../src/role-grants';

const target = fileURLToPath(new URL('../migrations/0002_role_grants.sql', import.meta.url));
writeFileSync(target, renderRoleGrantsSql());
console.warn(`Gerado: ${target}`);
