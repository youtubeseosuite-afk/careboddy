-- Fil: supabase/migrations/20261230220000_procedurer_uden_godkendelse.sql
-- Status: NY
-- Uploadede procedurer gælder med det samme. Kladder og godkendelse fjernes.
-- Køres én gang i Supabase under SQL Editor, FØR pull requesten merges.
-- Procedurer, der allerede ligger som kladde, bliver taget i brug.
--
--   * Samme filnavn som før = ny version. Den gamle tages ud af brug.
--   * Er indholdet det samme som før, sker der ingenting.

begin;

drop function public.approve_procedure_version(uuid);
drop function public.delete_procedure_draft(uuid);
drop function public.create_procedure_draft(uuid, text, text, jsonb, uuid);

-- Retter en fejl i den forrige fil: "id" pegede på versionen i stedet for
-- proceduren, så ingen kunne se procedurernes navne.
drop policy "Se procedurer" on public.procedures;
create policy "Se procedurer" on public.procedures
  for select to authenticated using (
    exists (
      select 1 from public.procedure_versions v
      where v.procedure_id = procedures.id
    )
  );

drop policy "Leder retter punkter i kladder" on public.procedure_points;
revoke update (heading, simple_text) on public.procedure_points from authenticated;
alter table public.procedure_points drop column simple_text;

alter table public.procedures add column file_name text;
update public.procedures p set file_name = (
  select v.source_filename from public.procedure_versions v
  where v.procedure_id = p.id order by v.version desc limit 1
);
alter table public.procedures alter column file_name set not null;
create index procedures_file_idx on public.procedures (organization_id, lower(file_name));

update public.procedure_versions v
  set status = 'approved', approved_by = v.created_by, approved_at = now()
  where v.status = 'draft'
    and v.version = (
      select max(x.version) from public.procedure_versions x
      where x.procedure_id = v.procedure_id
    )
    and not exists (
      select 1 from public.procedure_versions x
      where x.procedure_id = v.procedure_id and x.status = 'approved'
    );

-- Gemmer en procedure og tager den i brug. Svarer new, updated eller unchanged.
create function public.publish_procedure(
  p_org uuid, p_title text, p_filename text, p_points jsonb
)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_procedure uuid;
  v_current uuid;
  v_version uuid;
  v_number integer;
  v_result text := 'updated';
begin
  if not private.can_edit(p_org) then
    raise exception 'Ingen adgang.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_points) is distinct from 'array'
     or jsonb_array_length(p_points) not between 1 and 300 then
    raise exception 'Proceduren skal have mellem 1 og 300 punkter.';
  end if;

  -- To uploads af det samme filnavn må ikke køre samtidig.
  perform pg_advisory_xact_lock(
    hashtextextended(p_org::text || '/' || lower(p_filename), 0)
  );

  select id into v_procedure from public.procedures
    where organization_id = p_org and lower(file_name) = lower(p_filename)
    order by created_at desc limit 1;

  if v_procedure is null then
    insert into public.procedures (organization_id, title, file_name)
      values (p_org, trim(p_title), p_filename) returning id into v_procedure;
    v_result := 'new';
  else
    perform 1 from public.procedures where id = v_procedure for update;
    select id into v_current from public.procedure_versions
      where procedure_id = v_procedure and status = 'approved';
    if v_current is not null and p_points = (
      select jsonb_agg(
        jsonb_build_object('heading', heading, 'text', original_text)
        order by position
      ) from public.procedure_points where version_id = v_current
    ) then
      return 'unchanged';
    end if;
    update public.procedure_versions set status = 'archived'
      where procedure_id = v_procedure and status = 'approved';
  end if;

  select coalesce(max(version), 0) + 1 into v_number
    from public.procedure_versions where procedure_id = v_procedure;

  insert into public.procedure_versions
      (procedure_id, organization_id, version, status, source_filename,
       created_by, approved_by, approved_at)
    values (v_procedure, p_org, v_number, 'approved', p_filename,
            auth.uid(), auth.uid(), now())
    returning id into v_version;

  insert into public.procedure_points
      (version_id, organization_id, position, heading, original_text)
    select v_version, p_org, item.nr, item.value ->> 'heading', item.value ->> 'text'
    from jsonb_array_elements(p_points) with ordinality as item (value, nr);

  return v_result;
end;
$$;

-- Tager en procedure ud af brug. Den kan tages i brug igen ved at uploade filen.
create function public.retire_procedure(p_procedure uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.procedures
    where id = p_procedure for update;
  if not found or not private.can_edit(v_org) then
    raise exception 'Ingen adgang.' using errcode = '42501';
  end if;
  update public.procedure_versions set status = 'archived'
    where procedure_id = p_procedure and status = 'approved';
end;
$$;

revoke all on function
  public.publish_procedure(uuid, text, text, jsonb),
  public.retire_procedure(uuid)
  from public, anon;
grant execute on function
  public.publish_procedure(uuid, text, text, jsonb),
  public.retire_procedure(uuid)
  to authenticated;

commit;
