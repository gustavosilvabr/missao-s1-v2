-- Protege conteúdo e ordem de toda prova publicada, inclusive o lote pós-estudo.
begin;

drop trigger if exists guard_published_questions on public.questions;
create trigger guard_published_questions
before update or delete on public.questions
for each row execute function private.guard_published_exam_content();

drop trigger if exists guard_published_question_options on public.question_options;
create trigger guard_published_question_options
before insert or update or delete on public.question_options
for each row execute function private.guard_published_exam_content();

drop trigger if exists guard_published_exam_model_questions on public.exam_model_questions;
create trigger guard_published_exam_model_questions
before insert or update or delete on public.exam_model_questions
for each row execute function private.guard_published_exam_content();

commit;
