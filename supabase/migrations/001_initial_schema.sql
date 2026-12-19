-- PonePlay — Initial Schema Migration (Phase 1)
-- Target project: pone-play (PostgreSQL / Supabase)
-- Includes: UUID PKs, FK indexes, strict RLS, anti-spam RPCs, Storage & Realtime

-- ============================================================================
-- 1. UTILITY TRIGGER FOR updated_at
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 2. TABLES
-- ============================================================================

-- Private server-side OAuth tokens for hosts (never exposed to guests/anon)
create table if not exists public.host_music_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  provider text not null default 'spotify' check (provider in ('spotify', 'youtube')),
  access_token text not null,
  refresh_token text,
  expires_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Collaborative music rooms
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  pin_code text not null unique check (pin_code ~ '^[0-9]{4,6}$'),
  mode text not null default 'party' check (mode in ('party', 'gym')),
  theme_preset text not null default 'verde' check (theme_preset in ('verde', 'fuego', 'cyberpunk', 'solar', 'custom')),
  accent_color text not null default '#10B981' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_secondary text not null default '#10B981' check (accent_secondary ~ '^#[0-9A-Fa-f]{6}$'),
  logo_url text,
  music_provider text not null default 'spotify' check (music_provider in ('spotify', 'youtube')),
  is_live boolean not null default true,
  max_requests_per_guest integer not null default 3 check (max_requests_per_guest between 1 and 20),
  request_cooldown_seconds integer not null default 180 check (request_cooldown_seconds between 0 and 3600),
  require_approval boolean not null default false,
  is_accepting_requests boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Sessions per room (supports "Temas no reproducidos de la última sesión")
create table if not exists public.room_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  is_active boolean not null default true,
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz
);

-- Collaborative song queue & playback history
create table if not exists public.queue_items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  session_id uuid references public.room_sessions(id) on delete set null,
  provider text not null default 'spotify' check (provider in ('spotify', 'youtube')),
  external_track_id text not null,
  track_uri text,
  title text not null check (char_length(trim(title)) > 0),
  artist text not null check (char_length(trim(artist)) > 0),
  cover_url text,
  duration_ms integer not null default 0 check (duration_ms >= 0),
  bpm integer check (bpm is null or (bpm between 40 and 260)),
  requested_by_guest_id uuid,
  requested_by_name text,
  status text not null default 'queued' check (
    status in ('pending_approval', 'queued', 'playing', 'played', 'skipped', 'removed')
  ),
  vote_count integer not null default 0 check (vote_count >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  played_at timestamptz
);

