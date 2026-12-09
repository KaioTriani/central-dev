'use client';

import { Button, Field } from '@central/ui';
import { useActionState } from 'react';
import { saveClubSettings, type SettingsState } from './actions';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';

export function SettingsForm({
  slug,
  initial,
}: {
  slug: string;
  initial: {
    name: string;
    shortName: string;
    crestUrl: string;
    accent: string;
    accentStrong: string;
  };
}) {
  const [state, action, pending] = useActionState(saveClubSettings.bind(null, slug), {
    kind: 'idle',
  } as SettingsState);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome do clube *" name="name" defaultValue={initial.name} required />
        <Field
          label="Nome curto"
          name="short_name"
          defaultValue={initial.shortName}
          hint="Aparece no menu"
        />
        <Field
          label="Link do escudo"
          name="crest_url"
          type="url"
          defaultValue={initial.crestUrl}
          hint="https://... PNG ou SVG com fundo transparente. Upload de arquivo entra depois."
          className="md:col-span-2"
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor="accent" className="eyebrow text-text">
            Cor de destaque
          </label>
          <input
            id="accent"
            name="accent"
            type="color"
            defaultValue={initial.accent}
            className="h-11 w-24 bg-surface-2"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="accentStrong" className="eyebrow text-text">
            Destaque forte
          </label>
          <input
            id="accentStrong"
            name="accentStrong"
            type="color"
            defaultValue={initial.accentStrong}
            className="h-11 w-24 bg-surface-2"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Salvar'}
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
