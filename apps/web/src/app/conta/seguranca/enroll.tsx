'use client';

import { Button } from '@central/ui';
import { useActionState } from 'react';
import { CodeForm } from '@/components/forms/code-form';
import { startEnroll, type EnrollState } from '@/lib/auth/mfa-actions';

export function Enroll({ next }: { next: string }) {
  const [state, action, pending] = useActionState(startEnroll, { kind: 'idle' } as EnrollState);

  if (state.kind === 'qr' && state.factorId) {
    return (
      <div className="flex flex-col gap-6">
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm text-muted">
          <li>
            Abra um aplicativo autenticador (Google Authenticator, Microsoft Authenticator, 2FAS ou
            outro).
          </li>
          <li>Escaneie o QR code abaixo, ou digite a chave manualmente.</li>
          <li>Digite o código de 6 números que aparece no aplicativo.</li>
        </ol>
        <img
          src={state.qr}
          alt="QR code para o aplicativo autenticador"
          className="size-48 bg-white p-2"
        />
        <p className="text-sm">
          Chave: <code className="break-all font-mono text-accent">{state.secret}</code>
        </p>
        <CodeForm factorId={state.factorId} next={next} label="Ativar" />
      </div>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      <Button type="submit" disabled={pending}>
        {pending ? 'Preparando…' : 'Ativar verificação em duas etapas'}
      </Button>
      {state.kind === 'error' && <p className="text-sm text-danger">{state.message}</p>}
    </form>
  );
}
