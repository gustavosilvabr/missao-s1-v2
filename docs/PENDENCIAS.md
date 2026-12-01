# Estado atual da entrega

## Entregue e verificado

- Aplicação React + TypeScript + Vite com painel de estudos, simulados, resultados comentados, rankings e presença.
- Código-fonte e documentação publicados em https://github.com/gustavosilvabr/missao-s1-v2.
- Supabase de produção conectado e com RLS, gabaritos privados e RPCs autenticadas.
- Quatro matérias cadastradas.
- Modelos gerais 01, 02 e 03 publicados para as quatro matérias: 12 avaliações gerais, 40 questões cada.
- Quatro simulados pós-estudo publicados, um para cada PDF, com 10 questões cada.
- Total atual: 16 avaliações ativas e 520 vínculos de questão/prova.
- 160 novas questões autorais incluídas, com quatro alternativas, gabarito privado, explicação e página de referência.
- Os tamanhos 10, 15, 20, 30 e 40 foram testados no fluxo de início/finalização/revisão; os 12 modelos gerais iniciaram com 40 questões em teste transacional.
- Projeto de produção na Vercel: https://simulado-cesd-2026.vercel.app.

## Organização dos modelos

- Modelo 01: nova versão 2; combina as 10 questões históricas com 30 questões novas.
- Modelo 02: 40 questões novas.
- Modelo 03: 10 questões históricas e 30 questões novas em combinação diferente.
- Pós-estudo (modelo interno 90): permanece com 10 questões por apostila.

A versão anterior do Modelo 01 (v1) foi mantida publicada para preservar o histórico de tentativas. A interface escolhe a versão mais recente.

## Observações sobre o conteúdo

- As questões são autorais e foram baseadas nas apostilas CESD 2024 e Campo Técnico AAP de 30/09/2026, com referências de página.
- Não foi localizado um caderno oficial de prova CFC de outubro de 2026 para comparar questão por questão. O PPC/instrução de curso e a apostila AAP são referências de conteúdo, não um gabarito oficial da prova.
- Recomenda-se revisão pelo instrutor responsável antes de uso como avaliação oficial.

## Operação

- A Vercel foi publicada por deploy direto. A integração GitHub da conta Vercel ainda não está conectada em Login Connections; novos commits podem exigir novo deploy manual.
- Conferir no Supabase Authentication → URL Configuration se Site URL e Redirect URLs incluem https://simulado-cesd-2026.vercel.app.
