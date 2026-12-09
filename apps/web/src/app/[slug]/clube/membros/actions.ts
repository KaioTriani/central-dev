'use server';

import { isRole } from '@central/domain';
import { can } from '@central/permissions';
import { revalidatePath } from 'next/cache';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface InviteState {
  kind: 'idle' | 'ok' | 'error';
  message?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Registra o convite. A permissão é checada aqui e de novo pelo RLS no banco. */
export async function inviteMember(
  slug: string,
  _prev: InviteState,
  form: FormData,
): Promise<InviteState> {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'club.members.manage')) return { kind: 'error', message: 'Sem permissão.' };

  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  const newRole = String(form.get('perfil') ?? '');
  if (!EMAIL.test(email)) return { kind: 'error', message: 'E-mail inválido.' };
  if (!isRole(newRole)) return { kind: 'error', message: 'Escolha um perfil.' };

  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from('memberships')
    .insert({ tenant_id: club.id, invited_email: email, role: newRole });
  if (error) {
    return {
      kind: 'error',
      message:
        error.code === '23505'
          ? 'Já existe um convite pendente para este e-mail.'
          : 'Não foi possível convidar.',
    };
  }
  revalidatePath(`/${slug}/clube/membros`);
  return { kind: 'ok', message: `Convite registrado para ${email}.` };
}

export async function changeRole(slug: string, membershipId: string, form: FormData) {
  const { club, role } = await loadClub(slug);
  const newRole = String(form.get('perfil') ?? '');
  if (!can(role, 'club.members.manage') || !isRole(newRole)) return;
  const supabase = await createSupabaseServer();
  await supabase
    .from('memberships')
    .update({ role: newRole })
    .eq('id', membershipId)
    .eq('tenant_id', club.id);
  revalidatePath(`/${slug}/clube/membros`);
}

export async function removeMember(slug: string, membershipId: string) {
  const { club, role, userId } = await loadClub(slug);
  if (!can(role, 'club.members.manage')) return;
  const supabase = await createSupabaseServer();
  // ninguém remove a si mesmo (evita o clube ficar sem admin por engano)
  await supabase
    .from('memberships')
    .delete()
    .eq('id', membershipId)
    .eq('tenant_id', club.id)
    .neq('user_id', userId);
  revalidatePath(`/${slug}/clube/membros`);
}
