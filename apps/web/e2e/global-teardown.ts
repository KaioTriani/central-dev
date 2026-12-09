import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { adminClient, cleanup } from './support';

export default async function globalTeardown() {
  await cleanup(adminClient());
  rmSync(join(import.meta.dirname, '.state.json'), { force: true });
}
