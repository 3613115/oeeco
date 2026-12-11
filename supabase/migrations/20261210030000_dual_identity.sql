-- Atomic, additive migration, applied once after the V1 game-starts migration.
begin;
create schema if not exists oeeco_private;
revoke all on schema oeeco_private from public, anon, authenticated;
create table oeeco_private.owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on oeeco_private.owners from public, anon, authenticated;

create function public.platform_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from oeeco_private.owners where user_id = auth.uid())
$$;
revoke all on function public.platform_owner() from public, anon;
grant execute on function public.platform_owner() to authenticated;

create table public.creator_members (
  user_id uuid primary key references public.profiles(id), joined_at timestamptz default now() not null,
  migration_baseline boolean not null default false
);
insert into public.creator_members(user_id,migration_baseline)
select distinct creator_id,true from public.works;
alter table public.creator_members add column submissions_enabled boolean not null default true;
create unique index profiles_username_folded on public.profiles(lower(username));

create table public.work_versions (
  id uuid primary key default gen_random_uuid(), work_id uuid not null references public.works(id),
  revision integer not null check (revision > 0), submitted_by uuid references public.profiles(id),
  submitted_at timestamptz, recorded_at timestamptz not null default now(),
  status text not null check (status in ('draft','pending','in_review','needs_revision','rejected','published','hidden')),
  payload jsonb not null, migration_baseline boolean not null default false,
  unique(work_id,revision), unique(work_id,id)
);
alter table public.works add column public_version_id uuid, add column published_at timestamptz, add column creation_key uuid,
  add constraint works_creator_request_unique unique(creator_id,creation_key),
  add constraint works_public_version_fk foreign key(id,public_version_id) references public.work_versions(work_id,id);

insert into public.work_versions(work_id,revision,status,payload,migration_baseline)
select w.id,1,w.status::text,jsonb_build_object(
  'title',w.title,'summary',w.summary,'description',w.description,'category',w.category,
  'cover_url',w.cover_url,'demo_url',w.demo_url,'tool_stack',w.tool_stack,
  'tags',coalesce((select jsonb_agg(t.tag order by t.id) from public.work_tags t where t.work_id=w.id and t.tag not like 'oeeco:%'),'[]'::jsonb)
),true from public.works w;
alter table public.works disable trigger works_updated_at;
update public.works w set public_version_id=v.id,
  -- The V1 catalog used the review date for published games. For hidden
  -- games it can be the takedown date, which is not a publication date.
  published_at=case when w.category='game' and w.status='published' and isfinite(w.last_reviewed_at)
    then w.last_reviewed_at end
from public.work_versions v
where v.work_id=w.id and w.status in ('published','hidden');
alter table public.works enable trigger works_updated_at;

create table public.native_game_visibility (
  game_id text primary key, visible boolean not null default true
);
insert into public.native_game_visibility(game_id) values ('prism-relay'),('updraft'),('little-harbor'),('hopscape');
create table public.work_review_events (
  id bigint generated always as identity primary key,
  work_id uuid references public.works(id), version_id uuid,
  native_game_id text references public.native_game_visibility(game_id),
  actor_id uuid not null references auth.users(id), action text not null,
  note text not null default '', happened_at timestamptz not null default now(),
  check ((work_id is not null and version_id is not null and native_game_id is null)
    or (work_id is null and version_id is null and native_game_id is not null)),
  foreign key(work_id,version_id) references public.work_versions(work_id,id)
);
create index work_review_events_work on public.work_review_events(work_id,id);
alter table public.creator_members enable row level security;
alter table public.work_versions enable row level security;
alter table public.work_review_events enable row level security;
alter table public.native_game_visibility enable row level security;
revoke all on public.creator_members,public.work_versions,public.work_review_events,public.native_game_visibility from public,anon,authenticated;
grant select on public.creator_members,public.work_versions,public.work_review_events,public.native_game_visibility to authenticated;
grant select on public.native_game_visibility to anon;
create policy membership_read on public.creator_members for select to authenticated using(user_id=auth.uid() or public.platform_owner());
create policy visible_native on public.native_game_visibility for select using(visible);
create policy owner_native on public.native_game_visibility for select to authenticated using(public.platform_owner());