-- Individual guest votes (enforces strictly 1 vote per track per guest_id)
create table if not exists public.queue_votes (
  id uuid primary key default gen_random_uuid(),
  queue_item_id uuid not null references public.queue_items(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  guest_id uuid not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint queue_votes_item_guest_unique unique (queue_item_id, guest_id)
);

-- ============================================================================
-- 3. INDEXES (Foreign Keys + RLS + Live Queue Sorting)
-- ============================================================================
create index if not exists rooms_host_id_idx on public.rooms (host_id);
create index if not exists rooms_live_pin_idx on public.rooms (pin_code) where is_live = true;
create index if not exists room_sessions_room_id_idx on public.room_sessions (room_id);
create index if not exists queue_items_room_status_votes_idx
  on public.queue_items (room_id, status, vote_count desc, created_at asc);
create index if not exists queue_items_session_id_idx on public.queue_items (session_id);
create index if not exists queue_items_guest_cooldown_idx
  on public.queue_items (room_id, requested_by_guest_id, created_at desc);
create index if not exists queue_votes_item_id_idx on public.queue_votes (queue_item_id);
create index if not exists queue_votes_room_guest_idx on public.queue_votes (room_id, guest_id);

-- Triggers for updated_at
drop trigger if exists set_host_music_credentials_updated_at on public.host_music_credentials;
create trigger set_host_music_credentials_updated_at
  before update on public.host_music_credentials
  for each row execute function public.set_updated_at();

drop trigger if exists set_rooms_updated_at on public.rooms;
create trigger set_rooms_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.host_music_credentials enable row level security;
alter table public.rooms enable row level security;
alter table public.room_sessions enable row level security;
alter table public.queue_items enable row level security;
alter table public.queue_votes enable row level security;

-- host_music_credentials: strictly owner only (never anon)
drop policy if exists "host_credentials_select_own" on public.host_music_credentials;
create policy "host_credentials_select_own"
  on public.host_music_credentials for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "host_credentials_insert_own" on public.host_music_credentials;
create policy "host_credentials_insert_own"
  on public.host_music_credentials for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "host_credentials_update_own" on public.host_music_credentials;
create policy "host_credentials_update_own"
  on public.host_music_credentials for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "host_credentials_delete_own" on public.host_music_credentials;
create policy "host_credentials_delete_own"
  on public.host_music_credentials for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- rooms: public read for live rooms; host full CRUD for own rooms
drop policy if exists "rooms_select_live_anon" on public.rooms;
create policy "rooms_select_live_anon"
  on public.rooms for select
  to anon
  using (is_live = true);

drop policy if exists "rooms_select_live_or_own_auth" on public.rooms;
create policy "rooms_select_live_or_own_auth"
  on public.rooms for select
  to authenticated
  using (is_live = true or (select auth.uid()) = host_id);

drop policy if exists "rooms_insert_own" on public.rooms;
create policy "rooms_insert_own"
  on public.rooms for insert
  to authenticated
  with check ((select auth.uid()) = host_id);

drop policy if exists "rooms_update_own" on public.rooms;
create policy "rooms_update_own"
  on public.rooms for update
  to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

drop policy if exists "rooms_delete_own" on public.rooms;
create policy "rooms_delete_own"
  on public.rooms for delete
  to authenticated
  using ((select auth.uid()) = host_id);

-- room_sessions: read on live rooms, full control for room host
drop policy if exists "room_sessions_select_live" on public.room_sessions;
create policy "room_sessions_select_live"
  on public.room_sessions for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = room_sessions.room_id
        and (r.is_live = true or r.host_id = (select auth.uid()))
    )
  );

drop policy if exists "room_sessions_host_insert" on public.room_sessions;
create policy "room_sessions_host_insert"
  on public.room_sessions for insert
  to authenticated
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = room_sessions.room_id
        and r.host_id = (select auth.uid())
    )
  );

drop policy if exists "room_sessions_host_update" on public.room_sessions;
create policy "room_sessions_host_update"
  on public.room_sessions for update
  to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = room_sessions.room_id
        and r.host_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = room_sessions.room_id
        and r.host_id = (select auth.uid())
    )
  );

-- queue_items: read on live rooms; direct writes restricted to room host
-- (Guests mutate exclusively via validated anti-spam RPC functions below)
drop policy if exists "queue_items_select_live" on public.queue_items;
create policy "queue_items_select_live"
  on public.queue_items for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = queue_items.room_id
        and (r.is_live = true or r.host_id = (select auth.uid()))
    )
  );

drop policy if exists "queue_items_host_insert" on public.queue_items;
create policy "queue_items_host_insert"
  on public.queue_items for insert
  to authenticated
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = queue_items.room_id
        and r.host_id = (select auth.uid())
    )
  );

drop policy if exists "queue_items_host_update" on public.queue_items;
create policy "queue_items_host_update"
  on public.queue_items for update
  to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = queue_items.room_id
        and r.host_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.rooms r
      where r.id = queue_items.room_id
        and r.host_id = (select auth.uid())
    )
  );

drop policy if exists "queue_items_host_delete" on public.queue_items;
create policy "queue_items_host_delete"
  on public.queue_items for delete
  to authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = queue_items.room_id
        and r.host_id = (select auth.uid())
    )
  );

-- queue_votes: readable on live rooms; writes exclusively via toggle_track_vote RPC
drop policy if exists "queue_votes_select_live" on public.queue_votes;
create policy "queue_votes_select_live"
  on public.queue_votes for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.rooms r
      where r.id = queue_votes.room_id
        and (r.is_live = true or r.host_id = (select auth.uid()))
    )
  );

