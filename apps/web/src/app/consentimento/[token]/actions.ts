'use server';

import { CONSENT_SCOPES } from '@central/domain';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface AnswerState {
  kind: 'idle' | 'ok' | 'error';
  message?: string;
}

export async function answerConsent(
  token: string,
  _prev: AnswerState,
  form: FormData,
): Promise<AnswerState> {
  if (!/^[0-9a-f]{64}$/.test(token)) return { kind: 'error', message: 'Link inválido.' };
  if (form.get('confirm') !== 'on') {
    return { kind: 'error', message: 'Confirme que você é o responsável legal pelo atleta.' };
  }
  const accepted = CONSENT_SCOPES.filter((s) => form.get(`scope_${s}`) === 'sim');
  const unanswered = CONSENT_SCOPES.filter(
    (s) => form.has(`asked_${s}`) && !form.get(`scope_${s}`),
  );
  if (unanswered.length) return { kind: 'error', message: 'Responda Sim ou Não para cada item.' };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc('submit_consent_request', {
    p_token: token,
    p_accepted: accepted,
  });
  if (error)
    return { kind: 'error', message: 'Este link expirou ou já foi usado. Peça um novo ao clube.' };
  return { kind: 'ok', message: 'Respostas registradas. Obrigado.' };
}
