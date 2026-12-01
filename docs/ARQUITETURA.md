# Simulado-CESD-2026 — Arquitetura proposta

## Objetivo
Aplicação web de simulados para preparação do CESD, com autenticação, questões objetivas A–D, cronômetro, revisão comentada, ranking por matéria e placar específico de cada modelo.

## Stack
- React + TypeScript + Vite: SPA leve, sem backend próprio no Vercel.
- React Router: rotas e páginas.
- Supabase Auth: cadastro/login e sessão persistida no navegador.
- Supabase Postgres: matérias, modelos, questões, tentativas, respostas e rankings.
- Supabase Realtime Presence: lista de usuários conectados em tempo real.
- GSAP: transições discretas em entrada de páginas, cards e feedback de resultado.
- Lucide React: ícones consistentes.
- CSS tokens: tema escuro com identidade aeronáutica, contrastes de leitura e responsividade.
- Vercel: hospedagem estática dos arquivos do Vite.

## Estrutura de diretórios

```text
src/
  app/
    App.tsx
    router.tsx
    providers/
      AuthProvider.tsx
      QueryProvider.tsx
  assets/
  components/
    layout/
      AppShell.tsx
      Topbar.tsx
      Sidebar.tsx
    ui/
      Button.tsx
      Card.tsx
      Modal.tsx
      ProgressBar.tsx
      StatCard.tsx
  features/
    auth/
      pages/LoginPage.tsx
      pages/RegisterPage.tsx
      services/auth.service.ts
      schemas/auth.schema.ts
    dashboard/
      pages/DashboardPage.tsx
      components/SubjectCard.tsx
    exams/
      pages/ExamSetupPage.tsx
      pages/ExamRunnerPage.tsx
      pages/ExamResultPage.tsx
      components/QuestionCard.tsx
      components/ExamTimer.tsx
      components/ExamControls.tsx
      services/exam.service.ts
      hooks/useExamTimer.ts
    leaderboard/
      pages/LeaderboardPage.tsx
      components/RankingTable.tsx
      services/leaderboard.service.ts
    presence/
      components/OnlineMembers.tsx
      hooks/usePresence.ts
      services/presence.service.ts
  hooks/
  lib/
    supabase/
      client.ts
    env.ts
  styles/
    tokens.css
    globals.css
  types/
    database.types.ts
supabase/
  migrations/
question-bank/
docs/
```

## Fluxo de simulado
1. O aluno entra na conta e escolhe a matéria.
2. Escolhe a matéria e seleciona um dos simulados gerais disponíveis (Modelos 1, 2 ou 3).
3. Escolhe a quantidade disponível (10, 15, 20, 30 ou 40 questões; só habilitada quando publicada a quantidade solicitada).
4. Cada modelo mantém seu banco publicado. Nos simulados gerais de 10 e 15 questões, o servidor monta uma seleção aleatória equilibrada pelas áreas de conteúdo e grava a ordem na tentativa; nos demais tamanhos e nos simulados por assunto, usa-se a sequência publicada.
4. O banco cria a tentativa e grava o horário inicial e a duração. O cronômetro visual é uma representação do prazo do servidor, não a autoridade final.
5. Cada alternativa é salva por RPC, que verifica usuário, tentativa, questão e prazo.
6. Ao finalizar, o servidor consulta o gabarito privado, calcula os acertos e grava o resultado.
7. A revisão mostra alternativa marcada, gabarito correto, explicação e referência da apostila.
8. O resultado apresenta ranking de quem realizou a mesma matéria/modelo/versão/quantidade.

## Consistência dos modelos
- Nos simulados gerais, provas de 10 e 15 questões usam amostragem aleatória estratificada por área de conteúdo. Cada área disponível recebe pelo menos uma questão; as vagas restantes são distribuídas proporcionalmente ao tamanho dos grupos.
- A seleção de cada tentativa é persistida em `attempt_answers.position`. A tela da prova e a revisão consultam essa seleção, sem voltar às primeiras posições do modelo.
- Nos tamanhos 20, 30 e 40 e nos simulados por assunto, permanece a ordem publicada em `exam_model_questions.position`.
- Depois de publicar um modelo, não substituir suas questões. Para corrigir ou atualizar, criar nova versão.
- As tentativas antigas preservam as questões e a ordem originalmente registradas.

## Rankings
- **Ranking por matéria:** soma de acertos das tentativas finalizadas naquela matéria, com aproveitamento percentual como desempate.
- **Placar da mesma prova:** melhor tentativa de cada usuário para a mesma combinação de modelo e quantidade; ordena por acertos e depois por menor tempo.
- A interface deve deixar explícito se o ranking é acumulado ou da prova atual.

## Usuários online
Usar Supabase Realtime Presence em um canal compartilhado, rastreando somente `userId`, `displayName`, `subjectSlug` e `lastSeenAt`. Não guardar lista online numa tabela permanente. Remover dados sensíveis do payload. A interface pode exibir a contagem e nomes públicos dos conectados.

## Segurança
- A chave `service_role` nunca entra no frontend.
- O gabarito fica no schema `private`, fora dos schemas expostos pela API.
- O cliente pode ler enunciados e alternativas de modelos publicados, mas não a resposta correta.
- Apenas RPCs autorizadas iniciam, salvam, finalizam e corrigem tentativas.
- RLS limita tentativas e respostas ao próprio usuário.
- O ranking usa funções que retornam somente nome público e métricas, nunca email.

## Uso do Vercel
O Vite gera arquivos estáticos (`dist/`). O navegador conversa diretamente com Supabase Auth, Postgres Data API e Realtime. Não é necessário criar endpoints/serverless functions próprios para o fluxo normal, reduzindo o consumo de funções Vercel. O arquivo `vercel.json` deve reescrever rotas SPA para `index.html`.

## Cronômetro e ações
- **Finalizar simulado:** envia as respostas e calcula o resultado.
- **Parar/voltar ao início:** pede confirmação e abandona a tentativa sem ranking.
- **Reiniciar:** encerra a tentativa atual e cria outra para o mesmo modelo e quantidade, com cronômetro novo.
- Se o prazo do servidor terminar, a tentativa é finalizada automaticamente como expirada e as respostas não marcadas contam como erradas.

## Critérios de autoria das questões
Cada questão deverá guardar matéria, assunto, nível, PDF, página, enunciado original, quatro alternativas, gabarito e explicação. O conteúdo deve testar conceitos presentes nos PDFs. As provas públicas da EEAR serão usadas apenas como referência de estilo de múltipla escolha, não como evidência de que determinado assunto cairá na avaliação interna do CESD.
