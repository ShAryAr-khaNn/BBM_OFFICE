-- BBM database. Paste the whole file in Supabase > SQL Editor > Run. Safe to run again.
-- Every order, cash entry, worker, rate... is its own row, so two people can work at once.
-- The app can only READ tables. Every write goes through bbm_save(), which checks the role.

create table if not exists public.bbm_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email   text not null,
  role    text not null check (role in ('owner','manager'))
);

create sequence if not exists public.bbm_ver;

create table if not exists public.bbm_records (
  coll       text    not null,
  id         text    not null,
  data       jsonb   not null,
  deleted    boolean not null default false,
  ver        bigint  not null,
  seq        bigint  generated always as identity,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  primary key (coll, id)
);
create index if not exists bbm_records_ver on public.bbm_records (ver);

create table if not exists public.bbm_history (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  by_email text, coll text not null, rec_id text not null,
  action text not null, old_data jsonb, new_data jsonb
);

create table if not exists public.bbm_counter (one boolean primary key default true check (one), n bigint not null);
insert into public.bbm_counter values (true, 9) on conflict do nothing;

create or replace function public.bbm_role() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.bbm_members where user_id = (select auth.uid()) $$;

alter table public.bbm_members enable row level security;
alter table public.bbm_records enable row level security;
alter table public.bbm_history enable row level security;
alter table public.bbm_counter enable row level security;

drop policy if exists bbm_read on public.bbm_records;
create policy bbm_read on public.bbm_records for select to authenticated using ((select public.bbm_role()) is not null);
drop policy if exists bbm_hist on public.bbm_history;
create policy bbm_hist on public.bbm_history for select to authenticated using ((select public.bbm_role()) = 'owner');

revoke all on public.bbm_members, public.bbm_records, public.bbm_history, public.bbm_counter from anon, authenticated;
revoke all on sequence public.bbm_ver from anon, authenticated;
grant select on public.bbm_records, public.bbm_history to authenticated;
-- For the Users page (api/users.js on Vercel). New Supabase projects do not give this by themselves.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.bbm_members to service_role;

-- What a manager may not do. Same rules as the buttons on the page.
create or replace function public.bbm_manager_check(c text, o jsonb, was_deleted boolean, n jsonb, del boolean)
returns void language plpgsql stable set search_path = '' as $$
declare
  today text := to_char(now() at time zone 'Asia/Karachi', 'YYYY-MM-DD');
  sale_today boolean := c = 'cash' and o->>'cat' = 'Cash sale' and o->>'date' = today;
  t jsonb; u jsonb; i int; got numeric := 0;
begin
  if del then
    if c in ('cutPlan','tripRate','salary') or sale_today then return; end if;
    raise exception 'Only the owner can delete, cancel or undo entries.' using errcode = 'BBM02';
  end if;
  if c = 'cancelled' then
    raise exception 'Only the owner can delete, cancel or undo entries.' using errcode = 'BBM02';
  end if;
  if o is null then return; end if;
  if was_deleted then
    if c in ('cutPlan','tripRate','salary') then return; end if;
    raise exception 'Only the owner can bring back a removed entry.' using errcode = 'BBM02';
  end if;

  if c = 'orders' then
    if coalesce(jsonb_typeof(n->'dels'),'') <> 'array' or n->>'date' is distinct from o->>'date' or n->'id' is distinct from o->'id' then
      raise exception 'This order cannot be changed like that.' using errcode = 'BBM02';
    end if;
    for i in 0 .. jsonb_array_length(o->'dels') - 1 loop
      t := o->'dels'->i; u := n->'dels'->i; got := got + (t->>'q')::numeric;
      if u is null or (t - 'veh' - 'drv') <> (u - 'veh' - 'drv') or (t->>'date' < today and t <> u) then
        raise exception 'This is an old trip. Only the owner can change it.' using errcode = 'BBM02';
      end if;
    end loop;
    for i in 0 .. jsonb_array_length(coalesce(o->'rets','[]')) - 1 loop
      if (n->'rets'->i) is distinct from (o->'rets'->i) then
        raise exception 'Only the owner can delete, cancel or undo entries.' using errcode = 'BBM02';
      end if;
    end loop;
    if (got > 0 or o->>'date' < today) and (n - 'dels' - 'rets') <> (o - 'dels' - 'rets') then
      raise exception 'This order is delivered or old. Only the owner can change it now.' using errcode = 'BBM02';
    end if;
  elsif c = 'cash' then
    if not sale_today or n->>'cat' is distinct from o->>'cat' or n->>'date' is distinct from o->>'date' or n->>'type' is distinct from o->>'type' then
      raise exception 'Only the owner can change a cash book entry.' using errcode = 'BBM02';
    end if;
  elsif c in ('extra','stockIns','stockPays','cuts','paidWeeks') then
    raise exception 'Only the owner can change this entry.' using errcode = 'BBM02';
  end if;
