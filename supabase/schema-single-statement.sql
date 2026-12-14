-- One single statement: paste all of this into the SQL editor and run it once.
-- Same as supabase/schema.sql, wrapped so editors that allow one command at a time accept it.
do $hunt_schema$
begin
  execute $s0$
create table if not exists public.hunt_state (
  event text primary key,
  version bigint not null default 0,
  state jsonb not null
)
$s0$;
  execute $s1$
create table if not exists public.hunt_events (
  event text not null references public.hunt_state(event),
  id uuid not null,
  version bigint not null,
  entry jsonb not null,
  primary key (event, id),
  unique (event, version)
)
$s1$;
  execute $s2$
alter table public.hunt_state enable row level security
$s2$;
  execute $s3$
alter table public.hunt_events enable row level security
$s3$;
  execute $s4$
revoke all on public.hunt_state, public.hunt_events from anon, authenticated
$s4$;
  execute $s5$
create or replace function public.hunt_load(p_event text, p_initial jsonb)
returns jsonb language plpgsql set search_path = '' as $$
begin
  if p_initial is not null then
    insert into public.hunt_state(event,state) values (p_event,p_initial) on conflict do nothing;
  end if;
  return (select jsonb_build_object('version', version, 'state', state) from public.hunt_state where event=p_event);
end;
$$
$s5$;
  execute $s6$
create or replace function public.hunt_event(p_event text, p_id uuid)
returns jsonb language sql set search_path = '' as $$
  select entry from public.hunt_events where event=p_event and id=p_id
$$
$s6$;
  execute $s7$
create or replace function public.hunt_commit(p_event text, p_version bigint, p_state jsonb, p_entry jsonb)
returns text language plpgsql set search_path = '' as $$
declare current_version bigint;
begin
  select version into current_version from public.hunt_state where event=p_event for update;
  if exists (select 1 from public.hunt_events where event=p_event and id=(p_entry->>'id')::uuid) then
    return 'duplicate';
  end if;
  if current_version is distinct from p_version then return 'conflict'; end if;
  update public.hunt_state set version=version+1,state=p_state where event=p_event;
  insert into public.hunt_events values (p_event,(p_entry->>'id')::uuid,p_version+1,p_entry);
  return 'saved';
end;
$$
$s7$;
  execute $s8$
