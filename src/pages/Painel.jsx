import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, diasAte, enderecoCurto } from '../db'
import { aoMudarPosicao, distanciaMetros, estaNoApp, iniciarMonitoramento, monitorando, pararMonitoramento } from '../geo'
import { Prazo } from '../components'

export default function Painel() {
  const [ligado, setLigado] = useState(monitorando())
  const [pos, setPos] = useState(null)
  const [erro, setErro] = useState('')

  useEffect(() => aoMudarPosicao(setPos), [])

  const dados = useLiveQuery(async () => {
    const [abertos, pessoas, doms, nVisitas] = await Promise.all([
      db.acompanhamentos.where('status').equals('aberto').toArray(),
      db.pessoas.toArray(),
      db.domicilios.toArray(),
      db.visitas.where('data').startsWith(new Date().toISOString().slice(0, 7)).count(),
    ])
    const pMap = new Map(pessoas.map((p) => [p.id, p]))
    const dMap = new Map(doms.map((d) => [d.id, d]))
    const itens = abertos
      .map((a) => ({ a, p: pMap.get(a.pessoaId), dias: diasAte(a.proximaVisita) }))
      .filter((x) => x.p)
      .map((x) => ({ ...x, dom: dMap.get(x.p.domicilioId) }))
      .sort((x, y) => (x.dias ?? 9999) - (y.dias ?? 9999))
    return { itens, doms, nPessoas: pessoas.length, nVisitas }
  }, [])

  async function alternar() {
    setErro('')
    try {
      if (ligado) await pararMonitoramento()
      else await iniciarMonitoramento()
      setLigado(monitorando())
    } catch (e) { setErro(e.message || String(e)) }
  }

  if (!dados) return null
  const atrasados = dados.itens.filter((x) => x.dias !== null && x.dias < 0)
  const hoje = dados.itens.filter((x) => x.dias === 0)
  const semana = dados.itens.filter((x) => x.dias > 0 && x.dias <= 7)

  const perto = pos && dados.doms
    .filter((d) => d.lat != null)
    .map((d) => ({ d, m: distanciaMetros(pos, d) }))
    .sort((a, b) => a.m - b.m)
    .slice(0, 3)

  return (
    <div className="pagina">
      <h1>Hoje</h1>

      <div className="cartoes-numeros">
        <div className="numero"><strong>{atrasados.length}</strong><span>atrasados</span></div>
        <div className="numero"><strong>{hoje.length}</strong><span>para hoje</span></div>
        <Link to="/relatorio" className="numero numero-link"><strong>{dados.nVisitas}</strong><span>visitas no mês ›</span></Link>
        <div className="numero"><strong>{dados.nPessoas}</strong><span>pessoas</span></div>
      </div>

      <section className="cartao">
        <div className="entre">
          <div>
            <strong>🔔 Alerta ao chegar perto das casas</strong>
            <p className="sutil">{estaNoApp ? 'Funciona com a tela desligada.' : 'No navegador, funciona com a página aberta.'}</p>
          </div>
          <button className={'interruptor' + (ligado ? ' on' : '')} onClick={alternar} aria-pressed={ligado}><span /></button>
        </div>
        {erro && <p className="erro">{erro}</p>}
        {ligado && perto?.length > 0 && (
          <ul className="lista-simples">
            {perto.map(({ d, m }) => (
              <li key={d.id}><Link to={`/domicilios/${d.id}`}>{enderecoCurto(d)}</Link> <span className="sutil">{m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`}</span></li>
            ))}
          </ul>
        )}
      </section>

      <Lista titulo="⚠️ Atrasados" itens={atrasados} />
      <Lista titulo="📅 Para hoje" itens={hoje} />
      <Lista titulo="🗓️ Próximos 7 dias" itens={semana} />

      {dados.itens.length === 0 && (
        <div className="vazio">
          <p>Nenhum acompanhamento pendente.</p>
          <Link className="btn btn-primario" to="/domicilios">Cadastrar famílias</Link>
        </div>
      )}
    </div>
  )
}

function Lista({ titulo, itens }) {
  if (!itens.length) return null
  return (
    <section>
      <h2>{titulo} <span className="sutil">({itens.length})</span></h2>
      <ul className="lista">
        {itens.map(({ a, p, dom }) => (
          <li key={a.id}>
            <Link to={`/pessoas/${p.id}`} className="item">
              <div>
                <strong>{p.nome}</strong> <span className={'tipo tipo-' + a.tipo}>{a.tipo === 'agudo' ? 'até resolver' : 'permanente'}</span>
                <div>{a.titulo}</div>
                <div className="sutil">{enderecoCurto(dom)}</div>
              </div>
              <Prazo data={a.proximaVisita} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
