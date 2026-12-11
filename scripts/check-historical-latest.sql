-- Run against a disposable PRE-migration database with the V1 schema and
-- two synthetic Auth accounts. This seeds legacy works and applies the migration.
-- Pass their UUIDs as owner_id and creator_id. Never run against production.
\set ON_ERROR_STOP on

insert into public.works(id,creator_id,title,summary,description,demo_url,category,status,last_reviewed_at,updated_at)
values
  ('11000000-0000-4000-8000-000000000001',:'creator_id','Reviewed game','Legacy fixture','Use arrows','https://example.org/game','game','published','2026-06-22 09:15:00+00','2026-06-24 00:00:00+00'),
  ('11000000-0000-4000-8000-000000000002',:'creator_id','Hidden game','Legacy fixture','Use arrows','https://example.org/game','game','hidden','2026-06-23 09:15:00+00','2026-06-24 00:00:00+00'),
  ('11000000-0000-4000-8000-000000000004',:'creator_id','Unknown release','Legacy fixture','Use arrows','https://example.org/game','game','published',null,'2026-06-24 00:00:00+00'),
  ('11000000-0000-4000-8000-000000000005',:'creator_id','Pending game','Legacy fixture','Use arrows','https://example.org/game','game','pending','2026-06-23 09:15:00+00','2026-06-24 00:00:00+00');

-- The affected historical author has twelve works before the cutover.
insert into public.works(creator_id,title,summary,category,status)
select :'creator_id', 'Legacy draft ' || n, 'Legacy fixture', 'game', 'draft'
from generate_series(1,8) as n;

\ir ../supabase/migrations/20261210030000_dual_identity.sql

begin;
create function pg_temp.assert_ok(value boolean,label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'Failed: %',label; end if; end $$;

select set_config('test.latest_creator', :'creator_id', true);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.latest_creator'),true);
select pg_temp.assert_ok(not public.platform_owner()
  and (select count(*)=12 from public.studio_submissions where creator_id=auth.uid())
  and (select count(*)=1 from public.creator_members where user_id=auth.uid() and migration_baseline),
  'historical author reads one baseline membership and all twelve submissions before binding');
select set_config('request.jwt.claim.sub', :'owner_id', true);
select pg_temp.assert_ok(not exists(select from public.creator_members where user_id=current_setting('test.latest_creator')::uuid),
  'a different unbound account cannot read the historical membership');
reset role;

select pg_temp.assert_ok((select published_at=last_reviewed_at
  and published_at='2026-06-22 09:15:00+00' and updated_at='2026-06-24 00:00:00+00'
  from public.works where id='11000000-0000-4000-8000-000000000001'),
  'dated legacy release retains UUID, old public order and updated_at');
select pg_temp.assert_ok((select count(*)=3 from public.works
  where id in ('11000000-0000-4000-8000-000000000002','11000000-0000-4000-8000-000000000004','11000000-0000-4000-8000-000000000005')
    and published_at is null), 'hidden, undated and pending rows have no fabricated publication date');
select pg_temp.assert_ok(not exists(select from public.work_review_events),
  'migration invented no approval events');
set local role anon;
select pg_temp.assert_ok((select published_at='2026-06-22 09:15:00+00'
  from public.published_catalog where id='11000000-0000-4000-8000-000000000001'),
  'legacy date reaches the public catalog');
select pg_temp.assert_ok((select published_at is null and first_recorded_release_at is null
  from public.published_catalog where id='11000000-0000-4000-8000-000000000004'),
  'undated game remains public without a Latest date');
reset role;

insert into oeeco_private.owners(user_id) values (:'owner_id');
select set_config('test.latest_owner', :'owner_id', true), set_config('test.latest_creator', :'creator_id', true);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.latest_creator'),true);
select public.save_game_version(id,version_id,
  '{"title":"Reviewed revision","summary":"A new revision","description":"Use arrows","demo_url":"https://example.org/game"}',true)
from public.studio_submissions where id='11000000-0000-4000-8000-000000000001';
select public.save_game_version(id,version_id,
  '{"title":"Undated revision","summary":"A new revision","description":"Use arrows","demo_url":"https://example.org/game"}',true)
from public.studio_submissions where id='11000000-0000-4000-8000-000000000004';
select public.save_game_version(null,null,
  '{"title":"Brand new game","summary":"A new release","description":"Use arrows","demo_url":"https://example.org/game"}',true) as new_work \gset

select set_config('request.jwt.claim.sub',current_setting('test.latest_owner'),true);
select public.review_game(id,version_id,'approve','','pending')
from public.studio_submissions where id in ('11000000-0000-4000-8000-000000000001','11000000-0000-4000-8000-000000000004',:'new_work');
select pg_temp.assert_ok((select published_at='2026-06-22 09:15:00+00' and title='Reviewed revision'
  from public.published_catalog where id='11000000-0000-4000-8000-000000000001'),
  'revision preserves the known original publication date');
select pg_temp.assert_ok((select p.published_at=e.happened_at and p.published_at=transaction_timestamp()
  from public.published_catalog p join public.work_review_events e on e.work_id=p.id and e.action='approve'
  where p.id=:'new_work'), 'first publication matches actual approval time');
select pg_temp.assert_ok((select published_at is null and first_recorded_release_at=transaction_timestamp()
  from public.published_catalog where id='11000000-0000-4000-8000-000000000004'),
  'approval of an undated legacy game provides a real release date without claiming its origin');

-- Simulate elapsed time between two approvals while keeping the test transactional.
reset role;
update public.work_review_events set happened_at=transaction_timestamp()-interval '1 day'
where work_id='11000000-0000-4000-8000-000000000004' and action='approve';
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.latest_creator'),true);
select public.save_game_version(id,version_id,
  '{"title":"Later revision","summary":"A later revision","description":"Use arrows","demo_url":"https://example.org/game"}',true)
from public.studio_submissions where id='11000000-0000-4000-8000-000000000004';
select set_config('request.jwt.claim.sub',current_setting('test.latest_owner'),true);
select public.review_game(id,version_id,'approve','','pending')
from public.studio_submissions where id='11000000-0000-4000-8000-000000000004';
select pg_temp.assert_ok((select published_at is null and first_recorded_release_at=transaction_timestamp()-interval '1 day'
  from public.published_catalog where id='11000000-0000-4000-8000-000000000004'),
  'later approvals do not reset the first recorded date');
rollback;
