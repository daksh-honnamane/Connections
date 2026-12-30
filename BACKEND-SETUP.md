# Connect Connections to Supabase

The site remains hosted on GitHub Pages. Supabase provides the hosted database and authentication; GitHub Pages continues to serve the HTML, CSS, and JavaScript.

## 1. Create the Supabase project

Create a project at [supabase.com](https://supabase.com/). In **Project Settings → API**, copy the Project URL and the **publishable key** (older projects may call it the `anon` key). Never use a `service_role` or secret key in this website.

## 2. Create the database and access rules

For a new Supabase project, run the complete [`supabase-schema.sql`](./supabase-schema.sql) file in the SQL Editor.

For the Supabase project already connected to this site, run [`supabase-account-experience-migration.sql`](./supabase-account-experience-migration.sql) instead. It adds volunteer preferences and organization descriptions, their access rules, and visibility of a volunteer’s own past sign-ups. The migration is safe to run again.

## 3. Configure authentication

In **Authentication → URL Configuration**, set the Site URL to the deployed GitHub Pages site, normally:

`https://daksh-honnamane.github.io/Connections/`

Add that same URL to the redirect URL allow-list for both email confirmation and password recovery. Keep email confirmation enabled so signups must verify their email. Check the confirmation and password recovery email templates to ensure their links use the Supabase-provided confirmation/recovery URL.

## 4. Add the public connection values

Edit [`backend-config.js`](./backend-config.js) and set the Project URL and publishable key:

```js
window.CONNECTIONS_BACKEND = {
  supabaseUrl: 'https://YOUR-PROJECT-REF.supabase.co',
  supabasePublishableKey: 'YOUR-SUPABASE-PUBLISHABLE-KEY'
};
```

These are browser-visible values. The SQL enables Row Level Security; never paste a service-role or secret key here or into GitHub.

## 5. Publish and approve an organization

For frontend updates, commit/push the changed files to GitHub and wait for the **github-pages** deployment to finish. Organization approval is a manual review; signup alone does not grant organizer access, and the site does not automatically notify the administrator. A new organization signup creates a **pending** application. Review the organization and its contact details before changing its status. Find the pending application and its initial manager in the Supabase SQL Editor:

```sql
select o.id, o.name, o.created_at, m.user_id
from public.organizations o
join public.organization_members m on m.organization_id = o.id
where o.status = 'pending';
```

After your review, approve the organization **and** activate its initial manager (replace both UUIDs with the matching values from the query; both updates are required):

```sql
update public.organizations
set status = 'approved'
where id = 'ORGANIZATION-UUID';

update public.organization_members
set status = 'active'
where organization_id = 'ORGANIZATION-UUID'
  and user_id = 'MANAGER-USER-UUID';
```

Only approved organizations with an active manager can publish projects or see their volunteers' contact details. After both updates, the manager can sign in again to see the organizer desk. Volunteers must create an account, verify their email, sign in, and then join projects. Their portfolio counts service hours only for registrations marked attended by an organization; upcoming sign-ups and waitlist entries are shown separately. Volunteer cause and remote/in-person preferences, organization descriptions, accounts, and registrations are stored in Supabase; saved-project preferences remain in that browser.

Signed-in volunteers see their own project sign-ups and can cancel them from the volunteer dashboard. Organization accounts see their organization profile and review status; only approved organizations see the organizer desk. Password recovery starts from **Forgot your password?** on the sign-in form.

## Before inviting real users

- Test with separate volunteer and organization accounts.
- Review the Supabase project's authentication email settings and database backups.
- Add a privacy notice explaining what account and signup data is collected and how to request its removal.
- Do not collect information you do not need. The current workflow stores volunteer display names and email addresses so the host organization can manage signups.
