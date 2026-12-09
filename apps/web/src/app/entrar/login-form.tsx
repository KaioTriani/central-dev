'use client';

import { Button, Field } from '@central/ui';
import { useActionState, useState } from 'react';
import { sendMagicLink, signInWithPassword, type LoginState } from './actions';

const IDLE: LoginState = { kind: 'idle' };

export function LoginForm({ next, disabled }: { next: string; disabled: boolean }) {
  const [mode, setMode] = useState<'link' | 'senha'>('link');
  const [linkState, linkAction, linkPending] = useActionState(sendMagicLink, IDLE);
  const [pwState, pwAction, pwPending] = useActionState(signInWithPassword, IDLE);
  const state = mode === 'link' ? linkState : pwState;
  const pending = linkPending || pwPending;

  return (
    <div className="flex flex-col gap-5">
      <div
        role="tablist"
        aria-label="Forma de entrar"
        className="grid grid-cols-2 border border-line"
      >
        {(
          [
            ['link', 'Link por e-mail'],
            ['senha', 'Senha'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`min-h-11 text-sm font-semibold uppercase tracking-[0.06em] ${
              mode === value ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form action={mode === 'link' ? linkAction : pwAction} className="flex flex-col gap-4">
        <input type="hidden" name="voltar" value={next} />
        <Field
          label="E-mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
        />
        {mode === 'senha' && (
          <Field
            label="Senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            required
          />
        )}
        <Button type="submit" size="lg" disabled={disabled || pending}>
          {pending ? 'Aguarde…' : mode === 'link' ? 'Enviar link de entrada' : 'Entrar'}
        </Button>
      </form>

      <p
        role="status"
        aria-live="polite"
        className={state.kind === 'error' ? 'text-sm text-danger' : 'text-sm text-muted'}
      >
        {state.message}
      </p>
    </div>
  );
}
