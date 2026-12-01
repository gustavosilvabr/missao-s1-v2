# Checklist de integração — Supabase e Vercel

## Supabase

1. Abra o projeto Supabase escolhido e copie a Project URL e a Publishable key (ou a anon key legada).
2. No SQL Editor, execute `supabase/migrations/0001_initial_schema.sql`.
3. Depois execute `supabase/migrations/0002_seed_model_01_pilot.sql`.
4. Em Authentication, configure os métodos de login/cadastro e os endereços de redirecionamento do site.
5. Cadastre a URL de produção e a URL local (`http://localhost:5173`) nas URLs permitidas de autenticação.
6. Não adicione o schema `private` à lista de schemas expostos pela API.
7. Nunca coloque `service_role` no frontend.

O Modelo 1 é publicado com 10 questões piloto por matéria. Modelos 2 e 3 são criados como rascunhos. As opções 15, 20, 30 e 40 questões somente ficam disponíveis quando houver ao menos essa quantidade de questões associadas e publicadas no modelo.

O tempo inicial é calculado como `ceil(quantidade × minutes_per_question)`. O valor padrão é 1,5 minuto por questão e pode ser ajustado no registro do modelo no Supabase.

## Vercel

- Framework preset: Vite.
- Build command: `npm run build`.
- Output directory: `dist`.
- Install command: `npm install`.
- Environment variables: `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

O `vercel.json` redireciona as rotas do SPA para `index.html`. O fluxo de autenticação, dados e presença usa o Supabase diretamente do navegador. Não há API routes nem funções serverless próprias para as operações normais do simulado. Isso evita consumir a cota de execução de funções do Vercel nesse fluxo, embora hospedagem estática, banda e builds continuem sujeitos aos limites do plano contratado.

## Antes de abrir aos alunos

- Revisar as 40 questões piloto (10 por matéria) com instrutor/responsável pelo conteúdo.
- Conferir se o PDF AAP realmente corresponde à especialidade da turma.
- Inserir e revisar pelo menos 40 questões em cada modelo antes de liberar a versão de 40 questões.
- Criar versões novas para qualquer correção de prova já publicada.
- Testar cadastro, confirmação de e-mail, expiração do tempo, abandono, reinício, correção, ranking e presença com duas contas diferentes.
