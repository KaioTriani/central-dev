import { NextResponse, type NextRequest } from 'next/server';
import { safeNext } from '@/lib/safe-redirect';
import { createSupabaseServer } from '@/lib/supabase/server';

/** Destino do link mágico e do convite: troca o código por sessão e aceita convites pendentes. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const next = safeNext(request.nextUrl.searchParams.get('voltar'));
  if (!code) return NextResponse.redirect(new URL('/entrar?erro=link', request.url));

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL('/entrar?erro=link', request.url));

  await supabase.rpc('ensure_profile');
  await supabase.rpc('accept_invites');
  return NextResponse.redirect(new URL(next, request.url));
}