-- ============================================================================
-- 5. ANTI-SPAM & PUBLIC LOOKUP RPC FUNCTIONS (Guest Actions Without Login)
-- ============================================================================

-- Lookup live room by PIN code (used on Landing Page)
create or replace function public.lookup_live_room_by_pin(p_pin_code text)
returns table (
  id uuid,
  slug text,
  name text,
  mode text,
  accent_color text
)
language sql
security definer
set search_path = ''
as $$
  select r.id, r.slug, r.name, r.mode, r.accent_color
  from public.rooms r
  where r.pin_code = regexp_replace(coalesce(p_pin_code, ''), '\D', '', 'g')
    and r.is_live = true
  limit 1;
$$;

-- Submit song request with atomic quota, cooldown & duplicate checks
create or replace function public.submit_track_request(
  p_room_id uuid,
  p_guest_id uuid,
  p_guest_name text,
  p_provider text,
  p_external_track_id text,
  p_track_uri text,
  p_title text,
  p_artist text,
  p_cover_url text default null,
  p_duration_ms integer default 0,
  p_bpm integer default null
)
returns public.queue_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room public.rooms%rowtype;
  v_active_session_id uuid;
  v_active_requests integer;
  v_last_request_at timestamptz;
  v_initial_status text;
  v_inserted public.queue_items%rowtype;
begin
  if p_guest_id is null then
    raise exception 'GUEST_ID_REQUIRED';
  end if;

  select * into v_room
  from public.rooms
  where id = p_room_id and is_live = true;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;

  if not v_room.is_accepting_requests then
    raise exception 'REQUESTS_PAUSED';
  end if;

  -- Prevent duplicate active track in queue/playing
  if exists (
    select 1 from public.queue_items qi
    where qi.room_id = p_room_id
      and qi.external_track_id = p_external_track_id
      and qi.status in ('pending_approval', 'queued', 'playing')
  ) then
    raise exception 'TRACK_ALREADY_IN_QUEUE';
  end if;

  -- Enforce max active requests per guest
  select count(*) into v_active_requests
  from public.queue_items qi
  where qi.room_id = p_room_id
    and qi.requested_by_guest_id = p_guest_id
    and qi.status in ('pending_approval', 'queued');

  if v_active_requests >= v_room.max_requests_per_guest then
    raise exception 'REQUEST_LIMIT_REACHED';
  end if;

  -- Enforce cooldown between requests
  if v_room.request_cooldown_seconds > 0 then
    select max(qi.created_at) into v_last_request_at
    from public.queue_items qi
    where qi.room_id = p_room_id
      and qi.requested_by_guest_id = p_guest_id
      and qi.status <> 'removed';

    if v_last_request_at is not null
      and v_last_request_at > timezone('utc', now()) - make_interval(secs => v_room.request_cooldown_seconds)
    then
      raise exception 'COOLDOWN_ACTIVE';
    end if;
  end if;

  select rs.id into v_active_session_id
  from public.room_sessions rs
  where rs.room_id = p_room_id and rs.is_active = true
  order by rs.started_at desc
  limit 1;

  v_initial_status := case when v_room.require_approval then 'pending_approval' else 'queued' end;

  insert into public.queue_items (
    room_id,
    session_id,
    provider,
    external_track_id,
    track_uri,
    title,
    artist,
    cover_url,
    duration_ms,
    bpm,
    requested_by_guest_id,
    requested_by_name,
    status,
    vote_count
  )
  values (
    p_room_id,
    v_active_session_id,
    coalesce(nullif(trim(p_provider), ''), 'spotify'),
    trim(p_external_track_id),
    nullif(trim(coalesce(p_track_uri, '')), ''),
    left(trim(p_title), 140),
    left(trim(p_artist), 140),
    nullif(trim(coalesce(p_cover_url, '')), ''),
    greatest(coalesce(p_duration_ms, 0), 0),
    p_bpm,
    p_guest_id,
    nullif(left(trim(coalesce(p_guest_name, '')), 32), ''),
    v_initial_status,
    1
  )
  returning * into v_inserted;

  insert into public.queue_votes (queue_item_id, room_id, guest_id)
  values (v_inserted.id, p_room_id, p_guest_id)
  on conflict (queue_item_id, guest_id) do nothing;

  return v_inserted;
