'use client';

import type { ConsentScope } from '@central/domain';
import { Button } from '@central/ui';
import { useActionState } from 'react';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';
import { SCOPE_INFO } from '@/lib/consent';
import { answerConsent, type AnswerState } from './actions';

export function AnswerForm({ token, scopes }: { token: string; scopes: ConsentScope[] }) {
  const [state, action, pending] = useActionState(answerConsent.bind(null, token), {
    kind: 'idle',
  } as AnswerState);

  if (state.kind === 'ok') {
    return (
      <p role="status" className="border-l-2 border-success bg-surface px-4 py-3">
        {state.message} Para mudar alguma resposta no futuro, fale com o clube.
      </p>
    );
  }

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-6">
      {scopes.map((s) => (
        <fieldset key={s} className="flex flex-col gap-3 border border-line p-4">
          <input type="hidden" name={`asked_${s}`} value="1" />
          <legend className="px-1 font-display text-lg font-semibold">{SCOPE_INFO[s].label}</legend>
          <p className="text-sm text-muted">{SCOPE_INFO[s].text}</p>
          <div className="flex gap-6">
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name={`scope_${s}`}
                value="sim"
                className="size-5 accent-[var(--c-accent)]"
              />
              Autorizo
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="radio"
                name={`scope_${s}`}
                value="nao"
                className="size-5 accent-[var(--c-accent)]"
              />
              Não autorizo
            </label>
          </div>
        </fieldset>
      ))}
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          name="confirm"
          className="mt-0.5 size-5 shrink-0 accent-[var(--c-accent)]"
        />
        Declaro que sou o responsável legal por este atleta e que li cada item acima.
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Enviando…' : 'Enviar respostas'}
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-danger">
          {state.kind === 'error' ? state.message : ''}
        </p>
      </div>
    </form>
  );
}
