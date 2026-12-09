/** Cria ou completa o tenant Clube Demo no banco de DATABASE_URL. Recusa clubes reais. */
import { seedDemo } from '../src/seed-demo';
import { connect } from './env';

const client = await connect();
try {
  await client.query('begin');
  const { tenantId } = await seedDemo(client);
  await client.query('commit');
  console.warn(`Clube Demo pronto (${tenantId}).`);
} catch (error) {
  await client.query('rollback');
  throw error;
} finally {
  await client.end();
}
