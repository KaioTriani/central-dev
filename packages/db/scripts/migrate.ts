/**
 * Aplica as migrações de packages/db/migrations no banco de DATABASE_URL (Supabase).
 * Cada migração roda numa transação e fica registrada com checksum em app.schema_migrations.
 * Uma migração já aplicada que mudou de conteúdo interrompe tudo: crie uma migração nova.
 */
import { createHash } from 'node:crypto';
import { listMigrations } from '../src/migrations';
import { connect } from './env';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

const client = await connect();
try {
  await client.query(`create schema if not exists app`);
  await client.query(`create table if not exists app.schema_migrations (
    name text primary key, checksum text not null, applied_at timestamptz not null default now()
  )`);
  const applied = new Map(
    (
      await client.query<{ name: string; checksum: string }>(
        `select name, checksum from app.schema_migrations`,
      )
    ).rows.map((r) => [r.name, r.checksum]),
  );

  let count = 0;
  for (const m of listMigrations()) {
    const sum = sha(m.sql);
    const previous = applied.get(m.name);
    if (previous) {
      if (previous !== sum)
        throw new Error(`${m.name} já foi aplicada e mudou de conteúdo. Crie uma migração nova.`);
      continue;
    }
    console.warn(`aplicando ${m.name}`);
    await client.query('begin');
    try {
      await client.query(m.sql);
      await client.query(`insert into app.schema_migrations (name, checksum) values ($1, $2)`, [
        m.name,
        sum,
      ]);
      await client.query('commit');
      count += 1;
    } catch (error) {
      await client.query('rollback');
      throw new Error(`Falha em ${m.name}: ${(error as Error).message}`, { cause: error });
    }
  }

  // As funções security definer precisam ignorar o RLS para não entrar em recursão.
  const role = await client.query<{ rolname: string; bypass: boolean }>(
    `select rolname, rolbypassrls or rolsuper as bypass from pg_roles where rolname = current_user`,
  );
  console.warn(
    `${count} migração(ões) aplicada(s). Dono das funções: ${role.rows[0]?.rolname}, ignora RLS: ${role.rows[0]?.bypass}`,
  );
  if (!role.rows[0]?.bypass)
    console.error('ATENÇÃO: o usuário da conexão não ignora RLS; as funções app.* podem falhar.');
} finally {
  await client.end();
}