drop policy "profiles are public" on public.profiles;
create policy private_profiles on public.profiles for select to authenticated using(id=auth.uid() or public.platform_owner());
revoke update on public.profiles from public,anon,authenticated;
grant update(display_name,avatar_url) on public.profiles to authenticated;
drop policy "published works are public" on public.works;
create policy private_works on public.works for select to authenticated using(creator_id=auth.uid() or public.platform_owner());
drop policy "users create own works" on public.works;
drop policy "creators resubmit own editable works" on public.works;
drop policy "creators withdraw own pending works" on public.works;
drop policy "creators hide own published works" on public.works;
revoke insert,update,delete on public.works from public,anon,authenticated;
revoke update(title,summary,description,category,cover_url,demo_url,tool_stack,status,review_note,review_cycle,resubmitted_at) on public.works from public,anon,authenticated;
revoke truncate,references,trigger on public.profiles,public.works,public.work_tags,public.likes,public.comments,public.collections from public,anon,authenticated;
revoke insert,update,delete on public.work_tags from public,anon,authenticated;

create policy versions_read on public.work_versions for select to authenticated using(
  exists(select 1 from public.works w where w.id=work_id));
create policy events_read on public.work_review_events for select to authenticated using(
  public.platform_owner() or exists(select 1 from public.works w where w.id=work_id));

-- Deliberately owner-executed, read-only public projections: explicit allowlists
-- and eligibility predicates, no access to private rows or review columns.
create view public.published_catalog with (security_barrier=true) as
select w.id,w.creator_id,w.title,w.summary,w.description,w.category,w.cover_url,w.demo_url,w.tool_stack,w.published_at,
  w.views_count,w.likes_count,w.collections_count,w.try_clicks_count,w.demo_opens_count,w.share_clicks_count,w.created_at,
  -- A legacy game can lack an original date. A later approval is a known
  -- release, but it must not be recorded as that game's original publication.
  case when w.category='game' and w.published_at is null then (
    select e.happened_at from public.work_review_events e
    where e.work_id=w.id and e.action='approve' order by e.id limit 1
  ) end as first_recorded_release_at
from public.works w where w.status='published' and w.public_version_id is not null;
create view public.public_creators with (security_barrier=true) as
select p.id,p.username,p.display_name,p.avatar_url,p.bio from public.profiles p
join public.creator_members c on c.user_id=p.id where exists(
  select 1 from public.published_catalog w where w.creator_id=p.id and w.category='game');
revoke all on public.published_catalog,public.public_creators from public,anon,authenticated;
grant select on public.published_catalog,public.public_creators to anon,authenticated;

drop policy "tags are public" on public.work_tags;
create policy published_tags on public.work_tags for select using(exists(select 1 from public.published_catalog w where w.id=work_id));
create policy own_tags on public.work_tags for select to authenticated using(exists(select 1 from public.works w where w.id=work_id));
drop policy "comments are public" on public.comments;
drop policy "signed in users comment" on public.comments;
create policy published_comments on public.comments for select using(exists(select 1 from public.published_catalog w where w.id=work_id));
create policy comment_on_public on public.comments for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from public.published_catalog w where w.id=work_id));
drop policy "likes are visible" on public.likes;
create policy published_likes on public.likes for select using(exists(select 1 from public.published_catalog w where w.id=work_id));
-- Likes and collections can retain existing private bookmarks after a work is hidden.
create table oeeco_private.creator_handles (
  handle text primary key, user_id uuid not null references public.profiles(id)
);
insert into oeeco_private.creator_handles select lower(username),id from public.profiles;
create view public.public_creator_handles with (security_barrier=true) as
 select h.handle,c.username from oeeco_private.creator_handles h join public.public_creators c on c.id=h.user_id;
