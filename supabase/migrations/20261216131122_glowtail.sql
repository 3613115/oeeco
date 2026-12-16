-- GLOWTAIL 1.0. No catalog publication, changes to other games or client score grants.
begin;
create table public.glowtail_players (
 user_id uuid primary key references auth.users on delete cascade,
 display_name text not null check (length(display_name) between 1 and 40),
 progress jsonb not null default '{}', revision bigint not null default 0
);
create table public.glowtail_runs (
 run_id uuid not null, user_id uuid references public.glowtail_players on delete cascade,
 mode text not null check(mode in ('endless','timed')), ranked boolean not null,
 peak integer not null check(peak>=0), kills integer not null check(kills>=0),
 place smallint not null check(place between 1 and 24), points smallint not null check(points between 0 and 100),
 finished_at timestamptz not null default now(),
 primary key(run_id,user_id), check(points=0 or (ranked and mode='timed'))
);
create index glowtail_ranked_records on public.glowtail_runs(user_id,mode,finished_at) where ranked;
create table public.glowtail_reports (
 id bigint generated always as identity primary key, reported_at timestamptz not null default now(),
 reporter text not null, subject text not null, reason text not null, match_id uuid not null
);
alter table public.glowtail_players enable row level security;
alter table public.glowtail_runs enable row level security;
alter table public.glowtail_reports enable row level security;
revoke all on public.glowtail_players,public.glowtail_runs,public.glowtail_reports from public,anon,authenticated;
grant select on public.glowtail_players to authenticated;
create policy glowtail_self on public.glowtail_players for select to authenticated using (auth.uid()=user_id);
grant select,insert,update on public.glowtail_players to service_role;
grant select,insert on public.glowtail_runs,public.glowtail_reports to service_role;
-- A single transaction per match. A retry never duplicates an award. A revision conflict
-- aborts the entire batch so the room worker can rebase on the latest noncompetitive save.
create function public.glowtail_settle(batch jsonb) returns void language plpgsql security invoker
set search_path='' as $$
declare item jsonb; uid uuid;
begin
 for item in select value from jsonb_array_elements(batch) order by value->>'uid' loop
   uid:=(item->>'uid')::uuid;
   insert into public.glowtail_runs(run_id,user_id,mode,ranked,peak,kills,place,points)
   values((item->>'run')::uuid,uid,item->>'mode',(item->>'ranked')::boolean,
   (item->>'peak')::int,(item->>'kills')::int,(item->>'place')::int,(item->>'points')::int)
   on conflict do nothing;
   if found then
     update public.glowtail_players set progress=item->'progress',revision=revision+1
       where user_id=uid and revision=(item->>'rev')::bigint;
     if not found then raise exception 'revision conflict' using errcode='40001'; end if;
   end if;
 end loop;
end $$;
revoke all on function public.glowtail_settle(jsonb) from public,anon,authenticated;
grant execute on function public.glowtail_settle(jsonb) to service_role;
create view public.glowtail_scores with (security_invoker=true) as
 select r.user_id,p.display_name,
 sum(points) filter (where mode='timed') as timed,
 max(peak) filter (where mode='endless') as peak,
 max(peak) filter (where mode='endless' and finished_at>=date_trunc('week',now(),'UTC')) as weekly,
 sum(kills) filter (where mode='endless') as kills
 from public.glowtail_runs r join public.glowtail_players p using(user_id)
 where ranked group by r.user_id,p.display_name;
revoke all on public.glowtail_scores from public,anon,authenticated;
grant select on public.glowtail_scores to service_role;
commit;
