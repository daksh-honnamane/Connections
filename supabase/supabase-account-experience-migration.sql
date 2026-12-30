begin;

alter table public.profiles
  add column if not exists volunteer_interests text[] not null default '{}',
  add column if not exists volunteer_mode text not null default 'any';

alter table public.organizations
  add column if not exists description text not null default '';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_volunteer_interests_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_volunteer_interests_check
      check (volunteer_interests <@ array['Food', 'Education', 'Environment', 'Community']::text[]);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_volunteer_mode_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_volunteer_mode_check
      check (volunteer_mode in ('any', 'in_person', 'remote'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'organizations_description_length_check'
      and conrelid = 'public.organizations'::regclass
  ) then
    alter table public.organizations
      add constraint organizations_description_length_check
      check (char_length(description) <= 500);
  end if;
end;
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

drop policy if exists "Members can update their volunteer preferences" on public.profiles;
create policy "Members can update their volunteer preferences"
on public.profiles for update to authenticated
using (id = (select auth.uid()) and account_type = 'volunteer')
with check (id = (select auth.uid()) and account_type = 'volunteer');

drop policy if exists "Organization owners can update their description" on public.organizations;
create policy "Organization owners can update their description"
on public.organizations for update to authenticated
using (created_by = (select auth.uid()))
with check (created_by = (select auth.uid()));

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

drop policy if exists "Published projects are public and organizers can see their own" on public.projects;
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

revoke all on function public.has_project_registration(uuid) from public, anon, authenticated;
grant execute on function public.has_project_registration(uuid) to anon, authenticated;
grant select (id, display_name, email, account_type, volunteer_interests, volunteer_mode)
  on public.profiles to authenticated;
grant update (volunteer_interests, volunteer_mode) on public.profiles to authenticated;
grant select (description) on public.organizations to anon, authenticated;
grant update (description) on public.organizations to authenticated;

commit;
