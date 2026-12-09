'use client';

import { startTransition, type FormEvent } from 'react';

/**
 * React 19 limpa o formulário depois de qualquer envio por `action`, até quando a validação falha.
 * Enviando pelo onSubmit, os campos ficam preenchidos; quem limpa no sucesso é o `key={nonce}`.
 */
export function keepValuesOnSubmit(dispatch: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => dispatch(form));
  };
}
