import Dexie from 'dexie'

// Banco local (IndexedDB). Os dados ficam SOMENTE no aparelho/navegador.
// Use Ajustes > Exportar backup para guardar uma cópia.
export const db = new Dexie('acs-acompanha')

db.version(1).stores({
  // endereço é a identificação principal do domicílio
  domicilios: '++id, microarea, logradouro',
  // pessoa: nome simples + data de nascimento (sem CPF / CNS)
  pessoas: '++id, domicilioId, nome, nascimento',
  // acompanhamentos: tipo 'agudo' (até resolver) ou 'cronico' (periódico, permanente)
  acompanhamentos: '++id, pessoaId, tipo, status, proximaVisita',
  // registros de visita
  visitas: '++id, pessoaId, domicilioId, acompanhamentoId, data',
})

export const hojeISO = () => new Date().toISOString().slice(0, 10)

export function somarDias(isoDate, dias) {
  const d = new Date(isoDate + 'T12:00:00')
  d.setDate(d.getDate() + Number(dias || 0))
  return d.toISOString().slice(0, 10)
}

export function diasAte(isoDate) {
  if (!isoDate) return null
  const a = new Date(hojeISO() + 'T12:00:00')
  const b = new Date(isoDate + 'T12:00:00')
  return Math.round((b - a) / 86400000)
}

export function formatarData(iso) {
  if (!iso) return '—'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}

export function enderecoCurto(dom) {
  if (!dom) return ''
  return [dom.logradouro, dom.numero].filter(Boolean).join(', ') + (dom.complemento ? ` – ${dom.complemento}` : '')
}

/** Registra uma visita e, se ligada a um acompanhamento, atualiza a próxima data. */
export async function registrarVisita({ pessoaId, domicilioId, acompanhamentoId, data, anotacao, resolver }) {
  return db.transaction('rw', db.visitas, db.acompanhamentos, async () => {
    await db.visitas.add({ pessoaId, domicilioId, acompanhamentoId: acompanhamentoId || null, data, anotacao })
    if (!acompanhamentoId) return
    const ac = await db.acompanhamentos.get(acompanhamentoId)
    if (!ac) return
    if (resolver) {
      await db.acompanhamentos.update(ac.id, { status: 'resolvido', resolvidoEm: data, proximaVisita: null })
    } else {
      await db.acompanhamentos.update(ac.id, {
        ultimaVisita: data,
        proximaVisita: somarDias(data, ac.periodicidadeDias || 30),
      })
    }
  })
}

export async function exportarBackup() {
  const dados = {
    app: 'acs-acompanha',
    versao: 1,
    exportadoEm: new Date().toISOString(),
    domicilios: await db.domicilios.toArray(),
    pessoas: await db.pessoas.toArray(),
    acompanhamentos: await db.acompanhamentos.toArray(),
    visitas: await db.visitas.toArray(),
  }
  return JSON.stringify(dados)
}

export async function importarBackup(json) {
  const dados = JSON.parse(json)
  if (dados.app !== 'acs-acompanha') throw new Error('Arquivo não é um backup do ACS Acompanha')
  await db.transaction('rw', db.domicilios, db.pessoas, db.acompanhamentos, db.visitas, async () => {
    for (const t of ['domicilios', 'pessoas', 'acompanhamentos', 'visitas']) {
      await db[t].clear()
      await db[t].bulkAdd(dados[t] || [])
    }
  })
}

export async function apagarTudo() {
  await db.transaction('rw', db.domicilios, db.pessoas, db.acompanhamentos, db.visitas, async () => {
    await Promise.all([db.domicilios.clear(), db.pessoas.clear(), db.acompanhamentos.clear(), db.visitas.clear()])
  })
}

export async function excluirPessoa(id) {
  await db.transaction('rw', db.pessoas, db.acompanhamentos, db.visitas, async () => {
    await db.acompanhamentos.where('pessoaId').equals(id).delete()
    await db.visitas.where('pessoaId').equals(id).delete()
    await db.pessoas.delete(id)
  })
}

export async function excluirDomicilio(id) {
  const pessoas = await db.pessoas.where('domicilioId').equals(id).toArray()
  for (const p of pessoas) await excluirPessoa(p.id)
  await db.visitas.where('domicilioId').equals(id).delete()
  await db.domicilios.delete(id)
}
