-- Simulado final CESD + AAP, ranking próprio e Modelos 2 com rotação individual de questões.
-- Aplicar somente no projeto Supabase de TESTES.

begin;

-- O Simulado Final utiliza 50 questões; os demais tamanhos permanecem inalterados.
alter table public.exam_attempts
  drop constraint if exists exam_attempts_question_count_check;
alter table public.exam_attempts
  add constraint exam_attempts_question_count_check
  check (question_count in (10, 15, 20, 30, 40, 50));

-- Publica o Modelo 02 em cada matéria granular CESD/AAP.
-- Seu banco contém todas as questões publicadas daquela matéria; a RPC do Modelo 2
-- seleciona somente as que o aluno ainda não recebeu em tentativas anteriores.
insert into public.exam_models (
  subject_id, model_number, title, version, minutes_per_question, status
)
select
  s.id,
  2,
  'Modelo 02 — Questões novas — ' || s.title,
  1,
  1.50,
  'draft'
from public.subjects s
where s.is_active = true
  and (
    (s.track = 'AAP' and s.slug like 'aap-%')
    or (s.track = 'CESD' and s.slug like 'cesd-%')
  )
  and exists (
    select 1
    from public.exam_models m1
    where m1.subject_id = s.id
      and m1.model_number = 1
      and m1.status = 'published'
  )
on conflict (subject_id, model_number, version) do nothing;

do $$
declare
  v_model record;
  v_model1_id uuid;
begin
  for v_model in
    select em.id, em.subject_id, s.slug
    from public.exam_models em
    join public.subjects s on s.id = em.subject_id
    where em.model_number = 2
      and em.version = 1
      and em.status = 'draft'
      and (
        (s.track = 'AAP' and s.slug like 'aap-%')
        or (s.track = 'CESD' and s.slug like 'cesd-%')
      )
  loop
    if v_model.slug = 'aap-mecanica-corrosao' then
      -- Esta matéria é uma revisão integrada: reaproveita as questões selecionadas
      -- no Modelo 1, sem duplicar enunciados ou inventar perguntas.
      select em.id into v_model1_id
      from public.exam_models em
      where em.subject_id = v_model.subject_id
        and em.model_number = 1
        and em.status = 'published'
      order by em.version desc
      limit 1;

      insert into public.exam_model_questions (exam_model_id, question_id, position)
      with candidates as (
        select distinct on (
          lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g'))
        )
          q.id,
          lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g')) as normalized_statement
        from public.exam_model_questions emq
        join public.questions q on q.id = emq.question_id and q.status = 'published'
        where emq.exam_model_id = v_model1_id
          and exists (select 1 from private.question_answer_keys k where k.question_id = q.id)
          and (select count(*) from public.question_options qo where qo.question_id = q.id) = 4
        order by lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g')), q.id
      )
      select
        v_model.id,
        id,
        row_number() over (order by id)::smallint
      from candidates;
    else
      insert into public.exam_model_questions (exam_model_id, question_id, position)
      with candidates as (
        select distinct on (
          lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g'))
        )
          q.id,
          lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g')) as normalized_statement
        from public.questions q
        where q.subject_id = v_model.subject_id
          and q.status = 'published'
          and exists (select 1 from private.question_answer_keys k where k.question_id = q.id)
          and (select count(*) from public.question_options qo where qo.question_id = q.id) = 4
        order by lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g')), q.id
      )
      select
        v_model.id,
        id,
        row_number() over (order by id)::smallint
      from candidates;
    end if;

    update public.exam_models
    set status = 'published',
        published_at = coalesce(published_at, now())
    where id = v_model.id;
  end loop;
end;
$$;

-- Modelo dedicado ao Simulado Final. Fica separado dos simulados gerais existentes.
insert into public.exam_models (
  subject_id, model_number, title, version, minutes_per_question, status
)
select
  s.id,
  99,
  'Simulado Final Integrado — CESD + AAP',
  1,
  1.50,
  'draft'
from public.subjects s
where s.slug = 'campo-tecnico-aap'
on conflict (subject_id, model_number, version) do nothing;

do $$
declare
  v_model_id uuid;
