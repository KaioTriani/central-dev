/** Só aceita caminhos internos ("/vf4/elenco"), nunca URLs de outro site. */
export function safeNext(value: unknown, fallback = '/clubes'): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\')
  ) {
    return fallback;
  }
  return value;
}
