-- Novas versões dos simulados integrados com cobertura AAP + CESD + CFC.
-- As versões anteriores são preservadas para manter tentativas existentes.
begin;
insert into public.exam_models(subject_id,model_number,title,version,minutes_per_question,status)
select id,99,'Simulado Final Integrado — CESD + AAP + CFC',2,1.50,'draft'
from public.subjects where slug='campo-tecnico-aap'
on conflict(subject_id,model_number,version) do nothing;
insert into public.exam_models(subject_id,model_number,title,version,minutes_per_question,status)
select id,100,'Simulado dos Audazes — 100 questões',2,1.50,'draft'
from public.subjects where slug='campo-tecnico-aap'
on conflict(subject_id,model_number,version) do nothing;

do $$
declare v50 uuid; v100 uuid; v_count int; v_unique int;
begin
  select em.id into v50 from public.exam_models em join public.subjects s on s.id=em.subject_id
  where s.slug='campo-tecnico-aap' and em.model_number=99 and em.version=2;
  select em.id into v100 from public.exam_models em join public.subjects s on s.id=em.subject_id
  where s.slug='campo-tecnico-aap' and em.model_number=100 and em.version=2;
  if v50 is null or v100 is null then raise exception 'Novas versões integradas não encontradas.'; end if;

  create temporary table migration_integrated_pool on commit drop as
  with raw as (
    select q.id question_id,s.track,s.slug,
      lower(regexp_replace(trim(q.statement),'[[:space:][:punct:]]+','','g')) statement_key,
      coalesce(nullif(lower(btrim(q.topic)),''),q.id::text) topic_key,
      case when s.slug='cfc-questoes-referencia' then 0
           when s.slug='cfc-geral' then 1 else 2 end source_priority
    from public.questions q join public.subjects s on s.id=q.subject_id
    where q.status='published' and s.slug in (
      'campo-tecnico-aap','aap-informatica','aap-administracao-redacao','aap-logistica-siloms',
      'aap-ferramentas-eas','aap-eletricidade','aap-mecanica-corrosao','aap-saude-biosseguranca',
      'aap-aph-emergencias','aap-publicacoes-sss','aap-assistencia-hospitalar','aap-mecanica-automotiva',
      'aap-pintura-preservacao','aap-corrosao-anticorrosivo','aap-etica-virtudes',
      'etica-profissional-militar','higiene-seguranca-trabalho','legislacao-militar-doutrina',
      'cesd-dica-fundamentos','cesd-dica-principios','cesd-dica-convencoes-tpi',
      'cesd-higiene-conceitos','cesd-higiene-riscos','cesd-higiene-prevencao',
      'cesd-profissao-militar','cesd-valores-deveres','cesd-hierarquia-disciplina','cesd-risaer-rdaer',
      'cfc-geral','cfc-questoes-referencia'
    )
    and exists(select 1 from private.question_answer_keys k where k.question_id=q.id)
    and (select count(*) from public.question_options o where o.question_id=q.id)=4
  ), dedup as (
    select distinct on(statement_key) question_id,track,slug,topic_key
    from raw order by statement_key,source_priority,question_id
  )
  select question_id,track,slug,topic_key,
    row_number() over(order by track,slug,topic_key,question_id)::smallint position
  from dedup;

  select count(*) into v_count from migration_integrated_pool;
  select count(*) into v_unique from (
    select distinct lower(regexp_replace(trim(q.statement),'[[:space:][:punct:]]+','','g'))
    from public.questions q join public.subjects s on s.id=q.subject_id
    where q.status='published' and s.slug in (
      'campo-tecnico-aap','aap-informatica','aap-administracao-redacao','aap-logistica-siloms',
      'aap-ferramentas-eas','aap-eletricidade','aap-mecanica-corrosao','aap-saude-biosseguranca',
      'aap-aph-emergencias','aap-publicacoes-sss','aap-assistencia-hospitalar','aap-mecanica-automotiva',
      'aap-pintura-preservacao','aap-corrosao-anticorrosivo','aap-etica-virtudes',
      'etica-profissional-militar','higiene-seguranca-trabalho','legislacao-militar-doutrina',
      'cesd-dica-fundamentos','cesd-dica-principios','cesd-dica-convencoes-tpi',
      'cesd-higiene-conceitos','cesd-higiene-riscos','cesd-higiene-prevencao',
      'cesd-profissao-militar','cesd-valores-deveres','cesd-hierarquia-disciplina','cesd-risaer-rdaer',
      'cfc-geral','cfc-questoes-referencia'
    )
    and exists(select 1 from private.question_answer_keys k where k.question_id=q.id)
    and (select count(*) from public.question_options o where o.question_id=q.id)=4
  ) u;
  if v_count<1100 or v_count<>v_unique then
    raise exception 'Pool integrado inválido: % questões completas únicas.',v_count;
  end if;
  insert into public.exam_model_questions(exam_model_id,question_id,position)
  select v50,question_id,position from migration_integrated_pool;
  insert into public.exam_model_questions(exam_model_id,question_id,position)
  select v100,question_id,position from migration_integrated_pool;
  update public.exam_models set status='published',published_at=coalesce(published_at,now())
  where id in(v50,v100);
