import {
  CONSENT_SCOPES,
  PUBLIC_NAME_MODES,
  positionLabel,
  publicName,
  type PublicNameMode,
} from '@central/domain';
import { can } from '@central/permissions';
import { Badge, Button, DataTable, EmptyState, Field, Panel } from '@central/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionForm, SelectField } from '@/components/forms/action-form';
import { PageHeader } from '@/components/page-header';
import {
  addToSquad,
  anonymizeAthlete,
  cancelConsentLink,
  leaveSquad,
  registerConsent,
  revokeConsent,
  savePrivacy,
} from '@/lib/athletes/actions';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';
import { ConsentLinkForm } from './consent-link-form';

export const metadata = { title: 'Atleta' };

const SCOPE_LABELS: Record<string, string> = {
  cadastro: 'Cadastro e dados esportivos',
  imagem_interna: 'Imagem (uso interno)',
  imagem_publica: 'Imagem pública',
  video_analise: 'Vídeo para análise',
  ia_visao: 'Visão computacional (IA)',
};
const NAME_MODE_LABELS: Record<PublicNameMode, string> = {
  completo: 'Nome completo',
  apelido: 'Apelido',
  iniciais: 'Iniciais',
  oculto: 'Oculto',
};
const fmtDate = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR');
const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Fortaleza',
  });
function age(birth: string): number {
  const b = new Date(`${birth}T12:00:00Z`);
  const now = new Date();
  let a = now.getUTCFullYear() - b.getUTCFullYear();
  const m = now.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < b.getUTCDate())) a -= 1;
  return a;
}

