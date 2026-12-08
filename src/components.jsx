import { useState } from 'react'
import { db, diasAte, formatarData, hojeISO, registrarVisita, somarDias } from './db'
import { posicaoAtual, lerAjustes } from './geo'
import { AGUDOS_SUGESTOES, CONDICOES, faixaEtaria, textoIdade } from './saude'

export function Modal({ titulo, aoFechar, children }) {
  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-topo">
          <h2>{titulo}</h2>
          <button className="btn-icone" onClick={aoFechar} aria-label="Fechar">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Prazo({ data }) {
  const d = diasAte(data)
  if (d === null) return null
  if (d < 0) return <span className="selo selo-atraso">atrasado {-d}d</span>
  if (d === 0) return <span className="selo selo-hoje">hoje</span>
  if (d <= 7) return <span className="selo selo-breve">em {d}d</span>
  return <span className="selo">{formatarData(data)}</span>
}

export function SeloFaixa({ nascimento }) {
  const f = faixaEtaria(nascimento)
  if (!f) return null
  return <span className="selo" style={{ background: f.cor + '22', color: f.cor }}>{f.nome}</span>
}

export function Idade({ nascimento }) {
  return <span className="sutil">{textoIdade(nascimento)}</span>
}

// ---------------- Domicílio ----------------
export function DomicilioForm({ inicial, aoSalvar, aoCancelar }) {
  const [f, setF] = useState(inicial || { logradouro: '', numero: '', complemento: '', referencia: '', microarea: '' })
  const [gps, setGps] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function capturar() {
    setGps('Buscando localização…')
    try {
      const p = await posicaoAtual()
      setF({ ...f, lat: p.lat, lng: p.lng })
      setGps(`Localização salva (precisão ~${p.precisao} m)`)
    } catch (e) {
      setGps('Não foi possível: ' + (e.message || e))
    }
  }

  async function salvar(e) {
    e.preventDefault()
    const dados = { ...f, microarea: f.microarea?.trim() }
    const id = f.id ? (await db.domicilios.put(dados), f.id) : await db.domicilios.add(dados)
    aoSalvar?.(id)
  }

  return (
    <form onSubmit={salvar} className="form">
      <label>Rua / logradouro<input required value={f.logradouro} onChange={set('logradouro')} placeholder="Rua das Flores" /></label>
      <div className="linha">
        <label>Número<input value={f.numero} onChange={set('numero')} inputMode="numeric" placeholder="123" /></label>
        <label>Microárea<input value={f.microarea} onChange={set('microarea')} placeholder="01" /></label>
      </div>
      <label>Complemento<input value={f.complemento} onChange={set('complemento')} placeholder="Casa 2, fundos…" /></label>
      <label>Ponto de referência<input value={f.referencia} onChange={set('referencia')} placeholder="Portão azul, ao lado da padaria" /></label>
      <div className="caixa">
        <strong>📍 Localização da casa</strong>
        <p className="sutil">Esteja em frente à casa e toque no botão. É ela que faz o alerta de proximidade funcionar.</p>
        <button type="button" className="btn" onClick={capturar}>Usar minha localização atual</button>
        {f.lat != null && <p className="sutil">Lat {f.lat.toFixed(5)}, Lng {f.lng.toFixed(5)}</p>}
        {gps && <p className="sutil">{gps}</p>}
        <label>Raio do alerta (metros)
          <input type="number" min="10" max="500" value={f.raio || ''} placeholder={String(lerAjustes().raio)}
            onChange={(e) => setF({ ...f, raio: e.target.value ? Number(e.target.value) : undefined })} />
        </label>
      </div>
      <div className="acoes">
        {aoCancelar && <button type="button" className="btn" onClick={aoCancelar}>Cancelar</button>}
        <button className="btn btn-primario">Salvar</button>
      </div>
    </form>
  )
}

// ---------------- Pessoa ----------------
export function PessoaForm({ inicial, domicilioId, aoSalvar, aoCancelar }) {
  const [f, setF] = useState(inicial || { nome: '', nascimento: '', sexo: '', condicoes: [], observacao: '' })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const novo = !f.id

  function alternar(id) {
    const c = new Set(f.condicoes || [])
    if (c.has(id)) c.delete(id)
    else c.add(id)
    setF({ ...f, condicoes: [...c] })
  }

  async function salvar(e) {
    e.preventDefault()
    const dados = { ...f, domicilioId: f.domicilioId ?? domicilioId, nome: f.nome.trim() }
    let id = f.id
    if (id) await db.pessoas.put(dados)
    else id = await db.pessoas.add(dados)
    // cria acompanhamento crônico para cada condição nova que ainda não tem
    const existentes = await db.acompanhamentos.where('pessoaId').equals(id).filter((a) => a.tipo === 'cronico').toArray()
    for (const cid of dados.condicoes || []) {
      if (existentes.some((a) => a.condicao === cid)) continue
      const c = CONDICOES.find((x) => x.id === cid)
      await db.acompanhamentos.add({
        pessoaId: id, tipo: 'cronico', condicao: cid, titulo: c.nome, status: 'aberto',
        periodicidadeDias: c.periodicidadeDias, abertoEm: hojeISO(), proximaVisita: hojeISO(),
      })
    }
    aoSalvar?.(id, novo)
  }

  return (
    <form onSubmit={salvar} className="form">
      <label>Nome (como a pessoa é chamada)<input required value={f.nome} onChange={set('nome')} placeholder="Dona Maria" /></label>
      <div className="linha">
        <label>Data de nascimento<input type="date" required value={f.nascimento} max={hojeISO()} onChange={set('nascimento')} /></label>
        <label>Sexo
          <select value={f.sexo} onChange={set('sexo')}>
            <option value="">—</option><option value="F">Feminino</option><option value="M">Masculino</option>
          </select>
        </label>
      </div>
      {f.nascimento && <p className="sutil"><Idade nascimento={f.nascimento} /> · <SeloFaixa nascimento={f.nascimento} /></p>}
      <fieldset>
        <legend>Condições de acompanhamento permanente</legend>
        <div className="chips">
          {CONDICOES.map((c) => (
            <button type="button" key={c.id} className={'chip' + (f.condicoes?.includes(c.id) ? ' chip-on' : '')} onClick={() => alternar(c.id)}>
              {c.nome}
            </button>
          ))}
        </div>
      </fieldset>
      <label>Observação curta (evite dados sensíveis)<input value={f.observacao} onChange={set('observacao')} /></label>
      <div className="acoes">
        {aoCancelar && <button type="button" className="btn" onClick={aoCancelar}>Cancelar</button>}
        <button className="btn btn-primario">Salvar</button>
      </div>
    </form>
  )
}

// ---------------- Acompanhamento ----------------
export function AcompanhamentoForm({ pessoaId, inicial, aoSalvar, aoCancelar }) {
  const [f, setF] = useState(inicial || { tipo: 'agudo', titulo: '', descricao: '', periodicidadeDias: 7, proximaVisita: somarDias(hojeISO(), 7) })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function salvar(e) {
    e.preventDefault()
    const dados = { ...f, pessoaId, periodicidadeDias: Number(f.periodicidadeDias), status: f.status || 'aberto', abertoEm: f.abertoEm || hojeISO() }
    if (f.id) await db.acompanhamentos.put(dados)
    else await db.acompanhamentos.add(dados)
    aoSalvar?.()
  }

  return (
    <form onSubmit={salvar} className="form">
      <div className="segmentado">
        <button type="button" className={f.tipo === 'agudo' ? 'on' : ''} onClick={() => setF({ ...f, tipo: 'agudo' })}>Até resolver</button>
        <button type="button" className={f.tipo === 'cronico' ? 'on' : ''} onClick={() => setF({ ...f, tipo: 'cronico', periodicidadeDias: 30 })}>Permanente</button>
      </div>
      <label>Situação<input required list="sugestoes" value={f.titulo} onChange={set('titulo')} placeholder="Ex.: Vacina atrasada" /></label>
      <datalist id="sugestoes">{(f.tipo === 'agudo' ? AGUDOS_SUGESTOES : CONDICOES.map((c) => c.nome)).map((s) => <option key={s} value={s} />)}</datalist>
      <label>Detalhes / o que precisa acontecer<textarea rows="3" value={f.descricao} onChange={set('descricao')} /></label>
      <div className="linha">
        <label>Revisitar a cada (dias)<input type="number" min="1" value={f.periodicidadeDias} onChange={set('periodicidadeDias')} /></label>
        <label>Próxima visita<input type="date" value={f.proximaVisita || ''} onChange={set('proximaVisita')} /></label>
      </div>
      <div className="acoes">
        {aoCancelar && <button type="button" className="btn" onClick={aoCancelar}>Cancelar</button>}
        <button className="btn btn-primario">Salvar</button>
      </div>
    </form>
  )
}

// ---------------- Visita ----------------
export function VisitaForm({ pessoa, acompanhamentos, acompanhamentoInicial, aoSalvar, aoCancelar }) {
  const abertos = acompanhamentos.filter((a) => a.status === 'aberto')
  const [acId, setAcId] = useState(acompanhamentoInicial ?? (abertos[0]?.id || ''))
  const [data, setData] = useState(hojeISO())
  const [anotacao, setAnotacao] = useState('')
  const [resolver, setResolver] = useState(false)
  const ac = abertos.find((a) => a.id === Number(acId))

  async function salvar(e) {
    e.preventDefault()
    await registrarVisita({
      pessoaId: pessoa.id, domicilioId: pessoa.domicilioId,
      acompanhamentoId: acId ? Number(acId) : null, data, anotacao, resolver: resolver && ac?.tipo === 'agudo',
    })
    aoSalvar?.()
  }

  return (
    <form onSubmit={salvar} className="form">
      <label>Referente a
        <select value={acId} onChange={(e) => { setAcId(e.target.value); setResolver(false) }}>
          <option value="">Visita de rotina</option>
          {abertos.map((a) => <option key={a.id} value={a.id}>{a.titulo} ({a.tipo === 'agudo' ? 'até resolver' : 'permanente'})</option>)}
        </select>
      </label>
      <label>Data<input type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} /></label>
      <label>O que foi visto / orientado<textarea rows="3" value={anotacao} onChange={(e) => setAnotacao(e.target.value)} /></label>
      {ac?.tipo === 'agudo' && (
        <label className="check"><input type="checkbox" checked={resolver} onChange={(e) => setResolver(e.target.checked)} /> Situação resolvida ✅</label>
      )}
      {ac && !resolver && <p className="sutil">Próxima visita será agendada para {formatarData(somarDias(data, ac.periodicidadeDias))}.</p>}
      <div className="acoes">
        {aoCancelar && <button type="button" className="btn" onClick={aoCancelar}>Cancelar</button>}
        <button className="btn btn-primario">Registrar visita</button>
      </div>
    </form>
  )
}
