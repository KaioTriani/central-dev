'use server';

import { can } from '@central/permissions';
import { contrastFailures, resolveTheme } from '@central/ui/theme';
import { revalidatePath } from 'next/cache';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface SettingsState {
  kind: 'idle' | 'ok' | 'error';
  message?: string;
}

const HEX = /^#[0-9a-f]{6}$/i;

export async function saveClubSettings(
  slug: string,
  _prev: SettingsState,
  form: FormData,
): Promise<SettingsState> {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'club.settings.edit')) return { kind: 'error', message: 'Sem permissão.' };

  const name = String(form.get('name') ?? '').trim();
  const shortName = String(form.get('short_name') ?? '').trim();
  const crestUrl = String(form.get('crest_url') ?? '').trim();
  const accent = String(form.get('accent') ?? '').trim();
  const accentStrong = String(form.get('accentStrong') ?? '').trim();

  if (!name) return { kind: 'error', message: 'O nome é obrigatório.' };
  if (crestUrl && !/^https:\/\//.test(crestUrl))
    return { kind: 'error', message: 'O escudo precisa ser um link https.' };
  if (![accent, accentStrong].every((c) => HEX.test(c)))
    return { kind: 'error', message: 'Cores no formato #rrggbb.' };

  const supabase = await createSupabaseServer();
  const { data: current } = await supabase
    .from('tenants')
    .select('theme')
    .eq('id', club.id)
    .single();
  const theme = {
    ...((current?.theme as Record<string, unknown> | null) ?? {}),
    accent,
    accentStrong,
  };

  const failures = contrastFailures(resolveTheme(theme));
  if (failures.length) {
    return {
      kind: 'error',
      message: `Contraste insuficiente para leitura: ${failures.join('; ')}.`,
    };
  }

  const { error } = await supabase
    .from('tenants')
    .update({ name, short_name: shortName || null, crest_url: crestUrl || null, theme })
    .eq('id', club.id);
  if (error) return { kind: 'error', message: 'Não foi possível salvar.' };
  revalidatePath(`/${slug}`, 'layout');
  return { kind: 'ok', message: 'Dados do clube atualizados.' };
}
