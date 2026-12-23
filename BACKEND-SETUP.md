# Connect Connections to Supabase

The site remains hosted on GitHub Pages. Supabase provides the hosted database and authentication; GitHub Pages continues to serve the HTML, CSS, and JavaScript.

## 1. Create the Supabase project

Create a project at [supabase.com](https://supabase.com/). In **Project Settings → API**, copy the Project URL and the **publishable key** (older projects may call it the `anon` key). Never use a `service_role` or secret key in this website.

## 2. Create the database and access rules

In the Supabase SQL Editor, run the complete [`supabase-schema.sql`](./supabase-schema.sql) file.

## 3. Configure authentication

In **Authentication → URL Configuration**, set the Site URL to the deployed GitHub Pages site, normally:

`https://daksh-honnamane.github.io/Connections/`

Add that same URL to the redirect URL allow-list. Keep email confirmation enabled so signups must verify their email.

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

Commit/push the changed files to GitHub and wait for the **github-pages** deployment to finish. A new organization signup creates a **pending** application. Review it in the Supabase SQL Editor:

```sql
select o.id, o.name, o.created_at, m.user_id
from public.organizations o
join public.organization_members m on m.organization_id = o.id
where o.status = 'pending';
```

After you verify the organization, approve it and activate its initial manager (replace both UUIDs with the values from the query):

```sql
update public.organizations
set status = 'approved'
where id = 'ORGANIZATION-UUID';

update public.organization_members
set status = 'active'
where organization_id = 'ORGANIZATION-UUID'
  and user_id = 'MANAGER-USER-UUID';
```

Only approved organizations can publish projects or see their volunteers' contact details. Volunteers must create an account, verify their email, sign in, and then join projects. Accounts and registrations are stored in Supabase; saved-project preferences remain in that browser.

## Before inviting real users

- Test with separate volunteer and organization accounts.
- Review the Supabase project's authentication email settings and database backups.
- Add a privacy notice explaining what account and signup data is collected and how to request its removal.
- Do not collect information you do not need. The current workflow stores volunteer display names and email addresses so the host organization can manage signups.
