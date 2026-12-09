import { ROLE_LABELS, isRole } from '@central/domain';
import { EmptyState } from '@central/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signOut } from '@/app/entrar/actions';
import { createSupabaseServer } from '@/lib/supabase/server';

export const metadata = { title: 'Seus clubes' };

export default async function ClubsPage() {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/entrar');

  const { data } = await supabase
    .from('memberships')
    .select('role, tenants(slug, name, is_demo)')
    .eq('user_id', user.id)
    .eq('status', 'ativo');

  const clubs = (data ?? []).flatMap((m) => {
    const t = Array.isArray(m.tenants) ? m.tenants[0] : m.tenants;
    return t && isRole(m.role) ? [{ ...t, role: m.role }] : [];
  });
  const { data: isPlatformAdmin } = await supabase.rpc('is_platform_admin');
  if (clubs.length === 1 && clubs[0] && !isPlatformAdmin) redirect(`/${clubs[0].slug}`);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 p-6">
      <div>
        <p className="eyebrow">{user.email}</p>
        <h1 className="font-display text-3xl font-semibold">Seus clubes</h1>
      </div>
      {clubs.length === 0 ? (
        <EmptyState title="Você ainda não faz parte de nenhum clube">
          Peça ao administrador do clube um convite para este e-mail.
        </EmptyState>
      ) : (
        <ul className="flex flex-col border border-line">
          {clubs.map((c) => (
            <li key={c.slug} className="border-b border-line last:border-b-0">
              <Link
                href={`/${c.slug}`}
                className="flex min-h-16 items-center justify-between gap-4 px-4 hover:bg-surface-2"
              >
                <span className="font-display text-lg font-semibold">{c.name}</span>
                <span className="eyebrow">
                  {c.is_demo ? 'Demonstração · ' : ''}
                  {ROLE_LABELS[c.role]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {isPlatformAdmin === true && (
        <Link href="/admin" className="text-sm text-accent underline underline-offset-4">
          Painel da plataforma
        </Link>
      )}
      <form action={signOut}>
        <button
          type="submit"
          className="text-sm text-muted underline underline-offset-4 hover:text-text"
        >
          Sair
        </button>
      </form>
    </main>
  );
}
