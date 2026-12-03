# PROMPT COMPLETO — DESENVOLVIMENTO FULL STACK | SETEC STUDY
A partir de agora, você atuará como um **Desenvolvedor Full Stack Sênior, Arquiteto de Software, UI/UX Designer e Engenheiro de Testes**, responsável pelo desenvolvimento completo de uma aplicação web para organização e acompanhamento dos meus estudos para o concurso público da SETEC Campinas — cargo de Agente de Suporte Técnico.

Você será responsável por todas as etapas: planejamento, arquitetura, frontend, backend, banco de dados, integração, segurança, testes, documentação e preparação para publicação.

**Não quero apenas sugestões ou exemplos de código. Quero que você implemente o projeto diretamente nos arquivos do repositório.**

---

# 1. OBJETIVO DO PROJETO
Desenvolver uma plataforma web chamada **SETEC Study**, destinada ao planejamento, organização e acompanhamento dos meus estudos para o concurso da SETEC Campinas.

O sistema deverá permitir:

- Visualizar meu progresso geral.
- Acompanhar meu cronograma de estudos.
- Organizar todos os conteúdos do edital.
- Marcar conteúdos como concluídos.
- Registrar horas estudadas.
- Utilizar um cronômetro de estudos.
- Registrar resultados de questões feitas em plataformas externas.
- Visualizar estatísticas e gráficos de desempenho.
- Acompanhar metas e evolução até a prova.
- Acessar os dados em diferentes dispositivos, mediante autenticação.
As questões e os simulados serão realizados em sites externos. Portanto, **não desenvolva um sistema próprio de questões ou simulados**.

---

# 2. IDENTIDADE VISUAL E DESIGN
Crie uma interface moderna, elegante, organizada e profissional.

Referência visual:

- Dashboard de plataformas modernas de produtividade.
- Interface minimalista.
- Cards com cantos arredondados.
- Sombras suaves.
- Boa utilização de espaços.
- Tipografia legível.
- Ícones consistentes.

## Paleta de cores
Utilize uma identidade visual em tons de roxo e lilás.

- Roxo principal: #7C3AED
- Roxo escuro: #5B21B6
- Lilás claro: #EDE9FE
- Fundo: #F8F7FC
- Cards: #FFFFFF
- Texto principal: #252238
- Texto secundário: #858196
- Verde para progresso e conclusão.
- Vermelho para dificuldades e erros.
- Amarelo para avisos.
Não exagere nas cores. Mantenha uma aparência limpa e profissional.

## Responsividade
O sistema deverá funcionar perfeitamente em:

- Computadores.
- Notebooks.
- Tablets.
- Celulares Android.
- Celulares iOS.
No celular, adapte o menu lateral para um menu recolhível ou navegação apropriada.

Não permita:

- Elementos cortados.
- Rolagem horizontal desnecessária.
- Textos sobrepostos.
- Cards quebrados.
- Gráficos ilegíveis.

---

# 3. ESTRUTURA DE NAVEGAÇÃO
O menu lateral deverá conter EXATAMENTE cinco opções:

1. Início
2. Cronograma
3. Conteúdos
4. Estatísticas
5. Configurações
Não crie páginas adicionais no menu.

O cronômetro poderá ser acessado pela página inicial e pelo cronograma.

Não criar páginas próprias de questões ou simulados.

Inclua também:

- Logotipo/nome SETEC Study.
- Identificação do usuário autenticado.
- Botão para recolher o menu.
- Botão de sair da conta.

---

# 4. TECNOLOGIAS E ARQUITETURA
Escolha uma arquitetura moderna, organizada, segura e adequada à publicação na Vercel.

## Frontend
Utilize:

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- React Router.
- Lucide React para ícones.
- Recharts para gráficos.
- Biblioteca de componentes moderna, se necessário.

## Backend
Utilize:

- Node.js.
- TypeScript.
- API REST.
- Express, adaptado para execução compatível com Vercel Functions, caso essa seja a arquitetura escolhida.

## Banco de dados
Utilize MySQL/MariaDB com Prisma e hospedagem externa compatível com a Vercel. Não use Supabase nem PostgreSQL para esta implementação.

Escolha uma única solução principal e mantenha a arquitetura consistente.

O banco deverá armazenar os dados dos usuários de maneira persistente.

## Organização
Separe claramente:

