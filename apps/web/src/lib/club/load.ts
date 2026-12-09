import 'server-only';
import { isRole, type Role } from '@central/domain';
import { resolveTheme } from '@central/ui/theme';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import type { ClubIdentity } from '@/components/app-shell';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface ClubContext {
  club: ClubIdentity & { id: string };
  role: Role;
  userId: string;
}

/**
 * Carrega o clube pelo slug com o cliente do usuário. O RLS garante que só membros ativos
 * enxergam o clube; quem não é membro recebe 404 (não revelamos que o clube existe).
 */
export const loadClub = cache(async (slug: string): Promise<ClubContext> => {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/entrar?voltar=/${slug}`);

  const { data: tenant } = await supabase
    .from('tenants')
    .select('id, slug, name, short_name, crest_url, is_demo, theme')
    .eq('slug', slug)
    .maybeSingle();
  if (!tenant) notFound();

  const { data: membership } = await supabase
    .from('memberships')
    .select('role, status')
    .eq('tenant_id', tenant.id)
    .eq('user_id', user.id)
    .eq('status', 'ativo')
    .maybeSingle();
  if (!membership || !isRole(membership.role)) notFound();

  return {
    userId: user.id,
    role: membership.role,
    club: {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      shortName: tenant.short_name,
      crestUrl: tenant.crest_url,
      isDemo: tenant.is_demo,
      theme: resolveTheme(tenant.theme),
    },
  };
});
