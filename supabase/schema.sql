create table if not exists public.hunt_state (
  event text primary key,
  version bigint not null default 0,
  state jsonb not null
);
create table if not exists public.hunt_events (
  event text not null references public.hunt_state(event),
  id uuid not null,
  version bigint not null,
  entry jsonb not null,
  primary key (event, id),
  unique (event, version)
);

alter table public.hunt_state enable row level security;
alter table public.hunt_events enable row level security;
revoke all on public.hunt_state, public.hunt_events from anon, authenticated;

create or replace function public.hunt_load(p_event text, p_initial jsonb)
returns jsonb language plpgsql set search_path = '' as $$
begin
  if p_initial is not null then
    insert into public.hunt_state(event,state) values (p_event,p_initial) on conflict do nothing;
  end if;
  return (select jsonb_build_object('version', version, 'state', state) from public.hunt_state where event=p_event);
end;
$$;

create or replace function public.hunt_event(p_event text, p_id uuid)
returns jsonb language sql set search_path = '' as $$
  select entry from public.hunt_events where event=p_event and id=p_id
$$;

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
$$;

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
$$;

revoke execute on function public.hunt_load(text,jsonb), public.hunt_event(text,uuid),
  public.hunt_commit(text,bigint,jsonb,jsonb), public.hunt_restore(text,bigint,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.hunt_load(text,jsonb), public.hunt_event(text,uuid),
  public.hunt_commit(text,bigint,jsonb,jsonb), public.hunt_restore(text,bigint,jsonb,jsonb) to service_role;
grant select,insert,update on public.hunt_state, public.hunt_events to service_role;