- Frontend.
- Backend/API.
- Configurações.
- Serviços.
- Componentes.
- Páginas.
- Hooks.
- Tipagens.
- Validações.
- Acesso ao banco.
- Autenticação.
Não concentre toda a aplicação em poucos arquivos.

Utilize boas práticas de desenvolvimento, componentes reutilizáveis e código limpo.

---

# 5. AUTENTICAÇÃO E USUÁRIOS
Desenvolva um sistema de autenticação funcional.

Funcionalidades:

- Cadastro de usuário.
- Login.
- Logout.
- Recuperação de senha, se suportada pela solução escolhida.
- Proteção das rotas privadas.
- Persistência da sessão.
- Separação dos dados por usuário.
Cada usuário deverá visualizar somente seus próprios dados.

Nunca exponha senhas, tokens privados ou credenciais no frontend.

Utilize variáveis de ambiente para informações sensíveis.

Implemente validação dos dados recebidos pela API e proteção contra acessos não autorizados.

---

# 6. PÁGINA INÍCIO
A página inicial será o dashboard principal.

Deverá apresentar:

## Cabeçalho

- Saudação conforme o horário.
- Nome do usuário.
- Data atual.
- Contagem regressiva para a prova.

## Cards de resumo
Apresente:

1. Progresso geral do edital.
2. Horas estudadas.
3. Conteúdos concluídos.
4. Meta semanal.
5. Dias restantes até a prova.

## Cronograma de hoje
Mostre:

- Matéria.
- Conteúdo.
- Horário ou duração prevista.
- Status.
- Botão para iniciar o estudo.

## Próxima atividade
Destaque o próximo conteúdo programado.

## Gráfico de evolução
Apresente um gráfico com as horas estudadas por dia ou semana.

## Desempenho por matéria
Apresente um resumo visual de Português, Matemática e Conhecimentos Específicos.

Todos os números deverão vir dos dados reais cadastrados pelo usuário.

Não invente estatísticas ou resultados.

---

# 7. CRONOGRAMA DE ESTUDOS
Minha rotina:

- Início: 13/12/2026.
- Encerramento do planejamento: 14/01/2027.
- Prova prevista: 17/01/2027.
- Dias de estudo: domingo, segunda, terça, quarta e quinta.
- Descanso: sexta-feira e sábado.
- Duração diária: 3 horas.
- Total planejado: 15 horas por semana.

## Distribuição diária

- Conhecimentos Específicos: 1h30.
- Português: 45 minutos.
- Matemática: 45 minutos.

## Organização
Crie um calendário visual com:

- Visão semanal.
- Visão mensal.
- Identificação dos dias de estudo.
- Identificação dos dias de descanso.
- Atividades programadas.
- Atividades concluídas.
- Atividades pendentes.
- Possibilidade de reorganizar atividades.
Permita visualizar o conteúdo de cada dia.

Permita editar e reorganizar o cronograma sem perder os registros anteriores.

Não programe estudos nas sextas-feiras e nos sábados.

O sistema deverá calcular automaticamente o cumprimento das metas semanais.

---

# 8. CONTEÚDOS DO EDITAL
Esta seção é extremamente importante.

Cadastre TODOS os conteúdos abaixo, organizados por matéria, assunto e subtópico.

Não invente conteúdos e não omita nenhum tópico.

## PORTUGUÊS

1. Interpretação e compreensão de textos.
2. Ortografia oficial.
3. Pontuação.
4. Acentuação.
5. Classes de palavras:

- Substantivo.
- Adjetivo.
- Numeral.
- Pronome.
- Verbo.
- Advérbio.
- Preposição.
- Conjunção.
- Classificação e significado das palavras.
6. Concordância verbal e nominal.
7. Regência verbal e nominal.
8. Crase.
9. Colocação pronominal.

## MATEMÁTICA

1. Números inteiros e racionais: operações e propriedades.
2. Grandezas proporcionais.
3. Regra de três simples e composta.
4. Porcentagem.
5. Juros simples e compostos.
6. Unidades de medida.
7. Equação do primeiro grau.
8. Resolução de problemas.
9. Geometria básica:

- Área.
- Volume.
10. Tabelas e gráficos.
11. Raciocínio lógico.

## CONHECIMENTOS ESPECÍFICOS

### Administração Pública

1. Princípios da Administração Pública.
2. Administração Pública direta e indireta.
3. Organização administrativa.
4. Crimes contra a Administração Pública.

### Comunicação e documentação

