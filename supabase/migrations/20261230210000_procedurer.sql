-- Fil: supabase/migrations/20261230210000_procedurer.sql
-- Status: NY
-- Procedurer, versioner og punkter til Careboddy.
-- Køres én gang i Supabase under SQL Editor.
--
-- Regler, som databasen selv håndhæver:
--   * Medarbejdere ser kun godkendte procedurer på deres egen arbejdsplads.
--   * Den originale tekst kan ikke ændres efter upload.
--   * En godkendt version kan ikke rettes. Der skal uploades en ny version.
--   * Når en ny version godkendes, tages den gamle ud af brug med det samme.
--   * Kræver aktiv bruger og en licens, der ikke er på pause eller stoppet.

begin;

create table public.procedures (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (id, organization_id)
);
create index procedures_org_idx on public.procedures (organization_id);

create table public.procedure_versions (
  id uuid primary key default gen_random_uuid(),
  procedure_id uuid not null,
  organization_id uuid not null,
  version integer not null check (version > 0),
  status text not null default 'draft' check (status in ('draft', 'approved', 'archived')),
  source_filename text not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  unique (procedure_id, version),
  unique (id, organization_id),
  foreign key (procedure_id, organization_id)
    references public.procedures (id, organization_id) on delete cascade
);
create unique index procedure_versions_one_approved
  on public.procedure_versions (procedure_id) where status = 'approved';
create index procedure_versions_org_idx on public.procedure_versions (organization_id);

create table public.procedure_points (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  organization_id uuid not null,
  position integer not null check (position > 0),
  heading text not null,
  original_text text not null,
  simple_text text, -- den forenklede tekst, tom indtil den er skrevet
  unique (version_id, position),
  foreign key (version_id, organization_id)
    references public.procedure_versions (id, organization_id) on delete cascade
);
create index procedure_points_org_idx on public.procedure_points (organization_id);

-- ---------- Adgang ----------

create function private.can_edit(org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_leader(org) and private.has_access(org);
$$;
revoke all on function private.can_edit(uuid) from public;
grant execute on function private.can_edit(uuid) to authenticated, service_role;

alter table public.procedures enable row level security;
alter table public.procedure_versions enable row level security;
alter table public.procedure_points enable row level security;

revoke all on public.procedures, public.procedure_versions,
  public.procedure_points from anon, authenticated;
grant select on public.procedures, public.procedure_versions,
  public.procedure_points to authenticated;
grant update (heading, simple_text) on public.procedure_points to authenticated;
grant all on public.procedures, public.procedure_versions,
  public.procedure_points to service_role;

create policy "Se versioner" on public.procedure_versions
  for select to authenticated using (
    private.can_edit(organization_id)
    or (status = 'approved' and private.has_access(organization_id))
  );

-- De to næste følger versionen: kan man se en version, kan man se resten.
create policy "Se procedurer" on public.procedures
  for select to authenticated using (
    exists (select 1 from public.procedure_versions v where v.procedure_id = id)
  );
create policy "Se punkter" on public.procedure_points
  for select to authenticated using (
    exists (select 1 from public.procedure_versions v where v.id = version_id)
  );
create policy "Leder retter punkter i kladder" on public.procedure_points
  for update to authenticated
  using (
    private.can_edit(organization_id) and exists (
      select 1 from public.procedure_versions v
      where v.id = version_id and v.status = 'draft'
    )
  )
  with check (private.can_edit(organization_id));

-- ---------- Funktioner, som lederen bruger ----------

-- Gemmer en uploadet procedure som kladde. Alt gemmes, eller intet gemmes.
-- p_procedure udfyldes, når det er en ny version af en procedure, der findes.
create function public.create_procedure_draft(
  p_org uuid, p_title text, p_filename text, p_points jsonb,
  p_procedure uuid default null
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_procedure uuid := p_procedure;
  v_version uuid;
  v_number integer;
begin
  if not private.can_edit(p_org) then
    raise exception 'Ingen adgang.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_points) is distinct from 'array'
     or jsonb_array_length(p_points) not between 1 and 300 then
    raise exception 'Proceduren skal have mellem 1 og 300 punkter.';
  end if;

  if v_procedure is null then
    insert into public.procedures (organization_id, title)
      values (p_org, trim(p_title)) returning id into v_procedure;
  else
    perform 1 from public.procedures
      where id = v_procedure and organization_id = p_org for update;
    if not found then
      raise exception 'Proceduren findes ikke.' using errcode = '42501';
    end if;
  end if;

  select coalesce(max(version), 0) + 1 into v_number
    from public.procedure_versions where procedure_id = v_procedure;

  insert into public.procedure_versions
      (procedure_id, organization_id, version, source_filename, created_by)
    values (v_procedure, p_org, v_number, p_filename, auth.uid())
    returning id into v_version;

  insert into public.procedure_points
      (version_id, organization_id, position, heading, original_text)
    select v_version, p_org, item.nr, item.value ->> 'heading', item.value ->> 'text'
    from jsonb_array_elements(p_points) with ordinality as item (value, nr);

  return v_version;
end;
$$;

-- Sletter en kladde. Er det den eneste version, slettes proceduren også.
create function public.delete_procedure_draft(p_version uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.procedure_versions;
begin
  select * into v_row from public.procedure_versions
    where id = p_version for update;
  if not found or not private.can_edit(v_row.organization_id) then
    raise exception 'Ingen adgang.' using errcode = '42501';
  end if;
  if v_row.status <> 'draft' then
    raise exception 'Kun kladder kan slettes.' using hint = 'not_draft';
  end if;

  delete from public.procedure_versions where id = p_version;
  delete from public.procedures p where p.id = v_row.procedure_id
    and not exists (
      select 1 from public.procedure_versions v where v.procedure_id = p.id
    );
end;
$$;

-- Godkender en kladde og tager den tidligere version ud af brug.
create function public.approve_procedure_version(p_version uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.procedure_versions;
begin
  select * into v_row from public.procedure_versions where id = p_version;
  if not found or not private.can_edit(v_row.organization_id) then
    raise exception 'Ingen adgang.' using errcode = '42501';
  end if;

  -- Låser proceduren, så to ledere ikke kan godkende samtidig.
  perform 1 from public.procedures where id = v_row.procedure_id for update;
  select * into v_row from public.procedure_versions
    where id = p_version for update;
  if not found or v_row.status <> 'draft' then
    raise exception 'Kun kladder kan godkendes.' using hint = 'not_draft';
  end if;
  if exists (
    select 1 from public.procedure_points
    where version_id = p_version and coalesce(trim(simple_text), '') = ''
  ) then
    raise exception 'Alle punkter skal have en forenklet tekst.'
      using hint = 'missing_simple_text';
  end if;

  update public.procedure_versions set status = 'archived'
    where procedure_id = v_row.procedure_id and status = 'approved';
  update public.procedure_versions
    set status = 'approved', approved_by = auth.uid(), approved_at = now()
    where id = p_version;
end;
$$;

revoke all on function
  public.create_procedure_draft(uuid, text, text, jsonb, uuid),
  public.delete_procedure_draft(uuid),
  public.approve_procedure_version(uuid)
  from public, anon;
grant execute on function
  public.create_procedure_draft(uuid, text, text, jsonb, uuid),
  public.delete_procedure_draft(uuid),
  public.approve_procedure_version(uuid)
  to authenticated;

commit;
