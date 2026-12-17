import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Link } from 'react-router-dom'
import { apagarTudo, exportarBackup, importarBackup } from '../db'
import { lerAjustes, salvarAjustes } from '../geo'

export default function Ajustes() {
  const [aj, setAj] = useState(lerAjustes())
  const [msg, setMsg] = useState('')
  const mudar = (k, v) => { const n = { ...aj, [k]: v }; setAj(n); salvarAjustes(n) }

  async function exportar() {
    const json = await exportarBackup()
    const nome = `acs-backup-${new Date().toISOString().slice(0, 10)}.json`
    const arquivo = new File([json], nome, { type: 'application/json' })
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: nome }); return } catch { /* cancelado */ }
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(arquivo)
    a.download = nome
    a.click()
    setMsg('Backup gerado.')
  }

  async function importar(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!window.confirm('Importar vai SUBSTITUIR todos os dados atuais deste aparelho. Continuar?')) return
    try { await importarBackup(await f.text()); setMsg('Backup restaurado.') } catch (err) { setMsg('Erro: ' + err.message) }
  }

  async function apagar() {
    if (window.prompt('Para apagar TODOS os dados deste aparelho, digite APAGAR') !== 'APAGAR') return
    await apagarTudo()
    setMsg('Dados apagados.')
  }

  return (
    <div className="pagina">
      <h1>Ajustes</h1>

      <Link to="/relatorio" className="item cartao-link">
        <div><strong>📊 Relatório mensal de visitas</strong><div className="sutil">Totais do mês, por motivo e faixa etária, planilha e PDF</div></div>
        <span>›</span>
      </Link>

      <section className="cartao form">
        <h2>Alerta de proximidade</h2>
        <label>Raio padrão (metros)<input type="number" min="10" max="500" value={aj.raio} onChange={(e) => mudar('raio', Number(e.target.value))} /></label>
        <label>Não repetir o alerta da mesma casa por (horas)<input type="number" min="1" max="72" value={aj.intervaloHoras} onChange={(e) => mudar('intervaloHoras', Number(e.target.value))} /></label>
        <label className="check"><input type="checkbox" checked={aj.somentePendencias} onChange={(e) => mudar('somentePendencias', e.target.checked)} /> Avisar só de casas com visita atrasada ou para hoje</label>
      </section>

      <section className="cartao form">
        <h2>Seus dados</h2>
        <p className="sutil">Tudo fica guardado só neste {Capacitor.isNativePlatform() ? 'celular' : 'navegador'}. Nada é enviado para a internet. Faça backup com frequência (ex.: toda semana) e guarde em local seguro.</p>
        <button className="btn btn-primario" onClick={exportar}>Exportar backup</button>
        <label className="btn">Importar backup<input type="file" accept="application/json,.json" hidden onChange={importar} /></label>
        <button className="btn btn-perigo" onClick={apagar}>Apagar todos os dados</button>
        {msg && <p>{msg}</p>}
      </section>

      <section className="cartao">
        <h2>Privacidade</h2>
        <p className="sutil">O app identifica cada pessoa só por nome simples, endereço e data de nascimento. Não cadastre CPF, CNS, diagnósticos detalhados ou outros dados sensíveis nas observações.</p>
      </section>
      <p className="sutil centro">ACS Acompanha · v{__APP_VERSION__}</p>
    </div>
  )
}
