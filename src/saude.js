// Regras de acompanhamento por faixa etária e condição.
// ATENÇÃO: são SUGESTÕES de referência para organizar o trabalho do ACS.
// Ajuste conforme os protocolos da sua UBS / município / Ministério da Saúde.

export function calcularIdade(nascimento, ref = new Date()) {
  if (!nascimento) return null
  const n = new Date(nascimento + 'T12:00:00')
  let anos = ref.getFullYear() - n.getFullYear()
  let meses = ref.getMonth() - n.getMonth()
  if (ref.getDate() < n.getDate()) meses--
  if (meses < 0) { anos--; meses += 12 }
  const dias = Math.floor((ref - n) / 86400000)
  return { anos, meses: anos * 12 + meses, dias }
}

export function textoIdade(nascimento) {
  const i = calcularIdade(nascimento)
  if (!i) return 'idade não informada'
  if (i.dias < 31) return `${i.dias} dia${i.dias === 1 ? '' : 's'}`
  if (i.anos < 2) return `${i.meses} ${i.meses === 1 ? 'mês' : 'meses'}`
  return `${i.anos} anos`
}

export const FAIXAS = [
  {
    id: 'rn', nome: 'Recém-nascido', cor: '#db2777', maxDias: 28, periodicidadeDias: 7,
    recomendacoes: [
      'Visita na 1ª semana de vida (idealmente até o 5º dia)',
      'Teste do pezinho, orelhinha, olhinho e coraçãozinho',
      'Aleitamento materno exclusivo e pega correta',
      'Vacinas BCG e Hepatite B',
      'Consulta de puerpério da mãe',
      'Sinais de alerta: icterícia, febre, dificuldade de mamar',
    ],
  },
  {
    id: 'lactente', nome: 'Criança até 2 anos', cor: '#ea580c', maxMeses: 24, periodicidadeDias: 30,
    recomendacoes: [
      'Caderneta da criança: peso, altura e vacinas em dia',
      'Puericultura conforme calendário da UBS',
      'Aleitamento materno exclusivo até 6 meses',
      'Introdução alimentar a partir dos 6 meses',
      'Marcos do desenvolvimento',
      'Prevenção de acidentes domésticos',
    ],
  },
  {
    id: 'crianca', nome: 'Criança (2 a 9 anos)', cor: '#d97706', maxAnos: 10, periodicidadeDias: 30,
    recomendacoes: [
      'Vacinas de reforço (4 anos) em dia',
      'Acompanhamento de peso e altura',
      'Saúde bucal',
      'Frequência escolar e Programa Saúde na Escola',
    ],
  },
  {
    id: 'adolescente', nome: 'Adolescente (10 a 19 anos)', cor: '#7c3aed', maxAnos: 20, periodicidadeDias: 30,
    recomendacoes: [
      'Vacinas: HPV, meningocócica ACWY, dT',
      'Saúde sexual e reprodutiva',
      'Saúde mental, uso de álcool e drogas',
      'Gravidez na adolescência: orientar e acompanhar',
    ],
  },
  {
    id: 'adulto', nome: 'Adulto (20 a 59 anos)', cor: '#2563eb', maxAnos: 60, periodicidadeDias: 30,
    recomendacoes: [
      'Aferição de pressão arterial periódica',
      'Rastreios conforme sexo/idade (colo do útero, mama)',
      'Vacinas do adulto (dT, hepatite B, influenza se grupo de risco)',
      'Hábitos: tabagismo, alimentação, atividade física',
    ],
  },
  {
    id: 'idoso', nome: 'Pessoa idosa (60+)', cor: '#0f766e', maxAnos: Infinity, periodicidadeDias: 30,
    recomendacoes: [
      'Caderneta da Pessoa Idosa',
      'Vacina influenza anual e demais vacinas do idoso',
      'Risco de quedas no domicílio',
      'Uso correto dos medicamentos (polifarmácia)',
      'Rede de apoio, isolamento e sinais de violência',
      'Funcionalidade: consegue fazer as atividades sozinho?',
    ],
  },
]

export function faixaEtaria(nascimento) {
  const i = calcularIdade(nascimento)
  if (!i) return null
  return FAIXAS.find((f) =>
    (f.maxDias !== undefined && i.dias <= f.maxDias) ||
    (f.maxMeses !== undefined && i.meses < f.maxMeses) ||
    (f.maxAnos !== undefined && i.anos < f.maxAnos),
  )
}

// Condições que geram acompanhamento crônico/periódico.
export const CONDICOES = [
  { id: 'has', nome: 'Hipertensão', periodicidadeDias: 30 },
  { id: 'dm', nome: 'Diabetes', periodicidadeDias: 30 },
  { id: 'gestante', nome: 'Gestante', periodicidadeDias: 30 },
  { id: 'puerpera', nome: 'Puérpera', periodicidadeDias: 7 },
  { id: 'acamado', nome: 'Acamado / domiciliado', periodicidadeDias: 15 },
  { id: 'mental', nome: 'Saúde mental', periodicidadeDias: 30 },
  { id: 'tb', nome: 'Tuberculose', periodicidadeDias: 7 },
  { id: 'hans', nome: 'Hanseníase', periodicidadeDias: 30 },
  { id: 'deficiencia', nome: 'Pessoa com deficiência', periodicidadeDias: 30 },
  { id: 'alcool', nome: 'Álcool e outras drogas', periodicidadeDias: 30 },
  { id: 'outra', nome: 'Outra condição crônica', periodicidadeDias: 30 },
]

export const nomeCondicao = (id) => CONDICOES.find((c) => c.id === id)?.nome || id

// Situações comuns que costumam ser acompanhadas até a resolução.
export const AGUDOS_SUGESTOES = [
  'Vacina atrasada',
  'Consulta / exame pendente',
  'Ferida / curativo',
  'Pós-alta hospitalar',
  'Febre / suspeita de dengue',
  'Faltou à consulta',
  'Medicação em falta',
  'Pressão alterada na visita',
]
