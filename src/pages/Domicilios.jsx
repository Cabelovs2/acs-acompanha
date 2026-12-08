import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, diasAte, enderecoCurto } from '../db'
import { DomicilioForm, Modal } from '../components'

export default function Domicilios() {
  const [busca, setBusca] = useState('')
  const [novo, setNovo] = useState(false)
  const nav = useNavigate()

  const lista = useLiveQuery(async () => {
    const [doms, pessoas, abertos] = await Promise.all([
      db.domicilios.toArray(), db.pessoas.toArray(), db.acompanhamentos.where('status').equals('aberto').toArray(),
    ])
    return doms.map((d) => {
      const ps = pessoas.filter((p) => p.domicilioId === d.id)
      const ids = new Set(ps.map((p) => p.id))
      const pend = abertos.filter((a) => ids.has(a.pessoaId) && diasAte(a.proximaVisita) !== null && diasAte(a.proximaVisita) <= 0).length
      return { d, ps, pend }
    }).sort((a, b) => (a.d.microarea || '').localeCompare(b.d.microarea || '') || a.d.logradouro.localeCompare(b.d.logradouro) || (parseInt(a.d.numero) || 0) - (parseInt(b.d.numero) || 0))
  }, [])

  const t = busca.trim().toLowerCase()
  const filtrados = (lista || []).filter(({ d, ps }) =>
    !t || enderecoCurto(d).toLowerCase().includes(t) || (d.referencia || '').toLowerCase().includes(t) || ps.some((p) => p.nome.toLowerCase().includes(t)))

  return (
    <div className="pagina">
      <div className="entre">
        <h1>Famílias</h1>
        <button className="btn btn-primario" onClick={() => setNovo(true)}>+ Domicílio</button>
      </div>
      <input className="busca" type="search" placeholder="Buscar por rua, número ou nome…" value={busca} onChange={(e) => setBusca(e.target.value)} />

      <ul className="lista">
        {filtrados.map(({ d, ps, pend }) => (
          <li key={d.id}>
            <Link to={`/domicilios/${d.id}`} className="item">
              <div>
                <strong>{enderecoCurto(d)}</strong>
                <div className="sutil">{ps.map((p) => p.nome).join(', ') || 'sem moradores cadastrados'}</div>
                <div className="sutil">{d.microarea && `Microárea ${d.microarea} · `}{d.lat != null ? '📍 com localização' : '⚪ sem localização'}</div>
              </div>
              {pend > 0 && <span className="selo selo-atraso">{pend}</span>}
            </Link>
          </li>
        ))}
      </ul>
      {lista && lista.length === 0 && <p className="vazio">Cadastre o primeiro domicílio do seu território.</p>}

      {novo && (
        <Modal titulo="Novo domicílio" aoFechar={() => setNovo(false)}>
          <DomicilioForm aoCancelar={() => setNovo(false)} aoSalvar={(id) => nav(`/domicilios/${id}`)} />
        </Modal>
      )}
    </div>
  )
}
