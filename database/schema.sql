-- Landslide monitoring: database setup for Supabase (PostgreSQL)
-- How to use: open your Supabase project, go to SQL Editor, paste this file and run it.
-- It is safe to run more than once.

-- Raw sensor readings, written by the API and drawn on the dashboard chart
create table if not exists public.telemetry_data (
  id                 bigint generated always as identity primary key,
  "timestamp"        timestamptz not null default now(),
  node_id            text not null,
  radar_displacement double precision not null,  -- millimetres
  imu_vibration_x    double precision not null,
  imu_vibration_y    double precision not null,
  imu_vibration_z    double precision not null,
  soil_moisture      double precision not null   -- percent
);

-- The reasoning text produced for every reading
create table if not exists public.ai_logs (
  id          bigint generated always as identity primary key,
  "timestamp" timestamptz not null default now(),
  node_id     text not null,
  agent_type  text not null,
  reasoning   text not null
);

-- Only readings that were judged Warning or Danger
create table if not exists public.alerts (
  id          bigint generated always as identity primary key,
  "timestamp" timestamptz not null default now(),
  node_id     text not null,
  severity    text not null check (severity in ('Warning', 'Danger')),
  message     text not null
);

-- The dashboard always asks for the newest rows first
create index if not exists telemetry_data_time_idx on public.telemetry_data ("timestamp" desc);
create index if not exists ai_logs_time_idx on public.ai_logs ("timestamp" desc);
create index if not exists alerts_time_idx on public.alerts ("timestamp" desc);

-- Row level security: the dashboard's public key may read, but not write.
-- The API uses the secret key, which is not limited by these rules.
alter table public.telemetry_data enable row level security;
alter table public.ai_logs enable row level security;
alter table public.alerts enable row level security;

drop policy if exists "Anyone can read telemetry" on public.telemetry_data;
create policy "Anyone can read telemetry" on public.telemetry_data for select using (true);
drop policy if exists "Anyone can read ai logs" on public.ai_logs;
create policy "Anyone can read ai logs" on public.ai_logs for select using (true);
drop policy if exists "Anyone can read alerts" on public.alerts;
create policy "Anyone can read alerts" on public.alerts for select using (true);

grant select on public.telemetry_data, public.ai_logs, public.alerts to anon, authenticated;
grant select, insert on public.telemetry_data, public.ai_logs, public.alerts to service_role;

-- Live updates: the dashboard listens for new rows in these tables
do $$
declare
  t text;
begin
  foreach t in array array['telemetry_data', 'ai_logs', 'alerts'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
