begin;

alter table public.exam_attempts
  drop constraint if exists exam_attempts_question_count_check;
alter table public.exam_attempts
  add constraint exam_attempts_question_count_check
  check (question_count = any (array[10, 15, 20, 30, 40, 50, 100]));

alter table public.exam_attempts
  drop constraint if exists exam_attempts_status_check;
alter table public.exam_attempts
  add constraint exam_attempts_status_check
  check (status = any (array['in_progress'::text, 'paused'::text, 'completed'::text, 'expired'::text, 'abandoned'::text]));

alter table public.exam_attempts
  add column if not exists current_position smallint not null default 1,
  add column if not exists paused_remaining_seconds integer,
  add column if not exists paused_at timestamptz;

alter table public.exam_attempts
  drop constraint if exists exam_attempts_current_position_check,
  add constraint exam_attempts_current_position_check check (current_position >= 1),
  drop constraint if exists exam_attempts_paused_remaining_seconds_check,
  add constraint exam_attempts_paused_remaining_seconds_check
    check (paused_remaining_seconds is null or paused_remaining_seconds >= 0);

alter table public.exam_models
  drop constraint if exists exam_models_model_number_check;
alter table public.exam_models
  add constraint exam_models_model_number_check
  check (model_number >= 1 and model_number <= 100);

insert into public.exam_models (
  subject_id, model_number, title, version, minutes_per_question, status
)
select s.id, 100, 'Simulado dos Audazes — 100 questões', 1, 1.50, 'draft'
from public.subjects s
where s.slug = 'campo-tecnico-aap'
on conflict (subject_id, model_number, version) do nothing;

do $$
declare
  v_model_id uuid;
  v_source_model_id uuid;
  v_pool_count integer;
begin
  select em.id into v_model_id
  from public.exam_models em
  join public.subjects s on s.id = em.subject_id
  where s.slug = 'campo-tecnico-aap' and em.model_number = 100 and em.version = 1;

  select em.id into v_source_model_id
  from public.exam_models em
  join public.subjects s on s.id = em.subject_id
  where s.slug = 'campo-tecnico-aap' and em.model_number = 99
    and em.version = 1 and em.status = 'published';

  if v_model_id is null or v_source_model_id is null then
    raise exception 'Não foi possível localizar o banco integrado CESD + AAP.';
  end if;

  insert into public.exam_model_questions (exam_model_id, question_id, position)
  select v_model_id, emq.question_id, emq.position
  from public.exam_model_questions emq
  where emq.exam_model_id = v_source_model_id
  on conflict (exam_model_id, question_id) do nothing;

  select count(*)::integer into v_pool_count
  from public.exam_model_questions where exam_model_id = v_model_id;

  if v_pool_count < 100 then
    raise exception 'O banco integrado possui apenas % questões para o desafio de 100.', v_pool_count;
  end if;

  update public.exam_models set status = 'published',
    published_at = coalesce(published_at, now())
  where id = v_model_id;
end;
$$;

create unique index if not exists exam_attempts_one_open_audazes_per_user
  on public.exam_attempts (user_id, exam_model_id)
  where question_count = 100 and status in ('in_progress', 'paused');

comment on column public.exam_attempts.current_position is
  'Questão atual (1-based), persistida para retomar simulados pausados.';
comment on column public.exam_attempts.paused_remaining_seconds is
  'Tempo restante congelado pelo servidor quando a tentativa dos Audazes é pausada.';
comment on column public.exam_attempts.paused_at is
  'Data/hora em que o desafio dos Audazes foi pausado.';

create or replace function public.start_audazes_exam()
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_model public.exam_models%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_duration integer;
  v_selected_count integer;