end;
$$;

-- Atomic toggle vote (1 vote per track per guest_id)
create or replace function public.toggle_track_vote(
  p_queue_item_id uuid,
  p_guest_id uuid
)
returns table (
  voted boolean,
  vote_count integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_room_id uuid;
  v_exists boolean;
  v_new_count integer;
begin
  if p_guest_id is null then
    raise exception 'GUEST_ID_REQUIRED';
  end if;

  select qi.room_id into v_room_id
  from public.queue_items qi
  join public.rooms r on r.id = qi.room_id
  where qi.id = p_queue_item_id
    and qi.status = 'queued'
    and r.is_live = true;

  if not found then
    raise exception 'QUEUE_ITEM_NOT_VOTABLE';
  end if;

  select exists (
    select 1 from public.queue_votes qv
    where qv.queue_item_id = p_queue_item_id
      and qv.guest_id = p_guest_id
  ) into v_exists;

  if v_exists then
    delete from public.queue_votes
    where queue_item_id = p_queue_item_id
      and guest_id = p_guest_id;
  else
    insert into public.queue_votes (queue_item_id, room_id, guest_id)
    values (p_queue_item_id, v_room_id, p_guest_id)
    on conflict (queue_item_id, guest_id) do nothing;
  end if;

  select count(*)::integer into v_new_count
  from public.queue_votes qv
  where qv.queue_item_id = p_queue_item_id;

  update public.queue_items
  set vote_count = v_new_count
  where id = p_queue_item_id;

  return query select (not v_exists) as voted, v_new_count as vote_count;
end;
$$;

-- Cancel own queued/pending request to recover guest quota
create or replace function public.cancel_own_request(
  p_queue_item_id uuid,
  p_guest_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_updated integer;
begin
  if p_guest_id is null then
    raise exception 'GUEST_ID_REQUIRED';
  end if;

  update public.queue_items
  set status = 'removed'
  where id = p_queue_item_id
    and requested_by_guest_id = p_guest_id
    and status in ('pending_approval', 'queued');

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

-- Explicit execute grants (revoke default PUBLIC first)
revoke execute on function public.lookup_live_room_by_pin(text) from public;
revoke execute on function public.submit_track_request(uuid, uuid, text, text, text, text, text, text, text, integer, integer) from public;
revoke execute on function public.toggle_track_vote(uuid, uuid) from public;
revoke execute on function public.cancel_own_request(uuid, uuid) from public;

grant execute on function public.lookup_live_room_by_pin(text) to anon, authenticated;
grant execute on function public.submit_track_request(uuid, uuid, text, text, text, text, text, text, text, integer, integer) to anon, authenticated;
grant execute on function public.toggle_track_vote(uuid, uuid) to anon, authenticated;
grant execute on function public.cancel_own_request(uuid, uuid) to anon, authenticated;

-- ============================================================================
-- 6. STORAGE BUCKET FOR ROOM LOGOS
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-logos',
  'room-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do nothing;

drop policy if exists "room_logos_public_select" on storage.objects;
create policy "room_logos_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'room-logos');

drop policy if exists "room_logos_host_insert" on storage.objects;
create policy "room_logos_host_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'room-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "room_logos_host_update" on storage.objects;
create policy "room_logos_host_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'room-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'room-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "room_logos_host_delete" on storage.objects;
create policy "room_logos_host_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'room-logos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ============================================================================
-- 7. REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'queue_items'
  ) then
    alter publication supabase_realtime add table public.queue_items;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'queue_votes'
  ) then
    alter publication supabase_realtime add table public.queue_votes;
  end if;
end;
$$;