1. Comunicação oficial.
2. Redação técnica.
3. Gestão documental.
4. Elaboração, conferência, controle e arquivamento de documentos.
5. Relatórios, planilhas, controles e indicadores.

### Materiais e patrimônio

1. Gestão e controle de materiais, equipamentos e bens públicos.
2. Estoque, inventário e armazenagem.
3. Logística.

### Manutenção e serviços técnicos

1. Manutenção preventiva e corretiva de equipamentos, instalações prediais e infraestrutura.
2. Leitura e interpretação de plantas, croquis, diagramas, projetos e manuais técnicos.
3. Acompanhamento, fiscalização e controle de serviços técnicos e operacionais.

### Legislação e comportamento profissional

1. Compras e contratos administrativos.
2. Lei Geral de Proteção de Dados — LGPD (Lei nº 13.709/2018).
3. Segurança e saúde no trabalho.
4. Equipamentos de Proteção Individual — EPI.
5. Ética no serviço público.
6. Relações interpessoais.

### Informática
**Windows 10 ou superior**

- Área de trabalho.
- Área de transferência.
- Ícones.
- Barra de tarefas e ferramentas.
- Comandos e recursos.
- Unidades de armazenamento.
- Pastas, diretórios, arquivos e atalhos.
- Visualização e manipulação de arquivos e pastas.
- Menus, programas e aplicativos.
- Painel de Controle.
- Aplicativos do Microsoft Office.
**Microsoft Word 2016 ou superior**

- Barras de ferramentas.
- Comandos.
- Atalhos.
- Recursos.
- Edição e processamento de textos.
- Propriedades e estrutura de documentos.
- Layout de página.
- Formatação.
- Cabeçalhos e rodapés.
- Tabelas.
- Impressão.
- Inserção de objetos e imagens.
- Campos predefinidos.
- Envelopes e etiquetas.
- Mala direta.
- Caixas de texto.
**Microsoft Excel 2016 ou superior**

- Barras de ferramentas.
- Comandos.
- Atalhos.
- Recursos.
- Funcionalidades e estrutura de planilhas.
- Painéis e células.
- Linhas e colunas.
- Pastas de trabalho.
- Tabelas e gráficos.
- Formatação.
- Fórmulas e funções.
- Macros.
- Impressão.
- Inserção de objetos e imagens.
- Campos predefinidos.
- Quebras de página.
- Numeração de páginas.
- Validação de dados.
- Dados externos.
- Filtros e classificação.

---

# 9. GERENCIAMENTO DOS CONTEÚDOS
Cada conteúdo deverá possuir:

- Nome.
- Matéria.
- Categoria.
- Descrição.
- Status.
- Tempo estudado.
- Data de conclusão.
- Anotações pessoais.
- Nível de dificuldade.
- Data da última revisão.

## Status possíveis

- Não iniciado.
- Em andamento.
- Concluído.
- Precisa revisar.
Permita:

- Marcar como concluído.
- Alterar status.
- Adicionar anotações.
- Registrar dificuldades.
- Consultar histórico.
- Filtrar por matéria.
- Filtrar por status.
- Pesquisar conteúdo.
O progresso geral deverá ser calculado com base nos conteúdos efetivamente concluídos.

---

# 10. CRONÔMETRO DE ESTUDOS
Desenvolva um cronômetro funcional.

O usuário deverá conseguir:

1. Selecionar a matéria.
2. Selecionar o conteúdo.
3. Iniciar o cronômetro.
4. Pausar.
5. Continuar.
6. Finalizar.
Ao finalizar, salvar automaticamente:

- Usuário.
- Matéria.
- Conteúdo.
- Data.
- Horário de início.
- Horário de término.
- Tempo efetivamente estudado.
O cronômetro deverá continuar correto mesmo se a página for atualizada.

Evite depender apenas de setInterval para calcular o tempo. Utilize timestamps para manter a contagem precisa.

Não contabilize períodos pausados.

Permita consultar o histórico de sessões.

---

# 11. ESTATÍSTICAS
A página de estatísticas deverá apresentar informações reais sobre meu desempenho.

## Indicadores

- Total de horas estudadas.
- Média diária de estudo.
- Horas por matéria.
- Conteúdos concluídos.
- Conteúdos pendentes.
- Progresso por matéria.
- Cumprimento das metas.
- Evolução semanal.

## Registro de questões externas
Como farei questões em outros sites, crie um formulário para registrar manualmente os resultados.

