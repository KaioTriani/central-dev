'use server';

import { can } from '@central/permissions';
import { revalidatePath } from 'next/cache';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';
import { parseForm } from './parse';
import { RESOURCES, isResourceKey } from './resources';

export interface FormState {
  kind: 'idle' | 'ok' | 'error';
  message?: string;
  errors?: Record<string, string>;
  /** muda a cada sucesso, para o formulário se limpar */
  nonce?: number;
}

const DB_ERRORS: Record<string, string> = {
  '23505': 'Já existe um registro igual.',
  '23514': 'Algum valor está fora do permitido.',
  '42501': 'Sem permissão para esta ação.',
  '23503': 'Referência inválida.',
};

export async function createResource(
  slug: string,
  key: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  if (!isResourceKey(key)) return { kind: 'error', message: 'Cadastro desconhecido.' };
  const def = RESOURCES[key];
  const { club, role } = await loadClub(slug);
  if (!can(role, def.editAction)) return { kind: 'error', message: 'Sem permissão.' };

  const parsed = parseForm(def.fields, form);
  if (!parsed.ok)
    return { kind: 'error', message: 'Confira os campos destacados.', errors: parsed.errors };
  const row = def.toRow(parsed.values);

  if (
    key === 'seasons' &&
    row.ends_on &&
    row.starts_on &&
    String(row.ends_on) < String(row.starts_on)
  ) {
    return {
      kind: 'error',
      message: 'O fim vem antes do início.',
      errors: { ends_on: 'Antes do início.' },
    };
  }

  const supabase = await createSupabaseServer();
  if (key === 'seasons' && row.is_current) {
    // só uma temporada atual por clube
    await supabase
      .from('seasons')
      .update({ is_current: false })
      .eq('tenant_id', club.id)
      .eq('is_current', true);
  }
  const { error } = await supabase.from(def.table).insert({ ...row, tenant_id: club.id });
  if (error) return { kind: 'error', message: DB_ERRORS[error.code] ?? 'Não foi possível salvar.' };

  revalidatePath(`/${slug}`, 'layout');
  return { kind: 'ok', message: `${def.singular} cadastrado(a).`, nonce: Date.now() };
}

export async function deleteResource(slug: string, key: string, id: string) {
  if (!isResourceKey(key)) return;
  const def = RESOURCES[key];
  const { club, role } = await loadClub(slug);
  if (!can(role, def.editAction)) return;
  const supabase = await createSupabaseServer();
  await supabase.from(def.table).delete().eq('id', id).eq('tenant_id', club.id);
  revalidatePath(`/${slug}`, 'layout');
}