begin
  if v_user is null then raise exception 'É necessário entrar na sua conta.'; end if;

  select em.* into v_model
  from public.exam_models em
  join public.subjects s on s.id = em.subject_id
  where s.slug = 'campo-tecnico-aap' and em.model_number = 100
    and em.version = 1 and em.status = 'published';

  if not found then raise exception 'O Simulado dos Audazes ainda não está disponível.'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':' || v_model.id::text, 0));

  select * into v_attempt
  from public.exam_attempts
  where user_id = v_user and exam_model_id = v_model.id
    and question_count = 100 and status in ('in_progress', 'paused')
  order by created_at desc limit 1 for update;

  if found then
    return jsonb_build_object(
      'attempt_id', v_attempt.id, 'exam_model_id', v_attempt.exam_model_id,
      'question_count', v_attempt.question_count, 'duration_minutes', v_attempt.duration_minutes,
      'started_at', v_attempt.started_at, 'status', v_attempt.status,
      'current_position', v_attempt.current_position,
      'paused_remaining_seconds', v_attempt.paused_remaining_seconds,
      'existing_attempt', true
    );
  end if;

  v_duration := greatest(1, ceil(100 * v_model.minutes_per_question)::integer);

  insert into public.exam_attempts (
    user_id, exam_model_id, question_count, duration_minutes, current_position
  ) values (v_user, v_model.id, 100, v_duration, 1)
  returning * into v_attempt;

  with quotas(slug, quota) as (
    values
      ('aap-informatica', 3),
      ('aap-administracao-redacao', 3),
      ('aap-logistica-siloms', 4),
      ('aap-ferramentas-eas', 4),
      ('aap-eletricidade', 4),
      ('aap-mecanica-automotiva', 4),
      ('aap-pintura-preservacao', 4),
      ('aap-corrosao-anticorrosivo', 4),
      ('aap-publicacoes-sss', 4),
      ('aap-saude-biosseguranca', 4),
      ('aap-aph-emergencias', 4),
      ('aap-assistencia-hospitalar', 4),
      ('aap-etica-virtudes', 4),
      ('cesd-dica-fundamentos', 5),
      ('cesd-dica-principios', 5),
      ('cesd-dica-convencoes-tpi', 5),
      ('cesd-higiene-conceitos', 5),
      ('cesd-higiene-riscos', 5),
      ('cesd-higiene-prevencao', 5),
      ('cesd-profissao-militar', 5),
      ('cesd-valores-deveres', 5),
      ('cesd-hierarquia-disciplina', 5),
      ('cesd-risaer-rdaer', 5)
  ),
  pool as (
    select q.id as question_id, s.slug,
      coalesce(nullif(lower(btrim(q.topic)), ''), q.id::text) as normalized_topic,
      (
        select count(*)::integer
        from public.attempt_answers aa
        join public.exam_attempts previous_attempt on previous_attempt.id = aa.attempt_id
        where previous_attempt.user_id = v_user
          and previous_attempt.exam_model_id = v_model.id
          and aa.question_id = q.id
      ) as seen_count
    from public.exam_model_questions emq
    join public.questions q on q.id = emq.question_id and q.status = 'published'
    join public.subjects s on s.id = q.subject_id
    where emq.exam_model_id = v_model.id
  ),
  one_per_topic as (
    select distinct on (pool.slug, pool.normalized_topic)
      pool.question_id, pool.slug, pool.seen_count
    from pool
    order by pool.slug, pool.normalized_topic, pool.seen_count, random()
  ),
  ranked_topics as (
    select question_id, slug,
      row_number() over (partition by slug order by seen_count asc, random()) as topic_position
    from one_per_topic
  ),
  selected as (
    select ranked_topics.question_id
    from ranked_topics join quotas using (slug)
    where ranked_topics.topic_position <= quotas.quota
  ),
  numbered as (
    select question_id,
      row_number() over (order by random())::smallint as position
    from selected
  )
  insert into public.attempt_answers (attempt_id, question_id, position)
  select v_attempt.id, numbered.question_id, numbered.position
  from numbered order by numbered.position;

  select count(*)::integer into v_selected_count
  from public.attempt_answers where attempt_id = v_attempt.id;

  if v_selected_count <> 100 then
    raise exception 'A distribuição do desafio selecionou % questões; eram necessárias 100.', v_selected_count;
  end if;

  return jsonb_build_object(
    'attempt_id', v_attempt.id, 'exam_model_id', v_attempt.exam_model_id,
    'question_count', v_attempt.question_count, 'duration_minutes', v_attempt.duration_minutes,
    'started_at', v_attempt.started_at, 'status', v_attempt.status,
    'current_position', 1, 'existing_attempt', false
  );