revoke all on public.public_creator_handles from public,anon,authenticated;
grant select on public.public_creator_handles to anon,authenticated;
create function public.enable_creator(p_name text,p_username text,p_avatar text,p_bio text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or length(trim(p_name)) not between 2 and 60 or length(p_bio)>240
    or (coalesce(p_avatar,'')<>'' and p_avatar !~ '^https://') then raise exception 'Invalid creator profile'; end if;
  insert into oeeco_private.creator_handles(handle,user_id) values(lower(trim(p_username)),auth.uid()) on conflict do nothing;
  if not exists(select 1 from oeeco_private.creator_handles where handle=lower(trim(p_username)) and user_id=auth.uid()) then
    raise exception 'That username is reserved'; end if;
  update public.profiles set display_name=trim(p_name),username=trim(p_username),avatar_url=nullif(p_avatar,''),bio=p_bio where id=auth.uid();
  insert into public.creator_members(user_id) values(auth.uid()) on conflict do nothing;
end $$;

-- A work row is the public copy. Drafts and newer pending revisions never replace it.
create function public.save_game_version(p_work uuid,p_expected uuid,p_payload jsonb,p_submit boolean,p_creation_key uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare w public.works; v public.work_versions; item uuid; next_state text; tags jsonb;
begin
  if p_submit is null or not exists(select 1 from public.creator_members where user_id=auth.uid() and submissions_enabled) then raise exception 'Creator access required'; end if;
  if p_work is not null then
    select * into strict w from public.works where id=p_work and creator_id=auth.uid() for update;
    select * into strict v from public.work_versions where work_id=w.id order by revision desc limit 1;
    if v.id is distinct from p_expected or v.status='in_review' then raise exception 'Submission changed. Refresh to continue.'; end if;
    if w.category<>'game' then raise exception 'Legacy submissions are read-only'; end if;
  end if;
  tags=coalesce(p_payload->'tags','[]');
  if jsonb_typeof(tags)<>'array' or jsonb_array_length(tags)>8 or exists(
    select from jsonb_array_elements_text(tags) t where length(t) not between 1 and 32 or t like 'oeeco:%')
    or length(coalesce(p_payload->>'title','')) not between 2 and 80
    or length(coalesce(p_payload->>'summary','')) not between 2 and 160
    or length(coalesce(p_payload->>'description',''))>1200
    or length(coalesce(p_payload->>'tool_stack',''))>120
    or (coalesce(p_payload->>'demo_url','')<>'' and p_payload->>'demo_url' !~* '^https?://[^[:space:]]+$')
    or (coalesce(p_payload->>'cover_url','') not in ('','/assets/cover-upload.png') and p_payload->>'cover_url' !~* '^https?://[^[:space:]]+$')
    or (p_submit and (coalesce(p_payload->>'demo_url','')='' or length(trim(coalesce(p_payload->>'description','')))<2))
    then raise exception 'Check title, summary, instructions, URLs and tags'; end if;
  next_state=case when p_submit then 'pending' else 'draft' end;
  if p_work is null then
    insert into public.works(creator_id,title,summary,category,status,creation_key) values
      (auth.uid(),p_payload->>'title',p_payload->>'summary','game',next_state::public.work_status,p_creation_key)
      on conflict(creator_id,creation_key) do nothing returning id into item;
    if item is null then
      select id into strict item from public.works where creator_id=auth.uid() and creation_key=p_creation_key;
      return item;
    end if;
  else item=p_work; end if;
  insert into public.work_versions(work_id,revision,submitted_by,submitted_at,status,payload)
  values(item,coalesce(v.revision,0)+1,auth.uid(),case when p_submit then now() end,next_state,
    p_payload || jsonb_build_object('category','game','tags',tags));
  if w.public_version_id is null then
    update public.works set status=next_state::public.work_status where id=item;
  end if;
  if p_submit and p_work is not null then
    update public.works set review_cycle=review_cycle+1,resubmitted_at=now() where id=item;
  end if;
  return item;
end $$;

create function public.withdraw_game(p_work uuid,p_version uuid) returns void
language plpgsql security definer set search_path='' as $$
declare w public.works;
begin
  select * into strict w from public.works where id=p_work and creator_id=auth.uid() for update;
  update public.work_versions set status='draft' where id=p_version and work_id=p_work and status='pending'
    and id=(select id from public.work_versions where work_id=p_work order by revision desc limit 1);
  if not found then raise exception 'Only the current pending version can be withdrawn'; end if;
  if w.public_version_id is null then update public.works set status='draft' where id=w.id; end if;
end $$;

create function public.review_game(p_work uuid,p_version uuid,p_action text,p_note text,p_expected text) returns void
language plpgsql security definer set search_path='' as $$
declare w public.works; v public.work_versions; target text; data jsonb;
begin
  if not public.platform_owner() then raise exception 'Owner access required'; end if;
  select * into strict w from public.works where id=p_work for update;
  select * into strict v from public.work_versions where work_id=p_work and id=p_version;
  if p_action in ('hide','restore') then
    if v.id is distinct from w.public_version_id or w.status::text is distinct from p_expected or
      not ((p_action='hide' and w.status='published') or (p_action='restore' and w.status='hidden'))
      then raise exception 'Public version changed'; end if;
    update public.works set status=case when p_action='hide' then 'hidden'::public.work_status else 'published'::public.work_status end where id=w.id;
  else
    if v.id<>(select id from public.work_versions where work_id=p_work order by revision desc limit 1)
      or v.status is distinct from p_expected or v.status not in ('pending','in_review') then raise exception 'Review version changed'; end if;
    target=case p_action when 'start' then 'in_review' when 'revise' then 'needs_revision' when 'reject' then 'rejected' when 'approve' then 'published' end;
    if target is null or (target='in_review' and v.status<>'pending') or (target in ('needs_revision','rejected') and length(trim(coalesce(p_note,'')))<1) then raise exception 'Invalid review decision'; end if;
    update public.work_versions set status=target where id=v.id;
    if target='published' then
      data=v.payload;
      update public.works set title=data->>'title',summary=data->>'summary',description=data->>'description',
        demo_url=data->>'demo_url',cover_url=data->>'cover_url',tool_stack=data->>'tool_stack',
        status='published',public_version_id=v.id,published_at=case when w.public_version_id is null then now() else w.published_at end,
        last_reviewed_at=now(),review_note='' where id=w.id;
      delete from public.work_tags where work_id=w.id and tag not like 'oeeco:%' and not ((data->'tags') ? tag);
      insert into public.work_tags(work_id,tag) select distinct w.id,t from jsonb_array_elements_text(data->'tags') t on conflict (work_id,tag) do nothing;
    else
      update public.works set review_note=left(coalesce(p_note,''),600),last_reviewed_at=now(),
        status=case when w.public_version_id is not null then w.status when target='rejected' then 'rejected'::public.work_status else 'pending'::public.work_status end where id=w.id;
    end if;
  end if;
  insert into public.work_review_events(work_id,version_id,actor_id,action,note) values(w.id,v.id,auth.uid(),p_action,left(coalesce(p_note,''),600));
end $$;
create function public.set_native_visibility(p_game text,p_visible boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.platform_owner() then raise exception 'Owner access required'; end if;
  update public.native_game_visibility set visible=p_visible where game_id=p_game and visible<>p_visible;
  if not found then raise exception 'Game visibility already changed'; end if;
  insert into public.work_review_events(native_game_id,actor_id,action) values(p_game,auth.uid(),case when p_visible then 'restore' else 'hide' end);
end $$;

revoke all on function public.enable_creator(text,text,text,text),public.save_game_version(uuid,uuid,jsonb,boolean,uuid),
  public.withdraw_game(uuid,uuid),public.review_game(uuid,uuid,text,text,text),public.set_native_visibility(text,boolean) from public,anon,authenticated;
grant execute on function public.enable_creator(text,text,text,text),public.save_game_version(uuid,uuid,jsonb,boolean,uuid),
  public.withdraw_game(uuid,uuid),public.review_game(uuid,uuid,text,text,text),public.set_native_visibility(text,boolean) to authenticated;
create view public.studio_submissions with (security_invoker=true) as
select w.id,w.creator_id,w.created_at,w.updated_at,w.public_version_id,w.status::text public_status,
  v.id version_id,v.revision,v.migration_baseline,
  case when v.id=w.public_version_id then w.status::text else v.status end status,
  coalesce(v.payload->>'title',w.title) title, v.payload->>'summary' summary,v.payload->>'description' description,
  w.category,v.payload->>'cover_url' cover_url,v.payload->>'demo_url' demo_url,v.payload->>'tool_stack' tool_stack,
  v.payload->'tags' tags,w.review_note,w.review_cycle,w.resubmitted_at,w.last_reviewed_at,
  w.views_count,w.likes_count,w.try_clicks_count,w.demo_opens_count,w.share_clicks_count
from public.works w cross join lateral
  (select * from public.work_versions v where v.work_id=w.id order by revision desc limit 1) v;
revoke all on public.studio_submissions from public,anon,authenticated;
grant select on public.studio_submissions to authenticated;
create table oeeco_private.creator_admin_events (
  id bigint generated always as identity primary key, actor_id uuid not null references auth.users(id),
  creator_id uuid not null references public.creator_members(user_id), enabled boolean not null, acted_at timestamptz default now() not null
);
create function public.set_creator_access(p_user uuid,p_enabled boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.platform_owner() then raise exception 'Owner access required'; end if;
  update public.creator_members set submissions_enabled=p_enabled where user_id=p_user and submissions_enabled<>p_enabled;
  if not found then raise exception 'Creator access already changed'; end if;
  insert into oeeco_private.creator_admin_events(actor_id,creator_id,enabled) values(auth.uid(),p_user,p_enabled);
end $$;
revoke all on function public.set_creator_access(uuid,boolean) from public,anon;
grant execute on function public.set_creator_access(uuid,boolean) to authenticated;

-- Owner edits become reviewable snapshots, keeping the live version stable.
create function public.prepare_owner_revision(p_work uuid,p_version uuid,p_payload jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare w public.works; v public.work_versions; next_id uuid; data jsonb;
begin
  if not public.platform_owner() then raise exception 'Owner access required'; end if;
  select * into strict w from public.works where id=p_work for update;
  select * into strict v from public.work_versions where work_id=w.id order by revision desc limit 1;
  if v.id is distinct from p_version or w.category<>'game' or v.status in ('pending','in_review') then raise exception 'Refresh this game before editing'; end if;
  data=v.payload || jsonb_build_object('title',trim(p_payload->>'title'),'summary',trim(p_payload->>'summary'),
    'description',trim(p_payload->>'description'),'demo_url',trim(p_payload->>'demo_url'),'cover_url',trim(p_payload->>'cover_url'));
  if length(coalesce(data->>'title','')) not between 2 and 80 or length(coalesce(data->>'summary','')) not between 2 and 160
    or length(coalesce(data->>'description','')) not between 2 and 1200
    or coalesce(data->>'demo_url','') !~* '^https?://[^[:space:]]+$'
    or (coalesce(data->>'cover_url','') not in ('','/assets/cover-upload.png') and data->>'cover_url' !~* '^https?://[^[:space:]]+$' and data->>'cover_url' is distinct from v.payload->>'cover_url')
    then raise exception 'Check game details and URLs'; end if;
  insert into public.work_versions(work_id,revision,submitted_by,submitted_at,status,payload)
    values(w.id,v.revision+1,auth.uid(),now(),'pending',data) returning id into next_id;
  insert into public.work_review_events(work_id,version_id,actor_id,action) values(w.id,next_id,auth.uid(),'owner_edit');
  return next_id;
end $$;
revoke all on function public.prepare_owner_revision(uuid,uuid,jsonb) from public,anon;
grant execute on function public.prepare_owner_revision(uuid,uuid,jsonb) to authenticated;
commit;
