-- Run via psql -X -v ON_ERROR_STOP=1 against a migrated, disposable local database.
-- Provide test-only UUIDs as owner_id, player_id, creator_id. All mutations roll back.
\set ON_ERROR_STOP on
begin;
select set_config('test.owner', :'owner_id',true),set_config('test.player', :'player_id',true),set_config('test.creator', :'creator_id',true);
create function pg_temp.assert_ok(value boolean,label text) returns void language plpgsql as $$
begin if value is distinct from true then raise exception 'Failed: %',label; end if; end $$;
set local role anon;
select pg_temp.assert_ok(not exists(select from public.profiles),'guest private profiles');
select pg_temp.assert_ok(not exists(select from public.works),'guest private works');
select pg_temp.assert_ok(not has_table_privilege(current_user,'public.works','truncate'),'no destructive public grant');
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('test.player'),true);
select pg_temp.assert_ok(not public.platform_owner(),'player is not owner');
select pg_temp.assert_ok((select count(*)=1 from public.profiles),'player sees own private profile');
select pg_temp.assert_ok(not exists(select from public.creator_members),'player starts without creator membership');
select public.enable_creator('Fixture Player','fixture_player_flow','','Test creator');
select public.save_game_version(null,null,'{"title":"Regression game","summary":"A local test game","description":"Use arrows to move","demo_url":"https://example.org/game","tags":["arcade"]}',false) as work \gset
select id as draft from public.work_versions where work_id=:'work' \gset
select pg_temp.assert_ok(not has_table_privilege(current_user,'work_review_events','insert'),'creator cannot append review decisions');
select pg_temp.assert_ok(not has_column_privilege(current_user,'works','status','update') and not has_column_privilege(current_user,'works','review_note','update') and not has_table_privilege(current_user,'works','insert'),'creator cannot directly publish or edit feedback');
select public.save_game_version(:'work',:'draft',payload,true) from public.work_versions where id=:'draft';
select id as version from public.work_versions where work_id=:'work' order by revision desc limit 1 \gset
select pg_temp.assert_ok(not exists(select from public.public_creators where id=auth.uid()),'profile gated before publication');
select set_config('request.jwt.claim.sub',current_setting('test.creator'),true);
select pg_temp.assert_ok(not exists(select from public.work_versions where work_id=:'work'),'other creator private versions');
select pg_temp.assert_ok(not exists(select from public.studio_submissions where id=:'work'),'other creator private work');
do $$
begin
  begin
    perform public.set_native_visibility('updraft',false);
    raise exception 'Expected Owner denial';
  exception when raise_exception then
    if sqlerrm <> 'Owner access required' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
select pg_temp.assert_ok(public.platform_owner(),'verified owner');
select public.review_game(:'work',:'version','start','','pending');
select public.review_game(:'work',:'version','revise','Improve controls','in_review');
select set_config('request.jwt.claim.sub',current_setting('test.player'),true);
select public.save_game_version(:'work',:'version',payload,true) from public.work_versions where id=:'version';
select id as version from public.work_versions where work_id=:'work' order by revision desc limit 1 \gset
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
select public.review_game(:'work',:'version','approve','','pending');
select pg_temp.assert_ok(exists(select from public.public_creators where id=current_setting('test.player')::uuid),'public creator opened');
select set_config('request.jwt.claim.sub',current_setting('test.player'),true);
select public.save_game_version(:'work',:'version',payload || '{"title":"Second release"}',true) from public.work_versions where id=:'version';
select pg_temp.assert_ok((select title='Regression game' from public.published_catalog where id=:'work'),'prior public version kept');
select id as new_version from public.work_versions where work_id=:'work' order by revision desc limit 1 \gset
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
select public.review_game(:'work',:'new_version','approve','','pending');
select pg_temp.assert_ok((select title='Second release' from public.published_catalog where id=:'work'),'approved version promoted');
select public.review_game(:'work',:'new_version','hide','Temporary','published');
select pg_temp.assert_ok(not exists(select from public.public_creators where id=current_setting('test.player')::uuid),'last game hidden');
select public.review_game(:'work',:'new_version','restore','','hidden');
select pg_temp.assert_ok((select count(*)=6 from public.work_review_events where work_id=:'work'),'review events retained');
select public.set_native_visibility('updraft',false);
select set_config('request.jwt.claim.sub',current_setting('test.player'),true);
select pg_temp.assert_ok(not exists(select from public.native_game_visibility where game_id='updraft'),'hidden native game');
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
select public.prepare_owner_revision(:'work',:'new_version',payload || '{"summary":"Owner metadata correction"}') from public.work_versions where id=:'new_version';
select id as owner_version from public.work_versions where work_id=:'work' order by revision desc limit 1 \gset
select public.review_game(:'work',:'owner_version','reject','Needs more testing','pending');
select pg_temp.assert_ok((select title='Second release' from public.published_catalog where id=:'work'),'rejection keeps live version');
select public.set_creator_access(current_setting('test.player')::uuid,false);
select set_config('request.jwt.claim.sub',current_setting('test.player'),true);
do $$ begin
  begin
    perform public.save_game_version(null,null,'{}',false);
    raise exception 'Expected paused membership denial';
  exception when raise_exception then
    if sqlerrm <> 'Creator access required' then raise; end if;
  end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('test.owner'),true);
select public.set_creator_access(current_setting('test.player')::uuid,true);
select set_config('request.jwt.claim.sub',current_setting('test.player'),true);
select gen_random_uuid() as request_key \gset
select public.save_game_version(null,null,'{"title":"Retry fixture","summary":"Save draft"}',false,:'request_key') as first_save \gset
select pg_temp.assert_ok(public.save_game_version(null,null,'{"title":"Retry fixture","summary":"Save draft"}',false,:'request_key')=:'first_save'::uuid,'draft retry preserves id');
rollback;
