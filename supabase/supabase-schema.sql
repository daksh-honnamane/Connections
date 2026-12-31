create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 60),
  email text not null,
  account_type text not null check (account_type in ('volunteer', 'organization')),
  volunteer_interests text[] not null default '{}',
  volunteer_mode text not null default 'any',
  created_at timestamptz not null default now(),
  constraint profiles_volunteer_interests_check
    check (volunteer_interests <@ array['Food', 'Education', 'Environment', 'Community']::text[]),
  constraint profiles_volunteer_mode_check
    check (volunteer_mode in ('any', 'in_person', 'remote'))
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  description text not null default ''
    constraint organizations_description_length_check check (char_length(description) <= 500),
  created_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member_role text not null default 'manager' check (member_role in ('manager', 'staff')),
  status text not null default 'pending' check (status in ('pending', 'active', 'suspended')),
  primary key (organization_id, user_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_by uuid not null references auth.users (id),
  title text not null check (char_length(title) between 5 and 70),
  category text not null check (category in ('Food', 'Education', 'Environment', 'Community')),
  location text not null check (char_length(location) between 2 and 70),
  date date not null,
  time time not null,
  hours numeric(4, 1) not null check (hours between 0.5 and 12),
  capacity integer not null check (capacity between 1 and 250),
  description text not null check (char_length(description) between 20 and 300),
  status text not null default 'published' check (status in ('draft', 'published', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('registered', 'waitlist')),
  attended boolean not null default false,
  created_at timestamptz not null default now(),
  unique (project_id, user_id)
);

create index projects_public_listing_idx on public.projects (status, date);
create index projects_organization_idx on public.projects (organization_id);
create index registrations_project_idx on public.registrations (project_id, status);
create index registrations_user_idx on public.registrations (user_id);

create or replace function public.is_approved_org_member(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and o.status = 'approved'
  );
$$;

create or replace function public.has_project_registration(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.registrations r
    where r.project_id = target_project_id
      and r.user_id = (select auth.uid())
  );
$$;

create or replace function public.can_view_volunteer_profile(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_user_id = (select auth.uid())
    or exists (
      select 1
      from public.registrations r
      join public.projects p on p.id = r.project_id
      where r.user_id = target_user_id
        and public.is_approved_org_member(p.organization_id)
    );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_type text;
  new_organization_id uuid;
begin
  selected_type := case
    when new.raw_user_meta_data ->> 'account_type' = 'organization' then 'organization'
    else 'volunteer'
  end;

  insert into public.profiles (id, display_name, email, account_type, volunteer_interests, volunteer_mode)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'New member'), 60),
    new.email,
    selected_type,
    case when selected_type = 'volunteer'
      then array(
        select distinct interest
        from jsonb_array_elements_text(case
          when jsonb_typeof(new.raw_user_meta_data -> 'volunteer_interests') = 'array'
          then new.raw_user_meta_data -> 'volunteer_interests'
          else '[]'::jsonb
        end) as item(interest)
        where interest = any(array['Food', 'Education', 'Environment', 'Community']::text[])
      )
      else '{}'::text[]
    end,
    case
      when selected_type = 'volunteer'
        and new.raw_user_meta_data ->> 'volunteer_mode' in ('any', 'in_person', 'remote')
      then new.raw_user_meta_data ->> 'volunteer_mode'
      else 'any'
    end
  );

  if selected_type = 'organization' then
    insert into public.organizations (name, description, created_by)
    values (
      left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'organization_name'), ''), 'Organization application'), 100),
      left(trim(coalesce(new.raw_user_meta_data ->> 'organization_description', '')), 500),
      new.id
    )
    returning id into new_organization_id;

    insert into public.organization_members (organization_id, user_id, member_role, status)
    values (new_organization_id, new.id, 'manager', 'pending');
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.touch_project_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger projects_updated_at
before update on public.projects
for each row execute procedure public.touch_project_updated_at();

