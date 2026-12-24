-- =============================================================================
-- GetLockedIN — Complete Public Dream Tracker Schema (Fresh Setup)
-- Run in Supabase SQL Editor for a new project.
-- If upgrading an existing GetLockedIN database, run src/lib/migration.sql instead.
-- =============================================================================

create extension if not exists "uuid-ossp";

-- -----------------------------------------------------------------------------
-- 1. PUBLIC PROFILES
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade not null primary key,
  username text unique not null,
  display_name text,
  bio text,
  location text,
  website text,
  avatar_url text,

  -- Public visibility
  is_public boolean default true not null,
  has_paid boolean default true not null,

  -- Consistency stats
  streak_count integer default 0 not null,
  last_check_in date,

  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,

  constraint username_length check (char_length(username) >= 3)
);

-- Safely derive a valid, unique lowercase username on signup
create or replace function public.handle_new_user()
returns trigger as $$
declare
  raw_handle text;
  clean_handle text;
  candidate text;
  suffix text;
begin
  raw_handle := coalesce(
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'preferred_username',
    split_part(coalesce(new.email, 'dreamer'), '@', 1)
  );

  -- Lowercase alphanumeric + underscore only
  clean_handle := lower(regexp_replace(raw_handle, '[^a-zA-Z0-9_]', '', 'g'));

  if char_length(clean_handle) < 3 then
    clean_handle := 'dreamer_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  clean_handle := left(clean_handle, 24);
  candidate := clean_handle;

  -- Ensure uniqueness if handle already exists
  if exists (select 1 from public.profiles where lower(username) = lower(candidate)) then
    suffix := substr(replace(new.id::text, '-', ''), 1, 4);
    candidate := left(clean_handle, 19) || '_' || suffix;
  end if;

  insert into public.profiles (id, username, display_name, avatar_url, is_public, has_paid)
  values (
    new.id,
    candidate,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      candidate
    ),
    new.raw_user_meta_data->>'avatar_url',
    true,
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- -----------------------------------------------------------------------------
-- 2. GOALS / DREAMS
-- -----------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,

  -- Core dream details
  title text not null,
  description text,
  category text default 'life', -- 'life', 'startup', 'career', 'finance', 'fitness', 'learning', 'creative'
  tags text[],

  -- "Where I started" -> "Where I am now"
  tracking_type text default 'metric' check (tracking_type in ('metric', 'milestones', 'percentage')),
  starting_note text,
  current_note text,
  progress_percent integer default 0 check (progress_percent >= 0 and progress_percent <= 100),
  milestones jsonb default '[]'::jsonb,

  -- Metric tracking fields
  target_value numeric,
  current_value numeric default 0,
  unit text default '',

  -- Dates
  deadline date,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  achieved_at timestamp with time zone,

  -- Config
  stakes_type text,
  visibility text default 'public' check (visibility in ('public', 'private')),
  status text default 'active' check (status in ('active', 'completed', 'failed', 'paused')),
  is_pinned boolean default false
);

create index if not exists idx_goals_user_id on public.goals(user_id);
create index if not exists idx_goals_visibility_updated on public.goals(visibility, updated_at desc);

