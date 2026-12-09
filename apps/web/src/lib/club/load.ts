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
  /** acesso temporário de suporte do super-admin (sem vínculo de membro) */
  support: { expiresAt: string; reason: string } | null;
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

  // Quem tem segundo fator precisa confirmá-lo nesta sessão antes de ver dados do clube.
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
    redirect(`/entrar/verificar?voltar=/${slug}`);
  }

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
  let role: Role | null = membership && isRole(membership.role) ? membership.role : null;
  let support: ClubContext['support'] = null;
  if (!role) {
    const { data: grant } = await supabase
      .from('support_grants')
      .select('role, reason, expires_at')
      .eq('tenant_id', tenant.id)
      .eq('admin_user_id', user.id)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (grant && isRole(grant.role)) {
      role = grant.role;
      support = { expiresAt: grant.expires_at as string, reason: grant.reason as string };
    }
  }
  if (!role) notFound();

  // Admin vê dados pessoais de menores: verificação em duas etapas obrigatória (plano, tarefa 15).
  if ((role === 'admin' || support) && aal?.currentLevel !== 'aal2') {
    redirect(`/conta/seguranca?obrigatorio=1&voltar=/${slug}`);
  }

  return {
    userId: user.id,
    role,
    support,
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