end $$;

-- Saves one user action: all of it or none of it. ch = [{c, id, d, x, v}] : table part, id, data, deleted, version seen.
create or replace function public.bbm_save(ch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r text := public.bbm_role(); e jsonb; old public.bbm_records; del boolean; nv bigint; res jsonb := '{}';
  who text := (select email from public.bbm_members where user_id = auth.uid());
begin
  if r is null then raise exception 'This login has not been added to BBM.' using errcode = 'BBM03'; end if;
  perform pg_catalog.pg_advisory_xact_lock(7262026);  -- versions must become visible in order
  for e in select * from jsonb_array_elements(ch) loop
    if e->>'c' not in ('orders','cash','extra','cancelled','stockIns','stockPays','labour','vehicles','rates','tripRate','salary','cuts','cutPlan','paidWeeks','stockOpen','meta')
       or coalesce(e->>'id','') = '' then
      raise exception 'Unknown kind of entry.' using errcode = 'BBM02';
    end if;
    del := coalesce((e->>'x')::boolean, false);
    select * into old from public.bbm_records where coll = e->>'c' and id = e->>'id' for update;
    if found and old.deleted = del and (del or old.data = e->'d') then   -- already saved (a retry)
      res := res || jsonb_build_object((e->>'c') || '/' || (e->>'id'), old.ver); continue;
    end if;
    if coalesce(old.ver, 0) <> coalesce((e->>'v')::bigint, 0) and not (old.deleted and coalesce((e->>'v')::bigint, 0) = 0) then
      raise exception 'Someone else changed this entry at the same time. Please check it and enter your change again.' using errcode = 'BBM01';
    end if;
    if old.ver is null and del then continue; end if;
    if r <> 'owner' then perform public.bbm_manager_check(e->>'c', old.data, coalesce(old.deleted,false), e->'d', del); end if;
    nv := nextval('public.bbm_ver');
    insert into public.bbm_records (coll, id, data, deleted, ver, updated_by)
      values (e->>'c', e->>'id', case when del then old.data else e->'d' end, del, nv, auth.uid())
      on conflict (coll, id) do update set data = excluded.data, deleted = excluded.deleted, ver = excluded.ver, updated_at = now(), updated_by = excluded.updated_by;
    insert into public.bbm_history (by_email, coll, rec_id, action, old_data, new_data)
      values (who, e->>'c', e->>'id', case when del then 'delete' when old.ver is null then 'add' when old.deleted then 'restore' else 'change' end, old.data, case when del then null else e->'d' end);
    res := res || jsonb_build_object((e->>'c') || '/' || (e->>'id'), nv);
  end loop;
  return res;
end $$;

-- Hands out bill numbers so two phones never use the same one.
create or replace function public.bbm_next_no() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v bigint;
begin
  if public.bbm_role() is null then raise exception 'This login has not been added to BBM.' using errcode = 'BBM03'; end if;
  update public.bbm_counter set n = greatest(n,
      coalesce((select max(id::bigint) from public.bbm_records where coll = 'orders' and id ~ '^[0-9]{1,15}$'), 0),
      coalesce((select max((data->'o'->>'id')::bigint) from public.bbm_records where coll = 'cancelled' and data->'o'->>'id' ~ '^[0-9]{1,15}$'), 0)) + 1
    where one   -- Supabase refuses an UPDATE without WHERE
    returning n into v;
  return v;
end $$;

-- Run by you in the SQL Editor only:  select bbm_set_member('someone@example.com', 'owner');
create or replace function public.bbm_set_member(p_email text, p_role text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select id from auth.users where lower(email) = lower(trim(p_email)));
begin
  if u is null then raise exception 'No login with email %. Add it first in Authentication > Users.', p_email; end if;
  insert into public.bbm_members values (u, lower(trim(p_email)), p_role) on conflict (user_id) do update set role = excluded.role, email = excluded.email;
  return p_email || ' is now ' || p_role;
end $$;

revoke all on function public.bbm_role(), public.bbm_save(jsonb), public.bbm_next_no(), public.bbm_set_member(text,text),
  public.bbm_manager_check(text,jsonb,boolean,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.bbm_role(), public.bbm_save(jsonb), public.bbm_next_no() to authenticated;
