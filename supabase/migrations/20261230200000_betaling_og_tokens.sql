-- Fil: supabase/migrations/20261230200000_betaling_og_tokens.sql
-- Status: NY
-- Betalingsdato på licensen og måling af AI-forbrug pr. arbejdsplads.
-- Køres én gang i Supabase under SQL Editor, FØR pull requesten merges.

begin;

-- Betalt til og med denne dato. Tom = ikke betalt endnu.
-- En overskredet dato lukker ikke for adgangen. Det gør status "paused".
alter table public.licenses add column paid_until date;

-- Én række pr. AI-kald. Der gemmes ikke, hvilken medarbejder der spurgte.
create table public.ai_usage (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  tool text not null,
  model text not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  created_at timestamptz not null default now()
);

create index ai_usage_org_time_idx on public.ai_usage (organization_id, created_at);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
grant all on public.ai_usage to service_role;

create policy "Admin ser AI-forbrug" on public.ai_usage
  for select to authenticated using ((select private.is_admin()));

-- Samlet forbrug pr. måned efter dansk tid.
create view public.ai_usage_monthly with (security_invoker = true) as
select
  organization_id,
  to_char(created_at at time zone 'Europe/Copenhagen', 'YYYY-MM') as month,
  count(*) as calls,
  sum(input_tokens) as input_tokens,
  sum(output_tokens) as output_tokens
from public.ai_usage
group by 1, 2;

revoke all on public.ai_usage_monthly from anon, authenticated;
grant select on public.ai_usage_monthly to authenticated, service_role;

commit;
