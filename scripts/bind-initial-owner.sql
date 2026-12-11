-- Manual psql operation for project sqmypgzukxdaqioprdsz after the dual-identity migration.
-- Connect to the verified project as a trusted administrator. Pass the Owner-confirmed
-- email as the psql variable owner_email. Run only during the authorized release.
\set ON_ERROR_STOP on
begin;
set local lock_timeout = '5s';
set local search_path = pg_catalog;
set local oeeco.expected_owner_email = :'owner_email';

lock table oeeco_private.owners in share row exclusive mode;
do $binding$
declare
  owner_id constant uuid := '9e19fd63-b753-4cff-ba05-49247d34953b';
  expected_email constant text := lower(trim(current_setting('oeeco.expected_owner_email')));
begin
  perform 1 from auth.users u
  join auth.identities i on i.user_id = u.id
  where u.id = owner_id and lower(u.email) = expected_email
    and u.email_confirmed_at is not null and u.deleted_at is null
    and u.is_anonymous is false and (u.banned_until is null or u.banned_until <= now())
    and i.provider = 'google' and lower(i.identity_data->>'email') = expected_email
  for share of u, i;
  if not found then
    raise exception 'Confirmed Auth account and Google identity did not match';
  end if;

  if exists (select from oeeco_private.owners where user_id <> owner_id) then
    raise exception 'Another Owner is already bound; review the existing binding';
  end if;
  insert into oeeco_private.owners (user_id) values (owner_id)
    on conflict (user_id) do nothing;
  if (select count(*) from oeeco_private.owners) <> 1 then
    raise exception 'Expected exactly one initial Owner';
  end if;
end
$binding$;
select user_id as initial_owner from oeeco_private.owners;
commit;
