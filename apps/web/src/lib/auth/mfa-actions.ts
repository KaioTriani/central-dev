'use server';

import { redirect } from 'next/navigation';
import { safeNext } from '@/lib/safe-redirect';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface EnrollState {
  kind: 'idle' | 'qr' | 'error';
  message?: string;
  factorId?: string;
  qr?: string;
  secret?: string;
}

/** Começa o cadastro do aplicativo autenticador (TOTP) e devolve o QR code. */
export async function startEnroll(_prev: EnrollState): Promise<EnrollState> {
  const supabase = await createSupabaseServer();
  const { data: list } = await supabase.auth.mfa.listFactors();
  // tentativas anteriores não concluídas atrapalham um cadastro novo
  for (const f of list?.all ?? []) {
    if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: `Autenticador ${new Date().toISOString().slice(0, 16)}`,
  });
  if (error || !data) return { kind: 'error', message: 'Não foi possível iniciar. Tente de novo.' };
  return { kind: 'qr', factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export interface CodeState {
  kind: 'idle' | 'error';
  message?: string;
}

/** Confere o código de 6 dígitos. Serve para concluir o cadastro e para o login em duas etapas. */
export async function verifyCode(
  factorId: string,
  next: string,
  _prev: CodeState,
  form: FormData,
): Promise<CodeState> {
  const code = String(form.get('code') ?? '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code))
    return { kind: 'error', message: 'Digite os 6 números do aplicativo.' };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error)
    return {
      kind: 'error',
      message: 'Código incorreto ou vencido. Use o código atual do aplicativo.',
    };
  redirect(safeNext(next));
}

export async function removeFactor(factorId: string) {
  const supabase = await createSupabaseServer();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  // só quem já confirmou o segundo fator nesta sessão pode desligá-lo
  if (aal?.currentLevel !== 'aal2') redirect('/entrar/verificar?voltar=/conta/seguranca');
  await supabase.auth.mfa.unenroll({ factorId });
  redirect('/conta/seguranca');
}