create or replace function public.hunt_restore(p_event text, p_base bigint, p_state jsonb, p_entries jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare current_version bigint;
declare current_state jsonb;
declare size integer := jsonb_array_length(p_entries);
begin
  select version,state into current_version,current_state from public.hunt_state where event=p_event for update;
  if current_version = p_base + size and current_state = p_state and not exists (
    select 1 from jsonb_array_elements(p_entries) with ordinality as x(entry,n)
    left join public.hunt_events e on e.event=p_event and e.version=p_base+x.n
    where e.entry is distinct from x.entry
  ) then return true; end if;
  if size = 0 or current_version is distinct from p_base then return false; end if;
  insert into public.hunt_events(event,id,version,entry)
    select p_event,(entry->>'id')::uuid,p_base+n,entry
    from jsonb_array_elements(p_entries) with ordinality as x(entry,n);
  update public.hunt_state set version=p_base+size,state=p_state where event=p_event;
  return true;
end;
$$
$s8$;
  execute $s9$
revoke execute on function public.hunt_load(text,jsonb), public.hunt_event(text,uuid),
  public.hunt_commit(text,bigint,jsonb,jsonb), public.hunt_restore(text,bigint,jsonb,jsonb) from public, anon, authenticated
$s9$;
  execute $s10$
grant execute on function public.hunt_load(text,jsonb), public.hunt_event(text,uuid),
  public.hunt_commit(text,bigint,jsonb,jsonb), public.hunt_restore(text,bigint,jsonb,jsonb) to service_role
$s10$;
  execute $s11$
grant select,insert,update on public.hunt_state, public.hunt_events to service_role
$s11$;
  execute $s12$
create table if not exists public.hunt_teams (
  event text not null references public.hunt_state(event),
  round integer not null,
  character text not null,          -- theme name: the Office desk the team picked
  team_name text,                   -- the name the team registered at clock-in
  started_at timestamptz,           -- first clock-in
  ended_at timestamptz,             -- clock stopped: all 13 words collected
  sentence_solved_at timestamptz,   -- final sentence verified
  clock_seconds integer generated always as (extract(epoch from (ended_at - started_at))::integer) stored,
  files_cleared integer not null default 0,
  hearts_left integer not null default 3,
  wrong_answers integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (event, character)
)
$s12$;
  execute $s13$
create index if not exists hunt_teams_round_idx on public.hunt_teams (round, ended_at)
$s13$;
  execute $s14$
alter table public.hunt_teams enable row level security
$s14$;
  execute $s15$
revoke all on public.hunt_teams from anon, authenticated
$s15$;
  execute $s16$
grant select, insert, update, delete on public.hunt_teams to service_role
$s16$;
  execute $s17$
create or replace function public.hunt_sync_teams()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.hunt_teams as t (event, round, character, team_name, started_at, ended_at, sentence_solved_at,
    files_cleared, hearts_left, wrong_answers, updated_at)
  select new.event, coalesce((new.state->>'round')::integer, 1), coalesce(x.value->>'name', x.key), x.value->>'teamName',
    to_timestamp((x.value->>'startedAt')::double precision / 1000),
    to_timestamp((x.value->>'cluesDoneAt')::double precision / 1000),
    to_timestamp((x.value->>'finishedAt')::double precision / 1000),
    case when x.value->>'finishedAt' is not null then 13
      when x.value->>'approval' is not null then 12
      else greatest((x.value->>'stage')::integer - 1, 0) end,
    (x.value->>'hearts')::integer, (x.value->>'totalWrong')::integer, now()
  from jsonb_each(new.state->'teams') as x(key, value)
  where x.value->>'startedAt' is not null
  on conflict (event, character) do update set round = excluded.round, team_name = excluded.team_name,
    started_at = excluded.started_at, ended_at = excluded.ended_at, sentence_solved_at = excluded.sentence_solved_at,
    files_cleared = excluded.files_cleared, hearts_left = excluded.hearts_left,
    wrong_answers = excluded.wrong_answers, updated_at = now()
  where (t.team_name, t.started_at, t.ended_at, t.sentence_solved_at, t.files_cleared, t.hearts_left, t.wrong_answers)
    is distinct from (excluded.team_name, excluded.started_at, excluded.ended_at, excluded.sentence_solved_at,
      excluded.files_cleared, excluded.hearts_left, excluded.wrong_answers);
  -- A team the coordinator deleted (desk reset) disappears from the results too.
  delete from public.hunt_teams t where t.event = new.event and not exists (
    select 1 from jsonb_each(new.state->'teams') as x(key, value)
    where coalesce(x.value->>'name', x.key) = t.character and x.value->>'startedAt' is not null);
  return new;
end;
$$
$s17$;
  execute $s18$
revoke execute on function public.hunt_sync_teams() from public, anon, authenticated
$s18$;
  execute $s19$
drop trigger if exists hunt_sync_teams on public.hunt_state
$s19$;
  execute $s20$
create trigger hunt_sync_teams after insert or update of state on public.hunt_state
  for each row execute function public.hunt_sync_teams()
$s20$;
  execute $s21$
create or replace view public.hunt_round_results with (security_invoker = true) as
  select round, event, character, team_name, started_at, ended_at, sentence_solved_at, clock_seconds,
    files_cleared, hearts_left, wrong_answers,
    rank() over (partition by event order by files_cleared desc, sentence_solved_at is null,
      clock_seconds nulls last, hearts_left desc, wrong_answers) as position
  from public.hunt_teams
$s21$;
  execute $s22$
revoke all on public.hunt_round_results from anon, authenticated
$s22$;
  execute $s23$
grant select on public.hunt_round_results to service_role
$s23$;
end
$hunt_schema$;
