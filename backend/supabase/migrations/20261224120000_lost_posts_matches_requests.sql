-- Lost posts, matching, information requests and admin access requests.
-- Run with: npx supabase db push   (from backend/, before starting the updated server)

-- ---------- items: new columns ----------
alter table public.items
  -- existing posts are all found items, so they become 'found'
  add column post_type text not null default 'found' check (post_type in ('lost', 'found')),
  -- existing posts get the time this migration runs, because their real dates were never recorded
  add column created_at timestamptz not null default now(),
  add column updated_at timestamptz,        -- last time the poster edited it (null = never)
  add column reviewed_at timestamptz,       -- last time an admin acted on it (null = untouched)
  add column no_match_at timestamptz,       -- when an admin found nothing that matches it (null = still to match)
  add column resolved_at timestamptz,       -- set when the poster marks it resolved
  -- deleted posts are hidden, not erased, so the poster can still see the reason
  add column deleted_at timestamptz,
  add column deleted_by uuid references public.users(id) on delete set null,
  add column deletion_reason varchar(500);

comment on column public.items.found_location is
  'Where a found item was found, or where a lost item was last seen';

create index items_user_id_idx on public.items (user_id);

-- ---------- matches: one lost post linked to one found post ----------
create table public.matches (
  id serial primary key,
  lost_item_id integer not null references public.items(id) on delete cascade,
  found_item_id integer not null references public.items(id) on delete cascade,
  status text not null default 'possible' check (status in ('possible', 'confirmed', 'rejected')),
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  contact_shared_at timestamptz,            -- set when an admin puts the two people in contact
  decided_at timestamptz,                   -- when it was confirmed or rejected
  unique (lost_item_id, found_item_id)
);

-- Many possible matches are fine, but a post can only have one confirmed match
create unique index matches_one_confirmed_per_lost on public.matches (lost_item_id) where status = 'confirmed';
create unique index matches_one_confirmed_per_found on public.matches (found_item_id) where status = 'confirmed';
create index matches_found_item_id_idx on public.matches (found_item_id);

-- ---------- info_requests: an admin's question about a post, and the reply ----------
create table public.info_requests (
  id serial primary key,
  item_id integer not null references public.items(id) on delete cascade,
  requested_by uuid references public.users(id) on delete set null,
  message varchar(500) not null,
  created_at timestamptz not null default now(),
  response varchar(1000),
  responded_at timestamptz
);

create index info_requests_item_id_idx on public.info_requests (item_id);

-- ---------- admin_requests: students asking for admin access ----------
create table public.admin_requests (
  id serial primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'denied')),
  created_at timestamptz not null default now(),
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz
);

create unique index admin_requests_one_pending on public.admin_requests (user_id) where status = 'pending';

-- No policies on purpose: with RLS on, only the backend can read or write these tables
alter table public.matches enable row level security;
alter table public.info_requests enable row level security;
alter table public.admin_requests enable row level security;
