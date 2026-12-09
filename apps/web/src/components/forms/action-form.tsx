'use client';

import { Button } from '@central/ui';
import { useActionState, useId, type ReactNode } from 'react';
import type { ActionState } from '@/lib/athletes/actions';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';

/** Formulário simples ligado a uma server action já vinculada (bind) no servidor. */
export function ActionForm({
  action,
  submitLabel,
  children,
  variant = 'primary',
  className = 'flex flex-col gap-4',
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  children: ReactNode;
  variant?: 'primary' | 'danger';
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, { kind: 'idle' } as ActionState);
  return (
    <form key={state.nonce} onSubmit={keepValuesOnSubmit(formAction)} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          disabled={pending}
          variant={variant === 'danger' ? 'danger' : 'primary'}
        >
          {pending ? 'Enviando…' : submitLabel}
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
  );
}

export const selectClass =
  'min-h-11 w-full rounded-[4px] border border-line bg-surface-2 px-3 text-base text-text focus-ring';

export function SelectField({
  label,
  name,
  options,
  required,
  placeholder,
  defaultValue = '',
}: {
  label: string;
  name: string;
  options: { value: string; label: string }[];
  required?: boolean;
  placeholder?: string;
  defaultValue?: string;
}) {
  const id = `sel-${name}-${useId()}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="eyebrow text-text">
        {label}
        {required ? ' *' : ''}
      </label>
      <select
        id={id}
        name={name}
        required={required}
        defaultValue={defaultValue}
        className={selectClass}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
