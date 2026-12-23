-- O treino de força passou a ser fixo no app. O Muse define só passos, calorias e cardio;
-- qualquer outra chave é recusada, para um plano antigo ou inventado não parecer aceito.
create or replace function public.triade_plan_errors(plan jsonb) returns text[]
language plpgsql immutable set search_path = '' as $$
declare
  errors text[] := '{}';
  label text;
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
  foreach label in array array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] loop
    if not public.triade_int_between(plan -> 'cardio' -> label, 0, 120) then
      errors := array_append(errors, format('cardio.%s: minutos, inteiro de 0 a 120', label));
    end if;
  end loop;
  for label in select k from jsonb_object_keys(plan) k where k not in ('steps', 'kcal', 'cardio') loop
    errors := array_append(errors, format('%s: não envie; o plano só aceita steps, kcal e cardio, o treino de força é fixo', label));
  end loop;
  return errors;
end
$$;

drop function public.triade_text_ok(jsonb, integer);
