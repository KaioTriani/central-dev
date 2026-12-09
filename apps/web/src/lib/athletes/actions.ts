'use server';

import { CONSENT_SCOPES, FOOTBALL_POSITIONS, PUBLIC_NAME_MODES } from '@central/domain';
import { can } from '@central/permissions';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { loadClub } from '@/lib/club/load';
import { appUrl } from '@/lib/env';
import { createSupabaseServer } from '@/lib/supabase/server';

export interface ActionState {
  kind: 'idle' | 'ok' | 'error';
  message?: string;
  errors?: Record<string, string>;
  nonce?: number;
}

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createAthlete(
  slug: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.edit')) return { kind: 'error', message: 'Sem permissão.' };

  const v = {
    fullName: text(form, 'full_name'),
    displayName: text(form, 'display_name'),
    birthDate: text(form, 'birth_date'),
    position: text(form, 'position'),
    foot: text(form, 'foot'),
    guardianName: text(form, 'guardian_name'),
    guardianEmail: text(form, 'guardian_email').toLowerCase(),
    guardianPhone: text(form, 'guardian_phone'),
    relationship: text(form, 'relationship'),
  };
  const errors: Record<string, string> = {};
  if (v.fullName.length < 3) errors.full_name = 'Informe o nome completo.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.birthDate)) errors.birth_date = 'Informe a data de nascimento.';
  if (v.position && !FOOTBALL_POSITIONS.some((p) => p.code === v.position))
    errors.position = 'Posição inválida.';
  if (v.foot && !['direito', 'esquerdo', 'ambos'].includes(v.foot)) errors.foot = 'Opção inválida.';
  if (!v.guardianName) errors.guardian_name = 'Obrigatório para menores de idade.';
  if (!v.guardianEmail && !v.guardianPhone)
    errors.guardian_email = 'Informe e-mail ou telefone do responsável.';
  if (v.guardianEmail && !EMAIL.test(v.guardianEmail)) errors.guardian_email = 'E-mail inválido.';
  if (Object.keys(errors).length)
    return { kind: 'error', message: 'Confira os campos destacados.', errors };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('create_athlete', {
    p_tenant: club.id,
    p_full_name: v.fullName,
    p_display_name: v.displayName,
    p_birth_date: v.birthDate,
    p_position: v.position || null,
    p_dominant_foot: v.foot || null,
    p_guardian_name: v.guardianName,
    p_guardian_email: v.guardianEmail,
    p_guardian_phone: v.guardianPhone,
    p_relationship: v.relationship,
  });
  if (error || !data) {
    return {
      kind: 'error',
      message: error?.message.includes('nascimento')
        ? 'Data de nascimento inválida.'
        : 'Não foi possível cadastrar.',
    };
  }
  revalidatePath(`/${slug}`, 'layout');
  redirect(`/${slug}/elenco/${String(data)}`);
}

