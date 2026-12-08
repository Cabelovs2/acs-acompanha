import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, enderecoCurto, excluirDomicilio, formatarData } from '../db'
import { DomicilioForm, Idade, Modal, PessoaForm, Prazo, SeloFaixa } from '../components'
import { nomeCondicao } from '../saude'

export default function Domicilio() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const [modal, setModal] = useState(null)

  const dados = useLiveQuery(async () => {
    const d = await db.domicilios.get(id)
    if (!d) return { d: null }
    const ps = await db.pessoas.where('domicilioId').equals(id).toArray()
    const acs = await db.acompanhamentos.where('pessoaId').anyOf(ps.map((p) => p.id)).filter((a) => a.status === 'aberto').toArray()
    const visitas = await db.visitas.where('domicilioId').equals(id).reverse().sortBy('data')
    return { d, ps, acs, ultima: visitas[0] }
  }, [id])

  if (!dados) return null
  if (!dados.d) return <div className="pagina"><p>Domicílio não encontrado.</p><Link to="/domicilios">Voltar</Link></div>
  const { d, ps, acs, ultima } = dados

  async function excluir() {
    if (!window.confirm('Excluir este domicílio, seus moradores e todo o histórico?')) return
    await excluirDomicilio(id)
    nav('/domicilios')
  }

  const mapa = d.lat != null ? `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}` : null

  return (
    <div className="pagina">
      <Link to="/domicilios" className="voltar">‹ Famílias</Link>
      <h1>{enderecoCurto(d)}</h1>
      <p className="sutil">
        {d.microarea && <>Microárea {d.microarea} · </>}
        {d.referencia && <>{d.referencia} · </>}
        Última visita: {ultima ? formatarData(ultima.data) : 'nunca'}
      </p>
      <div className="acoes-topo">
        <button className="btn" onClick={() => setModal('editar')}>Editar</button>
        {mapa && <a className="btn" href={mapa} target="_blank" rel="noreferrer">Ver no mapa</a>}
        <button className="btn btn-perigo" onClick={excluir}>Excluir</button>
      </div>
      {d.lat == null && <p className="aviso">Sem localização: o alerta de proximidade não funciona para esta casa. Toque em Editar quando estiver em frente a ela.</p>}

      <div className="entre"><h2>Moradores ({ps.length})</h2><button className="btn btn-primario" onClick={() => setModal('pessoa')}>+ Pessoa</button></div>
      <ul className="lista">
        {ps.map((p) => {
          const meus = acs.filter((a) => a.pessoaId === p.id).sort((a, b) => (a.proximaVisita || '9').localeCompare(b.proximaVisita || '9'))
          return (
            <li key={p.id}>
              <Link to={`/pessoas/${p.id}`} className="item">
                <div>
                  <strong>{p.nome}</strong> <Idade nascimento={p.nascimento} />
                  <div><SeloFaixa nascimento={p.nascimento} /> {(p.condicoes || []).map((c) => <span key={c} className="selo">{nomeCondicao(c)}</span>)}</div>
                  {meus.length > 0 && <div className="sutil">{meus.length} acompanhamento(s) aberto(s)</div>}
                </div>
                {meus[0] && <Prazo data={meus[0].proximaVisita} />}
              </Link>
            </li>
          )
        })}
      </ul>

      {modal === 'editar' && (
        <Modal titulo="Editar domicílio" aoFechar={() => setModal(null)}>
          <DomicilioForm inicial={d} aoCancelar={() => setModal(null)} aoSalvar={() => setModal(null)} />
        </Modal>
      )}
      {modal === 'pessoa' && (
        <Modal titulo="Nova pessoa" aoFechar={() => setModal(null)}>
          <PessoaForm domicilioId={id} aoCancelar={() => setModal(null)} aoSalvar={() => setModal(null)} />
        </Modal>
      )}
    </div>
  )
}