end $$;

-- 50 questões: 20 AAP + 20 CESD + 10 CFC. 100 questões: 40 AAP + 40 CESD + 20 CFC.
create or replace function private.pick_integrated_exam_questions(p_user_id uuid,p_exam_model_id uuid,p_question_count integer)
returns table(question_id uuid)
language sql volatile security definer set search_path=''
as $function$
with quotas as (
 select x.slug,x.quota from (values
 (50,'campo-tecnico-aap',1),(50,'aap-informatica',1),(50,'aap-administracao-redacao',3),
 (50,'aap-logistica-siloms',2),(50,'aap-ferramentas-eas',1),(50,'aap-eletricidade',1),
 (50,'aap-mecanica-corrosao',1),(50,'aap-saude-biosseguranca',1),(50,'aap-aph-emergencias',1),
 (50,'aap-publicacoes-sss',1),(50,'aap-assistencia-hospitalar',1),(50,'aap-mecanica-automotiva',2),
 (50,'aap-pintura-preservacao',1),(50,'aap-corrosao-anticorrosivo',1),(50,'aap-etica-virtudes',2),
 (50,'etica-profissional-militar',1),(50,'higiene-seguranca-trabalho',2),(50,'legislacao-militar-doutrina',5),
 (50,'cesd-dica-fundamentos',1),(50,'cesd-dica-principios',1),(50,'cesd-dica-convencoes-tpi',1),
 (50,'cesd-higiene-conceitos',1),(50,'cesd-higiene-riscos',1),(50,'cesd-higiene-prevencao',1),
 (50,'cesd-profissao-militar',1),(50,'cesd-valores-deveres',1),(50,'cesd-hierarquia-disciplina',2),
 (50,'cesd-risaer-rdaer',2),(50,'cfc-questoes-referencia',6),(50,'cfc-geral',4),
 (100,'campo-tecnico-aap',2),(100,'aap-informatica',2),(100,'aap-administracao-redacao',4),
 (100,'aap-logistica-siloms',5),(100,'aap-ferramentas-eas',3),(100,'aap-eletricidade',2),
 (100,'aap-mecanica-corrosao',2),(100,'aap-saude-biosseguranca',2),(100,'aap-aph-emergencias',3),
 (100,'aap-publicacoes-sss',3),(100,'aap-assistencia-hospitalar',2),(100,'aap-mecanica-automotiva',4),
 (100,'aap-pintura-preservacao',2),(100,'aap-corrosao-anticorrosivo',2),(100,'aap-etica-virtudes',2),
 (100,'etica-profissional-militar',2),(100,'higiene-seguranca-trabalho',4),(100,'legislacao-militar-doutrina',7),
 (100,'cesd-dica-fundamentos',2),(100,'cesd-dica-principios',2),(100,'cesd-dica-convencoes-tpi',2),
 (100,'cesd-higiene-conceitos',2),(100,'cesd-higiene-riscos',2),(100,'cesd-higiene-prevencao',3),
 (100,'cesd-profissao-militar',3),(100,'cesd-valores-deveres',2),(100,'cesd-hierarquia-disciplina',4),
 (100,'cesd-risaer-rdaer',5),(100,'cfc-questoes-referencia',12),(100,'cfc-geral',8)
 ) x(exam_size,slug,quota) where x.exam_size=p_question_count
), candidates as (
 select q.id,s.slug,coalesce(nullif(lower(btrim(q.topic)),''),q.id::text) topic_key,
  (select count(*)::int from public.attempt_answers aa join public.exam_attempts a on a.id=aa.attempt_id
   where a.user_id=p_user_id and a.exam_model_id=p_exam_model_id and aa.question_id=q.id) seen_count
 from public.exam_model_questions emq
 join public.questions q on q.id=emq.question_id and q.status='published'
 join public.subjects s on s.id=q.subject_id
 where emq.exam_model_id=p_exam_model_id and exists(select 1 from quotas where quotas.slug=s.slug)
), unique_topic as (
 select id,slug,topic_key,seen_count from (
  select candidates.*,row_number() over(partition by slug,topic_key order by seen_count,random()) topic_choice
  from candidates
 ) t where topic_choice=1
), ranked as (
 select unique_topic.*,row_number() over(partition by slug order by seen_count,random()) topic_position
 from unique_topic
)
select ranked.id from ranked join quotas on quotas.slug=ranked.slug
where ranked.topic_position<=quotas.quota;
$function$;

