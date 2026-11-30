-- Offline companion delivery. No grants on user_state or changes to the existing
-- mailbox, auth, or routine tables. Only accounts explicitly enrolled by the
-- owner of this deployment are eligible for background correspondence.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.jane_companion_background_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  enabled_at timestamptz not null default now()
);
alter table public.jane_companion_background_accounts enable row level security;
revoke all on public.jane_companion_background_accounts from public, anon, authenticated, service_role;

-- A request-local, crash-discardable snapshot, not a second user database.
-- Only the hash of a database-minted, one-use bearer is persisted here.
create unlogged table if not exists public.jane_companion_background_ticks (
  id uuid primary key,
  user_id uuid not null references public.jane_companion_background_accounts(user_id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  inputs jsonb not null check (jsonb_typeof(inputs) = 'object'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz
);
alter table public.jane_companion_background_ticks enable row level security;
revoke all on public.jane_companion_background_ticks from public, anon, authenticated, service_role;
grant select, update, delete on public.jane_companion_background_ticks to service_role;
create index if not exists jane_companion_background_ticks_owner
  on public.jane_companion_background_ticks(user_id, expires_at);

create schema if not exists jane_companion_private;
revoke all on schema jane_companion_private from public, anon, authenticated, service_role;

-- Read only the agreed companion inputs for the enrolled owner. Project away
-- unrelated wallet, body, work and other-world data before the transient job
-- reaches the Edge Function. Existing JS selectors still enforce the record
-- time window, limited count, allowed fields and canon/record bindings.
create or replace function jane_companion_private.background_inputs(p_owner uuid)
returns jsonb
language sql stable security invoker
set search_path = ''
as $function$
  select coalesce(jsonb_object_agg(s.state_key,
    case s.state_key
      when 'calorie_log_db' then jsonb_build_object('records', s.state_data -> 'records')
      when 'wallet_accounts_v1' then jsonb_build_object('expenseBooks', s.state_data -> 'expenseBooks')
      when 'cbi_db' then jsonb_build_object(
        'personnel', s.state_data -> 'personnel',
        'timeline', s.state_data -> 'timeline',
        'cases', s.state_data -> 'cases',
        'work', jsonb_build_object(
          'deployments', s.state_data #> '{work,deployments}',
          'suitcase', jsonb_build_object(
            'cleanupLog', s.state_data #> '{work,suitcase,cleanupLog}',
            'items', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', i -> 'id', 'status', i -> 'status',
                'broughtOn', i -> 'broughtOn', 'name', i -> 'name'
              ) order by ord)
              from jsonb_array_elements(case when jsonb_typeof(s.state_data #> '{work,suitcase,items}') = 'array'
                then s.state_data #> '{work,suitcase,items}' else '[]'::jsonb end)
                with ordinality as item(i, ord)
            ), '[]'::jsonb)
          )
        )
      )
      when 'jane_world_files_v1' then jsonb_build_object(
        'version', coalesce(s.state_data -> 'version', '1'::jsonb),
        'worlds', case when jsonb_typeof(s.state_data #> '{worlds,sacramento}') = 'object'
          then jsonb_build_object('sacramento', s.state_data #> '{worlds,sacramento}')
          else '{}'::jsonb end
      )
      else s.state_data
    end
  ), '{}'::jsonb)
  from public.user_state s
  join public.jane_companion_background_accounts a on a.user_id = s.user_id and a.enabled
  where s.user_id = p_owner
    and s.state_key in ('schedule_packs', 'schedule_user_events', 'omn_terminal_language_v1',
      'cbi_db', 'jane_world_files_v1', 'calorie_log_db', 'wallet_accounts_v1');
$function$;
revoke all on function jane_companion_private.background_inputs(uuid) from public, anon, authenticated, service_role;

-- This is not an exposed RPC: it is executed by the trusted database cron
-- role. It sends only an opaque job identifier and a short-lived random token,
-- never a user access token, service-role key, or private state in the HTTP body.
create or replace function jane_companion_private.enqueue_background_ticks()
returns integer
language plpgsql security invoker
set search_path = ''
as $function$
declare
  at_time timestamptz := now();
  day_start timestamptz := (date_trunc('day', (at_time at time zone 'Asia/Tokyo') - interval '4 hours')
    + interval '4 hours') at time zone 'Asia/Tokyo';
  owner_row record;
  tick_id uuid;
  bearer text;
  pending_count integer := 0;
begin
  delete from public.jane_companion_background_ticks where expires_at <= at_time;
  for owner_row in
    select a.user_id
    from public.jane_companion_background_accounts a
    join public.claude_routine_connections c on c.user_id = a.user_id
    where a.enabled
      and not exists (
        select 1 from public.jane_companion_background_ticks t
        where t.user_id = a.user_id and t.expires_at > at_time
      )
      and (
        exists (
          select 1 from public.jane_companion_messages m
          where m.user_id = a.user_id and m.status in ('queued', 'running')
        )
        or (
          -- Cheap lower-bound prefilter only. The JS companion timing engine
          -- remains authoritative for the actual random interval and quota.
          not exists (
            select 1 from public.jane_companion_messages m
            where m.user_id = a.user_id and m.kind = 'letter'
              and (m.created_at > at_time - interval '1 hour' or m.replied_at > at_time - interval '1 hour')
          )
          and not exists (
            select 1 from public.jane_companion_messages m
            where m.user_id = a.user_id
              and (m.created_at > at_time - interval '30 minutes' or m.replied_at > at_time - interval '30 minutes')
          )
          and (
            select count(*) from public.jane_companion_messages m
            where m.user_id = a.user_id and m.kind = 'letter'
              and greatest(m.created_at, coalesce(m.replied_at, m.created_at)) >= day_start
          ) < 5
        )
      )
  loop
    tick_id := gen_random_uuid();
    bearer := encode(extensions.gen_random_bytes(32), 'hex');
    insert into public.jane_companion_background_ticks(id, user_id, token_hash, inputs, expires_at)
    values (tick_id, owner_row.user_id, encode(extensions.digest(bearer, 'sha256'), 'hex'),
      jane_companion_private.background_inputs(owner_row.user_id), at_time + interval '5 minutes');
    perform net.http_post(
      url => 'https://lbxjshaiffklmalcxiif.supabase.co/functions/v1/companion-scheduler',
      headers => jsonb_build_object('Content-Type', 'application/json',
        'Authorization', 'Bearer ' || bearer, 'X-Companion-Tick', tick_id::text),
      body => '{}'::jsonb,
      timeout_milliseconds => 60000
    );
    pending_count := pending_count + 1;
  end loop;
  return pending_count;
end;
$function$;
revoke all on function jane_companion_private.enqueue_background_ticks() from public, anon, authenticated, service_role;
