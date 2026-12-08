import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, enderecoCurto, excluirPessoa, formatarData, hojeISO } from '../db'
import { AcompanhamentoForm, Idade, Modal, PessoaForm, Prazo, SeloFaixa, VisitaForm } from '../components'
import { faixaEtaria } from '../saude'

export default function Pessoa() {
  const id = Number(useParams().id)
  const nav = useNavigate()
  const [modal, setModal] = useState(null) // {tipo, dados}

  const dados = useLiveQuery(async () => {
    const p = await db.pessoas.get(id)
    if (!p) return { p: null }
    const [dom, acs, visitas] = await Promise.all([
      db.domicilios.get(p.domicilioId),
      db.acompanhamentos.where('pessoaId').equals(id).toArray(),
      db.visitas.where('pessoaId').equals(id).reverse().sortBy('data'),
    ])
    return { p, dom, acs, visitas }
  }, [id])

  if (!dados) return null
  if (!dados.p) return <div className="pagina"><p>Pessoa não encontrada.</p><Link to="/domicilios">Voltar</Link></div>
  const { p, dom, acs, visitas } = dados
  const faixa = faixaEtaria(p.nascimento)
  const abertos = acs.filter((a) => a.status === 'aberto').sort((a, b) => (a.proximaVisita || '9').localeCompare(b.proximaVisita || '9'))
  const resolvidos = acs.filter((a) => a.status !== 'aberto')
  const fechar = () => setModal(null)
  const tituloAc = (aid) => acs.find((a) => a.id === aid)?.titulo

  async function excluir() {
    if (!window.confirm(`Excluir ${p.nome} e todo o histórico?`)) return
    await excluirPessoa(id)
    nav(`/domicilios/${p.domicilioId}`)
  }

  async function reabrir(a) {
    await db.acompanhamentos.update(a.id, { status: 'aberto', resolvidoEm: null, proximaVisita: hojeISO() })
  }

  return (
    <div className="pagina">
      <Link to={`/domicilios/${p.domicilioId}`} className="voltar">‹ {enderecoCurto(dom)}</Link>
      <h1>{p.nome}</h1>
      <p><Idade nascimento={p.nascimento} /> · nasc. {formatarData(p.nascimento)} <SeloFaixa nascimento={p.nascimento} /></p>
      <div className="acoes-topo">
        <button className="btn btn-primario" onClick={() => setModal({ tipo: 'visita' })}>✔ Registrar visita</button>
        <button className="btn" onClick={() => setModal({ tipo: 'ac' })}>+ Acompanhamento</button>
        <button className="btn" onClick={() => setModal({ tipo: 'editar' })}>Editar</button>
        <button className="btn btn-perigo" onClick={excluir}>Excluir</button>
      </div>
      {p.observacao && <p className="caixa">{p.observacao}</p>}

      <h2>Acompanhamentos abertos</h2>
      {abertos.length === 0 && <p className="sutil">Nenhum. Use “+ Acompanhamento” para um caso a resolver.</p>}
      <ul className="lista">
        {abertos.map((a) => (
          <li key={a.id} className="item">
            <div>
              <strong>{a.titulo}</strong> <span className={'tipo tipo-' + a.tipo}>{a.tipo === 'agudo' ? 'até resolver' : `permanente · a cada ${a.periodicidadeDias}d`}</span>
              {a.descricao && <div className="sutil">{a.descricao}</div>}
              <div className="sutil">Desde {formatarData(a.abertoEm)}{a.ultimaVisita && ` · última visita ${formatarData(a.ultimaVisita)}`}</div>
              <div className="acoes-mini">
                <button className="link" onClick={() => setModal({ tipo: 'visita', dados: a.id })}>registrar visita</button>
                <button className="link" onClick={() => setModal({ tipo: 'ac', dados: a })}>editar</button>
                {a.tipo === 'cronico' && <button className="link" onClick={() => window.confirm('Encerrar este acompanhamento permanente?') && db.acompanhamentos.update(a.id, { status: 'encerrado', resolvidoEm: hojeISO() })}>encerrar</button>}
              </div>
            </div>
            <Prazo data={a.proximaVisita} />
          </li>
        ))}
      </ul>

      {faixa && (
        <details className="cartao" open={abertos.length === 0}>
          <summary><strong>Cuidados sugeridos — {faixa.nome}</strong></summary>
          <ul>{faixa.recomendacoes.map((r) => <li key={r}>{r}</li>)}</ul>
          <p className="sutil">Referência geral. Siga o protocolo da sua UBS.</p>
        </details>
      )}

      <h2>Histórico de visitas ({visitas.length})</h2>
      <ul className="linha-tempo">
        {visitas.map((v) => (
          <li key={v.id}>
            <strong>{formatarData(v.data)}</strong> {v.acompanhamentoId ? `· ${tituloAc(v.acompanhamentoId) || ''}` : '· rotina'}
            {v.anotacao && <div>{v.anotacao}</div>}
          </li>
        ))}
      </ul>

      {resolvidos.length > 0 && (
        <details>
          <summary>Resolvidos / encerrados ({resolvidos.length})</summary>
          <ul className="lista">
            {resolvidos.map((a) => (
              <li key={a.id} className="item">
                <div><strong>{a.titulo}</strong><div className="sutil">{formatarData(a.abertoEm)} → {formatarData(a.resolvidoEm)}</div></div>
                <button className="link" onClick={() => reabrir(a)}>reabrir</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {modal?.tipo === 'visita' && (
        <Modal titulo={`Visita — ${p.nome}`} aoFechar={fechar}>
          <VisitaForm pessoa={p} acompanhamentos={acs} acompanhamentoInicial={modal.dados} aoCancelar={fechar} aoSalvar={fechar} />
        </Modal>
      )}
      {modal?.tipo === 'ac' && (
        <Modal titulo={modal.dados ? 'Editar acompanhamento' : 'Novo acompanhamento'} aoFechar={fechar}>
          <AcompanhamentoForm pessoaId={id} inicial={modal.dados} aoCancelar={fechar} aoSalvar={fechar} />
        </Modal>
      )}
      {modal?.tipo === 'editar' && (
        <Modal titulo="Editar pessoa" aoFechar={fechar}>
          <PessoaForm inicial={p} aoCancelar={fechar} aoSalvar={fechar} />
        </Modal>
      )}
    </div>
  )
}