end;
$function$;

create or replace function public.pause_audazes_exam(
  p_attempt_id uuid,
  p_current_position integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_attempt public.exam_attempts%rowtype;
  v_remaining integer;
begin
  if v_user is null then raise exception 'É necessário entrar na sua conta.'; end if;

  select a.* into v_attempt
  from public.exam_attempts a
  join public.exam_models em on em.id = a.exam_model_id
  where a.id = p_attempt_id and a.user_id = v_user
    and a.question_count = 100 and em.model_number = 100
  for update of a;

  if not found then raise exception 'Tentativa dos Audazes não encontrada.'; end if;

  if v_attempt.status = 'paused' then
    return jsonb_build_object(
      'status', 'paused',
      'remaining_seconds', v_attempt.paused_remaining_seconds,
      'current_position', v_attempt.current_position
    );
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'Esta tentativa não está em andamento.';
  end if;

  if p_current_position < 1 or p_current_position > v_attempt.question_count then
    raise exception 'Posição de questão inválida.';
  end if;

  v_remaining := greatest(0, floor(extract(epoch from (
    v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes) - now()
  )))::integer);

  if v_remaining <= 0 then return public.finish_exam(p_attempt_id); end if;

  update public.exam_attempts
  set status = 'paused',
      paused_at = now(),
      paused_remaining_seconds = v_remaining,
      current_position = p_current_position
  where id = p_attempt_id;

  return jsonb_build_object(
    'status', 'paused',
    'remaining_seconds', v_remaining,
    'current_position', p_current_position
  );
end;
$function$;

create or replace function public.resume_audazes_exam(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_user uuid := auth.uid();
  v_attempt public.exam_attempts%rowtype;
begin
  if v_user is null then raise exception 'É necessário entrar na sua conta.'; end if;

  select a.* into v_attempt
  from public.exam_attempts a
  join public.exam_models em on em.id = a.exam_model_id
  where a.id = p_attempt_id and a.user_id = v_user
    and a.question_count = 100 and em.model_number = 100
  for update of a;

  if not found then raise exception 'Tentativa dos Audazes não encontrada.'; end if;

  if v_attempt.status = 'in_progress' then
    return jsonb_build_object(
      'status', 'in_progress',
      'started_at', v_attempt.started_at,
      'duration_minutes', v_attempt.duration_minutes,
      'remaining_seconds', greatest(0, floor(extract(epoch from (
        v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes) - now()
      )))::integer),
      'current_position', v_attempt.current_position
    );
  end if;

  if v_attempt.status <> 'paused' or v_attempt.paused_remaining_seconds is null then
    raise exception 'Esta prova não está pausada e não pode ser retomada.';
  end if;

  update public.exam_attempts
  set status = 'in_progress',
      started_at = now() - (
        (duration_minutes * 60 - paused_remaining_seconds)::double precision * interval '1 second'
      ),
      paused_at = null,
      paused_remaining_seconds = null
  where id = p_attempt_id
  returning * into v_attempt;

  return jsonb_build_object(
    'status', 'in_progress',
    'started_at', v_attempt.started_at,
    'duration_minutes', v_attempt.duration_minutes,
    'remaining_seconds', greatest(0, floor(extract(epoch from (
      v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes) - now()
    )))::integer),
    'current_position', v_attempt.current_position
  );
end;
$function$;

revoke all on function public.start_audazes_exam() from public, anon;
revoke all on function public.pause_audazes_exam(uuid, integer) from public, anon;
revoke all on function public.resume_audazes_exam(uuid) from public, anon;

grant execute on function public.start_audazes_exam() to authenticated;
grant execute on function public.pause_audazes_exam(uuid, integer) to authenticated;
grant execute on function public.resume_audazes_exam(uuid) to authenticated;

commit;
