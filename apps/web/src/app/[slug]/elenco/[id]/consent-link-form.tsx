'use client';

import { CONSENT_SCOPES } from '@central/domain';
import { Button, Field } from '@central/ui';
import { useActionState, useState } from 'react';
import { SelectField } from '@/components/forms/action-form';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';
import { createConsentLink, type LinkState } from '@/lib/athletes/actions';
import { SCOPE_INFO } from '@/lib/consent';

export function ConsentLinkForm({
  slug,
  athleteId,
  athleteName,
  guardians,
}: {
  slug: string;
  athleteId: string;
  athleteName: string;
  guardians: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(createConsentLink.bind(null, slug, athleteId), {
    kind: 'idle',
  } as LinkState);
  const [copied, setCopied] = useState(false);
  const message = state.url
    ? `Olá! O clube precisa da sua autorização para usar os dados de ${athleteName}. Responda por este link (vale 7 dias): ${state.url}`
    : '';

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <SelectField
            label="Responsável"
            name="guardian_id"
            required
            placeholder="Escolha"
            options={guardians.map((g) => ({ value: g.id, label: g.name }))}
          />
          <Field label="Versão do termo *" name="terms_version" required defaultValue="v1" />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="eyebrow mb-2 text-text">Finalidades pedidas</legend>
          {CONSENT_SCOPES.map((s) => (
            <label key={s} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                name="scopes"
                value={s}
                defaultChecked={s === 'cadastro'}
                className="size-5 accent-[var(--c-accent)]"
              />
              {SCOPE_INFO[s].label}
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending}>
            {pending ? 'Gerando…' : 'Gerar link'}
          </Button>
          <p
            role="status"
            aria-live="polite"
            className={state.kind === 'error' ? 'text-sm text-danger' : 'text-sm text-success'}
          >
            {state.message}
          </p>
        </div>
      </form>
      {state.url && (
        <div className="flex flex-col gap-2 border border-line bg-surface-2 p-3 text-sm">
          <p className="text-muted">
            Envie ao responsável (WhatsApp ou e-mail). O link só aparece agora:
          </p>
          <p className="break-all">{message}</p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(message);
                setCopied(true);
              }}
            >
              {copied ? 'Copiado' : 'Copiar mensagem'}
            </Button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center border border-line px-4 text-sm font-semibold uppercase tracking-[0.06em] hover:border-muted"
            >
              Abrir no WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
