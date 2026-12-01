-- SIMULADO-CESD-2026
-- Banco inicial: Supabase PostgreSQL + RLS + RPCs de prova e ranking.
-- Execute no SQL Editor do projeto Supabase depois de revisar os nomes/IDs do projeto.
-- Nunca exponha a service_role key no navegador.

create extension if not exists pgcrypto;

create schema if not exists private;

-- -----------------------------------------------------------------------------
-- PERFIS E MATÉRIAS
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  sort_order smallint not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.subjects (slug, title, description, sort_order)
values
  ('etica-profissional-militar', 'Ética Profissional Militar', 'DICA, princípios humanitários e proteção das pessoas em conflitos armados.', 1),
  ('higiene-seguranca-trabalho', 'Higiene e Segurança do Trabalho', 'Prevenção de acidentes, avaliação de riscos, EPC e EPI.', 2),
  ('legislacao-militar-doutrina', 'Legislação Militar e Doutrina', 'Profissão militar, Estatuto dos Militares, RISAER e disciplina.', 3),
  ('campo-tecnico-aap', 'Campo Técnico AAP', 'Apoio administrativo, logística, manutenção, saúde e biossegurança.', 4)
on conflict (slug) do update set
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order;

-- -----------------------------------------------------------------------------
-- MODELOS E BANCO DE QUESTÕES
-- Cada modelo publicado tem uma sequência imutável de questões.
-- A prova de 10/15/20/30/40 usa o início da mesma sequência ordenada.
-- -----------------------------------------------------------------------------
create table if not exists public.exam_models (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  model_number smallint not null check (model_number between 1 and 99),
  title text not null,
  version integer not null default 1 check (version > 0),
  minutes_per_question numeric(5,2) not null default 1.50 check (minutes_per_question between 0.25 and 10),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  unique (subject_id, model_number, version)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete restrict,
  topic text not null,
  difficulty text not null default 'intermediaria' check (difficulty in ('basica', 'intermediaria', 'avancada')),
  statement text not null,
  explanation text not null,
  source_document text not null,
  source_page smallint not null check (source_page > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.question_options (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  option_key char(1) not null check (option_key in ('A', 'B', 'C', 'D')),
  option_text text not null,
  unique (question_id, option_key)
);

-- Gabarito isolado em schema privado, não exposto pela API REST do Supabase.
create table if not exists private.question_answer_keys (
  question_id uuid primary key references public.questions(id) on delete cascade,
  correct_option char(1) not null check (correct_option in ('A', 'B', 'C', 'D'))
);

create table if not exists public.exam_model_questions (
  exam_model_id uuid not null references public.exam_models(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  position smallint not null check (position > 0),
  primary key (exam_model_id, question_id),
  unique (exam_model_id, position)
);

-- Metadados de um modelo publicado (inclusive o tempo) também não podem mudar.
create or replace function private.guard_published_exam_model()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if old.status = 'published' then
    raise exception 'Modelo publicado é imutável. Crie uma nova versão para alterar a prova ou o tempo.';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists guard_published_exam_model_update on public.exam_models;
create trigger guard_published_exam_model_update
before update or delete on public.exam_models
for each row execute function private.guard_published_exam_model();

-- Modelos publicados tornam-se imutáveis para preservar a mesma prova e ordem.
create or replace function private.guard_published_exam_content()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_old_question_id uuid;
  v_new_question_id uuid;
  v_old_model_id uuid;
  v_new_model_id uuid;
begin
  if tg_table_name = 'exam_model_questions' then
    if tg_op <> 'INSERT' then
      v_old_model_id := old.exam_model_id;
    end if;
    if tg_op <> 'DELETE' then
      v_new_model_id := new.exam_model_id;
    end if;

    if (v_old_model_id is not null and exists (
      select 1 from public.exam_models em
      where em.id = v_old_model_id and em.status = 'published'
    )) or (v_new_model_id is not null and exists (
      select 1 from public.exam_models em
      where em.id = v_new_model_id and em.status = 'published'
    )) then
      raise exception 'Modelo publicado é imutável. Crie uma nova versão para alterar questões ou ordem.';
    end if;
  else
    if tg_table_name = 'questions' then
      if tg_op <> 'INSERT' then v_old_question_id := old.id; end if;
      if tg_op <> 'DELETE' then v_new_question_id := new.id; end if;
    else
      if tg_op <> 'INSERT' then v_old_question_id := old.question_id; end if;
      if tg_op <> 'DELETE' then v_new_question_id := new.question_id; end if;
    end if;

    if (v_old_question_id is not null and exists (
      select 1
      from public.exam_model_questions emq
      join public.exam_models em on em.id = emq.exam_model_id
      where emq.question_id = v_old_question_id and em.status = 'published'
    )) or (v_new_question_id is not null and exists (
      select 1
      from public.exam_model_questions emq
      join public.exam_models em on em.id = emq.exam_model_id
      where emq.question_id = v_new_question_id and em.status = 'published'
    )) then
      raise exception 'Questão publicada é imutável. Crie uma nova versão do modelo para corrigir conteúdo.';
    end if;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- TENTATIVAS E RESPOSTAS
-- -----------------------------------------------------------------------------
create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  exam_model_id uuid not null references public.exam_models(id) on delete restrict,
  question_count smallint not null check (question_count in (10, 15, 20, 30, 40)),
  duration_minutes smallint not null check (duration_minutes > 0),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'expired', 'abandoned')),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  elapsed_seconds integer,
  correct_count smallint not null default 0 check (correct_count >= 0),
  score_percent numeric(5,2) not null default 0 check (score_percent between 0 and 100),
  created_at timestamptz not null default now()
);