-- -----------------------------------------------------------------------------
-- 3. DREAM UPDATES (Journey Timeline)
-- -----------------------------------------------------------------------------
create table if not exists public.dream_updates (
  id uuid default uuid_generate_v4() primary key,
  goal_id uuid references public.goals(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,

  note text not null,
  progress_before integer default 0,
  progress_after integer default 0,
  value_snapshot numeric,
  proof_url text,
  milestone_completed text,

  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_dream_updates_goal_id on public.dream_updates(goal_id, created_at desc);
create index if not exists idx_dream_updates_user_id on public.dream_updates(user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. GOAL LIKES / CHEERS
-- -----------------------------------------------------------------------------
create table if not exists public.goal_likes (
  id uuid default uuid_generate_v4() primary key,
  goal_id uuid references public.goals(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(goal_id, user_id)
);

create index if not exists idx_goal_likes_goal_id on public.goal_likes(goal_id);

-- -----------------------------------------------------------------------------
-- 5. INTEGRATIONS (Optional Stripe Revenue Connect)
-- -----------------------------------------------------------------------------
create table if not exists public.integrations (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type text not null check (type in ('github', 'stripe', 'dodo', 'lemonsqueezy', 'polar')),
  config jsonb,
  connected_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(user_id, type)
);

-- -----------------------------------------------------------------------------
-- 6. LEDGER (Daily Activity / Consistency Log)
-- -----------------------------------------------------------------------------
create table if not exists public.ledger (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  goal_id uuid references public.goals(id) on delete set null,
  content text,
  proof_url text,
  log_date date default CURRENT_DATE,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  status text default 'shipped' check (status in ('shipped', 'missed', 'frozen')),
  unique(user_id, log_date)
);

-- -----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS)
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.goals enable row level security;
alter table public.dream_updates enable row level security;
alter table public.goal_likes enable row level security;
alter table public.integrations enable row level security;
alter table public.ledger enable row level security;

-- PROFILES
drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
create policy "Public profiles are viewable by everyone." on public.profiles
  for select using (is_public = true or auth.uid() = id);

drop policy if exists "Users can insert own profile." on public.profiles;
create policy "Users can insert own profile." on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile." on public.profiles;
create policy "Users can update own profile." on public.profiles
  for update using (auth.uid() = id);

-- GOALS
drop policy if exists "Public goals are viewable by everyone." on public.goals;
create policy "Public goals are viewable by everyone." on public.goals
  for select using (visibility = 'public');

drop policy if exists "Users can view own private goals." on public.goals;
create policy "Users can view own private goals." on public.goals
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own goals." on public.goals;
create policy "Users can insert own goals." on public.goals
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own goals." on public.goals;
create policy "Users can update own goals." on public.goals
  for update using (auth.uid() = user_id);

drop policy if exists "Users can delete own goals." on public.goals;
create policy "Users can delete own goals." on public.goals
  for delete using (auth.uid() = user_id);

-- DREAM UPDATES
drop policy if exists "Public dream updates are viewable by everyone." on public.dream_updates;
create policy "Public dream updates are viewable by everyone." on public.dream_updates
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.goals g
      where g.id = dream_updates.goal_id and g.visibility = 'public'
    )
  );

drop policy if exists "Users can insert own dream updates." on public.dream_updates;
create policy "Users can insert own dream updates." on public.dream_updates
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete own dream updates." on public.dream_updates;
create policy "Users can delete own dream updates." on public.dream_updates
  for delete using (auth.uid() = user_id);

-- GOAL LIKES
drop policy if exists "Everyone can view likes." on public.goal_likes;
create policy "Everyone can view likes." on public.goal_likes
  for select using (true);

drop policy if exists "Auth users can like." on public.goal_likes;
create policy "Auth users can like." on public.goal_likes
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can unlike." on public.goal_likes;
create policy "Users can unlike." on public.goal_likes
  for delete using (auth.uid() = user_id);

-- INTEGRATIONS
drop policy if exists "Users can view own integrations." on public.integrations;
create policy "Users can view own integrations." on public.integrations
  for select using (auth.uid() = user_id);

drop policy if exists "Users can manage own integrations." on public.integrations;
create policy "Users can manage own integrations." on public.integrations
  for all using (auth.uid() = user_id);

-- LEDGER
drop policy if exists "Public ledger is viewable." on public.ledger;
create policy "Public ledger is viewable." on public.ledger
  for select using (true);

drop policy if exists "Users can insert ledger logs." on public.ledger;
create policy "Users can insert ledger logs." on public.ledger
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can update own ledger." on public.ledger;
create policy "Users can update own ledger." on public.ledger
  for update using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 8. AI AGENT TOKEN USAGE (Claude, Gemini, ChatGPT, OpenCode, Cursor, etc.)
-- -----------------------------------------------------------------------------
create table if not exists public.agent_usage_logs (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  goal_id uuid references public.goals(id) on delete set null,

  agent_key text not null default 'custom',
  agent_name text not null,
  model text,

  tokens_burned bigint not null check (tokens_burned > 0),
  input_tokens bigint default 0,
  output_tokens bigint default 0,
  estimated_cost_usd numeric(10, 2),

  note text,
  source text default 'manual' check (source in ('manual', 'cli', 'api')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_agent_usage_user on public.agent_usage_logs(user_id, created_at desc);
create index if not exists idx_agent_usage_goal on public.agent_usage_logs(goal_id, created_at desc);

alter table public.agent_usage_logs enable row level security;

drop policy if exists "Public agent usage is viewable." on public.agent_usage_logs;
create policy "Public agent usage is viewable." on public.agent_usage_logs
  for select using (
    auth.uid() = user_id
    or (
      exists (
        select 1 from public.profiles p
        where p.id = agent_usage_logs.user_id and p.is_public = true
      )
      and (
        agent_usage_logs.goal_id is null
        or exists (
          select 1 from public.goals g
          where g.id = agent_usage_logs.goal_id and g.visibility = 'public'
        )
      )
    )
  );

drop policy if exists "Users can insert own agent usage." on public.agent_usage_logs;
create policy "Users can insert own agent usage." on public.agent_usage_logs
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete own agent usage." on public.agent_usage_logs;
create policy "Users can delete own agent usage." on public.agent_usage_logs
  for delete using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 9. PERSONAL CLI / WEBHOOK SYNC TOKENS (Hashed SHA-256)
-- -----------------------------------------------------------------------------
create table if not exists public.agent_sync_tokens (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  label text default 'CLI Sync Key' not null,
  token_hash text unique not null,
  token_prefix text not null,
  last_used_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_agent_sync_tokens_user on public.agent_sync_tokens(user_id);

alter table public.agent_sync_tokens enable row level security;

drop policy if exists "Users can manage own sync tokens." on public.agent_sync_tokens;
create policy "Users can manage own sync tokens." on public.agent_sync_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Secure SECURITY DEFINER RPC for POST /api/agent-usage (no service-role key required)
create or replace function public.record_agent_usage_by_token(
  p_token_hash text,
  p_agent_key text,
  p_agent_name text,
  p_tokens_burned bigint,
  p_input_tokens bigint default 0,
  p_output_tokens bigint default 0,
  p_estimated_cost_usd numeric default null,
  p_model text default null,
  p_goal_id uuid default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token_id uuid;
  v_user_id uuid;
  v_username text;
  v_valid_goal_id uuid := null;
  v_log_id uuid;
begin
  if p_tokens_burned is null or p_tokens_burned <= 0 then
    raise exception 'tokens_burned must be greater than 0';
  end if;

  select id, user_id into v_token_id, v_user_id
  from public.agent_sync_tokens
  where token_hash = p_token_hash
  limit 1;

  if v_user_id is null then
    raise exception 'invalid_sync_token';
  end if;

  if p_goal_id is not null then
    select id into v_valid_goal_id
    from public.goals
    where id = p_goal_id and user_id = v_user_id
    limit 1;
  end if;

  insert into public.agent_usage_logs (
    user_id, goal_id, agent_key, agent_name, model,
    tokens_burned, input_tokens, output_tokens, estimated_cost_usd,
    note, source
  )
  values (
    v_user_id,
    v_valid_goal_id,
    coalesce(nullif(trim(p_agent_key), ''), 'custom'),
    coalesce(nullif(trim(p_agent_name), ''), 'Custom Agent'),
    nullif(trim(p_model), ''),
    p_tokens_burned,
    greatest(0, coalesce(p_input_tokens, 0)),
    greatest(0, coalesce(p_output_tokens, 0)),
    p_estimated_cost_usd,
    nullif(trim(p_note), ''),
    'cli'
  )
  returning id into v_log_id;

  update public.agent_sync_tokens
  set last_used_at = timezone('utc'::text, now())
  where id = v_token_id;

  select username into v_username from public.profiles where id = v_user_id;

  return jsonb_build_object(
    'id', v_log_id,
    'username', v_username,
    'goal_id', v_valid_goal_id
  );
end;
$$;

grant execute on function public.record_agent_usage_by_token(
  text, text, text, bigint, bigint, bigint, numeric, text, uuid, text
) to anon, authenticated;

