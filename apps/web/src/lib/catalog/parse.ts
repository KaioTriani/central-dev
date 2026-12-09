import type { FieldSpec, FormValues } from './resources';

export type ParseResult =
  { ok: true; values: FormValues } | { ok: false; errors: Record<string, string> };

/** Lê e valida um FormData de acordo com os campos declarados. Função pura, testável. */
export function parseForm(fields: FieldSpec[], form: FormData): ParseResult {
  const values: FormValues = {};
  const errors: Record<string, string> = {};

  for (const f of fields) {
    if (f.type === 'checkbox') {
      values[f.name] = form.get(f.name) === 'on';
      continue;
    }
    const raw = String(form.get(f.name) ?? '').trim();
    if (!raw) {
      if (f.required) errors[f.name] = 'Obrigatório.';
      values[f.name] = null;
      continue;
    }
    if (raw.length > 200) {
      errors[f.name] = 'Texto muito longo.';
      continue;
    }
    switch (f.type) {
      case 'number': {
        const n = Number(raw.replace(',', '.'));
        if (!Number.isFinite(n)) errors[f.name] = 'Número inválido.';
        else if (f.min !== undefined && n < f.min) errors[f.name] = `Mínimo ${f.min}.`;
        else if (f.max !== undefined && n > f.max) errors[f.name] = `Máximo ${f.max}.`;
        else values[f.name] = n;
        break;
      }
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) errors[f.name] = 'Data inválida.';
        else values[f.name] = raw;
        break;
      case 'datetime':
        if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) errors[f.name] = 'Data e hora inválidas.';
        else values[f.name] = raw;
        break;
      case 'select':
        if (Array.isArray(f.options) && !f.options.some((o) => o.value === raw))
          errors[f.name] = 'Opção inválida.';
        else if (!Array.isArray(f.options) && !/^[0-9a-f-]{36}$/i.test(raw))
          errors[f.name] = 'Opção inválida.';
        else values[f.name] = raw;
        break;
      default:
        values[f.name] = raw;
    }
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, values };
}