begin
  select em.id into v_model_id
  from public.exam_models em
  join public.subjects s on s.id = em.subject_id
  where s.slug = 'campo-tecnico-aap'
    and em.model_number = 99
    and em.version = 1;

  if v_model_id is null then
    raise exception 'Não foi possível localizar a matéria-base do Simulado Final.';
  end if;

  if not exists (
    select 1 from public.exam_model_questions
    where exam_model_id = v_model_id
  ) then
    insert into public.exam_model_questions (exam_model_id, question_id, position)
    with candidates as (
      select distinct on (
        lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g'))
      )
        q.id,
        s.track,
        s.slug,
        s.sort_order,
        lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g')) as normalized_statement
      from public.questions q
      join public.subjects s on s.id = q.subject_id
      where q.status = 'published'
        and (
          (s.track = 'AAP' and s.slug in (
            'aap-administracao-redacao',
            'aap-aph-emergencias',
            'aap-assistencia-hospitalar',
            'aap-corrosao-anticorrosivo',
            'aap-eletricidade',
            'aap-etica-virtudes',
            'aap-ferramentas-eas',
            'aap-informatica',
            'aap-logistica-siloms',
            'aap-mecanica-automotiva',
            'aap-pintura-preservacao',
            'aap-publicacoes-sss',
            'aap-saude-biosseguranca'
          ))
          or (s.track = 'CESD' and s.slug in (
            'cesd-dica-convencoes-tpi',
            'cesd-dica-fundamentos',
            'cesd-dica-principios',
            'cesd-hierarquia-disciplina',
            'cesd-higiene-conceitos',
            'cesd-higiene-prevencao',
            'cesd-higiene-riscos',
            'cesd-profissao-militar',
            'cesd-risaer-rdaer',
            'cesd-valores-deveres'
          ))
        )
        and exists (select 1 from private.question_answer_keys k where k.question_id = q.id)
        and (select count(*) from public.question_options qo where qo.question_id = q.id) = 4
      order by
        lower(regexp_replace(trim(q.statement), '\s+', ' ', 'g')),
        q.id
    )
    select
      v_model_id,
      id,
      row_number() over (order by track, sort_order, slug, id)::smallint
    from candidates;
  end if;

  update public.exam_models
  set status = 'published',
      published_at = coalesce(published_at, now())
  where id = v_model_id
    and status = 'draft';

  if (
    select count(*)
    from public.exam_model_questions emq
    join public.questions q on q.id = emq.question_id and q.status = 'published'
    where emq.exam_model_id = v_model_id
  ) < 50 then
    raise exception 'O banco integrado não possui 50 questões válidas.';
  end if;
end;
$$;

