-- Classifica cada matéria na trilha exibida pela Central de Simulados.
-- Incremental e compatível com matérias já existentes; não altera usuários ou tentativas.

alter table public.subjects
  add column if not exists track text not null default 'CESD';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.subjects'::regclass
      and conname = 'subjects_track_allowed'
  ) then
    alter table public.subjects
      add constraint subjects_track_allowed
      check (track = any (array['CESD'::text, 'AAP'::text, 'CFC'::text]));
  end if;
end;
$$;

-- Classificação das quatro matérias que já existem na produção.
update public.subjects
set track = case
  when slug = 'campo-tecnico-aap' then 'AAP'
  when slug in (
    'etica-profissional-militar',
    'higiene-seguranca-trabalho',
    'legislacao-militar-doutrina'
  ) then 'CESD'
  when slug like 'cfc-%' then 'CFC'
  else track
end
where slug in (
  'campo-tecnico-aap',
  'etica-profissional-militar',
  'higiene-seguranca-trabalho',
  'legislacao-militar-doutrina'
) or slug like 'cfc-%';

comment on column public.subjects.track is
  'Trilha de simulados exibida na Central: CESD, AAP ou CFC.';
