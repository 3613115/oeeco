-- Optional production setup. Local development uses a separate store in .next/cache.
-- Authenticated server writes represent explicit game starts, deduplicated per browser/game/UTC day.
create table if not exists public.game_starts (
  game_id text not null,
  daily_key text not null,
  primary key (game_id, daily_key)
);
alter table public.game_starts enable row level security;
create or replace view public.game_play_totals with (security_invoker = true) as
  select game_id, count(*) as plays from public.game_starts group by game_id;
revoke all on public.game_starts, public.game_play_totals from public, anon, authenticated;
grant select, insert on public.game_starts to service_role;
grant select on public.game_play_totals to service_role;
