import { useEffect } from 'react'
import { NavLink, Route, Routes } from 'react-router-dom'
import { iniciarMonitoramento } from './geo'
import Painel from './pages/Painel'
import Domicilios from './pages/Domicilios'
import Domicilio from './pages/Domicilio'
import Pessoa from './pages/Pessoa'
import Acompanhamentos from './pages/Acompanhamentos'
import Ajustes from './pages/Ajustes'
import Mapa from './pages/Mapa'
import Relatorio from './pages/Relatorio'

const NAV = [
  { to: '/', icone: '🏠', texto: 'Hoje', end: true },
  { to: '/domicilios', icone: '📍', texto: 'Famílias' },
  { to: '/mapa', icone: '🗺️', texto: 'Mapa' },
  { to: '/acompanhamentos', icone: '🩺', texto: 'Casos' },
  { to: '/relatorio', icone: '📊', texto: 'Relatório', soDesktop: true },
  { to: '/ajustes', icone: '⚙️', texto: 'Ajustes' },
]

export default function App() {
  useEffect(() => {
    // retoma o alerta de proximidade se estava ligado
    if (localStorage.getItem('monitorar') === '1') iniciarMonitoramento().catch(() => {})
  }, [])

  return (
    <div className="layout">
      <nav className="nav">
        <div className="marca">ACS Acompanha</div>
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} className={'nav-item' + (n.soDesktop ? ' so-desktop' : '')}>
            <span className="nav-icone">{n.icone}</span>
            <span>{n.texto}</span>
          </NavLink>
        ))}
      </nav>
      <main className="conteudo">
        <Routes>
          <Route path="/" element={<Painel />} />
          <Route path="/domicilios" element={<Domicilios />} />
          <Route path="/domicilios/:id" element={<Domicilio />} />
          <Route path="/pessoas/:id" element={<Pessoa />} />
          <Route path="/acompanhamentos" element={<Acompanhamentos />} />
          <Route path="/mapa" element={<Mapa />} />
          <Route path="/relatorio" element={<Relatorio />} />
          <Route path="/ajustes" element={<Ajustes />} />
        </Routes>
      </main>
    </div>
  )
}