-- Consulta a quantidade de questões inéditas do Modelo 2 para o aluno autenticado.
create or replace function public.get_model2_availability(p_exam_model_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_model public.exam_models%rowtype;
  v_has_model1 boolean;
  v_available integer;
begin
  if v_user is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  select * into v_model
  from public.exam_models
  where id = p_exam_model_id and status = 'published';

  if not found or v_model.model_number <> 2 then
    raise exception 'Modelo 2 não encontrado.';
  end if;

  select exists (
    select 1
    from public.exam_attempts a
    join public.exam_models m on m.id = a.exam_model_id
    where a.user_id = v_user
      and m.subject_id = v_model.subject_id
      and m.model_number = 1
      and a.status in ('completed', 'expired')
  ) into v_has_model1;

  if not v_has_model1 then
    return jsonb_build_object(
      'has_completed_model1', false,
      'available_count', 0
    );
  end if;

  select count(*)::integer into v_available
  from public.exam_model_questions emq
  join public.questions q on q.id = emq.question_id and q.status = 'published'
  where emq.exam_model_id = p_exam_model_id
    and not exists (
      select 1
      from public.attempt_answers aa
      join public.exam_attempts a on a.id = aa.attempt_id
      join public.exam_models seen_model on seen_model.id = a.exam_model_id
      where a.user_id = v_user
        and seen_model.subject_id = v_model.subject_id
        and seen_model.model_number in (1, 2)
        and aa.question_id = emq.question_id
    );

  return jsonb_build_object(
    'has_completed_model1', true,
    'available_count', v_available
  );
end;
$function$;

-- Inicia Modelo 2 exclusivamente com questões ainda não exibidas ao aluno naquele módulo.
create or replace function public.start_model_two_exam(
  p_exam_model_id uuid,
  p_question_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_model public.exam_models%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_has_model1 boolean;
  v_available integer;
  v_duration integer;
begin
  if v_user is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  if p_question_count not in (10, 15, 20, 30, 40) then
    raise exception 'Quantidade inválida.';
  end if;

  select * into v_model
  from public.exam_models
  where id = p_exam_model_id
    and model_number = 2
    and status = 'published';

  if not found then
    raise exception 'Modelo 2 não encontrado ou não publicado.';
  end if;

  select exists (
    select 1
    from public.exam_attempts a
    join public.exam_models m on m.id = a.exam_model_id
    where a.user_id = v_user
      and m.subject_id = v_model.subject_id
      and m.model_number = 1
      and a.status in ('completed', 'expired')
  ) into v_has_model1;

  if not v_has_model1 then
    raise exception 'Conclua primeiro o Modelo 1 para liberar as questões novas do Modelo 2.';
  end if;

  select count(*)::integer into v_available
  from public.exam_model_questions emq
  join public.questions q on q.id = emq.question_id and q.status = 'published'
  where emq.exam_model_id = p_exam_model_id
    and not exists (
      select 1
      from public.attempt_answers aa
      join public.exam_attempts a on a.id = aa.attempt_id
      join public.exam_models seen_model on seen_model.id = a.exam_model_id
      where a.user_id = v_user
        and seen_model.subject_id = v_model.subject_id
        and seen_model.model_number in (1, 2)
        and aa.question_id = emq.question_id
    );

  if v_available < p_question_count then
    raise exception 'Você possui apenas % questões inéditas disponíveis neste Modelo 2.', v_available;
  end if;

  v_duration := greatest(1, ceil(p_question_count * v_model.minutes_per_question)::integer);

  insert into public.exam_attempts (user_id, exam_model_id, question_count, duration_minutes)
  values (v_user, v_model.id, p_question_count, v_duration)
  returning * into v_attempt;

  with candidates as (
    select emq.question_id
    from public.exam_model_questions emq
    join public.questions q on q.id = emq.question_id and q.status = 'published'
    where emq.exam_model_id = p_exam_model_id
      and not exists (
        select 1
        from public.attempt_answers aa
        join public.exam_attempts a on a.id = aa.attempt_id
        join public.exam_models seen_model on seen_model.id = a.exam_model_id
        where a.user_id = v_user
          and seen_model.subject_id = v_model.subject_id
          and seen_model.model_number in (1, 2)
          and aa.question_id = emq.question_id
      )
    order by random()
    limit p_question_count
  ),
  numbered as (
    select
      question_id,
      row_number() over (order by random())::smallint as position
    from candidates
  )
  insert into public.attempt_answers (attempt_id, question_id, position)
  select v_attempt.id, question_id, position
  from numbered
  order by position;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'exam_model_id', v_attempt.exam_model_id,
    'question_count', v_attempt.question_count,
    'duration_minutes', v_attempt.duration_minutes,
    'started_at', v_attempt.started_at,
    'expires_at', v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes)
  );
end;
$function$;

-- Inicia o Simulado Final: 2 questões por cada um dos 23 grupos + 4 extras rotativas.
-- Ordem aleatória, sem repetição dentro da prova e com preferência por questões ainda
-- não apresentadas anteriormente ao aluno neste Simulado Final.
create or replace function public.start_integrated_final_exam()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_model_id uuid;
  v_model public.exam_models%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_duration integer;
