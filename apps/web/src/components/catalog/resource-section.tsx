import { can } from '@central/permissions';
import { DataTable, EmptyState, Panel } from '@central/ui';
import { deleteResource } from '@/lib/catalog/actions';
import { RESOURCES, type LookupKey, type ResourceKey } from '@/lib/catalog/resources';
import { loadClub } from '@/lib/club/load';
import { createSupabaseServer } from '@/lib/supabase/server';
import { ResourceForm, type ResolvedField } from './resource-form';

const LOOKUPS: Record<LookupKey, { table: string; label: string; order: string }> = {
  seasons: { table: 'seasons', label: 'name', order: 'starts_on' },
  categories: { table: 'categories', label: 'name', order: 'name' },
  competitions: { table: 'competitions', label: 'name', order: 'name' },
  opponents: { table: 'opponents', label: 'name', order: 'name' },
  venues: { table: 'venues', label: 'name', order: 'name' },
};

/** Lista + formulário de um cadastro do clube. Quem não pode editar só vê a lista. */
export async function ResourceSection({ slug, resource }: { slug: string; resource: ResourceKey }) {
  const def = RESOURCES[resource];
  const { club, role } = await loadClub(slug);
  if (!can(role, def.viewAction)) return null;
  const canEdit = can(role, def.editAction);
  const supabase = await createSupabaseServer();

  const { data } = await supabase
    .from(def.table)
    .select(def.select)
    .eq('tenant_id', club.id)
    .order(def.orderBy.column, { ascending: def.orderBy.ascending });
  const rows = (data ?? []) as unknown as Record<string, unknown>[];

  let fields: ResolvedField[] = [];
  if (canEdit) {
    fields = await Promise.all(
      def.fields.map(async (f): Promise<ResolvedField> => {
        if (typeof f.options !== 'string') return f as ResolvedField;
        const l = LOOKUPS[f.options];
        const { data: opts } = await supabase
          .from(l.table)
          .select(`id, ${l.label}`)
          .eq('tenant_id', club.id)
          .order(l.order);
        return {
          ...f,
          options: ((opts ?? []) as unknown as Record<string, string>[]).map((o) => ({
            value: o.id ?? '',
            label: o[l.label] ?? '',
          })),
        };
      }),
    );
  }

  return (
    <Panel title={`${def.plural} (${rows.length})`}>
      <div className="flex flex-col gap-6">
        <DataTable<Record<string, unknown>>
          caption={def.plural}
          rows={rows}
          rowKey={(r) => String(r.id)}
          empty={<EmptyState title={def.empty} />}
          columns={[
            ...def.columns.map((c, i) => ({
              key: String(i),
              header: c.header,
              render: (r: Record<string, unknown>) => c.value(r),
              ...(c.hideOnMobile ? { hideOnMobile: true } : {}),
            })),
            ...(canEdit
              ? [
                  {
                    key: 'acoes',
                    header: '',
                    align: 'right' as const,
                    render: (r: Record<string, unknown>) => (
                      <form action={deleteResource.bind(null, slug, resource, String(r.id))}>
                        <button
                          type="submit"
                          className="min-h-11 text-sm text-danger"
                          aria-label={`Excluir ${def.singular.toLowerCase()}`}
                        >
                          Excluir
                        </button>
                      </form>
                    ),
                  },
                ]
              : []),
          ]}
        />
        {canEdit && (
          <details className="border-t border-line pt-4">
            <summary className="cursor-pointer text-sm font-semibold uppercase tracking-[0.06em] text-accent">
              Cadastrar {def.singular.toLowerCase()}
            </summary>
            <div className="pt-4">
              <ResourceForm slug={slug} resource={resource} fields={fields} submitLabel="Salvar" />
            </div>
          </details>
        )}
      </div>
    </Panel>
  );
}
