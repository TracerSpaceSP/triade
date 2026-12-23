-- Tríade: treinos, check-ins semanais e avaliações do Muse.
-- Projeto compartilhado: tudo daqui começa com public.triade_.

-- Registros vindos do Health Connect. Só a Edge Function grava; o dono só lê.
create table public.triade_records (
  user_id  uuid not null references auth.users (id) on delete cascade,
  id       text not null,
  kind     text not null check (kind in ('steps', 'total_calories', 'sleep', 'exercise', 'weight', 'mindfulness')),
  day      date not null,
  start_at timestamptz not null,
  end_at   timestamptz not null,
  value    jsonb not null,
  primary key (user_id, id)
);
create index triade_records_kind_day on public.triade_records (user_id, kind, day);

-- Treinos, check-ins e ajustes criados no app.
create table public.triade_entries (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,
  data       jsonb not null,
  updated_ms bigint not null,
  deleted    boolean not null default false,
  primary key (user_id, id)
);

-- Limites do plano. Valem para qualquer caminho de gravação: IA erra número.
create function public.triade_int_between(value jsonb, lo integer, hi integer) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(value) = 'number'
    then (value #>> '{}')::numeric between lo and hi and (value #>> '{}')::numeric % 1 = 0
    else false end
$$;

create function public.triade_text_ok(value jsonb, max_length integer) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(value) = 'string'
    then length(btrim(value #>> '{}')) between 1 and max_length
    else false end
$$;

create function public.triade_plan_errors(plan jsonb) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  errors text[] := '{}';
  label text;
  item jsonb;
  exercise jsonb;
begin
  if jsonb_typeof(plan) is distinct from 'object' then
    return array['o plano precisa ser um objeto JSON'];
  end if;
  if not public.triade_int_between(plan -> 'steps', 2000, 25000) then
    errors := array_append(errors, 'steps: inteiro de 2000 a 25000');
  end if;
  if not public.triade_int_between(plan -> 'kcal', 1200, 5000) then
    errors := array_append(errors, 'kcal: inteiro de 1200 a 5000');
  end if;
  if jsonb_typeof(plan -> 'workouts') is distinct from 'object' then
    return array_append(errors, 'workouts: objeto com os treinos');
  end if;

  for label, item in select w.key, w.value from jsonb_each(plan -> 'workouts') w loop
    if not public.triade_text_ok(item -> 'name', 60) then
      errors := array_append(errors, format('workouts.%s.name: texto de até 60 caracteres', label));
    end if;
    if jsonb_typeof(item -> 'exercises') is distinct from 'array' then
      errors := array_append(errors, format('workouts.%s.exercises: lista de exercícios', label));
      continue;
    end if;
    if jsonb_array_length(item -> 'exercises') not between 1 and 12 then
      errors := array_append(errors, format('workouts.%s.exercises: de 1 a 12 exercícios', label));
    end if;
    for exercise in select e.value from jsonb_array_elements(item -> 'exercises') e loop
      if not (public.triade_text_ok(exercise -> 'name', 60)
              and public.triade_int_between(exercise -> 'sets', 1, 10)
              and public.triade_text_ok(exercise -> 'reps', 20)) then
        errors := array_append(errors,
          format('workouts.%s: cada exercício precisa de name (texto), sets (1 a 10) e reps (texto, ex.: "8-10")', label));
        exit;
      end if;
    end loop;
  end loop;

  foreach label in array array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] loop
    item := plan -> 'days' -> label;
    if jsonb_typeof(item) is distinct from 'object' then
      errors := array_append(errors, format('days.%s: obrigatório', label));
      continue;
    end if;
    if not public.triade_int_between(item -> 'cardio', 0, 120) then
      errors := array_append(errors, format('days.%s.cardio: minutos, inteiro de 0 a 120', label));
    end if;
    if item ->> 'workout' is not null and (plan -> 'workouts' -> (item ->> 'workout')) is null then
      errors := array_append(errors, format('days.%s.workout: "%s" não existe em workouts', label, item ->> 'workout'));
    end if;
  end loop;
  return errors;
end
$$;

-- Uma avaliação por check-in. Reavaliar substitui a anterior.
create table public.triade_assessments (
  user_id    uuid not null,
  checkin_id text not null,
  checkin_ms bigint not null, -- versão do check-in avaliada; se ele for editado, volta a ficar pendente
  created_at timestamptz not null default now(),
  status     text not null check (status in ('improving', 'stable', 'attention')),
  summary    text not null check (length(btrim(summary)) between 1 and 1200),
  highlights text[] not null default '{}' check (cardinality(highlights) <= 6),
  alerts     text[] not null default '{}' check (cardinality(alerts) <= 6),
  plan       jsonb not null check (cardinality(public.triade_plan_errors(plan)) = 0),
  primary key (user_id, checkin_id),
  foreign key (user_id, checkin_id) references public.triade_entries (user_id, id) on delete cascade
);

alter table public.triade_records enable row level security;
alter table public.triade_entries enable row level security;
alter table public.triade_assessments enable row level security;

create policy "dono lê registros" on public.triade_records
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dono lê avaliações" on public.triade_assessments
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dono lê entradas" on public.triade_entries
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dono cria entradas" on public.triade_entries
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "dono altera entradas" on public.triade_entries
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.triade_records, public.triade_entries, public.triade_assessments from anon, authenticated;
grant select on public.triade_records, public.triade_assessments to authenticated;
grant select, insert, update on public.triade_entries to authenticated;

-- Passos e calorias chegam em blocos; o app só precisa do total do dia.
create view public.triade_daily with (security_invoker = true) as
  select user_id, day,
    sum((value ->> 'count')::numeric) filter (where kind = 'steps')::integer as steps,
    round(sum((value ->> 'kcal')::numeric) filter (where kind = 'total_calories'))::integer as kcal
  from public.triade_records
  where kind in ('steps', 'total_calories')
  group by user_id, day;
revoke all on public.triade_daily from anon, authenticated;
grant select on public.triade_daily to authenticated;

-- Contrato do Muse: ler o check-in pendente e devolver a avaliação. Só credencial de servidor executa.
create function public.triade_muse_context() returns jsonb
language sql stable set search_path = '' as $$
  with pending as (
    select e.user_id, e.id, e.data, (e.data ->> 'at')::bigint as at_ms
    from public.triade_entries e
    left join public.triade_assessments a on a.user_id = e.user_id and a.checkin_id = e.id
    where e.data ->> 'type' = 'checkin' and not e.deleted
      and (a.checkin_id is null or a.checkin_ms < e.updated_ms)
    order by (e.data ->> 'at')::bigint desc
    limit 1
  )
  select coalesce((
    select jsonb_build_object(
      'pending', true,
      'checkin_id', p.id,
      'checkin', p.data || jsonb_build_object('date', to_timestamp(p.at_ms / 1000.0)::date),
      'profile', (select s.data -> 'profile' from public.triade_entries s
                  where s.user_id = p.user_id and s.id = 'settings' and not s.deleted),
      'previous_checkins', (
        select coalesce(jsonb_agg(c.data || jsonb_build_object('date', to_timestamp(c.at_ms / 1000.0)::date) order by c.at_ms desc), '[]')
        from (select e.data, (e.data ->> 'at')::bigint as at_ms from public.triade_entries e
              where e.user_id = p.user_id and e.data ->> 'type' = 'checkin' and not e.deleted
                and (e.data ->> 'at')::bigint < p.at_ms
              order by at_ms desc limit 8) c),
      'previous_assessments', (
        select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]')
        from (select a.created_at, a.status, a.summary, a.highlights, a.alerts, a.plan
              from public.triade_assessments a where a.user_id = p.user_id
              order by a.created_at desc limit 3) x))
    from pending p
  ), jsonb_build_object('pending', false))
$$;

create function public.triade_muse_assess(
  p_checkin_id text, p_status text, p_summary text, p_plan jsonb,
  p_highlights text[] default '{}', p_alerts text[] default '{}'
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  target public.triade_entries;
  errors text[] := public.triade_plan_errors(p_plan);
begin
  select * into target from public.triade_entries e
  where e.id = p_checkin_id and e.data ->> 'type' = 'checkin' and not e.deleted;
  if not found then
    raise exception 'check-in % não encontrado', p_checkin_id;
  end if;
  if cardinality(errors) > 0 then
    raise exception 'plano recusado: %', array_to_string(errors, '; ');
  end if;
  insert into public.triade_assessments (user_id, checkin_id, checkin_ms, status, summary, highlights, alerts, plan)
  values (target.user_id, target.id, target.updated_ms, p_status, p_summary, coalesce(p_highlights, '{}'), coalesce(p_alerts, '{}'), p_plan)
  on conflict (user_id, checkin_id) do update
    set checkin_ms = excluded.checkin_ms, created_at = now(), status = excluded.status, summary = excluded.summary,
        highlights = excluded.highlights, alerts = excluded.alerts, plan = excluded.plan;
  return jsonb_build_object('ok', true, 'checkin_id', target.id);
end
$$;

revoke all on function
  public.triade_int_between(jsonb, integer, integer), public.triade_text_ok(jsonb, integer),
  public.triade_plan_errors(jsonb), public.triade_muse_context(),
  public.triade_muse_assess(text, text, text, jsonb, text[], text[])
  from public, anon, authenticated;
grant execute on function
  public.triade_int_between(jsonb, integer, integer), public.triade_text_ok(jsonb, integer),
  public.triade_plan_errors(jsonb), public.triade_muse_context(),
  public.triade_muse_assess(text, text, text, jsonb, text[], text[])
  to service_role;
