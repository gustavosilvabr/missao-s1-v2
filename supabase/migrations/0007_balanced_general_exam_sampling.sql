-- Balanced question sampling for short general exams (test environment rollout).
-- Preserve each attempt's exact question set and order in attempt_answers.position.

alter table public.attempt_answers
  add column if not exists position smallint;

update public.attempt_answers as aa
set position = emq.position
from public.exam_attempts as ea
join public.exam_model_questions as emq
  on emq.exam_model_id = ea.exam_model_id
where aa.attempt_id = ea.id
  and aa.question_id = emq.question_id
  and aa.position is null;

do $$
begin
  if exists (
    select 1
    from public.attempt_answers
    where position is null or position < 1
  ) then
    raise exception 'Não foi possível definir a posição de todas as respostas das tentativas existentes.';
  end if;
end;
$$;

alter table public.attempt_answers
  alter column position set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.attempt_answers'::regclass
      and conname = 'attempt_answers_position_positive'
  ) then
    alter table public.attempt_answers
      add constraint attempt_answers_position_positive check (position > 0);
  end if;
end;
$$;

create unique index if not exists idx_attempt_answers_attempt_position
  on public.attempt_answers(attempt_id, position);

comment on column public.attempt_answers.position is
  'Ordem imutável da questão dentro da tentativa; registra seleções aleatórias de simulados gerais curtos.';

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

create or replace function public.get_attempt_review(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'private'
as $function$
declare
  v_attempt public.exam_attempts%rowtype;
  v_payload jsonb;
begin
  if auth.uid() is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  select a.*
  into v_attempt
  from public.exam_attempts as a
  where a.id = p_attempt_id
    and a.user_id = auth.uid();

  if not found then
    raise exception 'Tentativa não encontrada.';
  end if;

  if v_attempt.status not in ('completed', 'expired') then
    raise exception 'Finalize o simulado antes de consultar o gabarito.';
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'question_id', q.id,
      'position', aa.position,
      'topic', q.topic,
      'statement', q.statement,
      'options', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object('key', qo.option_key, 'text', qo.option_text)
            order by qo.option_key
          ),
          '[]'::jsonb
        )
        from public.question_options as qo
        where qo.question_id = q.id
      ),
      'selected_option', aa.selected_option,
      'correct_option', k.correct_option,
      'is_correct', coalesce(aa.is_correct, false),
      'is_unanswered', aa.selected_option is null,
      'explanation', q.explanation,
      'source_document', q.source_document,
      'source_page', q.source_page
    )
    order by aa.position
  )
  into v_payload
  from public.attempt_answers as aa
  join public.questions as q
    on q.id = aa.question_id
  left join private.question_answer_keys as k
    on k.question_id = q.id
  where aa.attempt_id = p_attempt_id;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'status', v_attempt.status,
    'correct_count', v_attempt.correct_count,
    'question_count', v_attempt.question_count,
    'score_percent', v_attempt.score_percent,
    'elapsed_seconds', v_attempt.elapsed_seconds,
    'questions', coalesce(v_payload, '[]'::jsonb)
  );
end;
$function$;