export default async function AthletePage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.sport.view')) notFound();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createSupabaseServer();

  const { data: athlete } = await supabase
    .from('athletes')
    .select(
      'id, full_name, display_name, primary_position, dominant_foot, status, privacy_public_name, privacy_public_photo',
    )
    .eq('tenant_id', club.id)
    .eq('id', id)
    .maybeSingle();
  if (!athlete || athlete.status === 'removido') notFound();

  const seePersonal = can(role, 'athletes.personal.view');
  const manageConsent = can(role, 'athletes.consent.manage');
  const manageSquad = can(role, 'athletes.squad.manage');

  const [priv, guardians, consents, entries, squads, logs] = await Promise.all([
    seePersonal
      ? supabase.from('athlete_private').select('birth_date').eq('id', id).maybeSingle()
      : Promise.resolve({ data: null }),
    seePersonal
      ? supabase
          .from('guardian_links')
          .select('relationship, guardians(id, full_name, email, phone)')
          .eq('athlete_id', id)
      : Promise.resolve({ data: null }),
    seePersonal
      ? supabase
          .from('consents')
          .select('id, scope, granted, method, terms_version, granted_at, revoked_at, document_url')
          .eq('athlete_id', id)
          .order('granted_at', { ascending: false })
      : Promise.resolve({ data: null }),
    supabase
      .from('squad_entries')
      .select('id, shirt_number, joined_on, left_on, squads(name)')
      .eq('athlete_id', id)
      .order('joined_on', { ascending: false }),
    manageSquad
      ? supabase.from('squads').select('id, name').eq('tenant_id', club.id).order('name')
      : Promise.resolve({ data: null }),
    can(role, 'club.audit.view')
      ? supabase
          .from('access_logs')
          .select('id, action, at')
          .eq('athlete_id', id)
          .order('at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: null }),
  ]);

  const { data: links } = manageConsent
    ? await supabase
        .from('consent_requests')
        .select('id, scopes, expires_at')
        .eq('athlete_id', id)
        .is('used_at', null)
        .is('cancelled_at', null)
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
    : { data: null };
  const pendingLinks = (links ?? []) as { id: string; scopes: string[]; expires_at: string }[];

  // Toda abertura de dados pessoais fica registrada (LGPD).
  if (seePersonal)
    await supabase.rpc('log_athlete_access', { p_athlete: id, p_action: 'view_personal' });

  const birth = (priv.data as { birth_date: string } | null)?.birth_date ?? null;
  const guardianRows = (
    (guardians.data ?? []) as unknown as {
      relationship: string;
      guardians: {
        id: string;
        full_name: string;
        email: string | null;
        phone: string | null;
      } | null;
    }[]
  ).flatMap((g) => (g.guardians ? [{ relationship: g.relationship, ...g.guardians }] : []));
  const consentRows = (consents.data ?? []) as {
    id: string;
    scope: string;
    granted: boolean;
    method: string;
    terms_version: string;
    granted_at: string;
    revoked_at: string | null;
    document_url: string | null;
  }[];
  const entryRows = (entries.data ?? []) as unknown as {
    id: string;
    shirt_number: number | null;
    joined_on: string;
    left_on: string | null;
    squads: { name: string } | null;
  }[];
  const mode = athlete.privacy_public_name as PublicNameMode;
  const shownAs = publicName({
    fullName: athlete.full_name,
    displayName: athlete.display_name,
    mode,
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader eyebrow="Atleta" title={athlete.full_name}>
        <Link href={`/${slug}/elenco`} className="text-sm text-muted underline underline-offset-4">
          Voltar ao elenco
        </Link>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Perfil esportivo">
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="eyebrow">Apelido</dt>
              <dd>{athlete.display_name ?? 'Não informado'}</dd>
            </div>
            <div>
              <dt className="eyebrow">Posição</dt>
              <dd>{positionLabel(athlete.primary_position) || 'A definir'}</dd>
            </div>
            <div>
              <dt className="eyebrow">Pé dominante</dt>
              <dd>{athlete.dominant_foot ?? 'A definir'}</dd>
            </div>
            <div>
              <dt className="eyebrow">Status</dt>
              <dd>{athlete.status}</dd>
            </div>
          </dl>
        </Panel>

        {seePersonal && (
          <Panel title="Dados pessoais">
            <div className="flex flex-col gap-4 text-sm">
              <p>
                <span className="eyebrow block">Nascimento</span>
                {birth ? `${fmtDate(birth)} (${age(birth)} anos)` : 'Não informado'}
              </p>
              <div>
                <span className="eyebrow block">Responsáveis</span>
                {guardianRows.length === 0 ? (
                  <p className="text-warning">Nenhum responsável vinculado.</p>
                ) : (
                  <ul className="flex flex-col gap-1">
                    {guardianRows.map((g) => (
                      <li key={g.id}>
                        {g.full_name} <span className="text-muted">({g.relationship})</span>
                        <span className="block text-muted">
                          {[g.email, g.phone].filter(Boolean).join(' · ')}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <p className="text-xs text-muted">Este acesso foi registrado no log do atleta.</p>
            </div>
          </Panel>
        )}
      </div>

      {seePersonal && (
        <Panel title="Consentimentos">
          <div className="flex flex-col gap-6">
            <DataTable
              caption="Consentimentos do responsável"
              rows={consentRows}
              rowKey={(r) => r.id}
              empty={
                <EmptyState title="Nenhum consentimento registrado.">
                  Sem o consentimento de cadastro, os dados do atleta não devem ser usados em
                  análises.
                </EmptyState>
              }
              columns={[
                {
                  key: 'scope',
                  header: 'Finalidade',
                  render: (r) => SCOPE_LABELS[r.scope] ?? r.scope,
                },
                {
                  key: 'st',
                  header: 'Situação',
                  render: (r) =>
                    r.revoked_at ? (
                      <Badge>Revogado</Badge>
                    ) : r.granted ? (
                      <Badge tone="success">Autorizado</Badge>
                    ) : (
                      <Badge tone="danger">Negado</Badge>
                    ),
                },
                {
                  key: 'when',
                  header: 'Registro',
                  hideOnMobile: true,
                  render: (r) =>
                    `${fmtDateTime(r.granted_at)} · termo ${r.terms_version}${r.revoked_at ? ` · revogado em ${fmtDateTime(r.revoked_at)}` : ''}`,
                },
                ...(manageConsent
                  ? [
                      {
                        key: 'acao',
                        header: '',
                        align: 'right' as const,
                        render: (r: (typeof consentRows)[number]) =>
                          r.revoked_at || !r.granted ? null : (
                            <form action={revokeConsent.bind(null, slug, r.id)}>
                              <button type="submit" className="min-h-11 text-sm text-danger">
                                Revogar
                              </button>
                            </form>
                          ),
                      },
                    ]
                  : []),
              ]}
            />
            {manageConsent && pendingLinks.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-line pt-4 text-sm">
                <p className="eyebrow">Links aguardando resposta</p>
                <ul className="flex flex-col divide-y divide-line">
                  {pendingLinks.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                      <span>
                        {l.scopes.map((sc) => SCOPE_LABELS[sc] ?? sc).join(', ')}
                        <span className="block text-muted">
                          expira em {fmtDateTime(l.expires_at)}
                        </span>
                      </span>
                      <form action={cancelConsentLink.bind(null, slug, l.id)}>
                        <button type="submit" className="min-h-11 text-sm text-danger">
                          Cancelar link
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {manageConsent && guardianRows.length > 0 && (
              <details className="border-t border-line pt-4">
                <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.06em] text-accent">
                  Enviar link ao responsável
                </summary>
                <div className="pt-4">
                  <ConsentLinkForm
                    slug={slug}
                    athleteId={id}
                    athleteName={
                      athlete.display_name ?? athlete.full_name.split(' ')[0] ?? athlete.full_name
                    }
                    guardians={guardianRows.map((g) => ({ id: g.id, name: g.full_name }))}
                  />
                </div>
              </details>
            )}
            {manageConsent && (
              <details className="border-t border-line pt-4">
                <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.06em] text-accent">
                  Registrar consentimento
                </summary>
                <div className="pt-4">
                  <ActionForm action={registerConsent.bind(null, slug, id)} submitLabel="Registrar">
                    <div className="grid gap-4 md:grid-cols-2">
                      <SelectField
                        label="Finalidade"
                        name="scope"
                        required
                        placeholder="Escolha"
                        options={CONSENT_SCOPES.map((s) => ({
                          value: s,
                          label: SCOPE_LABELS[s] ?? s,
                        }))}
                      />
                      <SelectField
                        label="Resposta"
                        name="granted"
                        required
                        defaultValue="sim"
                        options={[
                          { value: 'sim', label: 'Autorizou' },
                          { value: 'nao', label: 'Não autorizou' },
                        ]}
                      />
                      <SelectField
                        label="Forma"
                        name="method"
                        required
                        defaultValue="termo_digitalizado"
                        options={[
                          { value: 'termo_digitalizado', label: 'Termo assinado e digitalizado' },
                          { value: 'link_digital', label: 'Aceite por link' },
                        ]}
                      />
                      <SelectField
                        label="Responsável"
                        name="guardian_id"
                        placeholder="Não informado"
                        options={guardianRows.map((g) => ({ value: g.id, label: g.full_name }))}
                      />
                      <Field
                        label="Versão do termo *"
                        name="terms_version"
                        required
                        defaultValue="v1"
                      />
                      <Field
                        label="Link do documento"
                        name="document_url"
                        type="url"
                        hint="https://... onde o termo assinado está guardado"
                      />
                    </div>
                  </ActionForm>
                </div>
              </details>
            )}
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Elencos">
          <div className="flex flex-col gap-4">
            {entryRows.length === 0 ? (
              <p className="text-sm text-muted">Ainda não está em nenhum elenco.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-line text-sm">
                {entryRows.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      {e.squads?.name}
                      {e.shirt_number !== null ? ` · camisa ${e.shirt_number}` : ''}
                      <span className="block text-muted">
                        desde {fmtDate(e.joined_on)}
                        {e.left_on ? ` até ${fmtDate(e.left_on)}` : ''}
                      </span>
                    </span>
                    {manageSquad && !e.left_on && (
                      <form action={leaveSquad.bind(null, slug, e.id)}>
                        <button type="submit" className="min-h-11 text-sm text-danger">
                          Encerrar
                        </button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {manageSquad && (squads.data ?? []).length > 0 && (
              <ActionForm
                action={addToSquad.bind(null, slug, id)}
                submitLabel="Adicionar ao elenco"
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    label="Elenco"
                    name="squad_id"
                    required
                    placeholder="Escolha"
                    options={(squads.data ?? []).map((s) => ({
                      value: s.id as string,
                      label: s.name as string,
                    }))}
                  />
                  <Field label="Camisa" name="shirt_number" type="number" min={0} max={99} />
                </div>
              </ActionForm>
            )}
          </div>
        </Panel>

        <Panel title="Privacidade">
          <div className="flex flex-col gap-4 text-sm">
            <p>
              Em telas públicas aparece como: <strong>{shownAs ?? 'não aparece'}</strong>
            </p>
            {can(role, 'athletes.privacy.manage') && (
              <form action={savePrivacy.bind(null, slug, id)} className="flex flex-col gap-4">
                <SelectField
                  label="Nome público"
                  name="public_name"
                  defaultValue={mode}
                  options={PUBLIC_NAME_MODES.map((m) => ({ value: m, label: NAME_MODE_LABELS[m] }))}
                />
                <label className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    name="public_photo"
                    defaultChecked={athlete.privacy_public_photo}
                    className="size-5 accent-[var(--c-accent)]"
                  />
                  Mostrar foto em público (exige consentimento de imagem pública)
                </label>
                <div>
                  <Button type="submit" variant="secondary">
                    Salvar privacidade
                  </Button>
                </div>
              </form>
            )}
          </div>
        </Panel>
      </div>

      {can(role, 'club.audit.view') && (
        <Panel title="Últimos acessos aos dados pessoais">
          {(logs.data ?? []).length === 0 ? (
            <p className="text-sm text-muted">Nenhum acesso anterior registrado.</p>
          ) : (
            <ul className="flex flex-col gap-1 text-sm text-muted">
              {(logs.data ?? []).map((l) => (
                <li key={String(l.id)}>
                  {fmtDateTime(l.at as string)} · {l.action as string}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {can(role, 'athletes.erasure.handle') && (
        <Panel title="Exclusão de dados">
          <div className="flex flex-col gap-4">
            <p className="max-w-prose text-sm text-muted">
              Atende ao pedido de eliminação do responsável. Nome, nascimento, responsáveis e
              documentos são apagados e o atleta vira um registro anônimo. Estatísticas de partidas
              permanecem sem identificação. Não dá para desfazer.
            </p>
            <ActionForm
              action={anonymizeAthlete.bind(null, slug, id)}
              submitLabel="Anonimizar atleta"
              variant="danger"
            >
              <Field
                label="Digite EXCLUIR para confirmar"
                name="confirm"
                autoComplete="off"
                required
              />
            </ActionForm>
          </div>
        </Panel>
      )}
    </div>
  );
}
