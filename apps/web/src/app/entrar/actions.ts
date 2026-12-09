'use server';

import { redirect } from 'next/navigation';
import { appUrl, isSupabaseConfigured } from '@/lib/env';
import { safeNext } from '@/lib/safe-redirect';
import { createSupabaseAdmin, createSupabaseServer } from '@/lib/supabase/server';

export interface LoginState {
  kind: 'idle' | 'sent' | 'error';
  message?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendMagicLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured)
    return { kind: 'error', message: 'Banco de dados ainda não configurado.' };
  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  if (!EMAIL.test(email)) return { kind: 'error', message: 'Informe um e-mail válido.' };
  const next = safeNext(form.get('voltar'));

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      // Acesso só por convite: só e-mails com convite pendente podem criar conta.
      shouldCreateUser: await hasPendingInvite(email),
      emailRedirectTo: `${appUrl()}/auth/callback?voltar=${encodeURIComponent(next)}`,
    },
  });
  if (error && error.status === 429) {
    return { kind: 'error', message: 'Muitas tentativas. Aguarde um minuto e tente de novo.' };
  }
  // Mesma resposta exista ou não a conta, para não revelar quem tem acesso.
  return {
    kind: 'sent',
    message: `Se ${email} tiver acesso, um link de entrada chega nos próximos minutos.`,
  };
}

/** Consulta feita no servidor com a chave de serviço: não expõe a lista de convidados. */
async function hasPendingInvite(email: string): Promise<boolean> {
  const { count } = await createSupabaseAdmin()
    .from('memberships')
    .select('id', { count: 'exact', head: true })
    .is('user_id', null)
    .eq('status', 'convidado')
    .eq('invited_email', email);
  return (count ?? 0) > 0;
}

export async function signInWithPassword(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured)
    return { kind: 'error', message: 'Banco de dados ainda não configurado.' };
  const email = String(form.get('email') ?? '')
    .trim()
    .toLowerCase();
  const password = String(form.get('senha') ?? '');
  if (!EMAIL.test(email) || !password)
    return { kind: 'error', message: 'Preencha e-mail e senha.' };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { kind: 'error', message: 'E-mail ou senha incorretos.' };

  await supabase.rpc('ensure_profile');
  await supabase.rpc('accept_invites');
  redirect(safeNext(form.get('voltar')));
}

export async function signOut() {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect('/entrar');
}
