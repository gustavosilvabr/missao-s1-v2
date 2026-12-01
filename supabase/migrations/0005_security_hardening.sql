-- Endurecimento complementar de segurança e índices aplicado ao projeto online.
begin;

-- Funções internas não devem ser expostas via RPC para clientes.
revoke all on function public.handle_new_user() from public, anon, authenticated;
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

-- Avaliação de identidade uma vez por statement em políticas RLS.
drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self" on public.profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "attempts_read_own" on public.exam_attempts;
create policy "attempts_read_own" on public.exam_attempts
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "answers_read_own" on public.attempt_answers;
create policy "answers_read_own" on public.attempt_answers
  for select to authenticated using (
    exists (
      select 1 from public.exam_attempts a
      where a.id = attempt_answers.attempt_id
        and a.user_id = (select auth.uid())
    )
  );

-- Índices de apoio às chaves estrangeiras usadas em rankings e revisões.
create index if not exists idx_exam_model_questions_question_id
  on public.exam_model_questions(question_id);
create index if not exists idx_attempt_answers_question_id
  on public.attempt_answers(question_id);

-- O ranking acumulado exige autenticação e devolve apenas dados públicos de classificação.
create or replace function public.get_subject_leaderboard(p_subject_slug text)
returns table (
  "position" bigint,
  user_id uuid,
  display_name text,
  total_correct bigint,
  total_questions bigint,
  attempts_count bigint,
  accuracy_percent numeric
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'É necessário entrar na sua conta.';
  end if;

  return query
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
    row_number() over (order by t.total_correct desc, t.accuracy_percent desc, t.total_questions desc),
    t.user_id,
    t.display_name,
    t.total_correct,
    t.total_questions,
    t.attempts_count,
    t.accuracy_percent
  from totals t
  order by 1
  limit 50;
end;
$$;
revoke all on function public.get_subject_leaderboard(text) from public, anon;
grant execute on function public.get_subject_leaderboard(text) to authenticated;

commit;
