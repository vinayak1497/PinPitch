-- Run with psql -v ON_ERROR_STOP=1 on a migrated local Supabase database.
begin;
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000001'), ('00000000-0000-4000-8000-000000000002');
insert into public.places(id,name,address,category,lat,lng,source)
 values ('pinpitch-test','Fixture','Thane','Bakery',19.2183,72.9781,'Test');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select public.update_lead('pinpitch-test','{"stage":"Interested","notes":"Follow up","activity":"Email","follow":"2099-01-01"}');
select public.update_lead('pinpitch-test','{"meeting":"2099-01-02T10:00:00Z","value":5000,"status":"Uncertain"}');
do $$
declare lead jsonb := public.freelancer_workspace()->'leads'->'pinpitch-test';
begin
  if lead->>'notes' is distinct from 'Follow up' or lead->'history'->>0 is distinct from 'Email'
    or lead->>'follow' is distinct from '2099-01-01' or lead->>'meeting' is null then
    raise exception 'Partial updates must preserve earlier CRM records';
  end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
begin
  if (public.freelancer_workspace()->'leads') ? 'pinpitch-test' or exists(select from public.activities)
    or exists(select from public.meetings) then raise exception 'Owner isolation failed'; end if;
  if has_function_privilege('anon','public.update_lead(text,jsonb)','execute') then
    raise exception 'Guest can call the CRM write function';
  end if;
end $$;
rollback;
