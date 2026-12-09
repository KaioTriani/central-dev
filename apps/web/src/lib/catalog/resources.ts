import type { Action } from '@central/permissions';

/**
 * Registro dos cadastros simples do clube. Cada recurso declara tabela, permissões,
 * campos do formulário, conversão para a linha do banco e colunas da listagem.
 * A permissão é checada no servidor e de novo pelo RLS no banco.
 */

export type LookupKey = 'seasons' | 'categories' | 'competitions' | 'opponents' | 'venues';

export interface FieldSpec {
  name: string;
  label: string;
  type: 'text' | 'date' | 'datetime' | 'number' | 'select' | 'checkbox';
  required?: boolean;
  hint?: string;
  /** opções fixas ou cadastro do próprio clube */
  options?: { value: string; label: string }[] | LookupKey;
  min?: number;
  max?: number;
}

export type FormValues = Record<string, string | number | boolean | null>;

export interface Column {
  header: string;
  value: (row: Record<string, unknown>) => string;
  align?: 'right';
  hideOnMobile?: boolean;
}

export interface ResourceDef {
  table: string;
  singular: string;
  plural: string;
  viewAction: Action;
  editAction: Action;
  fields: FieldSpec[];
  select: string;
  orderBy: { column: string; ascending: boolean };
  toRow: (v: FormValues) => Record<string, unknown>;
  columns: Column[];
  empty: string;
}

const rel = (row: Record<string, unknown>, key: string): string => {
  const value = row[key] as { name?: string } | { name?: string }[] | null | undefined;
  const one = Array.isArray(value) ? value[0] : value;
  return one?.name ?? '';
};

const dateBr = (iso: unknown) =>
  typeof iso === 'string' && iso
    ? new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('pt-BR')
    : '';

const dateTimeBr = (iso: unknown) =>
  typeof iso === 'string' && iso
    ? new Date(iso).toLocaleString('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Fortaleza',
      })
    : '';

const str = (v: FormValues[string] | undefined) => (v === null || v === '' ? null : String(v));
const num = (v: FormValues[string] | undefined) => (v === null || v === '' ? null : Number(v));

/** "2027-03-01T15:00" do formulário, no fuso de João Pessoa (UTC-3, sem horário de verão). */
const localToIso = (v: FormValues[string] | undefined) => (v ? `${String(v)}:00-03:00` : null);

export type ResourceKey =
  'seasons' | 'categories' | 'competitions' | 'opponents' | 'venues' | 'staff' | 'calendar';

