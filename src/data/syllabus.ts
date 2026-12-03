export type SubjectName = "Português" | "Matemática" | "Conhecimentos Específicos";

export type Topic = {
  key: string;
  subject: SubjectName;
  category: string;
  name: string;
  description: string;
};

const rows: Array<[SubjectName, string, string[]]> = [
  ["Português", "Interpretação, ortografia e pontuação", [
    "Interpretação e compreensão de textos",
    "Ortografia oficial",
    "Pontuação",
    "Acentuação",
  ]],
  ["Português", "Classes de palavras", [
    "Substantivo",
    "Adjetivo",
    "Numeral",
    "Pronome",
    "Verbo",
    "Advérbio",
    "Preposição",
    "Conjunção",
    "Classificação e significado das palavras",
  ]],
  ["Português", "Concordância, regência e colocação", [
    "Concordância verbal",
    "Concordância nominal",
    "Regência verbal",
    "Regência nominal",
    "Crase",
    "Colocação pronominal",
  ]],
  ["Matemática", "Matemática", [
    "Números inteiros e racionais: operações e propriedades",
    "Grandezas proporcionais",
    "Regra de três simples e composta",
    "Porcentagem",
    "Juros simples e compostos",
    "Unidades de medida",
    "Equação do primeiro grau",
    "Resolução de problemas",
    "Área",
    "Volume",
    "Tabelas",
    "Gráficos",
    "Raciocínio lógico",
  ]],
  ["Conhecimentos Específicos", "Administração Pública", [
    "Princípios da Administração Pública",
    "Administração Pública direta e indireta",
    "Organização administrativa",
    "Crimes contra a Administração Pública",
  ]],
  ["Conhecimentos Específicos", "Comunicação e documentação", [
    "Comunicação oficial",
    "Redação técnica",
    "Gestão documental",
    "Elaboração, conferência, controle e arquivamento de documentos",
    "Relatórios, planilhas, controles e indicadores",
  ]],
  ["Conhecimentos Específicos", "Materiais e patrimônio", [
    "Gestão e controle de materiais, equipamentos e bens públicos",
    "Estoque, inventário e armazenagem",
    "Logística",
  ]],
  ["Conhecimentos Específicos", "Manutenção e serviços técnicos", [
    "Manutenção preventiva e corretiva de equipamentos, instalações prediais e infraestrutura",
    "Leitura e interpretação de plantas, croquis, diagramas, projetos e manuais técnicos",
    "Acompanhamento, fiscalização e controle de serviços técnicos e operacionais",
  ]],
  ["Conhecimentos Específicos", "Legislação e comportamento profissional", [
    "Compras e contratos administrativos",
    "Lei Geral de Proteção de Dados — LGPD (Lei nº 13.709/2018)",
    "Segurança e saúde no trabalho",
    "Equipamentos de Proteção Individual — EPI",
    "Ética no serviço público",
    "Relações interpessoais",
  ]],
  ["Conhecimentos Específicos", "Informática · Windows 10 ou superior", [
    "Área de trabalho",
    "Área de transferência",
    "Ícones",
    "Barra de tarefas e ferramentas",
    "Comandos e recursos",
    "Unidades de armazenamento",
    "Pastas, diretórios, arquivos e atalhos",
    "Visualização e manipulação de arquivos e pastas",
    "Menus, programas e aplicativos",
    "Painel de Controle",
    "Aplicativos do Microsoft Office",
  ]],
  ["Conhecimentos Específicos", "Informática · Microsoft Word 2016 ou superior", [
    "Barras de ferramentas",
    "Comandos",
    "Atalhos",
    "Recursos",
    "Edição e processamento de textos",
    "Propriedades e estrutura de documentos",
    "Layout de página",
    "Formatação",
    "Cabeçalhos e rodapés",
    "Tabelas",
    "Impressão",
    "Inserção de objetos e imagens",
    "Campos predefinidos",
    "Envelopes e etiquetas",
    "Mala direta",
    "Caixas de texto",
  ]],
  ["Conhecimentos Específicos", "Informática · Microsoft Excel 2016 ou superior", [
    "Barras de ferramentas",
    "Comandos",
    "Atalhos",
    "Recursos",
    "Funcionalidades e estrutura de planilhas",
    "Painéis e células",
    "Linhas e colunas",
    "Pastas de trabalho",
    "Tabelas e gráficos",
    "Formatação",
    "Fórmulas e funções",
    "Macros",
    "Impressão",
    "Inserção de objetos e imagens",
    "Campos predefinidos",
    "Quebras de página",
    "Numeração de páginas",
    "Validação de dados",
    "Dados externos",
    "Filtros e classificação",
  ]],
];

export const topics: Topic[] = rows.flatMap(([subject, category, names]) =>
  names.map((name, index) => ({
    key: `${subject}-${category}-${index}-${name}`
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, ""),
    subject,
    category,
    name,
    description: `Conteudo programatico do edital: ${name}.`,
  })),
);

export const subjects: SubjectName[] = [
  "Português",
  "Matemática",
  "Conhecimentos Específicos",
];
