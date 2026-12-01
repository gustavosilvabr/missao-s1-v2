# Estado atual da entrega

## Entregue e verificado

- Aplicação React + TypeScript + Vite, com layout responsivo, telas de autenticação, painel, simulados, resultado comentado e rankings.
- Código-fonte e documentação publicados no repositório GitHub: https://github.com/gustavosilvabr/missao-s1-v2
- Projeto Supabase de produção ativo e conectado à aplicação pela URL e pela chave pública publishable.
- Banco com RLS, tabela privada de gabaritos, RPCs autenticadas para iniciar, salvar, finalizar, revisar e ranquear provas.
- Quatro matérias cadastradas.
- Oito provas publicadas, totalizando 80 vínculos de questões: Modelo 1 (10 por matéria) e revisão pós-estudo (10 por PDF).
- Projeto publicado na Vercel: https://simulado-cesd-2026.vercel.app
- Build de produção validado: TypeScript e Vite concluídos; o domínio respondeu HTTP 200.
- Proteção SSO da equipe desativada para permitir acesso público ao domínio de produção.

## Limitações atuais do banco de questões

- Cada prova publicada contém 10 questões. Os tamanhos 15, 20, 30 e 40 ficam indisponíveis até que haja questões revisadas suficientes em cada versão.
- Modelos gerais 2 e 3 permanecem como rascunhos.
- No Campo Técnico AAP, o Modelo 1 geral reutiliza o conjunto de 10 questões da revisão pós-estudo. Substituir por questões distintas antes de tratar os dois simulados como avaliações independentes.
- As questões são originais e referenciadas às páginas das apostilas, mas precisam ser revisadas pelo responsável pelo curso antes de uso como avaliação oficial.

## Próximos ajustes operacionais

- A integração GitHub da conta Vercel ainda não está conectada em Login Connections. O deploy atual foi publicado diretamente e está acessível; para que novos pushes em `main` gerem deploy automático, conectar GitHub à conta Vercel e vincular o repositório ao projeto.
- Conferir no Supabase Authentication → URL Configuration se o Site URL e a lista de Redirect URLs incluem `https://simulado-cesd-2026.vercel.app`, para que fluxos de confirmação de e-mail e recuperação de senha retornem ao domínio correto.
- Ampliar e revisar os bancos de questões para liberar os modelos 2 e 3 e os simulados de 15 e 20 questões.
