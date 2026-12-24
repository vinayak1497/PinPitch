begin;

create table public.profiles (
  owner uuid primary key references auth.users on delete cascade,
  details jsonb not null default '{}' check (jsonb_typeof(details)='object')
);
create table public.saved_leads (
  owner uuid references auth.users on delete cascade,
  place_id text, snapshot jsonb not null, stage text not null default 'Saved',
  notes text, value numeric check (value>=0), demo jsonb,
  primary key(owner,place_id),
  check (snapshot->>'id'=place_id),
  check (stage in ('Saved','Researched','Demo ready','Contacted','Replied','Interested',
    'Meeting booked','Proposal sent','Won','Lost','Do not contact'))
);
create table public.website_checks (
  owner uuid, place_id text, status text not null, checked_at timestamptz not null default now(),
  primary key(owner,place_id), foreign key(owner,place_id) references public.saved_leads on delete cascade
);
create table public.business_analyses (
  owner uuid, place_id text, report jsonb not null, primary key(owner,place_id),
  foreign key(owner,place_id) references public.saved_leads on delete cascade
);
create table public.outreach_threads (
  owner uuid, place_id text, thread_id text not null, primary key(owner,place_id),
  foreign key(owner,place_id) references public.saved_leads on delete cascade
);
create table public.meetings (
  owner uuid, place_id text, starts_at timestamptz not null, event_id text, meet_url text,
  primary key(owner,place_id), foreign key(owner,place_id) references public.saved_leads on delete cascade
);
create table public.follow_ups (
  owner uuid, place_id text, due date not null, primary key(owner,place_id),
  foreign key(owner,place_id) references public.saved_leads on delete cascade
);
create table public.activities (
  id bigint generated always as identity primary key,
  owner uuid not null, place_id text not null, description text not null, created_at timestamptz default now(),
  foreign key(owner,place_id) references public.saved_leads on delete cascade
);
create index activities_per_lead on public.activities(owner,place_id,id desc);

do $$
declare t text;
begin
  foreach t in array array['profiles','saved_leads','website_checks','business_analyses',
      'outreach_threads','meetings','follow_ups','activities'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('create policy freelancer_only on public.%I to authenticated
      using (owner=(select auth.uid())) with check (owner=(select auth.uid()))',t);
    execute format('revoke all on public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
  end loop;
end $$;

-- Import prior workspaces in the same transaction. Keep the originals intact.
insert into public.profiles select owner,coalesce(data->'profile','{}') from public.workspaces;
create temp table previous_leads on commit drop as
select owner, key as pid, value as d from public.workspaces, lateral jsonb_each(data->'leads');
insert into public.saved_leads select owner,pid,d->'place',d->>'stage',d->>'notes',
  (d->>'value')::numeric,d->'demo' from previous_leads;
insert into public.website_checks(owner,place_id,status)
  select owner,pid,d->>'status' from previous_leads where d->>'status' is not null;
insert into public.business_analyses select owner,pid,d->'research' from previous_leads where d ? 'research';
insert into public.outreach_threads select owner,pid,d->>'thread' from previous_leads where d->>'thread' is not null;
insert into public.follow_ups select owner,pid,(d->>'follow')::date from previous_leads where nullif(d->>'follow','') is not null;
insert into public.meetings select owner,pid,(d->>'meeting')::timestamptz,d->>'eventId',d->>'meetUrl'
  from previous_leads where d->>'meeting' is not null;
insert into public.activities(owner,place_id,description)
  select owner,pid,h.msg from previous_leads,lateral jsonb_array_elements_text(d->'history')
  with ordinality as h(msg,ord) order by h.ord desc;

create function public.freelancer_workspace() returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'profile',(select details from public.profiles where owner=auth.uid()),
    'leads',coalesce((select jsonb_object_agg(l.place_id,jsonb_strip_nulls(jsonb_build_object(
      'place',l.snapshot,'stage',l.stage,'notes',l.notes,'value',l.value,'demo',l.demo,
      'status',w.status,'research',b.report,'thread',t.thread_id,'follow',f.due,
      'meeting',m.starts_at,'meetUrl',m.meet_url,'eventId',m.event_id,
      'history',(select jsonb_agg(a.description order by a.id desc) from public.activities a
        where a.owner=l.owner and a.place_id=l.place_id)
    ))) from public.saved_leads l
      left join public.website_checks w using(owner,place_id)
      left join public.business_analyses b using(owner,place_id)
      left join public.outreach_threads t using(owner,place_id)
      left join public.follow_ups f using(owner,place_id)
      left join public.meetings m using(owner,place_id) where l.owner=auth.uid()),'{}')
  )
$$;

create function public.update_lead(pid text, changes jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign-in required'; end if;
  insert into public.saved_leads(owner,place_id,snapshot)
    select uid,id,to_jsonb(p)-'geom'-'source_credits' from public.places p where id=pid
    on conflict(owner,place_id) do nothing;
  -- Lock this lead, then modify only fields the freelancer actually edited.
  update public.saved_leads set
    stage=coalesce(changes->>'stage',stage),
    notes=coalesce(changes->>'notes',notes),
    value=coalesce((changes->>'value')::numeric,value),
    demo=coalesce(changes->'demo',demo)
    where owner=uid and place_id=pid;
  if not found then raise exception 'Unknown business'; end if;
  if changes ? 'status' then
    insert into public.website_checks values(uid,pid,changes->>'status',now())
      on conflict(owner,place_id) do update set status=excluded.status,checked_at=excluded.checked_at;
  end if;
  if changes ? 'research' then
    insert into public.business_analyses values(uid,pid,changes->'research')
      on conflict(owner,place_id) do update set report=excluded.report;
  end if;
  if changes ? 'thread' then
    insert into public.outreach_threads values(uid,pid,changes->>'thread')
      on conflict(owner,place_id) do update set thread_id=excluded.thread_id;
  end if;
  if changes ? 'follow' then
    if nullif(changes->>'follow','') is null then
      delete from public.follow_ups where owner=uid and place_id=pid;
    else
      insert into public.follow_ups values(uid,pid,(changes->>'follow')::date)
        on conflict(owner,place_id) do update set due=excluded.due;
    end if;
  end if;
  if changes ? 'meeting' then
    insert into public.meetings values(uid,pid,(changes->>'meeting')::timestamptz,changes->>'eventId',changes->>'meetUrl')
      on conflict(owner,place_id) do update set starts_at=excluded.starts_at,event_id=excluded.event_id,meet_url=excluded.meet_url;
  end if;
  if changes ? 'activity' then
    insert into public.activities(owner,place_id,description) values(uid,pid,changes->>'activity');
  end if;
end $$;
revoke all on function public.freelancer_workspace(),public.update_lead(text,jsonb) from public,anon;
grant execute on function public.freelancer_workspace(),public.update_lead(text,jsonb) to authenticated;
commit;
