'use client';

import { Button, Field } from '@central/ui';
import { useActionState } from 'react';
import { createResource, type FormState } from '@/lib/catalog/actions';
import type { FieldSpec } from '@/lib/catalog/resources';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';

export type ResolvedField = Omit<FieldSpec, 'options'> & {
  options?: { value: string; label: string }[];
};

const selectClass =
  'min-h-11 rounded-[4px] border bg-surface-2 px-3 text-base text-text focus-ring';

export function ResourceForm({
  slug,
  resource,
  fields,
  submitLabel,
}: {
  slug: string;
  resource: string;
  fields: ResolvedField[];
  submitLabel: string;
}) {
  const [state, action, pending] = useActionState(createResource.bind(null, slug, resource), {
    kind: 'idle',
  } as FormState);
  const err = (name: string) => state.errors?.[name];

  return (
    <form key={state.nonce} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {fields.map((f) => {
          if (f.type === 'checkbox') {
            return (
              <label key={f.name} className="flex min-h-11 items-center gap-3 self-end text-sm">
                <input type="checkbox" name={f.name} className="size-5 accent-[var(--c-accent)]" />
                {f.label}
              </label>
            );
          }
          if (f.type === 'select') {
            const id = `${resource}-${f.name}`;
            return (
              <div key={f.name} className="flex flex-col gap-1.5">
                <label htmlFor={id} className="eyebrow text-text">
                  {f.label}
                  {f.required ? ' *' : ''}
                </label>
                <select
                  id={id}
                  name={f.name}
                  required={f.required}
                  defaultValue=""
                  aria-invalid={err(f.name) ? true : undefined}
                  className={`${selectClass} ${err(f.name) ? 'border-danger' : 'border-line'}`}
                >
                  <option value="">{f.required ? 'Escolha' : 'Nenhum'}</option>
                  {(f.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                {(err(f.name) ?? f.hint) && (
                  <span className={`text-sm ${err(f.name) ? 'text-danger' : 'text-muted'}`}>
                    {err(f.name) ?? f.hint}
                  </span>
                )}
              </div>
            );
          }
          return (
            <Field
              key={f.name}
              name={f.name}
              label={`${f.label}${f.required ? ' *' : ''}`}
              type={f.type === 'datetime' ? 'datetime-local' : f.type}
              required={f.required}
              min={f.min}
              max={f.max}
              step={f.type === 'number' ? 'any' : undefined}
              hint={f.hint}
              error={err(f.name)}
            />
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : submitLabel}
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
