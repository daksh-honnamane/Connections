# Connections backend setup

Connections is a static HTML/CSS/JavaScript site. Supabase provides accounts and hosted project, registration, roster, and attendance data. Never put a Supabase `service_role` or secret key in browser code.

## 1. Set up the database

In the Supabase project used by `supabase/backend-config.js`, open **SQL Editor**:

- For a brand-new project, run `supabase/supabase-schema.sql` once.
- For the existing Connections project, run `supabase/supabase-account-experience-migration.sql`. This adds the organization description and profile-preference fields used by the current site, and requires verified email before project registration. Do not run the fresh-install schema over an existing installation.

After the migration finishes, reload the site. If Supabase still reports a missing column, confirm the SQL Editor showed success and refresh the API schema cache in the Supabase dashboard before trying again.

## 2. Configure authentication and email

In **Authentication → URL Configuration**:

- Set the Site URL to the deployed GitHub Pages root, for example `https://<owner>.github.io/<repository>/`.
- Add the deployed root and `https://<owner>.github.io/<repository>/scripts/index.html` to the redirect URL allow list.
- Add the matching local development URL when testing locally.

Enable email/password sign-in and email confirmations. Configure a production SMTP provider in **Authentication → SMTP Settings**; Supabase's built-in email service is for limited testing and may be rate-limited. Test confirmation and password-reset links from the deployed site.

## 3. Check the browser configuration and publish

`supabase/backend-config.js` must contain this project's HTTPS URL and its **publishable** key. The publishable key is intended for the browser; database Row Level Security (RLS) is what protects data. Never substitute a service-role/secret key.

Publish the repository using GitHub Pages. The root `index.html` forwards visitors to `scripts/index.html`; make sure both paths are included in Supabase's redirect allow list. Then open the Pages URL in a private browser window and confirm the site shows `SUPABASE · LIVE` and loads projects without a database error.

## 4. Review organization applications

Organization applications are not automatically trusted. Applicants must verify their email, and an administrator must approve them before they can publish projects or see volunteer contact details. Review applications in the Supabase SQL Editor; do not approve an organization based only on its submitted name.

List pending applications:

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

After independently reviewing an applicant and confirming `email_confirmed_at` is not null, approve the organization and its manager together. Replace the email below with the exact applicant email:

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

  update public.organizations set status = 'approved'
  where id = target_organization_id;
  update public.organization_members set status = 'active'
  where organization_id = target_organization_id and user_id = target_user_id;
end;
$$;
```

To suspend access, set both that organization's `status` and its manager membership `status` to `suspended`. Ask the organization to sign out and back in after any status change.

## 5. Smoke-test both roles

Use test accounts and non-sensitive test details:

1. Create a volunteer account, confirm its email, sign in, and update preferences.
2. Create an organization account, confirm its email, approve it using the review steps above, then sign in again.
3. As the organization, publish a future project. Confirm it appears publicly.
4. As the volunteer, register for it and confirm the organization can see that volunteer in its roster.
5. As the organization, check in the volunteer; confirm the volunteer portfolio and organization report show the recorded attendance and hours.
6. Cancel a test registration and confirm it disappears from the roster.

The site currently shows registrations in the organizer roster; it does not send project signup, cancellation, waitlist-promotion, or event-reminder emails. Organizations must communicate those details outside the site.
