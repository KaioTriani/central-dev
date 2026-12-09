-- Fase 1, tarefa 35: o clube VF4 nasce VAZIO. Só identidade (nome e tema do site oficial).
-- Atletas, partidas e números são cadastrados pelo próprio clube. Escudo pendente (docs/perguntas.md, item 2).
insert into public.tenants (slug, name, short_name, is_demo, theme)
values (
  'vf4',
  'VF4 Futebol Clube',
  'VF4',
  false,
  '{
    "bg": "#000000", "surface": "#141414", "surface2": "#1d1d1d", "line": "#2e2e2e",
    "text": "#ffffff", "muted": "#a3a3a3", "accent": "#c8902f", "accentStrong": "#e0ad55",
    "onAccent": "#000000", "live": "#e5241b", "onLive": "#ffffff",
    "fontSans": "Saira", "fontSerif": "Source Serif 4"
  }'::jsonb
)
on conflict (slug) do nothing;

insert into public.tenant_sports (tenant_id, sport_id)
select id, 'football' from public.tenants where slug = 'vf4'
on conflict do nothing;

insert into public.subscriptions (tenant_id, plan_id, status)
select id, 'piloto', 'ativa' from public.tenants
where slug = 'vf4' and not exists (
  select 1 from public.subscriptions s join public.tenants t on t.id = s.tenant_id where t.slug = 'vf4'
);
