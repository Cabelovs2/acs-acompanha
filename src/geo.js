import { Capacitor, registerPlugin } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import { LocalNotifications } from '@capacitor/local-notifications'
import { db, diasAte } from './db'

const BackgroundGeolocation = registerPlugin('BackgroundGeolocation')
const nativo = Capacitor.isNativePlatform()

// ---------- Ajustes (ficam no aparelho) ----------
const PADRAO = { raio: 40, somentePendencias: true, intervaloHoras: 3 }
export function lerAjustes() {
  try { return { ...PADRAO, ...JSON.parse(localStorage.getItem('ajustes') || '{}') } } catch { return { ...PADRAO } }
}
export function salvarAjustes(a) { localStorage.setItem('ajustes', JSON.stringify({ ...lerAjustes(), ...a })) }

// ---------- Utilidades ----------
export function distanciaMetros(a, b) {
  const R = 6371000
  const rad = (x) => (x * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export async function posicaoAtual() {
  if (nativo) {
    const perm = await Geolocation.requestPermissions()
    if (perm.location === 'denied') throw new Error('Permissão de localização negada')
  }
  const p = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 20000 })
  return { lat: p.coords.latitude, lng: p.coords.longitude, precisao: Math.round(p.coords.accuracy) }
}

async function notificar(titulo, corpo, id) {
  try { navigator.vibrate?.([300, 150, 300]) } catch { /* sem vibração */ }
  if (nativo) {
    await LocalNotifications.schedule({ notifications: [{ id, title: titulo, body: corpo }] })
  } else if ('Notification' in window && Notification.permission === 'granted') {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) reg.showNotification(titulo, { body: corpo, tag: `dom-${id}`, icon: 'favicon.svg' })
    else new Notification(titulo, { body: corpo })
  }
}

/** Pendências (atrasadas ou para hoje) de um domicílio. */
export async function pendenciasDomicilio(domicilioId) {
  const pessoas = await db.pessoas.where('domicilioId').equals(domicilioId).toArray()
  const lista = []
  for (const p of pessoas) {
    const acs = await db.acompanhamentos.where('pessoaId').equals(p.id).filter((a) => a.status === 'aberto').toArray()
    for (const a of acs) {
      const d = diasAte(a.proximaVisita)
      if (d !== null && d <= 0) lista.push({ pessoa: p, acompanhamento: a, dias: d })
    }
  }
  return lista
}

// ---------- Monitoramento de proximidade ----------
const ultimoAlerta = new Map() // domicilioId -> timestamp
let watcherId = null
let ouvintes = new Set()
export function aoMudarPosicao(fn) { ouvintes.add(fn); return () => ouvintes.delete(fn) }

async function verificar(pos) {
  ouvintes.forEach((fn) => fn(pos))
  const aj = lerAjustes()
  const doms = await db.domicilios.filter((d) => d.lat != null && d.lng != null).toArray()
  for (const dom of doms) {
    const dist = distanciaMetros(pos, dom)
    if (dist > (dom.raio || aj.raio)) continue
    const ult = ultimoAlerta.get(dom.id) || 0
    if (Date.now() - ult < aj.intervaloHoras * 3600000) continue
    const pend = await pendenciasDomicilio(dom.id)
    if (aj.somentePendencias && pend.length === 0) continue
    ultimoAlerta.set(dom.id, Date.now())
    const end = [dom.logradouro, dom.numero].filter(Boolean).join(', ')
    const corpo = pend.length
      ? pend.slice(0, 3).map((x) => `${x.pessoa.nome}: ${x.acompanhamento.titulo}${x.dias < 0 ? ` (atrasado ${-x.dias}d)` : ''}`).join(' • ')
      : 'Sem pendências. Aproveite para uma visita de rotina.'
    await notificar(`Você está perto de ${end}`, corpo, dom.id)
  }
}

export const monitorando = () => watcherId !== null

export async function iniciarMonitoramento() {
  if (watcherId !== null) return
  if (nativo) {
    const n = await LocalNotifications.requestPermissions()
    if (n.display !== 'granted') console.warn('Notificações não permitidas')
    watcherId = await BackgroundGeolocation.addWatcher(
      {
        backgroundTitle: 'ACS Acompanha',
        backgroundMessage: 'Alertando quando você chegar perto das casas acompanhadas',
        requestPermissions: true,
        stale: false,
        distanceFilter: 10,
      },
      (loc, err) => {
        if (err) {
          if (err.code === 'NOT_AUTHORIZED' && window.confirm('Permita a localização "o tempo todo" para receber alertas. Abrir configurações?')) {
            BackgroundGeolocation.openSettings()
          }
          return
        }
        verificar({ lat: loc.latitude, lng: loc.longitude, precisao: loc.accuracy })
      },
    )
  } else {
    if (!('geolocation' in navigator)) throw new Error('Este navegador não tem localização')
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission()
    watcherId = navigator.geolocation.watchPosition(
      (p) => verificar({ lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }),
      (e) => console.warn(e),
      { enableHighAccuracy: true, maximumAge: 10000 },
    )
  }
  localStorage.setItem('monitorar', '1')
}

export async function pararMonitoramento() {
  if (watcherId === null) return
  if (nativo) await BackgroundGeolocation.removeWatcher({ id: watcherId })
  else navigator.geolocation.clearWatch(watcherId)
  watcherId = null
  localStorage.setItem('monitorar', '0')
}

export const estaNoApp = nativo
