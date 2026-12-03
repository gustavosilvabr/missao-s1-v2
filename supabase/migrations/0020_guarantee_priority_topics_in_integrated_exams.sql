-- Prioriza os assuntos que estavam faltando nas provas integradas.
-- A cota por disciplina permanece; estes tópicos passam à frente da seleção aleatória.
begin;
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
   where a.user_id=p_user_id and a.exam_model_id=p_exam_model_id and aa.question_id=q.id) seen_count,
  case
   when s.slug='aap-administracao-redacao' and lower(btrim(q.topic))='ofício' then 1
   when s.slug='aap-administracao-redacao' and lower(btrim(q.topic))='ofício interno' then 2
   when s.slug='aap-administracao-redacao' and lower(btrim(q.topic))='sigadaer' then 3
   when s.slug='aap-administracao-redacao' and lower(btrim(q.topic))='despacho' then 4

   when s.slug='aap-logistica-siloms' and lower(btrim(q.topic))='serial number' then 1
   when s.slug='aap-logistica-siloms' and lower(btrim(q.topic))='suprimento' then 2
   when s.slug='aap-logistica-siloms' and lower(btrim(q.topic))='p/n x s/n' then 3
   when s.slug='aap-logistica-siloms' and lower(btrim(q.topic))='controle de estoque' then 4
   when s.slug='aap-logistica-siloms' and lower(btrim(q.topic))='ordem de serviço' then 5

   when s.slug='aap-mecanica-automotiva' and lower(btrim(q.topic))='arrefecimento' then 1
   when s.slug='aap-mecanica-automotiva' and lower(btrim(q.topic))='partida com bateria auxiliar' then 2
   when s.slug='aap-mecanica-automotiva' and lower(btrim(q.topic))='troca de pneu' then 3
   when s.slug='aap-mecanica-automotiva' and lower(btrim(q.topic))='manutenção preventiva' then 4
   when s.slug='aap-mecanica-corrosao' and lower(btrim(q.topic))='fluido de arrefecimento' then 1
   when s.slug='aap-mecanica-corrosao' and lower(btrim(q.topic))='manutenção de pneus' then 2

   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='disciplina militar' then 1
   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='hierarquia e disciplina' then 2
   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='regulamento disciplinar da aeronáutica' then 3
   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='parte disciplinar' then 4
   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='risaer — serviço de escala' then 5
   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='risaer — sentinela' then 6
   when s.slug='legislacao-militar-doutrina' and lower(btrim(q.topic))='deveres militares' then 7

   when s.slug='cesd-hierarquia-disciplina' and lower(btrim(q.topic))='disciplina' then 1
   when s.slug='cesd-hierarquia-disciplina' and lower(btrim(q.topic))='parte disciplinar' then 2
   when s.slug='cesd-hierarquia-disciplina' and lower(btrim(q.topic))='classificação da transgressão' then 3
   when s.slug='cesd-hierarquia-disciplina' and lower(btrim(q.topic))='punições previstas' then 4
   when s.slug='cesd-risaer-rdaer' and lower(btrim(q.topic))='rdaer — definição' then 1
   when s.slug='cesd-risaer-rdaer' and lower(btrim(q.topic))='serviço de escala' then 2
   when s.slug='cesd-risaer-rdaer' and lower(btrim(q.topic))='parte disciplinar' then 3
   when s.slug='cesd-risaer-rdaer' and lower(btrim(q.topic))='sentinela fixa' then 4
   when s.slug='cesd-risaer-rdaer' and lower(btrim(q.topic))='conduta no quarto de hora' then 5

   when s.slug='higiene-seguranca-trabalho' and lower(btrim(q.topic))='higiene do trabalho' then 1
   when s.slug='higiene-seguranca-trabalho' and lower(btrim(q.topic))='epi' then 2
   when s.slug='higiene-seguranca-trabalho' and lower(btrim(q.topic))='epc' then 3
   when s.slug='higiene-seguranca-trabalho' and lower(btrim(q.topic))='perigo e risco' then 4
   when s.slug='cesd-higiene-conceitos' and lower(btrim(q.topic))='higiene do trabalho' then 1
   when s.slug='cesd-higiene-conceitos' and lower(btrim(q.topic))='perigo x risco' then 2
   when s.slug='cesd-higiene-riscos' and lower(btrim(q.topic))='condição insegura' then 1
   when s.slug='cesd-higiene-riscos' and lower(btrim(q.topic))='ato inseguro' then 2
   when s.slug='cesd-higiene-riscos' and lower(btrim(q.topic))='negligência' then 3
   when s.slug='cesd-higiene-prevencao' and lower(btrim(q.topic))='epc — definição' then 1
   when s.slug='cesd-higiene-prevencao' and lower(btrim(q.topic))='epi — definição' then 2
   when s.slug='cesd-higiene-prevencao' and lower(btrim(q.topic))='hierarquia de controle' then 3

   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='prova cfc — cancelamento de punição' then 1
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='parte disciplinar' then 2
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='higiene das mãos' then 3
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='risaer — sentinela' then 4
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='ordem de serviço' then 5
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='manutenção preventiva' then 6
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='serviço de escala risaer' then 7
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='nsca 10-2' then 8
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='epc e epi' then 9
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='potência em resistor' then 10
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='prova cfc — siloms' then 11
   when s.slug='cfc-questoes-referencia' and lower(btrim(q.topic))='imunização ocupacional' then 12

   when s.slug='cfc-geral' and lower(btrim(q.topic))='legislação — hierarquia e disciplina' then 1
   when s.slug='cfc-geral' and lower(btrim(q.topic))='administração — sigadaer' then 2
   when s.slug='cfc-geral' and lower(btrim(q.topic))='legislação — risaer' then 3
   when s.slug='cfc-geral' and lower(btrim(q.topic))='mecânica — inspeção pré-uso' then 4
   when s.slug='cfc-geral' and lower(btrim(q.topic))='mecânica — bateria auxiliar' then 5
   when s.slug='cfc-geral' and lower(btrim(q.topic))='higiene — epc e epi' then 6
   when s.slug='cfc-geral' and lower(btrim(q.topic))='higiene — condição insegura' then 7
   when s.slug='cfc-geral' and lower(btrim(q.topic))='logística — siloms' then 8
   else 1000
  end as topic_priority
 from public.exam_model_questions emq
 join public.questions q on q.id=emq.question_id and q.status='published'
 join public.subjects s on s.id=q.subject_id
 where emq.exam_model_id=p_exam_model_id and exists(select 1 from quotas where quotas.slug=s.slug)
), unique_topic as (
 select id,slug,topic_key,seen_count,topic_priority from (
  select candidates.*,
   row_number() over(partition by slug,topic_key order by topic_priority,seen_count,random()) topic_choice
  from candidates
 ) t where topic_choice=1
), ranked as (
 select unique_topic.*,
  row_number() over(partition by slug order by topic_priority,seen_count,random()) topic_position
 from unique_topic
)
select ranked.id from ranked join quotas on quotas.slug=ranked.slug
where ranked.topic_position<=quotas.quota;
$function$;
commit;
