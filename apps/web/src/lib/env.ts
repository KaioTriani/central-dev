/** Configuração pública do Supabase. Ausente = app mostra aviso em vez de quebrar. */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

/**
 * Endereço público do app, usado nos links enviados por e-mail e WhatsApp.
 * Ordem: NEXT_PUBLIC_APP_URL; na Vercel, o domínio do branch (homologação) ou o de produção.
 */
export function appUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  const vercel =
    process.env.VERCEL_ENV === 'production'
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : (process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL);
  return vercel ? `https://${vercel}` : 'http://localhost:3100';
}