create table if not exists public.attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete restrict,
  selected_option char(1) check (selected_option in ('A', 'B', 'C', 'D')),
  is_correct boolean,
  answered_at timestamptz,
  unique (attempt_id, question_id)
);

create index if not exists idx_exam_models_subject_status
  on public.exam_models(subject_id, status, model_number);
create index if not exists idx_exam_model_questions_order
  on public.exam_model_questions(exam_model_id, position);
create index if not exists idx_questions_subject_status
  on public.questions(subject_id, status);
create index if not exists idx_attempts_user_created
  on public.exam_attempts(user_id, created_at desc);
create index if not exists idx_attempts_model_score
  on public.exam_attempts(exam_model_id, question_count, status, correct_count desc);
create index if not exists idx_attempt_answers_attempt
  on public.attempt_answers(attempt_id);

-- -----------------------------------------------------------------------------
-- TRIGGER DE CRIAÇÃO AUTOMÁTICA DO PERFIL
-- O usuário pode enviar display_name no signUp usando user_metadata.
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Aluno'
  );

  if char_length(trim(v_name)) < 2 then
    v_name := 'Aluno';
  end if;

  insert into public.profiles (id, display_name)
  values (new.id, left(v_name, 60))
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- -----------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.exam_models enable row level security;
alter table public.questions enable row level security;
alter table public.question_options enable row level security;
alter table public.exam_model_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table private.question_answer_keys enable row level security;

-- Perfil: o próprio aluno consulta e altera apenas seu nome público.
drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self" on public.profiles
for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Catálogo de matérias e modelos publicados.
drop policy if exists "subjects_read_active" on public.subjects;
create policy "subjects_read_active" on public.subjects
for select to authenticated using (is_active = true);

drop policy if exists "exam_models_read_published" on public.exam_models;
create policy "exam_models_read_published" on public.exam_models
for select to authenticated using (status = 'published');

-- Enunciados e alternativas são públicos para alunos autenticados, mas o gabarito não.
drop policy if exists "questions_read_published_models" on public.questions;
create policy "questions_read_published_models" on public.questions
for select to authenticated using (
  status = 'published'
  and exists (
    select 1
    from public.exam_model_questions emq
    join public.exam_models em on em.id = emq.exam_model_id
    where emq.question_id = questions.id and em.status = 'published'
  )
);

drop policy if exists "options_read_published_questions" on public.question_options;
create policy "options_read_published_questions" on public.question_options
for select to authenticated using (
  exists (
    select 1
    from public.questions q
    join public.exam_model_questions emq on emq.question_id = q.id
    join public.exam_models em on em.id = emq.exam_model_id
    where q.id = question_options.question_id
      and q.status = 'published'
      and em.status = 'published'
  )
);

drop policy if exists "exam_model_questions_read_published" on public.exam_model_questions;
create policy "exam_model_questions_read_published" on public.exam_model_questions
for select to authenticated using (
  exists (
    select 1 from public.exam_models em
    where em.id = exam_model_questions.exam_model_id and em.status = 'published'
  )
);

