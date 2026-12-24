-- Landslide monitoring: SQLite tables.
-- The API runs this file by itself every time it starts, so there is nothing to set up.

-- Raw sensor readings, drawn on the dashboard chart
create table if not exists telemetry_data (
  id                 integer primary key,
  timestamp          text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),  -- UTC
  node_id            text not null,
  radar_displacement real not null,  -- millimetres
  imu_vibration_x    real not null,
  imu_vibration_y    real not null,
  imu_vibration_z    real not null,
  soil_moisture      real not null   -- percent
);

-- The reasoning text produced for every reading
create table if not exists ai_logs (
  id         integer primary key,
  timestamp  text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  node_id    text not null,
  severity   text not null check (severity in ('Normal', 'Warning', 'Danger')),
  reasoning  text not null
);

-- Only readings that were judged Warning or Danger
create table if not exists alerts (
  id        integer primary key,
  timestamp text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  node_id   text not null,
  severity  text not null check (severity in ('Warning', 'Danger')),
  message   text not null
);
