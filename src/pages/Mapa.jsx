import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { db, diasAte, enderecoCurto } from '../db'
import { aoMudarPosicao, posicaoAtual } from '../geo'

// Situação de cada casa pela pendência mais urgente
const SITUACOES = {
  atrasado: { cor: '#dc2626', nome: 'Atrasado' },
  hoje: { cor: '#f59e0b', nome: 'Hoje' },
  semana: { cor: '#2563eb', nome: 'Próx. 7 dias' },
  ok: { cor: '#16a34a', nome: 'Em dia' },
}

function situacao(dias) {
  if (dias === null) return 'ok'
  if (dias < 0) return 'atrasado'
  if (dias === 0) return 'hoje'
  if (dias <= 7) return 'semana'
  return 'ok'
}

const escapar = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export default function Mapa() {
  const divRef = useRef(null)
  const mapaRef = useRef(null)
  const camadaRef = useRef(null)
  const euRef = useRef(null)
  const ajustouRef = useRef(false)
  const nav = useNavigate()
  const [filtro, setFiltro] = useState('todas')
  const [msg, setMsg] = useState('')

  const dados = useLiveQuery(async () => {
    const [doms, pessoas, abertos] = await Promise.all([
      db.domicilios.toArray(), db.pessoas.toArray(), db.acompanhamentos.where('status').equals('aberto').toArray(),
    ])
    const casas = doms.map((d) => {
      const ps = pessoas.filter((p) => p.domicilioId === d.id)
      const pend = ps.flatMap((p) => abertos
        .filter((a) => a.pessoaId === p.id)
        .map((a) => ({ p, a, dias: diasAte(a.proximaVisita) })))
        .sort((x, y) => (x.dias ?? 9999) - (y.dias ?? 9999))
      const menor = pend.length ? pend[0].dias : null
      return { d, ps, pend, sit: situacao(menor) }
    })
    return { comGps: casas.filter((c) => c.d.lat != null), semGps: casas.filter((c) => c.d.lat == null) }
  }, [])

  // cria o mapa uma vez
  useEffect(() => {
    const mapa = L.map(divRef.current, { zoomControl: true }).setView([-15.8, -47.9], 4)
    // CARTO (dados OpenStreetMap): aceita pedidos vindos do app Android
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution: '© OpenStreetMap © CARTO',
    }).addTo(mapa)
    camadaRef.current = L.layerGroup().addTo(mapa)
    mapaRef.current = mapa
    // abre a casa ao tocar no link do balão
    mapa.on('popupopen', (e) => {
      e.popup.getElement()?.querySelector('[data-dom]')?.addEventListener('click', (ev) => {
        ev.preventDefault()
        nav(`/domicilios/${ev.currentTarget.dataset.dom}`)
      })
    })
    const desliga = aoMudarPosicao((p) => mostrarEu(p, false))
    return () => { desliga(); mapa.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // desenha as casas
  useEffect(() => {
    const mapa = mapaRef.current
    if (!mapa || !dados) return
    const camada = camadaRef.current
    camada.clearLayers()
    const visiveis = dados.comGps.filter((c) => filtro === 'todas' || c.sit !== 'ok')
    for (const c of visiveis) {
      const cor = SITUACOES[c.sit].cor
      const linhas = c.pend.slice(0, 5).map(({ p, a, dias }) =>
        `<li><b>${escapar(p.nome)}</b>: ${escapar(a.titulo)} <span style="color:${SITUACOES[situacao(dias)].cor}">${dias === null ? '' : dias < 0 ? `atrasado ${-dias}d` : dias === 0 ? 'hoje' : `em ${dias}d`}</span></li>`).join('')
      const html = `
        <div class="popup">
          <strong>${escapar(enderecoCurto(c.d))}</strong>
          <div class="sutil">${escapar(c.ps.map((p) => p.nome).join(', ') || 'sem moradores')}</div>
          ${linhas ? `<ul>${linhas}</ul>` : '<p>Sem acompanhamentos abertos.</p>'}
          <a href="#" data-dom="${c.d.id}">Abrir casa ›</a>
        </div>`
      L.circleMarker([c.d.lat, c.d.lng], {
        radius: c.sit === 'ok' ? 8 : 11, color: '#fff', weight: 2, fillColor: cor, fillOpacity: 0.95,
      }).bindPopup(html).addTo(camada)
    }
    if (!ajustouRef.current && dados.comGps.length) {
      ajustouRef.current = true
      const limites = L.latLngBounds(dados.comGps.map((c) => [c.d.lat, c.d.lng]))
      mapa.fitBounds(limites, { padding: [40, 40], maxZoom: 17 })
    }
  }, [dados, filtro])

  function mostrarEu(p, centralizar) {
    const mapa = mapaRef.current
    if (!mapa) return
    if (!euRef.current) {
      euRef.current = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: '', html: '<div class="voce"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }),
        zIndexOffset: 1000,
      }).bindTooltip('Você').addTo(mapa)
    } else euRef.current.setLatLng([p.lat, p.lng])
    if (centralizar) mapa.setView([p.lat, p.lng], Math.max(mapa.getZoom(), 17))
  }

  async function ondeEstou() {
    setMsg('Buscando sua localização…')
    try { mostrarEu(await posicaoAtual(), true); setMsg('') } catch (e) { setMsg('Não foi possível: ' + (e.message || e)) }
  }

  const contagem = (s) => dados?.comGps.filter((c) => c.sit === s).length || 0

  return (
    <div className="pagina pagina-mapa">
      <div className="entre">
        <h1>Mapa</h1>
        <button className="btn" onClick={ondeEstou}>📍 Onde estou</button>
      </div>
      <div className="segmentado">
        <button className={filtro === 'todas' ? 'on' : ''} onClick={() => setFiltro('todas')}>Todas as casas</button>
        <button className={filtro === 'pendentes' ? 'on' : ''} onClick={() => setFiltro('pendentes')}>Só com pendência</button>
      </div>
      <div className="legenda">
        {Object.entries(SITUACOES).map(([k, s]) => (
          <span key={k}><i style={{ background: s.cor }} />{s.nome} ({contagem(k)})</span>
        ))}
        <span><i className="voce-mini" />Você</span>
      </div>
      {msg && <p className="sutil">{msg}</p>}
      <div ref={divRef} className="mapa" />
      {dados && dados.semGps.length > 0 && (
        <details className="cartao">
          <summary><strong>{dados.semGps.length} casa(s) sem localização</strong> — não aparecem no mapa</summary>
          <p className="sutil">Abra a casa, toque em Editar estando em frente a ela e use “Usar minha localização atual”.</p>
          <ul className="lista-simples">
            {dados.semGps.map((c) => <li key={c.d.id}><Link to={`/domicilios/${c.d.id}`}>{enderecoCurto(c.d)}</Link>{c.sit !== 'ok' && <span className="selo" style={{ background: SITUACOES[c.sit].cor + '22', color: SITUACOES[c.sit].cor }}>{SITUACOES[c.sit].nome}</span>}</li>)}
          </ul>
        </details>
      )}
      <p className="sutil">O mapa precisa de internet para carregar. O restante do app funciona sem.</p>
    </div>
  )
}