-- Tentativas e respostas só são visíveis ao dono. Criação/alteração ocorre via RPC.
drop policy if exists "attempts_read_own" on public.exam_attempts;
create policy "attempts_read_own" on public.exam_attempts
for select to authenticated using (user_id = auth.uid());

drop policy if exists "answers_read_own" on public.attempt_answers;
create policy "answers_read_own" on public.attempt_answers
for select to authenticated using (
  exists (
    select 1 from public.exam_attempts a
    where a.id = attempt_answers.attempt_id and a.user_id = auth.uid()
  )
);

-- -----------------------------------------------------------------------------
-- PERMISSÕES: alunos não escrevem diretamente em tentativas/gabaritos.
-- -----------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select on public.subjects, public.exam_models, public.questions,
  public.question_options, public.exam_model_questions,
  public.exam_attempts, public.attempt_answers to authenticated;
grant select, update (display_name) on public.profiles to authenticated;
revoke insert, update, delete on public.exam_attempts from anon, authenticated;
revoke insert, update, delete on public.attempt_answers from anon, authenticated;
revoke all on schema private from anon, authenticated;
revoke all on private.question_answer_keys from anon, authenticated;

-- -----------------------------------------------------------------------------
-- RPC: INICIAR PROVA
-- As N primeiras questões do modelo publicado são iguais para todos.
-- -----------------------------------------------------------------------------
create or replace function public.start_exam(
  p_exam_model_id uuid,
  p_question_count integer
)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_user_id uuid := auth.uid();
  v_model public.exam_models%rowtype;
  v_attempt public.exam_attempts%rowtype;
  v_available integer;
  v_duration integer;
begin
  if v_user_id is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  if p_question_count not in (10, 15, 20, 30, 40) then
    raise exception 'Quantidade inválida. Escolha 10, 15, 20, 30 ou 40 questões.';
  end if;

  select * into v_model
  from public.exam_models
  where id = p_exam_model_id and status = 'published';

  if not found then
    raise exception 'Modelo de simulado não encontrado ou ainda não publicado.';
  end if;

  select count(*) into v_available
  from public.exam_model_questions emq
  join public.questions q on q.id = emq.question_id and q.status = 'published'
  where emq.exam_model_id = p_exam_model_id;

  if v_available < p_question_count then
    raise exception 'Este modelo possui apenas % questões publicadas. Solicite a publicação de mais questões.', v_available;
  end if;

  v_duration := greatest(1, ceil(p_question_count * v_model.minutes_per_question)::integer);

  insert into public.exam_attempts (
    user_id, exam_model_id, question_count, duration_minutes
  ) values (
    v_user_id, p_exam_model_id, p_question_count, v_duration
  ) returning * into v_attempt;

  insert into public.attempt_answers (attempt_id, question_id)
  select v_attempt.id, emq.question_id
  from public.exam_model_questions emq
  join public.questions q on q.id = emq.question_id and q.status = 'published'
  where emq.exam_model_id = p_exam_model_id
  order by emq.position asc
  limit p_question_count;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'exam_model_id', v_attempt.exam_model_id,
    'question_count', v_attempt.question_count,
    'duration_minutes', v_attempt.duration_minutes,
    'started_at', v_attempt.started_at,
    'expires_at', v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: SALVAR RESPOSTA
-- O servidor valida titularidade, estado, prazo e pertencimento da questão.
-- -----------------------------------------------------------------------------
create or replace function public.save_exam_answer(
  p_attempt_id uuid,
  p_question_id uuid,
  p_selected_option char(1)
)
returns boolean
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_attempt public.exam_attempts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  if p_selected_option not in ('A', 'B', 'C', 'D') then
    raise exception 'Alternativa inválida.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Tentativa não encontrada.';
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'Este simulado não está mais em andamento.';
  end if;

  if now() >= v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes) then
    perform public.finish_exam(p_attempt_id);
    return false;
  end if;

  update public.attempt_answers
  set selected_option = p_selected_option,
      answered_at = now()
  where attempt_id = p_attempt_id and question_id = p_question_id;

  if not found then
    raise exception 'Questão não pertence a esta prova.';
  end if;

  return true;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: FINALIZAR / CORRIGIR
