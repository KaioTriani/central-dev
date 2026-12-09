import { CONSENT_SCOPES, type ConsentScope } from '@central/domain';
import type { Metadata } from 'next';
import { createSupabaseServer } from '@/lib/supabase/server';
import { AnswerForm } from './answer-form';

export const metadata: Metadata = {
  title: 'Autorização do responsável',
  robots: { index: false, follow: false },
};
export const dynamic = 'force-dynamic';

interface Info {
  status: 'aberto' | 'respondido' | 'expirado' | 'invalido';
  club_name?: string;
  athlete_name?: string;
  guardian_name?: string;
  scopes?: string[];
  terms_version?: string;
  expires_at?: string;
}

export default async function ConsentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let info: Info = { status: 'invalido' };
  if (/^[0-9a-f]{64}$/.test(token)) {
    const supabase = await createSupabaseServer();
    const { data } = await supabase.rpc('consent_request_info', { p_token: token });
    if (data) info = data as Info;
  }

  const scopes = (info.scopes ?? []).filter((s): s is ConsentScope =>
    (CONSENT_SCOPES as readonly string[]).includes(s),
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-6 px-5 py-10">
      <p className="eyebrow">{info.club_name ?? 'Central'}</p>
      {info.status === 'aberto' ? (
        <>
          <h1 className="font-display text-3xl font-semibold">Autorização do responsável</h1>
          <p className="text-muted">
            Olá, {info.guardian_name}. O clube pede a sua autorização para usar dados de{' '}
            <strong className="text-text">{info.athlete_name}</strong>. Responda cada item. Você
            pode autorizar uns e não outros, e pode mudar as respostas depois falando com o clube
            (LGPD, art. 14).
          </p>
          <AnswerForm token={token} scopes={scopes} />
          <p className="text-xs text-muted">
            Termo versão {info.terms_version}. Este link é pessoal, vale uma vez e expira em{' '}
            {info.expires_at
              ? new Date(info.expires_at).toLocaleDateString('pt-BR', {
                  timeZone: 'America/Fortaleza',
                })
              : '7 dias'}
            .
          </p>
        </>
      ) : (
        <>
          <h1 className="font-display text-3xl font-semibold">
            {info.status === 'respondido'
              ? 'Este pedido já foi respondido'
              : info.status === 'expirado'
                ? 'Este link expirou'
                : 'Link inválido'}
          </h1>
          <p className="text-muted">
            {info.status === 'respondido'
              ? 'As respostas já estão registradas. Para mudar alguma, fale com o clube.'
              : 'Peça ao clube um link novo.'}
          </p>
        </>
      )}
    </main>
  );
}