create or replace function public.start_integrated_final_exam()
returns jsonb language plpgsql security definer set search_path=public
as $function$
declare v_user uuid:=auth.uid(); v_model public.exam_models%rowtype; v_attempt public.exam_attempts%rowtype; v_selected int;
begin
 if v_user is null then raise exception 'É necessário entrar na sua conta.'; end if;
 select em.* into v_model from public.exam_models em join public.subjects s on s.id=em.subject_id
 where s.slug='campo-tecnico-aap' and em.model_number=99 and em.version=2 and em.status='published';
 if not found then raise exception 'O Simulado Final atualizado ainda não está disponível.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text||':'||v_model.id::text,0));
 insert into public.exam_attempts(user_id,exam_model_id,question_count,duration_minutes)
 values(v_user,v_model.id,50,greatest(1,ceil(50*v_model.minutes_per_question)::int)) returning * into v_attempt;
 insert into public.attempt_answers(attempt_id,question_id,position)
 select v_attempt.id,x.question_id,row_number() over(order by random())::smallint
 from private.pick_integrated_exam_questions(v_user,v_model.id,50) x;
 select count(*) into v_selected from public.attempt_answers where attempt_id=v_attempt.id;
 if v_selected<>50 then raise exception 'A matriz atualizada selecionou % de 50 questões; tentativa cancelada.',v_selected; end if;
 return jsonb_build_object('attempt_id',v_attempt.id,'exam_model_id',v_attempt.exam_model_id,
  'question_count',v_attempt.question_count,'duration_minutes',v_attempt.duration_minutes,
  'started_at',v_attempt.started_at,'expires_at',v_attempt.started_at+make_interval(mins=>v_attempt.duration_minutes));
end $function$;

