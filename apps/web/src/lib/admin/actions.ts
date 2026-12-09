'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface AdminState {
  kind: 'idle' | 'ok' | 'error';
  message?: string;
  nonce?: number;
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createTenant(_prev: AdminState, form: FormData): Promise<AdminState> {
  const name = String(form.get('name') ?? '').trim();
  const slug = String(form.get('slug') ?? '')
    .trim()
    .toLowerCase();
  const email = String(form.get('admin_email') ?? '')
    .trim()
    .toLowerCase();
  if (name.length < 3) return { kind: 'error', message: 'Informe o nome do clube.' };
  if (!SLUG.test(slug) || slug.length > 40) {
    return { kind: 'error', message: 'Endereço só com letras minúsculas, números e hífen.' };
  }
  if (
    ['admin', 'entrar', 'clubes', 'conta', 'auth', 'dev', 'offline', 'consentimento'].includes(slug)
  ) {
    return { kind: 'error', message: 'Este endereço é reservado.' };
  }
  if (email && !EMAIL.test(email)) return { kind: 'error', message: 'E-mail do admin inválido.' };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc('admin_create_tenant', {
    p_slug: slug,
    p_name: name,
    p_is_demo: form.get('is_demo') === 'on',
    p_admin_email: email,
  });
  if (error) {
    return {
      kind: 'error',
      message:
        error.code === '23505'
          ? 'Já existe um clube com este endereço.'
          : 'Não foi possível criar.',
    };
  }
  revalidatePath('/admin');
  return {
    kind: 'ok',
    message: email
      ? `Clube criado. ${email} entra pelo link por e-mail e vira admin.`
      : 'Clube criado.',
    nonce: Date.now(),
  };
}

export async function startSupport(
  tenantId: string,
  slug: string,
  _prev: AdminState,
  form: FormData,
): Promise<AdminState> {
  const reason = String(form.get('reason') ?? '').trim();
  if (reason.length < 10)
    return { kind: 'error', message: 'Descreva o motivo (10 caracteres ou mais).' };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc('start_support_access', {
    p_tenant: tenantId,
    p_reason: reason,
  });
  if (error) return { kind: 'error', message: 'Não foi possível abrir o acesso.' };
  redirect(`/${slug}`);
}

export async function endSupport(tenantId: string) {
  const supabase = await createSupabaseServer();
  await supabase.rpc('end_support_access', { p_tenant: tenantId });
  redirect('/admin');
}