create or replace function public.prevent_capacity_below_registrations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  confirmed_count integer;
begin
  select count(*) into confirmed_count
  from public.registrations
  where project_id = new.id and status = 'registered';

  if new.capacity < confirmed_count then
    raise exception 'Capacity cannot be lower than the number of confirmed volunteers.';
  end if;

  return new;
end;
$$;

create trigger projects_capacity_guard
before update of capacity on public.projects
for each row execute procedure public.prevent_capacity_below_registrations();

create or replace function public.get_project_signup_counts()
returns table (project_id uuid, registered_count bigint, waitlist_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
    count(r.id) filter (where r.status = 'registered'),
    count(r.id) filter (where r.status = 'waitlist')
  from public.projects p
  join public.organizations o on o.id = p.organization_id
  left join public.registrations r on r.project_id = p.id
  where p.status = 'published'
    and o.status = 'approved'
  group by p.id;
$$;

create or replace function public.signup_for_project(p_project_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_capacity integer;
  confirmed_count integer;
  selected_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in before joining a project.';
  end if;

  if not exists (
    select 1
    from auth.users
    where id = (select auth.uid())
      and email_confirmed_at is not null
  ) then
    raise exception 'Verify your email before joining a project.';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and account_type = 'volunteer'
  ) then
    raise exception 'A volunteer account is required to join a project.';
  end if;

  select p.capacity into project_capacity
  from public.projects p
  join public.organizations o on o.id = p.organization_id
  where p.id = p_project_id
    and p.status = 'published'
    and p.date >= current_date
    and o.status = 'approved'
  for update of p;

  if not found then
    raise exception 'This project is not available for sign-ups.';
  end if;

  select count(*) into confirmed_count
  from public.registrations
  where project_id = p_project_id and status = 'registered';

  selected_status := case when confirmed_count < project_capacity then 'registered' else 'waitlist' end;

  insert into public.registrations (project_id, user_id, status)
  values (p_project_id, (select auth.uid()), selected_status);

  return selected_status;
end;
$$;

create or replace function public.promote_waitlisted_registration(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_project_id uuid;
  project_capacity integer;
  confirmed_count integer;
begin
  select r.project_id into target_project_id
  from public.registrations r
  where r.id = p_registration_id and r.status = 'waitlist'
  for update;

  if not found then
    raise exception 'This waitlist entry is no longer available.';
  end if;

  if not public.is_approved_org_member((
    select p.organization_id from public.projects p where p.id = target_project_id
  )) then
    raise exception 'Only an approved organization manager can promote volunteers.';
  end if;

  select p.capacity into project_capacity
  from public.projects p where p.id = target_project_id
  for update;

  select count(*) into confirmed_count
  from public.registrations
  where project_id = target_project_id and status = 'registered';

  if confirmed_count >= project_capacity then
    raise exception 'This project is full. Increase its capacity before promoting a volunteer.';
  end if;

  update public.registrations
  set status = 'registered'
  where id = p_registration_id and status = 'waitlist';
  if not found then
    raise exception 'This waitlist entry has already changed.';
  end if;
end;
$$;

create or replace function public.set_registration_attendance(p_registration_id uuid, p_attended boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.registrations r
  set attended = p_attended
  from public.projects p
  where r.id = p_registration_id
    and r.project_id = p.id
    and r.status = 'registered'
    and public.is_approved_org_member(p.organization_id);

  if not found then
    raise exception 'You cannot update attendance for this registration.';
  end if;
end;
$$;

create or replace function public.remove_registration(p_registration_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.registrations r
  where r.id = p_registration_id
    and (
      r.user_id = (select auth.uid())
      or exists (
        select 1 from public.projects p
        where p.id = r.project_id
          and public.is_approved_org_member(p.organization_id)
      )
    );

  if not found then
    raise exception 'You cannot remove this registration.';
  end if;
end;
$$;

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
alter table public.registrations enable row level security;

create policy "Profiles are visible to their owner and approved organizers"
on public.profiles for select to authenticated
using (public.can_view_volunteer_profile(id));

create policy "Members can update their volunteer preferences"
on public.profiles for update to authenticated
using (id = (select auth.uid()) and account_type = 'volunteer')
with check (id = (select auth.uid()) and account_type = 'volunteer');

create policy "Approved organizations and applicants are visible"
on public.organizations for select to anon, authenticated
using (status = 'approved' or created_by = (select auth.uid()));

create policy "Organization owners can update their description"
on public.organizations for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

create policy "Members can see their own organization membership"
on public.organization_members for select to authenticated
using (user_id = (select auth.uid()) or public.is_approved_org_member(organization_id));

create policy "Published projects are public and organizers can see their own"
on public.projects for select to anon, authenticated
using (
  (status = 'published' and exists (
    select 1 from public.organizations o
    where o.id = organization_id and o.status = 'approved'
  ))
  or public.has_project_registration(projects.id)
  or public.is_approved_org_member(organization_id)
);

create policy "Approved organizers can create projects"
on public.projects for insert to authenticated
with check (
  created_by = (select auth.uid())
  and status in ('draft', 'published')
  and public.is_approved_org_member(organization_id)
);

create policy "Approved organizers can update their projects"
on public.projects for update to authenticated
using (public.is_approved_org_member(organization_id))
with check (public.is_approved_org_member(organization_id));

create policy "Approved organizers can delete their projects"
on public.projects for delete to authenticated
using (public.is_approved_org_member(organization_id));

create policy "Volunteers and their project organizers can view registrations"
on public.registrations for select to authenticated
using (
  user_id = (select auth.uid())
  or exists (
    select 1 from public.projects p
    where p.id = project_id
      and public.is_approved_org_member(p.organization_id)
  )
);

revoke all on public.profiles, public.organizations, public.organization_members,
  public.projects, public.registrations from anon, authenticated;

grant select (id, display_name, email, account_type, volunteer_interests, volunteer_mode, created_at)
  on public.profiles to authenticated;
grant update (volunteer_interests, volunteer_mode)
  on public.profiles to authenticated;
grant select (id, name, description, status, created_at)
  on public.organizations to anon, authenticated;
grant update (description) on public.organizations to authenticated;
grant select (organization_id, user_id, member_role, status)
  on public.organization_members to authenticated;
grant select (id, organization_id, title, category, location, date, time, hours, capacity, description, status, created_at, updated_at)
  on public.projects to anon, authenticated;
grant insert (organization_id, created_by, title, category, location, date, time, hours, capacity, description, status)
  on public.projects to authenticated;
grant update (title, category, location, date, time, hours, capacity, description, status)
  on public.projects to authenticated;
grant delete on public.projects to authenticated;
grant select on public.registrations to authenticated;

revoke all on function public.is_approved_org_member(uuid) from public, anon, authenticated;
revoke all on function public.has_project_registration(uuid) from public, anon, authenticated;
revoke all on function public.can_view_volunteer_profile(uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.touch_project_updated_at() from public, anon, authenticated;
revoke all on function public.prevent_capacity_below_registrations() from public, anon, authenticated;
revoke all on function public.get_project_signup_counts() from public, anon, authenticated;
revoke all on function public.signup_for_project(uuid) from public, anon, authenticated;
revoke all on function public.promote_waitlisted_registration(uuid) from public, anon, authenticated;
revoke all on function public.set_registration_attendance(uuid, boolean) from public, anon, authenticated;
revoke all on function public.remove_registration(uuid) from public, anon, authenticated;

grant execute on function public.is_approved_org_member(uuid) to anon, authenticated;
grant execute on function public.has_project_registration(uuid) to anon, authenticated;
grant execute on function public.can_view_volunteer_profile(uuid) to authenticated;
grant execute on function public.get_project_signup_counts() to anon, authenticated;
grant execute on function public.signup_for_project(uuid) to authenticated;
grant execute on function public.promote_waitlisted_registration(uuid) to authenticated;
grant execute on function public.set_registration_attendance(uuid, boolean) to authenticated;
grant execute on function public.remove_registration(uuid) to authenticated;
