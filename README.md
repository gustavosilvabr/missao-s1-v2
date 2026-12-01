# Simulado CESD / CFC 2026

Plataforma web de estudo e simulados para o Curso de Especialização de Soldados e o Curso de Formação de Cabos da Força Aérea Brasileira.

**Tecnologia:** React, TypeScript, Vite, Supabase Auth/Postgres/Realtime e Vercel.

## Funcionalidades

- Cadastro e login de alunos.
- Quatro disciplinas baseadas nas apostilas de estudo.
- Três modelos gerais por disciplina (Modelos 01, 02 e 03).
- Simulado pós-estudo separado para cada apostila.
- Avaliações com 10, 15, 20, 30 ou 40 questões, conforme o modelo.
- Cronômetro, salvamento de respostas e correção após finalizar.
- Gabarito por questão, explicação e indicação da página de origem.
- Ranking por matéria e placar da mesma prova.
- Tema claro/escuro e layout responsivo para computador, tablet e celular.

## Banco de questões publicado

O Supabase de produção contém **16 avaliações ativas**:

| Tipo | Quantidade | Questões por avaliação |
|---|---:|---:|
| Modelo 01 | 4 | 40 |
| Modelo 02 | 4 | 40 |
| Modelo 03 | 4 | 40 |
| Pós-estudo (uma por PDF) | 4 | 10 |

São 520 vínculos questão/prova nas avaliações ativas. Foram acrescentadas 160 questões autorais novas (40 por matéria), com quatro alternativas, gabarito privado, explicação e referência às apostilas.

A versão mais recente do Modelo 01 é a versão 2. A versão 1 permanece publicada para preservar o histórico de tentativas anteriores. A interface seleciona automaticamente a versão mais recente de cada modelo.

### Matérias e fontes

- **Ética Profissional Militar:** Apostila CESD 2024, páginas 7–12.
- **Higiene e Segurança do Trabalho:** Apostila CESD 2024, páginas 7–20.
- **Legislação Militar e Doutrina:** Apostila CESD 2024, páginas 8–36.
- **Campo Técnico AAP:** Apostila CFC e CESD — Campo Técnico Especializado, de 30/09/2026, páginas 6–43.

As questões são autorais, construídas a partir dos conceitos e da terminologia das apostilas; não são reprodução de um caderno oficial da prova CFC. O conteúdo deve ser revisado pelo instrutor responsável antes de ser tratado como avaliação oficial.

## Desenvolvimento local

Copie `.env.example` para `.env.local` e configure a URL e a Publishable Key pública do Supabase. Não coloque a chave `service_role` no frontend.

```bash
npm install
npm run dev
```

## Supabase

Execute as migrações na ordem indicada no diretório `supabase/migrations`. A migração `0006_publish_models_02_03_extended_banks.sql` cadastra e publica os três modelos gerais com bancos completos de 40 questões por matéria e mantém os gabaritos no schema privado.

## Vercel

Framework Vite; build `npm run build`; output `dist`. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` nas variáveis de ambiente do projeto. O `vercel.json` contém rewrite para SPA.
