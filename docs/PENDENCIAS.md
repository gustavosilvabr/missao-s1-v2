# Estado da entrega inicial

## Incluído
- Base React + TypeScript + Vite e tema responsivo escuro/cinematográfico.
- Telas de autenticação, painel, seleção de matéria/modelo/tamanho, execução do simulado, resultado comentado e rankings.
- Presença compartilhada por Supabase Realtime Presence.
- Persistência de sessão com Supabase Auth/localStorage.
- Migração SQL com RLS, gabarito em schema privado, RPCs de iniciar/salvar/finalizar/revisar/ranquear e imutabilidade de modelos publicados.
- 40 questões piloto originais (10 para cada uma das quatro matérias enviadas).
- Modelos 2 e 3 criados como rascunhos.

## Ainda depende de acesso ao ambiente do usuário
- Aplicar as migrações no projeto Supabase efetivamente escolhido.
- Preencher as variáveis reais de ambiente do Supabase.
- Conectar o repositório GitHub original, integrar esta base à estrutura que já existe e publicar o commit.
- Configurar o projeto Vercel e realizar o primeiro deploy.
- Completar Modelos 1 com 40 questões por matéria e produzir Modelos 2 e 3; revisar o banco piloto com responsável pelo curso antes de liberar aos alunos.

## Verificação técnica realizada nesta entrega
- JSON do banco de questões validado: 40 questões, quatro alternativas cada e gabarito A–D.
- Arquivos TypeScript/TSX verificados quanto à sintaxe.
- Não foi possível confirmar o build final do Vite porque a instalação das dependências não foi concluída neste ambiente.
