import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, diasAte, enderecoCurto, formatarData } from '../db'
import { Prazo } from '../components'

const FILTROS = [
  { id: 'agudo', nome: 'Até resolver' },
  { id: 'cronico', nome: 'Permanentes' },
  { id: 'resolvido', nome: 'Resolvidos' },
]

export default function Acompanhamentos() {
  const [filtro, setFiltro] = useState('agudo')

  const itens = useLiveQuery(async () => {
    const [acs, pessoas, doms] = await Promise.all([db.acompanhamentos.toArray(), db.pessoas.toArray(), db.domicilios.toArray()])
    const pMap = new Map(pessoas.map((p) => [p.id, p]))
    const dMap = new Map(doms.map((d) => [d.id, d]))
    return acs.map((a) => {
      const p = pMap.get(a.pessoaId)
      return { a, p, dom: p && dMap.get(p.domicilioId) }
    }).filter((x) => x.p)
  }, [])

  const lista = (itens || [])
    .filter(({ a }) => (filtro === 'resolvido' ? a.status !== 'aberto' : a.status === 'aberto' && a.tipo === filtro))
    .sort((x, y) => filtro === 'resolvido'
      ? (y.a.resolvidoEm || '').localeCompare(x.a.resolvidoEm || '')
      : (diasAte(x.a.proximaVisita) ?? 9999) - (diasAte(y.a.proximaVisita) ?? 9999))

  return (
    <div className="pagina">
      <h1>Casos</h1>
      <div className="segmentado">
        {FILTROS.map((f) => <button key={f.id} className={filtro === f.id ? 'on' : ''} onClick={() => setFiltro(f.id)}>{f.nome}</button>)}
      </div>
      <ul className="lista">
        {lista.map(({ a, p, dom }) => (
          <li key={a.id}>
            <Link to={`/pessoas/${p.id}`} className="item">
              <div>
                <strong>{a.titulo}</strong> — {p.nome}
                <div className="sutil">{enderecoCurto(dom)}</div>
                {filtro === 'resolvido' && <div className="sutil">{formatarData(a.abertoEm)} → {formatarData(a.resolvidoEm)} ({a.status})</div>}
              </div>
              {filtro !== 'resolvido' && <Prazo data={a.proximaVisita} />}
            </Link>
          </li>
        ))}
      </ul>
      {itens && lista.length === 0 && <p className="vazio">Nada aqui.</p>}
    </div>
  )
}
