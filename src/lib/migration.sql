-- =============================================================================
-- GetLockedIN — Idempotent Upgrade Migration for Existing Supabase Databases
-- Paste and run in Supabase SQL Editor. Safe to re-run multiple times.
-- =============================================================================

-- 1. Upgrade profiles table
alter table public.profiles add column if not exists created_at timestamp with time zone default timezone('utc'::text, now()) not null;
alter table public.profiles add column if not exists streak_count integer default 0 not null;
alter table public.profiles add column if not exists last_check_in date;
alter table public.profiles alter column has_paid set default true;

-- Backfill any null usernames so profiles always have a public URL
update public.profiles
set username = 'dreamer_' || substr(replace(id::text, '-', ''), 1, 6)
where username is null or char_length(username) < 3;

-- Ensure existing users aren't blocked by legacy paywall flag
update public.profiles set has_paid = true where has_paid is false;

-- Allow users to insert their own profile row if trigger missed it
drop policy if exists "Users can insert own profile." on public.profiles;
create policy "Users can insert own profile." on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "Public profiles are viewable by everyone." on public.profiles;
create policy "Public profiles are viewable by everyone." on public.profiles
  for select using (is_public = true or auth.uid() = id);

-- Upgrade handle_new_user() trigger for safe email/OAuth/magic-link signups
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

  clean_handle := lower(regexp_replace(raw_handle, '[^a-zA-Z0-9_]', '', 'g'));

  if char_length(clean_handle) < 3 then
    clean_handle := 'dreamer_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  clean_handle := left(clean_handle, 24);
  candidate := clean_handle;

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

-- 2. Upgrade goals table for flexible dreams ("Where I started" -> "Where I am now")
alter table public.goals alter column deadline drop not null;
alter table public.goals add column if not exists tracking_type text default 'metric';
alter table public.goals add column if not exists starting_note text;
alter table public.goals add column if not exists current_note text;
alter table public.goals add column if not exists progress_percent integer default 0;
alter table public.goals add column if not exists milestones jsonb default '[]'::jsonb;
alter table public.goals add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now()) not null;
alter table public.goals add column if not exists achieved_at timestamp with time zone;

-- Backfill progress_percent for existing metric goals
update public.goals
set progress_percent = case
  when status = 'completed' then 100
  when target_value is not null and target_value > 0 then least(100, greatest(0, round((coalesce(current_value, 0) / target_value) * 100)::integer))
  else coalesce(progress_percent, 0)
end
where progress_percent = 0 or progress_percent is null;

create index if not exists idx_goals_user_id on public.goals(user_id);
create index if not exists idx_goals_visibility_updated on public.goals(visibility, updated_at desc);

-- 3. Create dream_updates table (Journey Timeline)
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

alter table public.dream_updates enable row level security;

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

-- 4. Optional goal_id column on ledger
alter table public.ledger add column if not exists goal_id uuid references public.goals(id) on delete set null;

-- 5. AI Agent Token Usage Logs (Claude, Gemini, ChatGPT, OpenCode, Cursor, etc.)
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

-- 6. Personal CLI / Webhook Sync Tokens (SHA-256 hashed)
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

-- 7. Secure RPC for CLI/Webhook token push (POST /api/agent-usage)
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
