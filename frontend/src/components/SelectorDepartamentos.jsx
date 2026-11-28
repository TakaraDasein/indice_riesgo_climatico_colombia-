/**
 * Selector de departamentos ilustrado: la silueta real de cada departamento (MGN), coloreada
 * por el % de sus municipios en Prioridad 1. Datos: /data/departamentos.geojson y
 * /data/departamentos_resumen.json (pipeline/p90_exportar.py).
 */
import { useEffect, useMemo, useState } from 'react'
import * as d3 from 'd3'
import { X } from 'lucide-react'
import { IcColombia } from './Ilustraciones'

const escala = d3.scaleSequential([0, 100], d3.interpolateRgb('#3a3a3a', '#c8452f'))

function Silueta({ feature, color, activo }) {
  const d = useMemo(() => {
    const proj = d3.geoMercator().fitSize([56, 56], feature)
    return d3.geoPath(proj)(feature)
  }, [feature])
  return (
    <svg viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
      <path d={d} fill={color} stroke={activo ? '#f8eee4' : 'rgba(255,255,255,0.35)'} strokeWidth={activo ? 1.6 : 0.8} />
    </svg>
  )
}

export default function SelectorDepartamentos({ valor, onCambio, onCerrar }) {
  const [geo, setGeo] = useState(null)
  const [res, setRes] = useState({})
  const [orden, setOrden] = useState('prioridad')
  useEffect(() => {
    fetch('/data/departamentos.geojson').then(r => r.json()).then(setGeo).catch(() => {})
    fetch('/data/departamentos_resumen.json').then(r => r.json())
      .then(l => setRes(Object.fromEntries(l.map(x => [x.departamento, x])))).catch(() => {})
  }, [])
  const deps = useMemo(() => {
    const l = (geo?.features ?? []).map(f => ({ f, nombre: f.properties.departamento, r: res[f.properties.departamento] }))
    return orden === 'prioridad'
      ? l.sort((a, b) => (b.r?.pct_p1 ?? 0) - (a.r?.pct_p1 ?? 0))
      : l.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [geo, res, orden])

  return (
    <div className="selector-dep" role="dialog" aria-label="Seleccionar departamento">
      <div className="selector-dep-cab">
        <div>
          <div className="selector-dep-titulo">Departamentos</div>
          <div className="selector-dep-sub">Color = % de municipios en Prioridad 1</div>
        </div>
        <div className="selector-dep-orden">
          <button className={orden === 'prioridad' ? 'on' : ''} onClick={() => setOrden('prioridad')}>Por prioridad</button>
          <button className={orden === 'alfa' ? 'on' : ''} onClick={() => setOrden('alfa')}>A–Z</button>
        </div>
        <button className="selector-dep-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={14} /></button>
      </div>
      <div className="selector-dep-grid">
        <button className={`dep-tile ${!valor ? 'on' : ''}`} onClick={() => { onCambio(''); onCerrar() }}>
          <IcColombia width={44} height={44} style={{ color: '#f8eee4' }} />
          <span className="dep-nombre">Toda Colombia</span>
          <span className="dep-dato">1.122 municipios</span>
        </button>
        {deps.map(({ f, nombre, r }) => (
          <button key={nombre} className={`dep-tile ${valor === nombre ? 'on' : ''}`}
                  onClick={() => { onCambio(nombre); onCerrar() }}
                  title={r ? `${r.p1} de ${r.municipios} municipios en P1 · dominante: ${r.dominante}` : nombre}>
            <Silueta feature={f} color={escala(r?.pct_p1 ?? 0)} activo={valor === nombre} />
            <span className="dep-nombre">{nombre}</span>
            {r && <span className="dep-dato"><b style={{ color: escala(Math.max(r.pct_p1, 35)) }}>{Math.round(r.pct_p1)} %</b> en P1 · {r.municipios} mun.</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