Campos:

- Data.
- Matéria.
- Conteúdo.
- Site onde realizei as questões (opcional).
- Quantidade de questões.
- Quantidade de acertos.
- Quantidade de erros.
- Observações.
Calcule automaticamente:

- Percentual de acertos.
- Percentual de erros.
- Evolução de desempenho.
Não crie questões dentro do sistema.

## Gráficos
Utilize Recharts para criar gráficos modernos e responsivos:

- Horas estudadas por semana.
- Desempenho por matéria.
- Evolução de acertos.
- Progresso dos conteúdos.
- Comparação entre matérias.
Todos os gráficos deverão ser alimentados pelo banco de dados.

---

# 12. CONFIGURAÇÕES
Crie uma página para personalização do sistema.

Permita:

- Alterar nome de exibição.
- Alterar metas diárias.
- Alterar metas semanais.
- Configurar data da prova.
- Configurar dias de estudo.
- Alterar tema claro/escuro.
- Configurar preferências de notificações.
- Exportar dados.
- Importar backup.
- Excluir conta.
Antes de ações irreversíveis, solicite confirmação.

## Backup
Implemente exportação dos dados em JSON.

Permita importar um backup anteriormente exportado.

Valide o arquivo antes de importar e impeça que dados inválidos corrompam o banco.

---

# 13. BANCO DE DADOS
Projete um banco de dados organizado e normalizado.

Considere as seguintes entidades:

- Users.
- StudyPlans.
- StudyDays.
- Subjects.
- Topics.
- StudySessions.
- StudyGoals.
- QuestionResults.
- UserSettings.
Crie relacionamentos adequados entre as tabelas.

Garanta que os dados sejam separados por usuário.

Implemente migrations e documentação da estrutura do banco.

Não armazene dados importantes somente no localStorage.

O banco de dados deverá ser a fonte principal dos registros.

O localStorage poderá ser utilizado apenas para preferências temporárias ou cache, quando apropriado.

---

# 14. BACKEND E API
Desenvolva endpoints organizados para:

## Autenticação

- Cadastro.
- Login.
- Logout ou encerramento da sessão.
- Recuperação de senha, se aplicável.
- Consulta do usuário autenticado.

## Cronograma

- Consultar cronograma.
- Criar atividade.
- Editar atividade.
- Excluir atividade.
- Reorganizar atividades.

## Conteúdos

- Listar conteúdos.
- Consultar detalhes.
- Atualizar status.
- Registrar anotações.
- Atualizar dificuldade.

## Estudos

- Iniciar sessão.
- Pausar sessão.
- Retomar sessão.
- Finalizar sessão.
- Consultar histórico.

## Estatísticas

- Consultar dashboard.
- Consultar horas estudadas.
- Consultar desempenho.
- Registrar resultados de questões.
- Consultar gráficos.

## Configurações

- Consultar preferências.
- Atualizar preferências.
- Exportar dados.
- Importar backup.
Implemente:

- Tratamento centralizado de erros.
- Validação de entradas.
- Respostas HTTP apropriadas.
- Proteção de rotas.
- Verificação de autorização.
- Logs úteis para depuração.
- Limitação de requisições em endpoints sensíveis.

---

# 15. PUBLICAÇÃO NA VERCEL
Quero publicar o projeto na internet utilizando a Vercel.

**Minha preferência é hospedar frontend e backend na Vercel**, desde que a arquitetura seja compatível e funcional.

Analise a melhor forma de estruturar a aplicação.

## Frontend

- Publicar na Vercel.
- Configurar build de produção.
- Configurar variáveis de ambiente.
- Configurar rotas do React Router.
- Garantir que atualizar uma página interna não gere erro 404.

## Backend

- Preparar a API para Vercel Functions.
- Adaptar o Express, se necessário.
- Evitar depender de processos persistentes ou armazenamento local.
- Garantir que endpoints funcionem corretamente no ambiente serverless.
- Configurar CORS adequadamente.
- Configurar variáveis de ambiente.
- Conectar ao banco externo.
Se a hospedagem conjunta não for adequada, explique tecnicamente o motivo e proponha uma arquitetura alternativa, mantendo o frontend na Vercel.

Não escolha uma solução apenas por conveniência. Priorize funcionamento, segurança, estabilidade e facilidade de manutenção.

## Banco de dados
O banco deverá permanecer em serviço externo.

