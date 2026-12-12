/**
 * Portada de inicio: propósito, cifras clave, las 4 preguntas y acceso al mapa y al artículo.
 * El mapa de la portada se dibuja con las siluetas reales de los departamentos (MGN),
 * coloreadas por el % de municipios en Prioridad 1.
 */
import { useEffect, useMemo, useState } from 'react'
import * as d3 from 'd3'
import { ArrowRight, FileText } from 'lucide-react'
import { IlPriorizar, IlPorQue, IlAmenaza, IlEnJuego } from './Ilustraciones'

const escala = d3.scaleSequential([0, 100], d3.interpolateRgb('#2e2e2e', '#c8452f'))

function MapaPortada() {
  const [geo, setGeo] = useState(null)
  const [res, setRes] = useState({})
  const [hover, setHover] = useState(null)
  useEffect(() => {
    fetch('/data/departamentos.geojson').then(r => r.json()).then(setGeo).catch(() => {})
    fetch('/data/departamentos_resumen.json').then(r => r.json())
      .then(l => setRes(Object.fromEntries(l.map(x => [x.departamento, x])))).catch(() => {})
  }, [])
  const path = useMemo(() => geo && d3.geoPath(d3.geoMercator().fitSize([420, 520], geo)), [geo])
  if (!geo) return <div style={{ width: 420, height: 520 }} />
  const h = hover && res[hover]
  return (
    <div className="portada-mapa">
      <svg viewBox="0 0 420 520" role="img" aria-label="Mapa de Colombia por porcentaje de municipios en prioridad 1">
        {geo.features.map(f => {
          const n = f.properties.departamento
          return <path key={n} d={path(f)} fill={escala(res[n]?.pct_p1 ?? 0)} stroke="#121212" strokeWidth="0.8"
                       onMouseEnter={() => setHover(n)} onMouseLeave={() => setHover(null)} style={{ cursor: 'pointer' }}
                       opacity={hover && hover !== n ? 0.55 : 1}
                       onClick={() => { window.location.hash = '/mapa' }} />
        })}
      </svg>
      <div className="portada-mapa-info">
        {h ? <><b>{hover}</b><span>{h.p1} de {h.municipios} municipios en Prioridad 1 · lo que más pesa: {h.dominante.toLowerCase()}</span></>
           : <><b>Prioridad 1 por departamento</b><span>Pasa el cursor sobre un departamento</span></>}
        <div className="portada-escala"><i style={{ background: 'linear-gradient(90deg,#2e2e2e,#c8452f)' }} /><small>0 %</small><small>100 % de municipios en P1</small></div>
      </div>
    </div>
  )
}

const PREG = [
  { Ilus: IlPriorizar, t: '¿Dónde priorizar?', d: 'Cuatro niveles de urgencia para orientar la inversión en adaptación.' },
  { Ilus: IlPorQue, t: '¿Por qué?', d: 'Qué explica el riesgo: amenaza, exposición, vulnerabilidad o falta de capacidad.' },
  { Ilus: IlAmenaza, t: '¿Qué amenaza?', d: 'Deslizamientos, inundaciones, incendios, sequía y calor futuro, medidos en el territorio.' },
  { Ilus: IlEnJuego, t: '¿Qué está en juego?', d: 'Páramos, áreas protegidas, humedales, territorios étnicos y población expuesta.' },
]

export default function Portada({ onMapa, onArticulo }) {
  const [enso, setEnso] = useState(null)
  const [man, setMan] = useState(null)
  useEffect(() => {
    fetch('/data/linea_tiempo.json').then(r => r.json()).then(d => setEnso(d.enso.find(e => e.en_curso))).catch(() => {})
    fetch('/data/manifest.json').then(r => r.json()).then(setMan).catch(() => {})
  }, [])
  return (
    <div className="portada">
      {enso && (
        <div className="portada-alerta">
          ● El Niño {enso.intensidad} en curso desde {enso.inicio} (índice ONI {enso.pico > 0 ? '+' : ''}{enso.pico}, NOAA). Mayor probabilidad de sequía e incendios.
        </div>
      )}
      <header className="portada-hero">
        <div className="portada-texto">
          <div className="portada-kicker">Herramienta de priorización territorial · Colombia</div>
          <h1>¿Dónde invertir primero en adaptación al cambio climático?</h1>
          <p>
            Cruzamos 19 indicadores de 14 fuentes oficiales y de cooperación para identificar los municipios que combinan
            <b> alta amenaza climática</b>, <b>alta exposición</b> de personas y ecosistemas, <b>alta vulnerabilidad</b> y
            <b> baja capacidad de respuesta</b>. Para alcaldías, gobernaciones, CMGRD, financiadores y periodistas.
          </p>
          <div className="portada-cifras">
            <div><b>112</b><span>municipios en Prioridad 1 · inversión urgente (83 con prioridad robusta)</span></div>
            <div><b>1.122</b><span>municipios analizados con datos 2016–2026</span></div>
            <div><b>AUC 0,82</b><span>anticipa fuera de muestra dónde hubo más emergencias de las esperables (2022)</span></div>
          </div>
          <div className="portada-cta">
            <button className="btn-primario" onClick={onMapa}>Explorar el mapa <ArrowRight size={16} /></button>
            <button className="btn-secundario" onClick={onArticulo}><FileText size={15} /> Leer el artículo científico</button>
          </div>
        </div>
        <MapaPortada />
      </header>

      <section className="portada-preguntas">
        {PREG.map(q => (
          <button key={q.t} className="portada-q" onClick={onMapa}>
            <q.Ilus width={64} height={64} />
            <b>{q.t}</b>
            <span>{q.d}</span>
          </button>
        ))}
      </section>

      <footer className="portada-pie">
        <span>Fuentes: UNGRD · OCHA/HDX · DANE · DNP · IDEAM · SGC · MinAmbiente/SIAC · ANT · NASA FIRMS · TerraClimate · WorldPop · HeiGIT · NOAA · DesInventar</span>
        <span>Base de datos estática v{man?.version ?? '—'} · Herramienta de priorización relativa: no reemplaza los estudios de riesgo del POT ni el PMGRD.</span>
      </footer>
    </div>
  )
}
