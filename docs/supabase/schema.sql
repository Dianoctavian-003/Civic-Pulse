create table if not exists public.reports (
  id text primary key
    check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  title text not null
    check (char_length(btrim(title)) between 1 and 120),
  description text not null
    check (char_length(btrim(description)) between 1 and 1000),
  category text not null,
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

alter table public.reports
  drop constraint if exists reports_category_check;
alter table public.reports
  add constraint reports_category_check check (category in (
    'road_damage',
    'flooding',
    'broken_bridge',
    'fallen_tree',
    'streetlight_out',
    'drainage_clog',
    'landslide',
    'waste_accumulation',
    'facility_damage',
    'other'
  ));

create index if not exists reports_reported_at_idx
  on public.reports (reported_at desc);

alter table public.reports enable row level security;

revoke all on table public.reports from public, anon, authenticated;
grant usage on schema public to anon;
grant select, insert on table public.reports to anon;

drop policy if exists "Anon can read community reports"
  on public.reports;
drop policy if exists "Public can read community reports"
  on public.reports;
create policy "Anon can read community reports"
  on public.reports for select to anon
  using (true);

drop policy if exists "Anon can submit validated community reports"
  on public.reports;
drop policy if exists "Public can submit validated community reports"
  on public.reports;
create policy "Anon can submit validated community reports"
  on public.reports for insert to anon
  with check (
    id ~ '^[A-Za-z0-9_-]{1,64}$'
    and char_length(btrim(title)) between 1 and 120
    and char_length(btrim(description)) between 1 and 1000
    and category in (
      'road_damage',
      'flooding',
      'broken_bridge',
      'fallen_tree',
      'streetlight_out',
      'drainage_clog',
      'landslide',
      'waste_accumulation',
      'facility_damage',
      'other'
    )
    and severity in ('low', 'medium', 'high', 'critical')
    and status in ('pending', 'verified', 'in_progress', 'resolved')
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