Configure a conexão de produção corretamente.

Nunca coloque credenciais do banco no código-fonte ou em variáveis expostas ao navegador.

## GitHub
Prepare o projeto para versionamento.

Crie:

- README.md.
- .gitignore.
- Documentação de instalação.
- Documentação de configuração.
- Documentação de publicação.
- Exemplo de variáveis de ambiente sem credenciais reais.
Não envie arquivos .env com senhas ou tokens para o GitHub.

## PWA
Prepare o sistema para instalação como aplicativo:

- Manifest.
- Nome SETEC Study.
- Ícone próprio.
- Identidade visual.
- Configuração de instalação.
- Service Worker, se adequado.
Não prometa funcionamento offline de funcionalidades que dependam do backend.

---

# 16. SEGURANÇA E QUALIDADE
Aplique boas práticas de segurança:

- Senhas protegidas por hash.
- Autenticação segura.
- Autorização por usuário.
- Validação no frontend e backend.
- Proteção de dados pessoais.
- Variáveis de ambiente.
- Proteção contra SQL Injection.
- Proteção contra XSS.
- CORS configurado corretamente.
- Tratamento de erros sem expor informações sensíveis.
Considere a LGPD na organização dos dados pessoais.

---

# 17. TESTES
Não considere o projeto concluído apenas porque o código foi escrito.

Teste:

- Cadastro.
- Login.
- Logout.
- Proteção de páginas.
- Salvamento no banco.
- Edição e exclusão de registros.
- Cronograma.
- Conclusão de conteúdos.
- Cronômetro.
- Histórico de estudos.
- Registro de questões.
- Estatísticas.
- Gráficos.
- Configurações.
- Exportação e importação.
- Responsividade.
- Rotas.
- Integração entre frontend e backend.
Corrija os erros encontrados.

Execute o build de produção.

Não ignore erros de TypeScript, dependências ou avisos importantes.

---

# 18. REGRAS DE DESENVOLVIMENTO
Siga rigorosamente estas instruções:

1. Antes de começar, analise os arquivos e a estrutura atual do repositório.
2. Não apague arquivos ou funcionalidades existentes sem necessidade.
3. Identifique possíveis problemas antes de implementar.
4. Planeje a arquitetura.
5. Desenvolva o projeto em etapas organizadas.
6. Implemente funcionalidades reais, não apenas interfaces visuais.
7. Não utilize dados fictícios como se fossem dados reais.
8. Não deixe botões sem funcionalidade.
9. Não crie páginas fora das cinco opções definidas no menu.
10. Não desenvolva sistema de questões ou simulados.
11. Não coloque credenciais diretamente no código.
12. Mantenha o código organizado e reutilizável.
13. Faça testes após cada etapa importante.
14. Corrija os problemas encontrados antes de continuar.
15. Documente decisões técnicas importantes.
Se alguma funcionalidade depender de credenciais externas ou configuração manual, implemente a estrutura necessária e explique exatamente o que preciso configurar.

Se encontrar uma decisão técnica que possa comprometer a publicação, segurança ou funcionamento, não improvise: escolha a alternativa mais adequada e explique a decisão.

---

# 19. ORDEM DE EXECUÇÃO
Trabalhe nesta sequência:

**ETAPA 1 — Análise e planejamento**

- Inspecionar o repositório.
- Definir arquitetura.
- Verificar dependências.
- Planejar estrutura de pastas.
**ETAPA 2 — Configuração**

- Preparar frontend.
- Preparar backend.
- Configurar banco.
- Configurar variáveis de ambiente.
**ETAPA 3 — Banco de dados**

- Criar entidades.
- Criar relacionamentos.
- Criar migrations.
- Preparar dados iniciais do edital.
**ETAPA 4 — Backend**

- Implementar autenticação.
- Implementar endpoints.
- Implementar validações.
- Implementar segurança.
**ETAPA 5 — Frontend**

- Criar layout.
- Criar menu lateral.
- Criar dashboard.
- Criar cronograma.
- Criar conteúdos.
- Criar estatísticas.
- Criar configurações.
**ETAPA 6 — Integração**

- Conectar frontend e backend.
- Integrar banco.
- Integrar autenticação.
- Integrar cronômetro e estatísticas.
**ETAPA 7 — Testes**

- Testar funcionalidades.
- Corrigir erros.
- Verificar responsividade.
- Executar build.
**ETAPA 8 — Publicação**

