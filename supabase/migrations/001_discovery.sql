begin;

alter table public.places add column source_credits jsonb not null default '[]';
create table public.locations (
  name text primary key,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180)
);
insert into public.locations values
  ('Thane, Maharashtra',19.2183,72.9781), ('Naupada',19.1917,72.969),
  ('Majiwada',19.214,72.981), ('Vartak Nagar',19.2103,72.9583), ('Thane West',19.2183,72.9781);
alter table public.locations enable row level security;
create policy browse_locations on public.locations for select to anon,authenticated using (true);
revoke all on public.locations from public,anon,authenticated;
grant select on public.locations to anon,authenticated;

-- Apply contact and website filters before the candidate limit. Peers can
-- have websites, so they come from the full places table.
create function public.discover_places(lat0 float8, lng0 float8, km int, cat text,
  contacts boolean, presence text)
returns table (id text, name text, address text, category text, lat float8, lng float8,
  website text, social text, phone text, email text, source text, peer_web_share float8)
language sql stable security invoker set search_path=public,extensions as $$
  with centre as (select st_setsrid(st_makepoint(lng0,lat0),4326)::geography as geom),
  candidates as materialized (
    select p.* from public.places p, centre c
    where st_dwithin(p.geom,c.geom,least(greatest(km,1),10)*1000)
      and p.website is null and (cat='' or position(lower(cat) in lower(p.category))>0)
      and (not contacts or p.email is not null or p.phone is not null)
      and (presence='any' or (presence='social')=(p.social is not null))
    order by p.geom <-> c.geom, p.id limit 500
  )
  select p.id,p.name,p.address,p.category,p.lat,p.lng,p.website,p.social,p.phone,p.email,p.source,
    (select coalesce(avg((n.website is not null)::int),0)::float8 from (
       select x.website from public.places x where x.id<>p.id and x.category=p.category
         and st_dwithin(x.geom,p.geom,2000) order by x.geom <-> p.geom limit 5
     ) n)
  from candidates p
$$;
revoke all on function public.discover_places(float8,float8,int,text,boolean,text) from public;
grant execute on function public.discover_places(float8,float8,int,text,boolean,text) to anon,authenticated;
commit;