create or replace function public.start_audazes_exam()
returns jsonb language plpgsql security definer set search_path=public
as $function$
declare v_user uuid:=auth.uid(); v_model public.exam_models%rowtype; v_attempt public.exam_attempts%rowtype; v_selected int;
begin
 if v_user is null then raise exception 'É necessário entrar na sua conta.'; end if;
 select em.* into v_model from public.exam_models em join public.subjects s on s.id=em.subject_id
 where s.slug='campo-tecnico-aap' and em.model_number=100 and em.version=2 and em.status='published';
 if not found then raise exception 'O Simulado dos Audazes atualizado ainda não está disponível.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_user::text||':'||v_model.id::text,0));
 -- Tentativas antigas ainda podem ser retomadas.
 select a.* into v_attempt from public.exam_attempts a
 join public.exam_models old_model on old_model.id=a.exam_model_id
 where a.user_id=v_user and old_model.subject_id=v_model.subject_id and old_model.model_number=100
 and a.question_count=100 and a.status in('in_progress','paused')
 order by a.created_at desc limit 1 for update of a;
 if found then
  return jsonb_build_object('attempt_id',v_attempt.id,'exam_model_id',v_attempt.exam_model_id,
   'question_count',v_attempt.question_count,'duration_minutes',v_attempt.duration_minutes,
   'started_at',v_attempt.started_at,'status',v_attempt.status,'current_position',v_attempt.current_position,
   'paused_remaining_seconds',v_attempt.paused_remaining_seconds,'existing_attempt',true);
 end if;
 insert into public.exam_attempts(user_id,exam_model_id,question_count,duration_minutes,current_position)
 values(v_user,v_model.id,100,greatest(1,ceil(100*v_model.minutes_per_question)::int),1) returning * into v_attempt;
 insert into public.attempt_answers(attempt_id,question_id,position)
 select v_attempt.id,x.question_id,row_number() over(order by random())::smallint
 from private.pick_integrated_exam_questions(v_user,v_model.id,100) x;
 select count(*) into v_selected from public.attempt_answers where attempt_id=v_attempt.id;
 if v_selected<>100 then raise exception 'A matriz dos Audazes selecionou % de 100 questões; tentativa cancelada.',v_selected; end if;
 return jsonb_build_object('attempt_id',v_attempt.id,'exam_model_id',v_attempt.exam_model_id,
  'question_count',v_attempt.question_count,'duration_minutes',v_attempt.duration_minutes,
  'started_at',v_attempt.started_at,'status',v_attempt.status,'current_position',1,'existing_attempt',false);
end $function$;

create or replace function public.get_final_integrated_leaderboard()
returns table("position" bigint,user_id uuid,display_name text,correct_count integer,
 question_count integer,score_percent numeric,elapsed_seconds integer)
language plpgsql stable security definer set search_path=public
as $function$
declare v_user uuid:=auth.uid(); v_subject uuid;
begin
 if v_user is null then raise exception 'É necessário entrar na sua conta.'; end if;
 select em.subject_id into v_subject from public.exam_models em join public.subjects s on s.id=em.subject_id
 where s.slug='campo-tecnico-aap' and em.model_number=99 order by em.version desc limit 1;
 if v_subject is null then return; end if;
 return query
 with best_per_user as (
  select distinct on(a.user_id) a.user_id,p.display_name,a.correct_count::int,a.question_count::int,
   a.score_percent,coalesce(a.elapsed_seconds,2147483647)::int elapsed_seconds,a.completed_at
  from public.exam_attempts a join public.exam_models em on em.id=a.exam_model_id
  join public.profiles p on p.id=a.user_id
  where em.subject_id=v_subject and em.model_number=99 and a.question_count=50
   and a.status in('completed','expired')
  order by a.user_id,a.correct_count desc,a.score_percent desc,a.elapsed_seconds asc nulls last,a.completed_at asc
 ), ranked as (
  select row_number() over(order by b.correct_count desc,b.elapsed_seconds asc,b.completed_at asc) rank_position,b.*
  from best_per_user b
 )
 select r.rank_position::bigint,r.user_id,r.display_name,r.correct_count,r.question_count,r.score_percent,r.elapsed_seconds
 from ranked r order by r.rank_position limit 20;
end $function$;

revoke all on function private.pick_integrated_exam_questions(uuid,uuid,integer) from public,anon,authenticated;
revoke all on function public.start_integrated_final_exam() from public,anon;
revoke all on function public.start_audazes_exam() from public,anon;
revoke all on function public.get_final_integrated_leaderboard() from public,anon;
grant execute on function public.start_integrated_final_exam() to authenticated;
grant execute on function public.start_audazes_exam() to authenticated;
grant execute on function public.get_final_integrated_leaderboard() to authenticated;
commit;
