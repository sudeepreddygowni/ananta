-- Spending protection for live mode. Standard PostgreSQL, written for Neon. NOT applied anywhere yet.
-- Money is in milli-credits (1 credit = 1000). No table holds anything a person said.

create table ananta_control (
  id smallint primary key default 1 check (id = 1),
  live_enabled boolean not null default false,          -- the kill switch: needs no redeploy
  used_milli bigint not null default 0 check (used_milli >= 0)
);
insert into ananta_control default values;

create table ananta_access (
  id varchar(64) primary key,                           -- random, not linked to a person
  kind varchar(16) not null check (kind in ('demo', 'research')),
  created_at timestamptz not null,
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create table ananta_usage (
  id uuid primary key,
  access_id varchar(64) not null references ananta_access (id),
  conversation_id varchar(80) not null,
  request_key varchar(80) not null,
  service varchar(16) not null check (service in ('stt', 'chat', 'tts', 'feedback', 'assist')),
  status varchar(16) not null default 'held' check (status in ('held', 'charged', 'released', 'unknown')),
  units integer not null check (units >= 0),            -- characters, tokens or tenths of a second
  estimate_milli integer not null check (estimate_milli >= 0),
  counted_milli integer not null check (counted_milli >= 0),
  created_at timestamptz not null,
  settled_at timestamptz,
  unique (access_id, request_key)
);
create index ananta_usage_conversation on ananta_usage (access_id, conversation_id);
create index ananta_usage_held on ananta_usage (created_at) where status = 'held';

create table ananta_attempt (
  bucket varchar(120) not null,                         -- a keyed hash, never a raw network address
  window_start bigint not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);

-- Every reservation locks the one control row first, so two requests can never both take the last credits.
create function ananta_reserve(
  p_id uuid, p_access varchar, p_conversation varchar, p_key varchar, p_service varchar, p_units integer, p_estimate integer, p_now timestamptz,
  p_request_limit integer, p_conversation_limit integer, p_access_limit integer, p_pool_limit integer, p_global_limit integer, p_in_flight integer, p_stale_seconds integer
) returns text language plpgsql as $$
declare
  v_live boolean; v_used bigint; v_flying integer; v_mine integer; v_conversation bigint; v_access bigint; v_kind varchar; v_pool bigint;
begin
  select live_enabled, used_milli into v_live, v_used from ananta_control where id = 1 for update;
  if not coalesce(v_live, false) then return 'halted'; end if;
  select kind into v_kind from ananta_access where id = p_access and revoked_at is null and expires_at > p_now;
  if not found then return 'no_access'; end if;
  if exists (select 1 from ananta_usage where access_id = p_access and request_key = p_key) then return 'duplicate'; end if;
  if p_estimate > p_request_limit then return 'request_limit'; end if;

  select count(*), count(*) filter (where access_id = p_access and service = p_service) into v_flying, v_mine
    from ananta_usage where status = 'held' and created_at > p_now - make_interval(secs => p_stale_seconds);
  if v_flying >= p_in_flight or v_mine > 0 then return 'busy'; end if;

  select coalesce(sum(counted_milli), 0), coalesce(sum(counted_milli) filter (where conversation_id = p_conversation), 0)
    into v_access, v_conversation from ananta_usage where access_id = p_access;
  if v_conversation + p_estimate > p_conversation_limit then return 'conversation_limit'; end if;
  if v_access + p_estimate > p_access_limit then return 'access_limit'; end if;
  select coalesce(sum(u.counted_milli), 0) into v_pool from ananta_usage u join ananta_access a on a.id = u.access_id where a.kind = v_kind;
  if v_pool + p_estimate > p_pool_limit then return 'pool_limit'; end if;
  if v_used + p_estimate > p_global_limit then return 'global_limit'; end if;

  insert into ananta_usage (id, access_id, conversation_id, request_key, service, units, estimate_milli, counted_milli, created_at)
    values (p_id, p_access, p_conversation, p_key, p_service, p_units, p_estimate, p_estimate, p_now);
  update ananta_control set used_milli = used_milli + p_estimate where id = 1;
  return 'ok';
end $$;

create function ananta_settle(p_id uuid, p_status varchar, p_actual integer) returns void language plpgsql as $$
declare v_estimate integer; v_final integer;
begin
  perform 1 from ananta_control where id = 1 for update;  -- same lock order as ananta_reserve, so they cannot deadlock
  select estimate_milli into v_estimate from ananta_usage where id = p_id and status = 'held' for update;
  if not found then return; end if;
  v_final := case p_status when 'released' then 0 when 'charged' then coalesce(p_actual, v_estimate) else v_estimate end;
  update ananta_usage set status = p_status, counted_milli = v_final, settled_at = now() where id = p_id;
  update ananta_control set used_milli = used_milli + v_final - v_estimate where id = 1;
end $$;
