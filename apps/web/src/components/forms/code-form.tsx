'use client';

import { Button, Field } from '@central/ui';
import { useActionState } from 'react';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';
import { verifyCode, type CodeState } from '@/lib/auth/mfa-actions';

export function CodeForm({
  factorId,
  next,
  label,
}: {
  factorId: string;
  next: string;
  label: string;
}) {
  const [state, action, pending] = useActionState(verifyCode.bind(null, factorId, next), {
    kind: 'idle',
  } as CodeState);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <Field
        label="Código do aplicativo"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus
        error={state.kind === 'error' ? state.message : undefined}
      />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Conferindo…' : label}
      </Button>
    </form>
  );
}
