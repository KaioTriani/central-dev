'use client';

import { FOOTBALL_POSITIONS } from '@central/domain';
import { Button, Field } from '@central/ui';
import { useActionState } from 'react';
import { selectClass } from '@/components/forms/action-form';
import { createAthlete, type ActionState } from '@/lib/athletes/actions';
import { keepValuesOnSubmit } from '@/components/forms/use-keep-values';

export function AthleteForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(createAthlete.bind(null, slug), {
    kind: 'idle',
  } as ActionState);
  const err = (name: string) => state.errors?.[name];

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-8">
      <fieldset className="flex flex-col gap-4">
        <legend className="eyebrow mb-3 text-text">Atleta</legend>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Nome completo *"
            name="full_name"
            required
            autoComplete="off"
            error={err('full_name')}
          />
          <Field
            label="Apelido"
            name="display_name"
            autoComplete="off"
            hint="Como é chamado no campo. Usado no nome público se o clube escolher."
          />
          <Field
            label="Data de nascimento *"
            name="birth_date"
            type="date"
            required
            error={err('birth_date')}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="position" className="eyebrow text-text">
              Posição principal
            </label>
            <select id="position" name="position" defaultValue="" className={selectClass}>
              <option value="">A definir</option>
              {FOOTBALL_POSITIONS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.label} ({p.code})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="foot" className="eyebrow text-text">
              Pé dominante
            </label>
            <select id="foot" name="foot" defaultValue="" className={selectClass}>
              <option value="">A definir</option>
              <option value="direito">Direito</option>
              <option value="esquerdo">Esquerdo</option>
              <option value="ambos">Ambos</option>
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="eyebrow mb-3 text-text">Responsável legal</legend>
        <p className="max-w-prose text-sm text-muted">
          Obrigatório para menores de 18 anos (LGPD, art. 14). O consentimento é registrado depois,
          no perfil do atleta.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Nome do responsável *"
            name="guardian_name"
            autoComplete="off"
            error={err('guardian_name')}
          />
          <Field
            label="Parentesco"
            name="relationship"
            autoComplete="off"
            hint="Ex.: mãe, pai, avó"
          />
          <Field
            label="E-mail"
            name="guardian_email"
            type="email"
            autoComplete="off"
            error={err('guardian_email')}
          />
          <Field label="Telefone ou WhatsApp" name="guardian_phone" type="tel" autoComplete="off" />
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : 'Cadastrar atleta'}
        </Button>
        <p role="status" aria-live="polite" className="text-sm text-danger">
          {state.kind === 'error' ? state.message : ''}
        </p>
      </div>
    </form>
  );
}
