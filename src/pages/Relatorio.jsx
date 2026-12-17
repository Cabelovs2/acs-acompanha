import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { enderecoCurto, formatarData, hojeISO } from '../db'
import { csvVisitas, gerarRelatorio, mudarMes, nomeMes, textoResumo } from '../relatorio'

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

async function compartilharArquivo(nome, conteudo, tipo) {
  const arquivo = new File([conteudo], nome, { type: tipo })
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo], title: nome }); return } catch { /* cancelado */ }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(arquivo)
  a.download = nome
  a.click()
}

export default function Relatorio() {
  const mesAtual = hojeISO().slice(0, 7)
  const [mes, setMes] = useState(mesAtual)
  const [msg, setMsg] = useState('')
  const r = useLiveQuery(() => gerarRelatorio(mes), [mes])

  async function compartilharTexto() {
    const texto = textoResumo(r)
    if (navigator.share) {
      try { await navigator.share({ text: texto }); return } catch { /* cancelado */ }
    }
    await navigator.clipboard?.writeText(texto)
    setMsg('Resumo copiado. Cole no WhatsApp ou onde quiser.')
  }

  function imprimir() {
    // abre as listas recolhidas para saírem no papel/PDF e fecha de novo depois
    const fechados = [...document.querySelectorAll('.relatorio details:not([open])')]
    fechados.forEach((d) => { d.open = true })
    window.addEventListener('afterprint', () => fechados.forEach((d) => { d.open = false }), { once: true })
    window.print()
  }

  return (
    <div className="pagina relatorio">
      <h1>Relatório mensal</h1>

      <div className="seletor-mes nao-imprimir">
        <button className="btn" onClick={() => setMes(mudarMes(mes, -1))} aria-label="Mês anterior">‹</button>
        <strong>{nomeMes(mes)}</strong>
        <button className="btn" onClick={() => setMes(mudarMes(mes, 1))} disabled={mes >= mesAtual} aria-label="Próximo mês">›</button>
      </div>
      <p className="so-imprimir"><strong>{nomeMes(mes)}</strong> · gerado em {formatarData(hojeISO())}</p>

      {!r ? null : (
        <>
          <div className="cartoes-numeros">
            <div className="numero"><strong>{r.visitas.length}</strong><span>visitas</span></div>
            <div className="numero"><strong>{r.diasTrabalhados}</strong><span>dias com visita</span></div>
            <div className="numero"><strong>{pct(r.domsVisitados, r.totalDomicilios)}%</strong><span>domicílios ({r.domsVisitados}/{r.totalDomicilios})</span></div>
            <div className="numero"><strong>{r.pessoasVisitadas}</strong><span>pessoas de {r.totalPessoas}</span></div>
          </div>

          <div className="acoes-topo nao-imprimir">
            <button className="btn btn-primario" onClick={compartilharTexto}>💬 Enviar resumo</button>
            <button className="btn" onClick={() => compartilharArquivo(`visitas-${mes}.csv`, csvVisitas(r), 'text/csv')}>📄 Planilha</button>
            <button className="btn" onClick={imprimir}>🖨️ Imprimir / PDF</button>
          </div>
          {msg && <p className="sutil">{msg}</p>}

          {r.visitas.length === 0 && <p className="vazio">Nenhuma visita registrada em {nomeMes(mes)}.</p>}

          {r.motivos.length > 0 && (
            <section className="cartao">
              <h2>Visitas por motivo</h2>
              <Barras itens={r.motivos.map(([nome, n]) => ({ nome, n }))} total={r.visitas.length} />
            </section>
          )}

          {r.visitas.length > 0 && (
            <section className="cartao">
              <h2>Por faixa etária</h2>
              <table className="tabela">
                <thead><tr><th>Faixa</th><th>Visitas</th><th>Pessoas visitadas</th><th>Cadastradas</th></tr></thead>
                <tbody>
                  {r.faixas.map((f, i) => (
                    <tr key={f.faixa.id}>
                      <td><i className="bolinha" style={{ background: f.faixa.cor }} />{f.faixa.nome}</td>
                      <td>{f.visitas}</td><td>{f.pessoas}</td><td>{r.territorio[i].total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {r.cobertura.length > 0 && (
            <section className="cartao">
              <h2>Acompanhamento permanente</h2>
              <p className="sutil">Pessoas com a condição que receberam pelo menos uma visita no mês.</p>
              {r.cobertura.map((c) => (
                <details key={c.condicao.id} className="cobertura">
                  <summary>
                    <span>{c.condicao.nome}</span>
                    <span className="barra-mini"><span style={{ width: pct(c.visitadas, c.total) + '%' }} /></span>
                    <strong>{c.visitadas}/{c.total}</strong>
                  </summary>
                  {c.faltam.length > 0
                    ? <p className="sutil">Sem visita no mês: {c.faltam.map((p, i) => <span key={p.id}>{i > 0 && ', '}<Link to={`/pessoas/${p.id}`}>{p.nome}</Link></span>)}</p>
                    : <p className="sutil">Todos visitados ✅</p>}
                </details>
              ))}
            </section>
          )}

          <section className="cartao">
            <h2>Casos até resolver</h2>
            <div className="linha-numeros">
              <div><strong>{r.agudos.abertos}</strong><span>abertos no mês</span></div>
              <div><strong>{r.agudos.resolvidos}</strong><span>resolvidos no mês</span></div>
              <div><strong>{r.agudos.tempoMedio ?? '—'}</strong><span>dias, em média, até resolver</span></div>
            </div>
            {mes === mesAtual && (
              <p className="sutil">Hoje: {r.permanentesAtivos} acompanhamento(s) permanente(s) ativo(s) e {r.atrasadosAgora} pendência(s) atrasada(s).</p>
            )}
          </section>

          {r.naoVisitados.length > 0 && r.totalDomicilios > 0 && (
            <details className="cartao">
              <summary><strong>Domicílios sem visita no mês ({r.naoVisitados.length})</strong></summary>
              <ul className="lista-simples">
                {r.naoVisitados.map((d) => <li key={d.id}><Link to={`/domicilios/${d.id}`}>{enderecoCurto(d)}</Link><span className="sutil">{d.microarea && `MA ${d.microarea}`}</span></li>)}
              </ul>
            </details>
          )}

          {r.visitas.length > 0 && (
            <details className="cartao detalhe-visitas">
              <summary><strong>Todas as visitas ({r.visitas.length})</strong></summary>
              <table className="tabela">
                <thead><tr><th>Data</th><th>Pessoa</th><th>Endereço</th><th>Motivo</th></tr></thead>
                <tbody>
                  {r.visitas.map(({ v, p, a, dom }) => (
                    <tr key={v.id}>
                      <td>{formatarData(v.data).slice(0, 5)}</td>
                      <td>{p ? <Link to={`/pessoas/${p.id}`}>{p.nome}</Link> : '—'}</td>
                      <td>{enderecoCurto(dom)}</td>
                      <td>{a ? a.titulo : 'Rotina'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          <p className="sutil">Os números consideram só o que foi registrado neste aparelho.</p>
        </>
      )}
    </div>
  )
}

function Barras({ itens, total }) {
  return (
    <ul className="barras">
      {itens.map(({ nome, n }) => (
        <li key={nome}>
          <span className="barras-nome">{nome}</span>
          <span className="barras-trilho"><span style={{ width: pct(n, total) + '%' }} /></span>
          <strong>{n}</strong>
        </li>
      ))}
    </ul>
  )
}
