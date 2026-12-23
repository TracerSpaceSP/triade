-- Só o check-in mais recente pode ficar pendente: avaliar um antigo trocaria o plano atual por um vencido.
-- A data sai no horário de Brasília, não em UTC.
create or replace function public.triade_muse_context() returns jsonb
language sql stable set search_path = '' as $$
  with checkins as (
    select e.user_id, e.id, e.data, e.updated_ms, (e.data ->> 'at')::bigint as at_ms,
      (to_timestamp((e.data ->> 'at')::bigint / 1000.0) at time zone 'America/Sao_Paulo')::date as day
    from public.triade_entries e
    where e.data ->> 'type' = 'checkin' and not e.deleted
  ), latest as (
    select * from checkins order by at_ms desc limit 1
  ), pending as (
    select l.* from latest l
    where not exists (select 1 from public.triade_assessments a
      where a.user_id = l.user_id and a.checkin_id = l.id and a.checkin_ms >= l.updated_ms)
  )
  select coalesce((
    select jsonb_build_object(
      'pending', true,
      'checkin_id', p.id,
      'checkin', p.data || jsonb_build_object('date', p.day),
      'profile', (select s.data -> 'profile' from public.triade_entries s
                  where s.user_id = p.user_id and s.id = 'settings' and not s.deleted),
      'previous_checkins', (
        select coalesce(jsonb_agg(c.data || jsonb_build_object('date', c.day) order by c.at_ms desc), '[]')
        from (select * from checkins x where x.user_id = p.user_id and x.at_ms < p.at_ms order by x.at_ms desc limit 8) c),
      'previous_assessments', (
        select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]')
        from (select a.created_at, a.status, a.summary, a.highlights, a.alerts, a.plan
              from public.triade_assessments a where a.user_id = p.user_id
              order by a.created_at desc limit 3) x))
    from pending p
  ), jsonb_build_object('pending', false))
$$;
