import { db, diasAte, enderecoCurto, formatarData } from './db'
import { CONDICOES, FAIXAS, calcularIdade } from './saude'

export const NOMES_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function nomeMes(mes) {
  const [a, m] = mes.split('-').map(Number)
  const n = NOMES_MESES[m - 1]
  return `${n[0].toUpperCase()}${n.slice(1)} de ${a}`
}

export function mudarMes(mes, delta) {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(a, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const noMes = (iso, mes) => !!iso && iso.slice(0, 7) === mes
const ultimoDia = (mes) => { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0) }

/** Monta todos os números do relatório de um mês (formato 'AAAA-MM'). */
export async function gerarRelatorio(mes) {
  const [doms, pessoas, acs, todasVisitas] = await Promise.all([
    db.domicilios.toArray(), db.pessoas.toArray(), db.acompanhamentos.toArray(), db.visitas.toArray(),
  ])
  const pMap = new Map(pessoas.map((p) => [p.id, p]))
  const dMap = new Map(doms.map((d) => [d.id, d]))
  const aMap = new Map(acs.map((a) => [a.id, a]))
  const fimMes = ultimoDia(mes)

  const visitas = todasVisitas
    .filter((v) => noMes(v.data, mes))
    .map((v) => {
      const p = pMap.get(v.pessoaId)
      const a = v.acompanhamentoId ? aMap.get(v.acompanhamentoId) : null
      return { v, p, a, dom: dMap.get(v.domicilioId ?? p?.domicilioId) }
    })
    .sort((x, y) => x.v.data.localeCompare(y.v.data) || (x.v.id - y.v.id))

  const domsVisitados = new Set(visitas.map((x) => x.dom?.id).filter(Boolean))
  const pessoasVisitadas = new Set(visitas.map((x) => x.p?.id).filter(Boolean))
  const diasTrabalhados = new Set(visitas.map((x) => x.v.data)).size

  // por motivo
  const motivos = new Map()
  for (const { a } of visitas) {
    const chave = !a ? 'Rotina' : a.tipo === 'cronico' ? a.titulo : `${a.titulo} (até resolver)`
    motivos.set(chave, (motivos.get(chave) || 0) + 1)
  }

  // por faixa etária (idade na data da visita)
  const faixas = new Map(FAIXAS.map((f) => [f.id, { faixa: f, visitas: 0, pessoas: new Set() }]))
  for (const { v, p } of visitas) {
    if (!p?.nascimento) continue
    const f = faixaNaData(p.nascimento, v.data)
    if (!f) continue
    const item = faixas.get(f.id)
    item.visitas++
    item.pessoas.add(p.id)
  }

  // cobertura das condições permanentes: quem tem a condição x quem foi visitado
  const cobertura = CONDICOES.map((c) => {
    const com = pessoas.filter((p) => (p.condicoes || []).includes(c.id))
    const visitadas = com.filter((p) => pessoasVisitadas.has(p.id))
    return { condicao: c, total: com.length, visitadas: visitadas.length, faltam: com.filter((p) => !pessoasVisitadas.has(p.id)) }
  }).filter((x) => x.total > 0)

  // casos "até resolver"
  const agudos = acs.filter((a) => a.tipo === 'agudo')
  const abertosNoMes = agudos.filter((a) => noMes(a.abertoEm, mes))
  const resolvidosNoMes = agudos.filter((a) => a.status === 'resolvido' && noMes(a.resolvidoEm, mes))
  const tempos = resolvidosNoMes
    .filter((a) => a.abertoEm)
    .map((a) => Math.max(0, Math.round((new Date(a.resolvidoEm) - new Date(a.abertoEm)) / 86400000)))
  const tempoMedio = tempos.length ? Math.round(tempos.reduce((s, t) => s + t, 0) / tempos.length) : null

  // pendências hoje (situação atual, não histórica)
  const atrasadosAgora = acs.filter((a) => a.status === 'aberto' && diasAte(a.proximaVisita) !== null && diasAte(a.proximaVisita) < 0).length

  const naoVisitados = doms
    .filter((d) => !domsVisitados.has(d.id))
    .sort((a, b) => enderecoCurto(a).localeCompare(enderecoCurto(b)))

  // pessoas cadastradas até o fim do mês, por faixa (retrato do território)
  const territorio = FAIXAS.map((f) => ({
    faixa: f,
    total: pessoas.filter((p) => p.nascimento && faixaNaData(p.nascimento, isoData(fimMes))?.id === f.id).length,
  }))

  return {
    mes, visitas, diasTrabalhados,
    totalDomicilios: doms.length, domsVisitados: domsVisitados.size, naoVisitados,
    totalPessoas: pessoas.length, pessoasVisitadas: pessoasVisitadas.size,
    motivos: [...motivos.entries()].sort((a, b) => b[1] - a[1]),
    faixas: [...faixas.values()].map((x) => ({ ...x, pessoas: x.pessoas.size })),
    territorio, cobertura,
    agudos: { abertos: abertosNoMes.length, resolvidos: resolvidosNoMes.length, tempoMedio },
    permanentesAtivos: acs.filter((a) => a.tipo === 'cronico' && a.status === 'aberto').length,
    atrasadosAgora,
  }
}

const isoData = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function faixaNaData(nascimento, dataISO) {
  const ref = new Date(dataISO + 'T12:00:00')
  const i = calcularIdade(nascimento, ref)
  if (!i || i.dias < 0) return null
  return FAIXAS.find((f) =>
    (f.maxDias !== undefined && i.dias <= f.maxDias) ||
    (f.maxMeses !== undefined && i.meses < f.maxMeses) ||
    (f.maxAnos !== undefined && i.anos < f.maxAnos))
}

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

/** Texto curto para mandar por WhatsApp / colar em outro lugar. */
export function textoResumo(r) {
  const l = []
  l.push(`*Relatório de visitas — ${nomeMes(r.mes)}*`)
  l.push('')
  l.push(`Visitas realizadas: ${r.visitas.length}`)
  l.push(`Dias com visita: ${r.diasTrabalhados}`)
  l.push(`Domicílios visitados: ${r.domsVisitados} de ${r.totalDomicilios} (${pct(r.domsVisitados, r.totalDomicilios)}%)`)
  l.push(`Pessoas visitadas: ${r.pessoasVisitadas} de ${r.totalPessoas}`)
  if (r.motivos.length) {
    l.push('')
    l.push('*Por motivo*')
    r.motivos.forEach(([m, n]) => l.push(`• ${m}: ${n}`))
  }
  const fx = r.faixas.filter((f) => f.visitas)
  if (fx.length) {
    l.push('')
    l.push('*Por faixa etária*')
    fx.forEach((f) => l.push(`• ${f.faixa.nome}: ${f.visitas} visita(s), ${f.pessoas} pessoa(s)`))
  }
  if (r.cobertura.length) {
    l.push('')
    l.push('*Acompanhamento permanente (visitados no mês)*')
    r.cobertura.forEach((c) => l.push(`• ${c.condicao.nome}: ${c.visitadas} de ${c.total}`))
  }
  l.push('')
  l.push('*Casos até resolver*')
  l.push(`• Abertos no mês: ${r.agudos.abertos}`)
  l.push(`• Resolvidos no mês: ${r.agudos.resolvidos}${r.agudos.tempoMedio !== null ? ` (média de ${r.agudos.tempoMedio} dias)` : ''}`)
  return l.join('\n')
}

/** Planilha (CSV com ; para abrir direto no Excel/Planilhas em português). */
export function csvVisitas(r) {
  const esc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`
  const linhas = [['Data', 'Endereço', 'Microárea', 'Pessoa', 'Idade', 'Faixa etária', 'Motivo', 'Tipo', 'Anotação']]
  for (const { v, p, a, dom } of r.visitas) {
    const idade = p?.nascimento ? calcularIdade(p.nascimento, new Date(v.data + 'T12:00:00'))?.anos : ''
    linhas.push([
      formatarData(v.data), enderecoCurto(dom), dom?.microarea || '', p?.nome || '', idade,
      p?.nascimento ? faixaNaData(p.nascimento, v.data)?.nome || '' : '',
      a ? a.titulo : 'Rotina', a ? (a.tipo === 'cronico' ? 'Permanente' : 'Até resolver') : 'Rotina', v.anotacao || '',
    ])
  }
  return '\uFEFF' + linhas.map((l) => l.map(esc).join(';')).join('\r\n')
}