export const RESOURCES: Record<ResourceKey, ResourceDef> = {
  seasons: {
    table: 'seasons',
    singular: 'Temporada',
    plural: 'Temporadas',
    viewAction: 'catalog.seasons.view',
    editAction: 'catalog.seasons.edit',
    fields: [
      { name: 'name', label: 'Nome', type: 'text', required: true, hint: 'Ex.: 2027' },
      { name: 'starts_on', label: 'Início', type: 'date', required: true },
      { name: 'ends_on', label: 'Fim', type: 'date', required: true },
      { name: 'is_current', label: 'Temporada atual', type: 'checkbox' },
    ],
    select: 'id, name, starts_on, ends_on, is_current',
    orderBy: { column: 'starts_on', ascending: false },
    toRow: (v) => ({
      name: str(v.name),
      starts_on: str(v.starts_on),
      ends_on: str(v.ends_on),
      is_current: v.is_current === true,
    }),
    columns: [
      { header: 'Temporada', value: (r) => `${r.name as string}${r.is_current ? ' (atual)' : ''}` },
      { header: 'Início', value: (r) => dateBr(r.starts_on) },
      { header: 'Fim', value: (r) => dateBr(r.ends_on), hideOnMobile: true },
    ],
    empty: 'Nenhuma temporada cadastrada.',
  },
  categories: {
    table: 'categories',
    singular: 'Categoria',
    plural: 'Categorias',
    viewAction: 'catalog.seasons.view',
    editAction: 'catalog.seasons.edit',
    fields: [
      { name: 'name', label: 'Nome', type: 'text', required: true, hint: 'Ex.: Sub-15' },
      {
        name: 'birth_year_min',
        label: 'Nascidos a partir de',
        type: 'number',
        min: 1990,
        max: 2030,
      },
      { name: 'birth_year_max', label: 'Nascidos até', type: 'number', min: 1990, max: 2030 },
      {
        name: 'gender',
        label: 'Gênero',
        type: 'select',
        options: [
          { value: 'masculino', label: 'Masculino' },
          { value: 'feminino', label: 'Feminino' },
          { value: 'misto', label: 'Misto' },
        ],
      },
    ],
    select: 'id, name, birth_year_min, birth_year_max, gender',
    orderBy: { column: 'name', ascending: true },
    toRow: (v) => ({
      sport_id: 'football',
      name: str(v.name),
      birth_year_min: num(v.birth_year_min),
      birth_year_max: num(v.birth_year_max),
      gender: str(v.gender),
    }),
    columns: [
      { header: 'Categoria', value: (r) => r.name as string },
      {
        header: 'Nascimento',
        value: (r) =>
          r.birth_year_min || r.birth_year_max
            ? `${(r.birth_year_min as number | null) ?? '...'} a ${(r.birth_year_max as number | null) ?? '...'}`
            : '',
      },
      { header: 'Gênero', value: (r) => (r.gender as string | null) ?? '', hideOnMobile: true },
    ],
    empty: 'Nenhuma categoria cadastrada.',
  },
  competitions: {
    table: 'competitions',
    singular: 'Competição',
    plural: 'Competições',
    viewAction: 'catalog.seasons.view',
    editAction: 'catalog.seasons.edit',
    fields: [
      { name: 'name', label: 'Nome', type: 'text', required: true },
      { name: 'organizer', label: 'Organizador', type: 'text', hint: 'Ex.: federação estadual' },
      { name: 'season_id', label: 'Temporada', type: 'select', options: 'seasons' },
      { name: 'category_id', label: 'Categoria', type: 'select', options: 'categories' },
      {
        name: 'period_minutes',
        label: 'Minutos por tempo',
        type: 'number',
        min: 5,
        max: 60,
        hint: 'Conforme o regulamento. Deixe vazio se não souber.',
      },
      {
        name: 'max_substitutions',
        label: 'Limite de substituições',
        type: 'number',
        min: 0,
        max: 30,
      },
    ],
    select: 'id, name, organizer, rules_overrides, seasons(name), categories(name)',
    orderBy: { column: 'name', ascending: true },
    toRow: (v) => ({
      name: str(v.name),
      organizer: str(v.organizer),
      season_id: str(v.season_id),
      category_id: str(v.category_id),
      rules_overrides: {
        period_minutes: num(v.period_minutes),
        max_substitutions: num(v.max_substitutions),
      },
    }),
    columns: [
      { header: 'Competição', value: (r) => r.name as string },
      { header: 'Temporada', value: (r) => rel(r, 'seasons') },
      { header: 'Categoria', value: (r) => rel(r, 'categories'), hideOnMobile: true },
      {
        header: 'Tempo',
        hideOnMobile: true,
        value: (r) => {
          const m = (r.rules_overrides as { period_minutes?: number | null } | null)
            ?.period_minutes;
          return m ? `2 x ${m} min` : 'a informar';
        },
      },
    ],
    empty: 'Nenhuma competição cadastrada.',
  },
  opponents: {
    table: 'opponents',
    singular: 'Adversário',
    plural: 'Adversários',
    viewAction: 'catalog.opponents.view',
    editAction: 'catalog.opponents.edit',
    fields: [
      { name: 'name', label: 'Nome', type: 'text', required: true },
      { name: 'short_name', label: 'Sigla ou nome curto', type: 'text' },
      { name: 'city', label: 'Cidade', type: 'text' },
    ],
    select: 'id, name, short_name, city',
    orderBy: { column: 'name', ascending: true },
    toRow: (v) => ({ name: str(v.name), short_name: str(v.short_name), city: str(v.city) }),
    columns: [
      { header: 'Adversário', value: (r) => r.name as string },
      { header: 'Sigla', value: (r) => (r.short_name as string | null) ?? '', hideOnMobile: true },
      { header: 'Cidade', value: (r) => (r.city as string | null) ?? '' },
    ],
    empty: 'Nenhum adversário cadastrado.',
  },
  venues: {
    table: 'venues',
    singular: 'Local',
    plural: 'Locais',
    viewAction: 'catalog.opponents.view',
    editAction: 'catalog.opponents.edit',
    fields: [
      { name: 'name', label: 'Nome do campo', type: 'text', required: true },
      { name: 'city', label: 'Cidade', type: 'text' },
      { name: 'pitch_length_m', label: 'Comprimento (m)', type: 'number', min: 40, max: 130 },
      { name: 'pitch_width_m', label: 'Largura (m)', type: 'number', min: 25, max: 100 },
      {
        name: 'surface',
        label: 'Piso',
        type: 'select',
        options: [
          { value: 'grama natural', label: 'Grama natural' },
          { value: 'grama sintética', label: 'Grama sintética' },
          { value: 'terra', label: 'Terra' },
        ],
      },
    ],
    select: 'id, name, city, pitch_length_m, pitch_width_m, surface',
    orderBy: { column: 'name', ascending: true },
    toRow: (v) => ({
      name: str(v.name),
      city: str(v.city),
      pitch_length_m: num(v.pitch_length_m),
      pitch_width_m: num(v.pitch_width_m),
      surface: str(v.surface),
    }),
    columns: [
      { header: 'Local', value: (r) => r.name as string },
      { header: 'Cidade', value: (r) => (r.city as string | null) ?? '' },
      {
        header: 'Medidas',
        hideOnMobile: true,
        value: (r) =>
          r.pitch_length_m && r.pitch_width_m
            ? `${String(r.pitch_length_m)} x ${String(r.pitch_width_m)} m`
            : '',
      },
    ],
    empty: 'Nenhum local cadastrado.',
  },
  staff: {
    table: 'staff_members',
    singular: 'Integrante',
    plural: 'Comissão técnica',
    viewAction: 'catalog.staff.view',
    editAction: 'catalog.staff.edit',
    fields: [
      { name: 'name', label: 'Nome', type: 'text', required: true },
      {
        name: 'function',
        label: 'Função',
        type: 'text',
        required: true,
        hint: 'Ex.: Treinador, Preparador de goleiros',
      },
      { name: 'license_number', label: 'Licença (opcional)', type: 'text' },
    ],
    select: 'id, name, function, license_number',
    orderBy: { column: 'name', ascending: true },
    toRow: (v) => ({
      name: str(v.name),
      function: str(v.function),
      license_number: str(v.license_number),
    }),
    columns: [
      { header: 'Nome', value: (r) => r.name as string },
      { header: 'Função', value: (r) => r.function as string },
      {
        header: 'Licença',
        value: (r) => (r.license_number as string | null) ?? '',
        hideOnMobile: true,
      },
    ],
    empty: 'Comissão técnica ainda não cadastrada.',
  },
  calendar: {
    table: 'calendar_events',
    singular: 'Compromisso',
    plural: 'Compromissos',
    viewAction: 'catalog.calendar.view',
    editAction: 'catalog.calendar.edit',
    fields: [
      {
        name: 'type',
        label: 'Tipo',
        type: 'select',
        required: true,
        options: [
          { value: 'jogo', label: 'Jogo' },
          { value: 'treino', label: 'Treino' },
          { value: 'reuniao', label: 'Reunião' },
          { value: 'outro', label: 'Outro' },
        ],
      },
      { name: 'title', label: 'Título', type: 'text', required: true },
      { name: 'starts_at', label: 'Data e hora', type: 'datetime', required: true },
      { name: 'opponent_id', label: 'Adversário', type: 'select', options: 'opponents' },
      { name: 'competition_id', label: 'Competição', type: 'select', options: 'competitions' },
      { name: 'venue_id', label: 'Local', type: 'select', options: 'venues' },
      { name: 'category_id', label: 'Categoria', type: 'select', options: 'categories' },
    ],
    select: 'id, type, title, starts_at, opponents(name), competitions(name), venues(name)',
    orderBy: { column: 'starts_at', ascending: true },
    toRow: (v) => ({
      type: str(v.type),
      title: str(v.title),
      starts_at: localToIso(v.starts_at),
      opponent_id: str(v.opponent_id),
      competition_id: str(v.competition_id),
      venue_id: str(v.venue_id),
      category_id: str(v.category_id),
    }),
    columns: [
      { header: 'Quando', value: (r) => dateTimeBr(r.starts_at) },
      {
        header: 'Compromisso',
        value: (r) =>
          rel(r, 'opponents')
            ? `${r.title as string} (x ${rel(r, 'opponents')})`
            : (r.title as string),
      },
      { header: 'Tipo', value: (r) => r.type as string, hideOnMobile: true },
      { header: 'Local', value: (r) => rel(r, 'venues'), hideOnMobile: true },
    ],
    empty: 'Nada no calendário.',
  },
};

export function isResourceKey(value: string): value is ResourceKey {
  return value in RESOURCES;
}
