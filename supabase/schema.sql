-- Run once in the Supabase SQL editor on a fresh project.
begin;
create extension if not exists postgis with schema extensions;
set local search_path = public, extensions;
create table public.places (
 id text primary key, name text not null, address text not null,
 category text not null, lat double precision not null, lng double precision not null,
 website text, social text, phone text, email text, source text not null, confidence real,
 geom geography(point,4326) generated always as (st_setsrid(st_makepoint(lng,lat),4326)::geography) stored
);
create index places_geo on places using gist(geom);
create index places_category on places(category);
alter table places enable row level security;
create policy browse on places for select to anon,authenticated using(true);
revoke all on places from anon, authenticated;
grant select on places to anon,authenticated;

create function nearby(lat0 float8,lng0 float8,km int,cat text)
returns setof places language sql stable set search_path=public,extensions as $$
 select p from places p
 where st_dwithin(p.geom,st_setsrid(st_makepoint(lng0,lat0),4326)::geography,least(greatest(km,1),10)*1000)
 and (cat='' or position(lower(cat) in lower(p.category))>0)
 order by p.geom <-> st_setsrid(st_makepoint(lng0,lat0),4326)::geography limit 500
$$;
create function peers(pid text) returns setof places language sql stable set search_path=public,extensions as $$
 select p from places p join places a on a.id=pid
 where p.id<>pid and a.category=p.category and st_dwithin(p.geom,a.geom,2000)
 order by p.geom <-> a.geom limit 5
$$;
-- One small versioned document per freelancer, with nested leads and activity.
create table workspaces(owner uuid primary key references auth.users on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<4000000));
create table demo_sites(slug uuid primary key,owner uuid not null references auth.users on delete cascade,
 snapshot jsonb not null check(octet_length(snapshot::text)<50000),expires timestamptz not null,
 views bigint not null default 0);
alter table workspaces enable row level security;
alter table demo_sites enable row level security;
create policy own_workspace on workspaces for all to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
create policy own_demo on demo_sites for all to authenticated using ((select auth.uid())=owner) with check ((select auth.uid())=owner);
revoke all on workspaces,demo_sites from anon,authenticated;
grant select,insert,update,delete on workspaces,demo_sites to authenticated;
create function read_demo(token uuid) returns jsonb language sql security definer set search_path='' as $$
 update public.demo_sites set views=views+1 where slug=token and expires>now() returning snapshot
$$;
create table api_usage(day date, provider text, requests int not null, primary key(day,provider));
alter table api_usage enable row level security;
revoke all on api_usage from public,anon,authenticated;
create function reserve_request(kind text,cap int) returns boolean language plpgsql security definer set search_path='' as $$
declare allowed int;today date := timezone('utc',now())::date;
begin
 if auth.uid() is null or kind is null or kind not in ('web','ai') or cap is null or cap<1 then return false; end if;
 allowed:=least(cap,case when kind='web' then 25 else 20 end);
 insert into public.api_usage as u values(today,kind,1)
 on conflict(day,provider) do update set requests=u.requests+1 where u.requests<allowed;
 return found;
end $$;
revoke execute on function reserve_request(text,int) from public,anon;
grant execute on function reserve_request(text,int) to authenticated;
grant execute on function read_demo(uuid),nearby(float8,float8,int,text),peers(text) to anon,authenticated;
commit;