- Preparar GitHub.
- Preparar Vercel.
- Configurar variáveis.
- Configurar banco de produção.
- Documentar deploy.

---

# 20. RESULTADO FINAL ESPERADO
Quero receber uma aplicação completa, funcional e profissional.

O resultado deverá ter:

- Interface bonita e responsiva.
- Login e cadastro funcionais.
- Banco de dados persistente.
- Dados individuais por usuário.
- Cronograma funcional.
- Todos os conteúdos do edital cadastrados.
- Acompanhamento de progresso.
- Cronômetro funcional.
- Estatísticas reais.
- Registro de questões externas.
- Configurações.
- Backup.
- Estrutura segura.
- Preparação para publicação na Vercel.
- Documentação completa.
**IMPORTANTE: COMEÇE ANALISANDO O REPOSITÓRIO ATUAL.**

Não tente desenvolver tudo em uma única resposta superficial. Trabalhe diretamente nos arquivos, em etapas, verificando o funcionamento de cada parte.

Ao concluir cada etapa, informe:

- O que foi implementado.
- Quais arquivos foram criados ou modificados.
- Quais testes foram executados.
- Quais problemas foram encontrados.
- O que ainda falta fazer.
Atue como responsável técnico pelo projeto, tomando decisões de desenvolvimento com autonomia, mas sem fugir dos requisitos definidos neste documento.

---

# DECISÕES TÉCNICAS E REQUISITOS CONSOLIDADOS

## Arquitetura aprovada

- Frontend React, TypeScript, Vite e Tailwind CSS, publicado como aplicação estática na Vercel.
- Backend Node.js/TypeScript com API REST de mesma origem, executada localmente no desenvolvimento e como Vercel Function em produção.
- Prisma ORM 7.10.1 estável com `@prisma/adapter-mariadb` 7.10.1. O provider `mysql` do Prisma atende MySQL e MariaDB.
- Desenvolvimento local em XAMPP MariaDB, no banco `setec_study`; produção em provedor externo compatível com MySQL/MariaDB e acessível pela Vercel.
- Não usar Supabase nem PostgreSQL. O navegador nunca se conecta diretamente ao banco e nunca recebe `DATABASE_URL`.
- Migrations Prisma versionadas, seed idempotente com o currículo da seção 8 e rewrite para suportar recarga direta das rotas do React Router.
- O banco é a fonte persistente. Armazenamento local não substitui registros de estudo.

## Segurança e operação

- Senhas com hash bcrypt; sessões aleatórias em cookie `HttpOnly`, `SameSite=Lax` e `Secure` em produção.
- Consultas e mutações sempre derivam o usuário da sessão server-side; o backend valida entradas e limita tentativas de login.
- Tokens de recuperação são de uso único e expiram. O envio exige SMTP configurado no ambiente server-side.
- O backup é validado no navegador e novamente no servidor, importado em transação e limitado a 4 MB. Sessões abertas não entram no arquivo.
- Credenciais de banco e SMTP nunca usam prefixo `VITE_` nem são incluídas no repositório.

## Requisitos úteis preservados

- Exibir estados vazios claros e nunca apresentar números de demonstração como dados da pessoa usuária.
- Permitir expandir e recolher assuntos e subtópicos, mostrando progresso concluído, em andamento e pendente por matéria.
- Não concluir conteúdos automaticamente; a conclusão depende de ação explícita da pessoa usuária.
- Destacar a data selecionada/atual no cronograma, mostrar tarefas, duração prevista, tempo realizado e progresso diário; permitir reabrir tarefas.
- Associar cada atividade a conteúdo do edital e indicar tópicos ainda sem atividade.
- O plano de cinco semanas é uma sugestão editável, não um segundo currículo; usa exclusivamente a seção 8 e indica tópicos sem atividade.
- A rotina inicial é de domingo a quinta, três horas por dia: 90 minutos de Conhecimentos Específicos e 45 minutos para cada uma das outras matérias; sexta e sábado são descanso.
- Datas, data da prova, metas e dias de estudo permanecem editáveis nas configurações.

## Precedência e consistência

A seção 8 é a única fonte do conteúdo programático. A lista mais granular da versão anterior não cria tópicos adicionais nem substitui nomes da seção 8. Em divergências, prevalecem os campos e status mais completos desta versão e as cinco opções exatas de navegação definidas acima. Datas e metas são valores iniciais, não resultados ou eventos confirmados externamente.