-- O gabarito é consultado apenas no servidor.
-- -----------------------------------------------------------------------------
create or replace function public.finish_exam(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_attempt public.exam_attempts%rowtype;
  v_correct integer;
  v_elapsed integer;
  v_final_status text;
begin
  if auth.uid() is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id and user_id = auth.uid()
  for update;

  if not found then
    raise exception 'Tentativa não encontrada.';
  end if;

  if v_attempt.status in ('completed', 'expired') then
    return jsonb_build_object(
      'attempt_id', v_attempt.id,
      'status', v_attempt.status,
      'correct_count', v_attempt.correct_count,
      'question_count', v_attempt.question_count,
      'score_percent', v_attempt.score_percent,
      'elapsed_seconds', v_attempt.elapsed_seconds
    );
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'Esta tentativa não pode ser finalizada.';
  end if;

  update public.attempt_answers aa
  set is_correct = (aa.selected_option = k.correct_option)
  from private.question_answer_keys k
  where aa.attempt_id = p_attempt_id and aa.question_id = k.question_id;

  -- Respostas sem chave não devem ocorrer em modelos publicados. São consideradas erradas.
  update public.attempt_answers
  set is_correct = false
  where attempt_id = p_attempt_id and is_correct is null;

  select count(*) into v_correct
  from public.attempt_answers
  where attempt_id = p_attempt_id and is_correct = true;

  v_elapsed := greatest(0, extract(epoch from (now() - v_attempt.started_at))::integer);
  v_final_status := case
    when now() >= v_attempt.started_at + make_interval(mins => v_attempt.duration_minutes) then 'expired'
    else 'completed'
  end;

  update public.exam_attempts
  set status = v_final_status,
      completed_at = now(),
      elapsed_seconds = v_elapsed,
      correct_count = v_correct,
      score_percent = round((v_correct::numeric / question_count::numeric) * 100, 2)
  where id = p_attempt_id
  returning * into v_attempt;

  return jsonb_build_object(
    'attempt_id', v_attempt.id,
    'status', v_attempt.status,
    'correct_count', v_attempt.correct_count,
    'question_count', v_attempt.question_count,
    'score_percent', v_attempt.score_percent,
    'elapsed_seconds', v_attempt.elapsed_seconds
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: ABANDONAR TENTATIVA
-- Botão "Voltar ao início" pode confirmar e abandonar sem pontuação.
-- -----------------------------------------------------------------------------
create or replace function public.abandon_exam(p_attempt_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.exam_attempts
  set status = 'abandoned', completed_at = now()
  where id = p_attempt_id
    and user_id = auth.uid()
    and status = 'in_progress';

  if not found then
    raise exception 'Tentativa não encontrada ou já finalizada.';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: REVISÃO COM GABARITO E EXPLICAÇÃO
-- Só o dono pode consultar e apenas depois de finalizar.
-- -----------------------------------------------------------------------------
create or replace function public.get_attempt_review(p_attempt_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_attempt public.exam_attempts%rowtype;
  v_payload jsonb;
begin
  select * into v_attempt
  from public.exam_attempts
  where id = p_attempt_id and user_id = auth.uid();

  if not found then
    raise exception 'Tentativa não encontrada.';
  end if;

  if v_attempt.status not in ('completed', 'expired') then
    raise exception 'Finalize o simulado antes de consultar o gabarito.';
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'question_id', q.id,
      'position', emq.position,
      'topic', q.topic,
      'statement', q.statement,
      'options', (
        select jsonb_agg(jsonb_build_object('key', qo.option_key, 'text', qo.option_text) order by qo.option_key)
        from public.question_options qo where qo.question_id = q.id
      ),
      'selected_option', aa.selected_option,
      'correct_option', k.correct_option,
      'is_correct', coalesce(aa.is_correct, false),
      'explanation', q.explanation,
      'source_document', q.source_document,
      'source_page', q.source_page
    ) order by emq.position
  ) into v_payload
  from public.attempt_answers aa
  join public.questions q on q.id = aa.question_id
  join public.exam_model_questions emq
    on emq.exam_model_id = v_attempt.exam_model_id and emq.question_id = q.id
  join private.question_answer_keys k on k.question_id = q.id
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
$$;

-- -----------------------------------------------------------------------------
-- RPC: PLACAR DA MESMA PROVA (mesmo modelo E mesma quantidade de questões)
-- Considera a melhor tentativa de cada aluno para evitar duplicação no ranking.
-- -----------------------------------------------------------------------------
create or replace function public.get_exam_leaderboard(p_attempt_id uuid)
returns table (
  position bigint,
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
as $$
declare
  v_attempt public.exam_attempts%rowtype;
begin
  select * into v_attempt from public.exam_attempts
  where id = p_attempt_id and user_id = auth.uid();

  if not found then
    raise exception 'Tentativa não encontrada.';
  end if;

  if v_attempt.status not in ('completed', 'expired') then
    raise exception 'Finalize o simulado para consultar o placar.';
  end if;

  return query
  with best_per_user as (
    select distinct on (a.user_id)
      a.user_id,
      p.display_name,
      a.correct_count::integer as correct_count,
      a.question_count::integer as question_count,
      a.score_percent,
      coalesce(a.elapsed_seconds, 2147483647) as elapsed_seconds,
      a.completed_at
    from public.exam_attempts a
    join public.profiles p on p.id = a.user_id
    where a.exam_model_id = v_attempt.exam_model_id
      and a.question_count = v_attempt.question_count
      and a.status in ('completed', 'expired')
    order by a.user_id, a.correct_count desc, a.score_percent desc,
      a.elapsed_seconds asc nulls last, a.completed_at asc
  ), ranked as (
    select
      row_number() over (order by b.correct_count desc, b.elapsed_seconds asc, b.completed_at asc) as position,
      b.user_id,
      b.display_name,
      b.correct_count,
      b.question_count,
      b.score_percent,
      b.elapsed_seconds
    from best_per_user b
  )
  select r.position, r.user_id, r.display_name, r.correct_count, r.question_count,
    r.score_percent, r.elapsed_seconds
  from ranked r
  order by r.position
  limit 50;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC: RANKING ACUMULADO POR MATÉRIA
-- Acertos acumulados em todas as tentativas concluídas/expiradas da matéria.
-- -----------------------------------------------------------------------------
create or replace function public.get_subject_leaderboard(p_subject_slug text)
returns table (
  position bigint,
  user_id uuid,
  display_name text,
  total_correct bigint,
  total_questions bigint,
  attempts_count bigint,
  accuracy_percent numeric
)
language sql
stable
security definer
set search_path = public
as $$
  with totals as (
    select
      a.user_id,
      p.display_name,
      sum(a.correct_count)::bigint as total_correct,
      sum(a.question_count)::bigint as total_questions,
      count(*)::bigint as attempts_count,
      round((sum(a.correct_count)::numeric / nullif(sum(a.question_count), 0)) * 100, 2) as accuracy_percent
    from public.exam_attempts a
    join public.exam_models em on em.id = a.exam_model_id
    join public.subjects s on s.id = em.subject_id
    join public.profiles p on p.id = a.user_id
    where s.slug = p_subject_slug
      and a.status in ('completed', 'expired')
    group by a.user_id, p.display_name
  )
  select
    row_number() over (order by t.total_correct desc, t.accuracy_percent desc, t.total_questions desc) as position,
    t.user_id,
    t.display_name,
    t.total_correct,
    t.total_questions,
    t.attempts_count,
    t.accuracy_percent
  from totals t
  order by position
  limit 50;
$$;

-- Somente usuários autenticados podem invocar operações da plataforma.
revoke all on function public.start_exam(uuid, integer) from public, anon;
revoke all on function public.save_exam_answer(uuid, uuid, char) from public, anon;
revoke all on function public.finish_exam(uuid) from public, anon;
revoke all on function public.abandon_exam(uuid) from public, anon;
revoke all on function public.get_attempt_review(uuid) from public, anon;
revoke all on function public.get_exam_leaderboard(uuid) from public, anon;
revoke all on function public.get_subject_leaderboard(text) from public, anon;

grant execute on function public.start_exam(uuid, integer) to authenticated;
grant execute on function public.save_exam_answer(uuid, uuid, char) to authenticated;
grant execute on function public.finish_exam(uuid) to authenticated;
grant execute on function public.abandon_exam(uuid) to authenticated;
grant execute on function public.get_attempt_review(uuid) to authenticated;
grant execute on function public.get_exam_leaderboard(uuid) to authenticated;
grant execute on function public.get_subject_leaderboard(text) to authenticated;

-- NOTA: Realtime Presence é configurado no cliente (canal privado ou público conforme
-- decisão de produto) e não exige uma tabela de usuários online. Isso evita presença
-- persistente incorreta quando o navegador fecha ou perde conexão.
