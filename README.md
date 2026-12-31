# Connections

Connections is a volunteer project platform for nonprofits and community organizations.

## Organization application review

Organization accounts require manual administrator approval before organizer tools are available.

1. Open the Supabase project connected to Connections.
2. In **Table Editor**, open `organizations` and review the pending organization name and description.
3. In **Authentication → Users**, confirm the applicant's email address has been verified.
4. Open `organization_members` and find the applicant's pending manager membership.
5. Set the organization `status` to `approved`.
6. Set the manager membership `status` to `active`.
7. Ask the organization owner to sign out and sign back in. Their Organizer Desk will be available after approval.

You can review pending applications with this SQL:

```sql
select
  u.email,
  o.id as organization_id,
  o.name,
  o.description,
  o.created_at,
  u.email_confirmed_at,
  m.status as manager_status
from public.organizations o
join auth.users u on u.id = o.created_by
join public.organization_members m
  on m.organization_id = o.id and m.user_id = u.id
where o.status = 'pending'
order by o.created_at;
```

Replace the example email and run this SQL only after verifying the organization and its email:

```sql
do $$
declare
  target_user_id uuid;
  target_organization_id uuid;
  confirmed_at timestamptz;
begin
  select u.id, o.id, u.email_confirmed_at
  into target_user_id, target_organization_id, confirmed_at
  from auth.users u
  join public.profiles p on p.id = u.id
  join public.organizations o on o.created_by = u.id
  join public.organization_members m
    on m.organization_id = o.id and m.user_id = u.id and m.member_role = 'manager'
  where lower(u.email) = lower('replace-with-applicant-email@example.org')
    and p.account_type = 'organization'
    and o.status = 'pending'
    and m.status = 'pending'
  order by o.created_at desc
  limit 1;

  if target_user_id is null then
    raise exception 'No matching pending organization application was found.';
  end if;
  if confirmed_at is null then
    raise exception 'The applicant must verify their email before approval.';
  end if;

  update public.organizations
  set status = 'approved'
  where id = target_organization_id;

  update public.organization_members
  set status = 'active'
  where organization_id = target_organization_id
    and user_id = target_user_id;
end;
$$;
```

To suspend an organization, set its `status` and manager membership `status` to `suspended`.

## Database setup

- New Supabase database: run `supabase/supabase-schema.sql`.
- Existing database: run `supabase/supabase-account-experience-migration.sql`.
- Keep the Supabase publishable key in `supabase/backend-config.js`.
- Never put a Supabase service-role or secret key in browser code.

Configure GitHub Pages and Supabase Authentication redirects, email confirmations, and production SMTP before inviting real users.

## Custom domain

The repository includes a `CNAME` file for `connectionsvolunteer.org`.

In the DNS settings for the domain registrar, configure:

- A root `A` record for `@` pointing to `185.199.108.153`
- A root `A` record for `@` pointing to `185.199.109.153`
- A root `A` record for `@` pointing to `185.199.110.153`
- A root `A` record for `@` pointing to `185.199.111.153`
- A `CNAME` record for `www` pointing to `daksh-honnamane.github.io`

Then open **GitHub → Repository Settings → Pages**, confirm `connectionsvolunteer.org` is set as the custom domain, and enable **Enforce HTTPS** after GitHub's DNS check succeeds.

In **Supabase → Authentication → URL Configuration**:

- Set Site URL to `https://connectionsvolunteer.org/`
- Add `https://connectionsvolunteer.org/` to Redirect URLs
- Add `https://connectionsvolunteer.org/scripts/index.html` to Redirect URLs

DNS propagation may take from a few minutes to several hours. Do not enable HTTPS in Pages until GitHub shows that the DNS check has passed.