export async function registerConsent(
  slug: string,
  athleteId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.consent.manage')) return { kind: 'error', message: 'Sem permissão.' };

  const scope = text(form, 'scope');
  const granted = text(form, 'granted') === 'sim';
  const method = text(form, 'method');
  const termsVersion = text(form, 'terms_version');
  const documentUrl = text(form, 'document_url');
  const guardianId = text(form, 'guardian_id');
  if (!(CONSENT_SCOPES as readonly string[]).includes(scope))
    return { kind: 'error', message: 'Escolha a finalidade.' };
  if (!['termo_digitalizado', 'link_digital'].includes(method))
    return { kind: 'error', message: 'Escolha a forma.' };
  if (!termsVersion) return { kind: 'error', message: 'Informe a versão do termo.' };
  if (documentUrl && !/^https:\/\//.test(documentUrl))
    return { kind: 'error', message: 'O documento precisa ser um link https.' };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.from('consents').insert({
    tenant_id: club.id,
    athlete_id: athleteId,
    guardian_id: guardianId || null,
    scope,
    granted,
    method,
    terms_version: termsVersion,
    document_url: documentUrl || null,
  });
  if (error) return { kind: 'error', message: 'Não foi possível registrar.' };
  revalidatePath(`/${slug}`, 'layout');
  return { kind: 'ok', message: 'Consentimento registrado.', nonce: Date.now() };
}

export async function revokeConsent(slug: string, consentId: string) {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.consent.manage')) return;
  const supabase = await createSupabaseServer();
  await supabase
    .from('consents')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', consentId)
    .eq('tenant_id', club.id)
    .is('revoked_at', null);
  revalidatePath(`/${slug}`, 'layout');
}

export async function savePrivacy(slug: string, athleteId: string, form: FormData) {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.privacy.manage')) return;
  const mode = text(form, 'public_name');
  if (!(PUBLIC_NAME_MODES as readonly string[]).includes(mode)) return;
  const supabase = await createSupabaseServer();
  await supabase
    .from('athletes')
    .update({ privacy_public_name: mode, privacy_public_photo: form.get('public_photo') === 'on' })
    .eq('id', athleteId)
    .eq('tenant_id', club.id);
  revalidatePath(`/${slug}`, 'layout');
}

export async function createSquad(
  slug: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.squad.manage')) return { kind: 'error', message: 'Sem permissão.' };
  const name = text(form, 'name');
  const seasonId = text(form, 'season_id');
  const categoryId = text(form, 'category_id');
  if (!name || !seasonId || !categoryId)
    return { kind: 'error', message: 'Preencha nome, temporada e categoria.' };
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from('squads')
    .insert({ tenant_id: club.id, name, season_id: seasonId, category_id: categoryId });
  if (error) return { kind: 'error', message: 'Não foi possível criar o elenco.' };
  revalidatePath(`/${slug}`, 'layout');
  return { kind: 'ok', message: 'Elenco criado.', nonce: Date.now() };
}

export async function addToSquad(
  slug: string,
  athleteId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.squad.manage')) return { kind: 'error', message: 'Sem permissão.' };
  const squadId = text(form, 'squad_id');
  const numberRaw = text(form, 'shirt_number');
  const shirt = numberRaw ? Number(numberRaw) : null;
  if (!squadId) return { kind: 'error', message: 'Escolha o elenco.' };
  if (shirt !== null && (!Number.isInteger(shirt) || shirt < 0 || shirt > 99)) {
    return { kind: 'error', message: 'Número de 0 a 99.' };
  }
  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from('squad_entries')
    .insert({ tenant_id: club.id, squad_id: squadId, athlete_id: athleteId, shirt_number: shirt });
  if (error) {
    return {
      kind: 'error',
      message:
        error.code === '23505'
          ? 'Atleta já está neste elenco ou o número já tem dono.'
          : 'Não foi possível adicionar.',
    };
  }
  revalidatePath(`/${slug}`, 'layout');
  return { kind: 'ok', message: 'Adicionado ao elenco.', nonce: Date.now() };
}

export async function leaveSquad(slug: string, entryId: string) {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.squad.manage')) return;
  const supabase = await createSupabaseServer();
  await supabase
    .from('squad_entries')
    .update({ left_on: new Date().toISOString().slice(0, 10) })
    .eq('id', entryId)
    .eq('tenant_id', club.id);
  revalidatePath(`/${slug}`, 'layout');
}

export async function anonymizeAthlete(
  slug: string,
  athleteId: string,
  _prev: ActionState,
  form: FormData,
): Promise<ActionState> {
  const { role } = await loadClub(slug);
  if (!can(role, 'athletes.erasure.handle')) return { kind: 'error', message: 'Sem permissão.' };
  if (text(form, 'confirm') !== 'EXCLUIR')
    return { kind: 'error', message: 'Digite EXCLUIR para confirmar.' };
  const supabase = await createSupabaseServer();
  const { error } = await supabase.rpc('anonymize_athlete', { p_athlete: athleteId });
  if (error) return { kind: 'error', message: 'Não foi possível concluir.' };
  revalidatePath(`/${slug}`, 'layout');
  redirect(`/${slug}/elenco`);
}

export interface LinkState extends ActionState {
  url?: string;
}

export async function createConsentLink(
  slug: string,
  athleteId: string,
  _prev: LinkState,
  form: FormData,
): Promise<LinkState> {
  const { role } = await loadClub(slug);
  if (!can(role, 'athletes.consent.manage')) return { kind: 'error', message: 'Sem permissão.' };
  const guardianId = text(form, 'guardian_id');
  const scopes = form.getAll('scopes').map(String);
  const termsVersion = text(form, 'terms_version');
  if (!guardianId) return { kind: 'error', message: 'Escolha o responsável.' };
  if (!scopes.length || !scopes.every((s) => (CONSENT_SCOPES as readonly string[]).includes(s))) {
    return { kind: 'error', message: 'Marque ao menos uma finalidade.' };
  }
  if (!termsVersion) return { kind: 'error', message: 'Informe a versão do termo.' };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.rpc('create_consent_request', {
    p_athlete: athleteId,
    p_guardian: guardianId,
    p_scopes: scopes,
    p_terms_version: termsVersion,
  });
  if (error || !data) return { kind: 'error', message: 'Não foi possível gerar o link.' };
  revalidatePath(`/${slug}`, 'layout');
  return {
    kind: 'ok',
    message: 'Link gerado. Vale por 7 dias e só uma vez.',
    url: `${appUrl()}/consentimento/${String(data)}`,
  };
}

export async function cancelConsentLink(slug: string, requestId: string) {
  const { club, role } = await loadClub(slug);
  if (!can(role, 'athletes.consent.manage')) return;
  const supabase = await createSupabaseServer();
  await supabase
    .from('consent_requests')
    .update({ cancelled_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('tenant_id', club.id)
    .is('used_at', null);
  revalidatePath(`/${slug}`, 'layout');
}
