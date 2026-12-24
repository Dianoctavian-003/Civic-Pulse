# Supabase Realtime setup (optional)

Civic Pulse remains fully usable without a Supabase project. The Zustand cache is
the source available to the UI while offline or when this setup is omitted.

## Create a project

1. Create a Supabase account/project yourself and select the Free plan if it is
   available. Supabase may change its account and billing checks; do not enter
   payment details if the dashboard asks for a card or billing information.
   Stop here instead; the application will continue in local-only mode.
2. In **Project Settings → API**, copy the project URL and the **publishable**
   key. Do not use a `service_role`/secret key in the app or EAS.
3. Open **SQL Editor** and run the complete SQL below.
4. In the EAS project, create `EXPO_PUBLIC_SUPABASE_URL` and
   `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the `preview` environment. Set their
   values through the EAS dashboard; do not add them to source files or commit
   them. These names are read at app build time. The publishable key is public
   in a client app, so database permissions must remain restricted by RLS.
5. Rebuild a preview APK only when separately approved. Verify that a report
   created on one installation appears on another installation with the feed
   connected.

## SQL schema, policies, grants, and Realtime publication

```sql
create table public.reports (
  id text primary key
    check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  title text not null
    check (char_length(trim(title)) between 1 and 120),
  description text not null
    check (char_length(trim(description)) between 1 and 1000),
  category text not null
    check (category in (
      'road_damage', 'flooding', 'broken_bridge',
      'fallen_tree', 'streetlight_out', 'drainage_clog'
    )),
  severity text not null
    check (severity in ('low', 'medium', 'high', 'critical')),
  status text not null
    check (status in ('pending', 'verified', 'in_progress', 'resolved')),
  latitude double precision not null
    check (latitude between -90 and 90),
  longitude double precision not null
    check (longitude between -180 and 180),
  reported_at timestamptz not null
);

alter table public.reports enable row level security;
revoke all on table public.reports from public, anon, authenticated;
grant select, insert on table public.reports to anon;

create policy "Public can read community reports"
  on public.reports for select to anon
  using (true);

create policy "Public can submit validated community reports"
  on public.reports for insert to anon
  with check (
    char_length(trim(title)) between 1 and 120
    and char_length(trim(description)) between 1 and 1000
    and latitude between -90 and 90
    and longitude between -180 and 180
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reports'
  ) then
    alter publication supabase_realtime add table public.reports;
  end if;
end
$$;
```

The app only selects and inserts. It never updates or deletes the server copy;
the primary key makes repeated inserts idempotent. A status change or deletion
on one device is local only, so a later refresh can restore the server's
original report. No photo, Vault path, reporter name, phone number, or NIK is
selected, cached, or sent. Report descriptions, coordinates, category, severity,
status, and timestamp are public to anyone allowed by the anonymous policy.

Anonymous insert is intentionally simple for this course prototype and can be
abused or receive false reports. Do not use it for a production service without
adding an abuse-control design (such as authenticated submission and server-side
rate limiting). Never relax the table grants or put a service-role key in the
mobile app.

## Retry and local fallback behavior

`useCommunityReportFeed` observes NetInfo and attaches the Realtime listener only
while connected. Initial fetch and channel failures retry with exponential
backoff from one second up to 30 seconds. A connection returning triggers a
fresh fetch/subscription. Cleanup removes the NetInfo listener, retry timers,
and Realtime channel. Reports already received are persisted in the local
Zustand cache, so list and map markers remain available offline. Local reports
are queued for insert retries while the app is running and are retried from the
persisted local report list after the next app start.
