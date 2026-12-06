-- Enable anonymous sign-ins in Supabase Auth before using this app.
create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  phone text not null check (char_length(phone) between 6 and 15),
  about text not null default '',
  hue integer,
  peer_id text not null default '',
  updated_at timestamptz not null default now()
);
-- Migrate an existing profiles table without deleting its current data.
alter table public.profiles add column if not exists user_id uuid;
alter table public.profiles add column if not exists name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists about text not null default '';
alter table public.profiles add column if not exists hue integer;
alter table public.profiles add column if not exists peer_id text not null default '';
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and conname = 'profiles_user_id_fkey'
  ) then
    alter table public.profiles
      add constraint profiles_user_id_fkey
      foreign key (user_id) references auth.users(id) on delete cascade not valid;
  end if;
end
$$;

create unique index if not exists profiles_user_id_unique
  on public.profiles (user_id);

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.profiles to authenticated;

drop function if exists public.find_profiles(text);
create function public.find_profiles(search_text text)
returns table(user_id uuid, name text, phone text, about text, hue integer, peer_id text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.user_id, p.name, p.phone, p.about, p.hue, p.peer_id
  from public.profiles p
  where auth.uid() is not null
    and p.user_id <> auth.uid()
    and (
      lower(p.name) = lower(trim(search_text))
      or (
        regexp_replace(coalesce(search_text, ''), '\D', '', 'g') <> ''
        and p.phone = regexp_replace(search_text, '\D', '', 'g')
      )
    )
  limit 20;
$$;
revoke all on function public.find_profiles(text) from public;
grant execute on function public.find_profiles(text) to authenticated;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

-- Add columns required by this app if a legacy messages table already exists.
alter table public.messages add column if not exists id uuid default gen_random_uuid();
alter table public.messages add column if not exists sender_id uuid;
alter table public.messages add column if not exists recipient_id uuid;
alter table public.messages add column if not exists payload jsonb;
alter table public.messages add column if not exists created_at timestamptz default now();
alter table public.messages alter column created_at set default now();

-- Legacy schemas may require body; this app stores new messages in payload.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'messages'
      and column_name = 'body'
      and is_nullable = 'NO'
  ) then
    execute 'alter table public.messages alter column body drop not null';
  end if;
end
$$;

do $$
begin
  -- Earlier versions linked message participants to profiles. Replace those
  -- constraints explicitly: checking only the constraint name would preserve
  -- the old target and continue rejecting messages when a profile is absent.
  alter table public.messages drop constraint if exists messages_sender_id_fkey;
  alter table public.messages
    add constraint messages_sender_id_fkey
    foreign key (sender_id) references auth.users(id) on delete cascade not valid;

  alter table public.messages drop constraint if exists messages_recipient_id_fkey;
  alter table public.messages
    add constraint messages_recipient_id_fkey
    foreign key (recipient_id) references auth.users(id) on delete cascade not valid;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.messages'::regclass
      and conname = 'messages_app_payload_valid'
  ) then
    alter table public.messages
      add constraint messages_app_payload_valid check (
        sender_id is not null
        and recipient_id is not null
        and sender_id <> recipient_id
        and payload is not null
        and jsonb_typeof(payload) = 'object'
        and payload ? 'id'
        and char_length(payload ->> 'id') between 1 and 40
        and octet_length(payload::text) < 225000
      ) not valid;
  end if;
end
$$;

create unique index if not exists messages_client_id_unique
  on public.messages (sender_id, recipient_id, (payload ->> 'id'))
  where payload is not null and payload ? 'id';
create index if not exists messages_pair_created
  on public.messages (sender_id, recipient_id, created_at);

alter table public.messages enable row level security;
drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages
  for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists "messages_insert_sender" on public.messages;
create policy "messages_insert_sender" on public.messages
  for insert to authenticated with check (sender_id = auth.uid());

grant select, insert on public.messages to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end
$$;

create table if not exists public.push_subs (
  num text primary key,
  sub jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
