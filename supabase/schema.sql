-- Run in the Supabase SQL editor. Uses the public anon key with user JWTs, never a service role key.
create table if not exists public.trips (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) <= 200),
  data jsonb not null check (octet_length(data::text) < 200000) check (data->>'id' = id::text),
  version integer not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.trips enable row level security;
revoke all on public.trips from anon;
grant select, insert, update, delete on public.trips to authenticated;
create index if not exists trips_owner_updated on public.trips(owner_id, updated_at desc);
drop policy if exists "Owners read their trips" on public.trips;
create policy "Owners read their trips" on public.trips for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "Owners insert their trips" on public.trips;
create policy "Owners insert their trips" on public.trips for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "Owners update their trips" on public.trips;
create policy "Owners update their trips" on public.trips for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "Owners delete their trips" on public.trips;
create policy "Owners delete their trips" on public.trips for delete to authenticated using ((select auth.uid()) = owner_id);

-- Shared editing: invite existing Roamcraft accounts by email. No emails are sent.
create table if not exists public.trip_members (
 trip_id uuid not null references public.trips(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 primary key(trip_id,user_id)
);
alter table public.trip_members enable row level security;
revoke all on public.trip_members from anon;
grant select on public.trip_members to authenticated;
drop policy if exists "Members see their memberships" on public.trip_members;
create policy "Members see their memberships" on public.trip_members for select to authenticated using ((select auth.uid()) = user_id);

create or replace function public.is_trip_member(p_trip uuid) returns boolean language sql stable security definer set search_path = '' as $$
 select exists(select 1 from public.trip_members where trip_id=p_trip and user_id=(select auth.uid()));
$$;
revoke all on function public.is_trip_member(uuid) from public;
grant execute on function public.is_trip_member(uuid) to authenticated;

drop policy if exists "Members read shared trips" on public.trips;
create policy "Members read shared trips" on public.trips for select to authenticated using (public.is_trip_member(id));
drop policy if exists "Members edit shared trips" on public.trips;
create policy "Members edit shared trips" on public.trips for update to authenticated using (public.is_trip_member(id)) with check (public.is_trip_member(id));

create or replace function public.protect_trip_identity() returns trigger language plpgsql set search_path = '' as $$
begin
 if new.owner_id <> old.owner_id or new.id <> old.id then raise exception 'Trip ownership cannot be changed.'; end if;
 if new.version <> old.version + 1 then raise exception 'Invalid trip revision. Refresh and try again.'; end if;
 return new;
end;
$$;
drop trigger if exists protect_trip_identity on public.trips;
create trigger protect_trip_identity before update on public.trips for each row execute function public.protect_trip_identity();

create or replace function public.invite_trip_member(p_trip uuid,p_email text) returns void language plpgsql security definer set search_path = '' as $$
declare target_user uuid;
begin
 if not exists(select 1 from public.trips where id=p_trip and owner_id=(select auth.uid())) then raise exception 'Only the trip owner can invite travelers. Save your trip first.'; end if;
 select id into target_user from auth.users where lower(email)=lower(trim(p_email));
 if target_user is null then raise exception 'That traveler needs to create a Roamcraft account first.'; end if;
 insert into public.trip_members(trip_id,user_id) values(p_trip,target_user) on conflict do nothing;
end;
$$;
revoke all on function public.invite_trip_member(uuid,text) from public;
grant execute on function public.invite_trip_member(uuid,text) to authenticated;

create or replace function public.remove_trip_member(p_trip uuid,p_email text) returns void language plpgsql security definer set search_path = '' as $$
begin
 if not exists(select 1 from public.trips where id=p_trip and owner_id=(select auth.uid())) then raise exception 'Only the trip owner can remove travelers.'; end if;
 delete from public.trip_members where trip_id=p_trip and user_id in(select id from auth.users where lower(email)=lower(trim(p_email)));
end;
$$;
revoke all on function public.remove_trip_member(uuid,text) from public;
grant execute on function public.remove_trip_member(uuid,text) to authenticated;
