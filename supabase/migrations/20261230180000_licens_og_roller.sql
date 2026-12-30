-- Fil: supabase/migrations/20261230180000_licens_og_roller.sql
-- Status: NY
-- Arbejdspladser, licenser, brugere og roller. Fælles for alle værktøjer.
-- Køres én gang i Supabase under SQL Editor.
--
-- Regler, som databasen selv håndhæver:
--   * En arbejdsplads kan ikke have flere aktive brugere, end licensen tillader.
--   * Licensen gælder i trin af 10 brugere (10, 20, 30 ...).
--   * En arbejdsplads kan ikke miste sin sidste aktive leder.
--   * Man kan kun se sin egen arbejdsplads.

begin;

create schema if not exists private;

-- ---------- Tabeller ----------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_at timestamptz not null default now()
);

create table public.licenses (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  seat_limit integer not null default 10 check (seat_limit > 0 and seat_limit % 10 = 0),
  status text not null default 'trial' check (status in ('trial', 'active', 'paused', 'ended')),
  valid_until date, -- tom = ingen slutdato
  created_at timestamptz not null default now()
);

create table public.members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  role text not null default 'employee' check (role in ('employee', 'leader')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index members_user_id_idx on public.members (user_id);

create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- ---------- Hjælpefunktioner til adgang ----------

create function private.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.platform_admins where user_id = (select auth.uid())
  );
$$;

create function private.is_member(org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.members
    where organization_id = org and user_id = (select auth.uid()) and active
  );
$$;

create function private.is_leader(org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.members
    where organization_id = org and user_id = (select auth.uid())
      and active and role = 'leader'
  );
$$;

-- Bruges af værktøjerne: aktiv bruger på en arbejdsplads med gyldig licens.
create function private.has_access(org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_member(org) and exists (
    select 1 from public.licenses
    where organization_id = org
      and status in ('trial', 'active')
      and (valid_until is null
           or valid_until >= (now() at time zone 'Europe/Copenhagen')::date)
  );
$$;

-- ---------- Brugerantal og sidste leder ----------

create function private.check_member()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  allowed integer;
  used integer;
begin
  -- Låser arbejdspladsen, så to samtidige ændringer ikke kan omgå reglerne.
  perform 1 from public.organizations where id = new.organization_id for update;

  if new.active and (tg_op = 'INSERT' or not old.active) then
    select seat_limit into allowed
      from public.licenses where organization_id = new.organization_id;
    select count(*) into used
      from public.members
      where organization_id = new.organization_id and active
        and user_id <> new.user_id;
    if used >= coalesce(allowed, 0) then
      raise exception 'Licensen har ikke plads til flere brugere.'
        using errcode = 'P0001', hint = 'seat_limit';
    end if;
  end if;

  if tg_op = 'UPDATE' and old.active and old.role = 'leader'
     and not (new.active and new.role = 'leader')
     and not exists (
       select 1 from public.members
       where organization_id = new.organization_id and active
         and role = 'leader' and user_id <> new.user_id
     ) then
    raise exception 'Arbejdspladsen skal have mindst én aktiv leder.'
      using errcode = 'P0001', hint = 'last_leader';
  end if;

  return new;
end;
$$;

create trigger members_check
  before insert or update on public.members
  for each row execute function private.check_member();

create function private.check_license()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform 1 from public.organizations where id = new.organization_id for update;
  if new.seat_limit < (
    select count(*) from public.members
    where organization_id = new.organization_id and active
  ) then
    raise exception 'Der er flere aktive brugere, end den nye licens tillader.'
      using errcode = 'P0001', hint = 'seats_in_use';
  end if;
  return new;
end;
$$;

create trigger licenses_check
  before update of seat_limit on public.licenses
  for each row execute function private.check_license();

-- ---------- Rettigheder ----------

alter table public.organizations enable row level security;
alter table public.licenses enable row level security;
alter table public.members enable row level security;
alter table public.platform_admins enable row level security;

revoke all on public.organizations, public.licenses, public.members,
  public.platform_admins from anon, authenticated;

grant select, insert, update on public.organizations, public.licenses to authenticated;
grant select on public.members, public.platform_admins to authenticated;
-- Lederen kan ændre navn, rolle og aktiv. Nye brugere oprettes kun via serveren.
grant update (full_name, role, active) on public.members to authenticated;
grant all on public.organizations, public.licenses, public.members,
  public.platform_admins to service_role;

revoke all on all functions in schema private from public;
grant usage on schema private to authenticated, service_role;
grant execute on function private.is_admin(), private.is_member(uuid),
  private.is_leader(uuid), private.has_access(uuid) to authenticated, service_role;

create policy "Se egen arbejdsplads" on public.organizations
  for select to authenticated
  using (private.is_member(id) or (select private.is_admin()));
create policy "Admin opretter arbejdspladser" on public.organizations
  for insert to authenticated with check ((select private.is_admin()));
create policy "Admin retter arbejdspladser" on public.organizations
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "Leder ser egen licens" on public.licenses
  for select to authenticated
  using (private.is_leader(organization_id) or (select private.is_admin()));
create policy "Admin opretter licenser" on public.licenses
  for insert to authenticated with check ((select private.is_admin()));
create policy "Admin retter licenser" on public.licenses
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "Se sig selv, leder ser alle" on public.members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_leader(organization_id)
    or (select private.is_admin())
  );
create policy "Leder retter egne brugere" on public.members
  for update to authenticated
  using (private.is_leader(organization_id) or (select private.is_admin()))
  with check (private.is_leader(organization_id) or (select private.is_admin()));

create policy "Se om man selv er admin" on public.platform_admins
  for select to authenticated using (user_id = (select auth.uid()));

commit;