begin
  if v_user is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  select em.id into v_model_id
  from public.exam_models em
  join public.subjects s on s.id = em.subject_id
  where s.slug = 'campo-tecnico-aap'
    and em.model_number = 99
    and em.version = 1
    and em.status = 'published';

  if v_model_id is null then
    raise exception 'O Simulado Final Integrado ainda não está disponível.';
  end if;

  select * into v_model from public.exam_models where id = v_model_id;
  v_duration := greatest(1, ceil(50 * v_model.minutes_per_question)::integer);

  insert into public.exam_attempts (user_id, exam_model_id, question_count, duration_minutes)
  values (v_user, v_model_id, 50, v_duration)
  returning * into v_attempt;

  with candidate_base as (
    select
      emq.question_id,
      s.slug,
      s.track,
      (
        select count(*)::integer
        from public.attempt_answers aa
        join public.exam_attempts a on a.id = aa.attempt_id
        where a.user_id = v_user
          and a.exam_model_id = v_model_id
          and aa.question_id = emq.question_id
      ) as seen_count
    from public.exam_model_questions emq
    join public.questions q on q.id = emq.question_id and q.status = 'published'
    join public.subjects s on s.id = q.subject_id
    where emq.exam_model_id = v_model_id
  ),
  ranked_by_topic as (
    select
      question_id,
      slug,
      track,
      row_number() over (
        partition by slug
        order by seen_count asc, random()
      ) as topic_rank
    from candidate_base
  ),
  baseline as (
    select question_id
    from ranked_by_topic
    where topic_rank <= 2
  ),
  extra_candidates as (
    select question_id, track, slug
    from ranked_by_topic
    where topic_rank = 3
  ),
  ranked_extras as (
    select
      question_id,
      row_number() over (
        partition by track
        order by random()
      ) as extra_rank
    from extra_candidates
  ),
  selected as (
    select question_id from baseline
    union all
    select question_id
    from ranked_extras
    where extra_rank <= 2
  ),
  numbered as (
    select
      question_id,
      row_number() over (order by random())::smallint as position
    from selected
  )
  insert into public.attempt_answers (attempt_id, question_id, position)
  select v_attempt.id, question_id, position
  from numbered
  order by position;

  if (select count(*) from public.attempt_answers where attempt_id = v_attempt.id) <> 50 then
    raise exception 'Não foi possível montar uma prova com 50 questões e cobertura equilibrada.';
  end if;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'exam_model_id', v_attempt.exam_model_id,
    'question_count', v_attempt.question_count,
    'duration_minutes', v_attempt.duration_minutes,
    'started_at', v_attempt.started_at,
    'expires_at', v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes)
  );
end;
$function$;

-- Ranking próprio: melhor nota de cada participante, com desempate pelo menor tempo.
create or replace function public.get_final_integrated_leaderboard()
returns table (
  "position" bigint,
  user_id uuid,
  display_name text,
  correct_count integer,
  question_count integer,
  score_percent numeric,
  elapsed_seconds integer
)
language plpgsql
stable
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_model_id uuid;
begin
  if v_user is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  select em.id into v_model_id
  from public.exam_models em
  join public.subjects s on s.id = em.subject_id
  where s.slug = 'campo-tecnico-aap'
    and em.model_number = 99
    and em.version = 1
    and em.status = 'published';

  if v_model_id is null then
    return;
  end if;

  return query
  with best_per_user as (
    select distinct on (a.user_id)
      a.user_id,
      p.display_name,
      a.correct_count::integer,
      a.question_count::integer,
      a.score_percent,
      coalesce(a.elapsed_seconds, 2147483647)::integer as elapsed_seconds,
      a.completed_at
    from public.exam_attempts a
    join public.profiles p on p.id = a.user_id
    where a.exam_model_id = v_model_id
      and a.question_count = 50
      and a.status in ('completed', 'expired')
    order by
      a.user_id,
      a.correct_count desc,
      a.score_percent desc,
      a.elapsed_seconds asc nulls last,
      a.completed_at asc
  ),
  ranked as (
    select
      row_number() over (
        order by b.correct_count desc, b.elapsed_seconds asc, b.completed_at asc
      ) as rank_position,
      b.user_id,
      b.display_name,
      b.correct_count,
      b.question_count,
      b.score_percent,
      b.elapsed_seconds
    from best_per_user b
  )
  select
    r.rank_position::bigint,
    r.user_id,
    r.display_name,
    r.correct_count,
    r.question_count,
    r.score_percent,
    r.elapsed_seconds
  from ranked r
  order by r.rank_position
  limit 20;
end;
$function$;

revoke all on function public.get_model2_availability(uuid) from public, anon;
revoke all on function public.start_model_two_exam(uuid, integer) from public, anon;
revoke all on function public.start_integrated_final_exam() from public, anon;
revoke all on function public.get_final_integrated_leaderboard() from public, anon;

grant execute on function public.get_model2_availability(uuid) to authenticated;
grant execute on function public.start_model_two_exam(uuid, integer) to authenticated;
grant execute on function public.start_integrated_final_exam() to authenticated;
grant execute on function public.get_final_integrated_leaderboard() to authenticated;

commit;
