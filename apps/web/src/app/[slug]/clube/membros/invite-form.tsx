'use client';

import { ROLES, ROLE_LABELS } from '@central/domain';
import { Button, Field } from '@central/ui';
import { useActionState, useState } from 'react';
import { inviteMember, type InviteState } from './actions';

export function InviteForm({ slug, loginUrl }: { slug: string; loginUrl: string }) {
  const [state, action, pending] = useActionState(inviteMember.bind(null, slug), {
    kind: 'idle',
  } as InviteState);
  const [copied, setCopied] = useState(false);
  const message = `Você foi convidado para a Central. Entre com este e-mail em ${loginUrl}`;

  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="grid gap-4 md:grid-cols-[1fr_220px_auto] md:items-end">
        <Field label="E-mail" name="email" type="email" required autoComplete="off" />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="perfil" className="eyebrow text-text">
            Perfil
          </label>
          <select
            id="perfil"
            name="perfil"
            required
            defaultValue=""
            className="min-h-11 rounded-[4px] border border-line bg-surface-2 px-3 text-base text-text"
          >
            <option value="" disabled>
              Escolha
            </option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" disabled={pending}>
          Convidar
        </Button>
      </form>
      <p
        role="status"
        aria-live="polite"
        className={state.kind === 'error' ? 'text-sm text-danger' : 'text-sm text-muted'}
      >
        {state.message}
      </p>
      {state.kind === 'ok' && (
        <div className="flex flex-col gap-2 border border-line bg-surface-2 p-3 text-sm">
          <p className="text-muted">Envie esta mensagem para a pessoa (WhatsApp ou e-mail):</p>
          <p>{message}</p>
          <Button
            variant="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(message);
              setCopied(true);
            }}
          >
            {copied ? 'Copiado' : 'Copiar mensagem'}
          </Button>
        </div>
      )}
    </div>
  );
}
