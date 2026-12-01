create or replace function public.start_exam(p_exam_model_id uuid, p_question_count integer)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private'
as $function$
declare
  v_user uuid := auth.uid();
  v_model public.exam_models%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_subject_slug text;
  v_count int;
  v_duration int;
begin
  if v_user is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  if p_question_count not in (10, 15, 20, 30, 40) then
    raise exception 'Quantidade inválida.';
  end if;

  select *
  into v_model
  from public.exam_models
  where id = p_exam_model_id
    and status = 'published';

  if not found then
    raise exception 'Modelo não encontrado ou não publicado.';
  end if;

  select slug
  into v_subject_slug
  from public.subjects
  where id = v_model.subject_id;

  select count(*)
  into v_count
  from public.exam_model_questions as emq
  join public.questions as q
    on q.id = emq.question_id
   and q.status = 'published'
  where emq.exam_model_id = p_exam_model_id;

  if v_count < p_question_count then
    raise exception 'Este modelo possui apenas % questões publicadas.', v_count;
  end if;

  v_duration := greatest(1, ceil(p_question_count * v_model.minutes_per_question)::int);

  insert into public.exam_attempts(user_id, exam_model_id, question_count, duration_minutes)
  values (v_user, p_exam_model_id, p_question_count, v_duration)
  returning * into v_attempt;

  if p_question_count in (10, 15)
     and v_model.model_number between 1 and 3
     and v_subject_slug in (
       'campo-tecnico-aap',
       'etica-profissional-militar',
       'higiene-seguranca-trabalho',
       'legislacao-militar-doutrina',
       'cfc-geral'
     ) then
    -- Use question source subjects as coverage groups. For AAP, consolidate
    -- its 14 modules into six broader content areas so short tests remain broad.
    with candidate_base as (
      select
        emq.question_id,
        case
          when v_subject_slug = 'campo-tecnico-aap' then
            case
              when qs.slug in (
                'aap-aph-emergencias',
                'aap-assistencia-hospitalar',
                'aap-saude-biosseguranca'
              ) then 'aap-saude-emergencias'
              when qs.slug in (
                'aap-ferramentas-eas',
                'aap-eletricidade',
                'aap-mecanica-automotiva'
              ) then 'aap-manutencao-equipamentos'
              when qs.slug in (
                'aap-administracao-redacao',
                'aap-logistica-siloms',
                'aap-publicacoes-sss'
              ) then 'aap-administracao-logistica'
              when qs.slug in (
                'aap-corrosao-anticorrosivo',
                'aap-pintura-preservacao',
                'aap-mecanica-corrosao'
              ) then 'aap-preservacao-materiais'
              when qs.slug = 'aap-etica-virtudes' then 'aap-etica-profissional'
              when qs.slug = 'aap-informatica' then 'aap-informatica'
              else qs.slug
            end
          else qs.slug
        end as coverage_group
      from public.exam_model_questions as emq
      join public.questions as q
        on q.id = emq.question_id
       and q.status = 'published'
      join public.subjects as qs
        on qs.id = q.subject_id
      where emq.exam_model_id = p_exam_model_id
    ),
    ranked as (
      select
        question_id,
        coverage_group,
        row_number() over (
          partition by coverage_group
          order by random()
        ) as group_rank,
        count(*) over (
          partition by coverage_group
        ) as group_total
      from candidate_base
    ),
    chosen as (
      select question_id
      from ranked
      order by
        case when group_rank = 1 then 0 else 1 end,
        case
          when group_rank = 1 then 0::numeric
          else group_rank::numeric / nullif(group_total, 0)
        end,
        random()
      limit p_question_count
    ),
    numbered as (
      select
        question_id,
        row_number() over (order by random())::smallint as position
      from chosen
    )
    insert into public.attempt_answers(attempt_id, question_id, position)
    select v_attempt.id, question_id, position
    from numbered
    order by position;
  else
    with chosen as (
      select emq.question_id, emq.position as model_position
      from public.exam_model_questions as emq
      join public.questions as q
        on q.id = emq.question_id
       and q.status = 'published'
      where emq.exam_model_id = p_exam_model_id
      order by emq.position
      limit p_question_count
    ),
    numbered as (
      select
        question_id,
        row_number() over (order by model_position)::smallint as position
      from chosen
    )
    insert into public.attempt_answers(attempt_id, question_id, position)
    select v_attempt.id, question_id, position
    from numbered
    order by position;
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
