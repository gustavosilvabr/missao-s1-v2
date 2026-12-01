# simulado-cesd-2026

Plataforma web de simulados para o Curso de Especialização de Soldados (CESD). React + TypeScript + Vite + Supabase + GSAP.

## Funcionalidades

- Cadastro/login via Supabase Auth e sessão persistente no navegador.
- Quatro disciplinas correspondentes aos PDFs enviados.
- Modelos gerais 1, 2 e 3 (Modelos 2 e 3 aguardam questões revisadas).
- Uma avaliação pós-estudo independente para cada PDF, acessível pelo painel.
- Questões objetivas A–D, ordem fixa por versão e igual para todos os alunos.
- Cronômetro validado no servidor; finalizar, abandonar, reiniciar e voltar ao painel.
- Correção após finalização, com gabarito, explicação e referência à página da apostila.
- Ranking acumulado por matéria e placar da mesma prova.
- Presença em tempo real via Supabase Realtime Presence.

## Bancos de questões

No projeto Supabase online existem oito provas publicadas, totalizando 80 questões: Modelo 1 (10 por disciplina) e pós-estudo (10 por PDF) para as quatro matérias. O pós-estudo usa o modelo interno `90`, separado dos Modelos 1–3.

As opções de 15, 20, 30 e 40 questões permanecem bloqueadas até que cada versão tenha a quantidade correspondente de questões revisadas e publicadas. Modelos 2 e 3 estão em rascunho.

As questões são originais e foram elaboradas a partir dos conceitos das apostilas, com páginas de referência. Use as provas anteriores da EEAR apenas como referência de formato, não como garantia do conteúdo cobrado na avaliação CESD. O simulado AAP é apropriado somente quando a especialidade da turma corresponde ao escopo do PDF de Apoio.

## Desenvolvimento local

Copie `.env.example` para `.env.local` e configure a URL e a Publishable Key pública do Supabase. Não coloque a chave `service_role` no frontend.

```bash
npm install
npm run dev
```

## Supabase

Para recriar o banco, execute as migrações em ordem: `0001_initial_schema.sql`, `0002_seed_model_01_pilot.sql`, `0003_post_study_exams.sql`, `0004_guard_published_content.sql` e `0005_security_hardening.sql`. Consulte `docs/INTEGRACAO.md`.

## Vercel

Framework Vite; build `npm run build`; output `dist`. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nas variáveis de ambiente do projeto. O `vercel.json` contém rewrite de SPA.

## Créditos

**GUSTAVO PEREIRA DA SILVA — SOLDADO DA FORÇA AÉREA BRASILEIRA E PROGRAMADOR FULL-STACK.**
