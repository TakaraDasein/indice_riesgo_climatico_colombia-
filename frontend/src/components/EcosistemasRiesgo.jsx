/**
 * Ecosistemas estratégicos en riesgo: presión por incendios (NASA FIRMS 2012–2024)
 * sobre páramos delimitados y áreas protegidas RUNAP. Datos: /data/ecosistemas_riesgo.json
 */
import { useEffect, useMemo, useState } from 'react'

const FMT = n => (n ?? 0).toLocaleString('es-CO')

export default function EcosistemasRiesgo() {
  const [data, setData] = useState(null)
  const [vista, setVista] = useState('paramos')
  const [orden, setOrden] = useState('focos_2024')
  useEffect(() => { fetch('/data/ecosistemas_riesgo.json').then(r => r.json()).then(setData).catch(() => {}) }, [])

  const filas = useMemo(() => {
    const l = data?.[vista === 'paramos' ? 'paramos' : 'areas_protegidas'] ?? []
    return [...l].sort((a, b) => (b[orden] ?? -1e9) - (a[orden] ?? -1e9)).slice(0, 40)
  }, [data, vista, orden])
  const max = Math.max(1, ...filas.map(f => f[orden] ?? 0))

  if (!data) return <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Cargando…</div>
  const col = c => (
    <button className={`eco-col ${orden === c ? 'on' : ''}`} onClick={() => setOrden(c)}>
      {{ focos_2024: 'Focos 2024', focos_total: `Focos ${data.periodo ?? '2012–2024'}`, dens_1000km2_anio: 'Densidad', tendencia_pct: 'Tendencia' }[c]}
    </button>
  )
  return (
    <div className="eco">
      <div className="eco-barra">
        <button className={`lt-chip ${vista === 'paramos' ? '' : 'off'}`} style={{ '--c': '#7b5ea7' }} onClick={() => setVista('paramos')}><span />Páramos ({data.paramos.length})</button>
        <button className={`lt-chip ${vista === 'runap' ? '' : 'off'}`} style={{ '--c': '#2f7d4f' }} onClick={() => setVista('runap')}><span />Áreas protegidas</button>
        <span className="eco-ordenar">Ordenar por: {col('focos_2024')}{col('focos_total')}{col('dens_1000km2_anio')}{col('tendencia_pct')}</span>
      </div>
      <div className="eco-tabla">
        <div className="eco-fila eco-cab">
          <span>{vista === 'paramos' ? 'Páramo' : 'Área protegida · categoría'}</span><span>Focos 2024</span>
          <span>Focos {data.periodo}</span><span>/1.000 km²/año</span><span>2019+ vs 2012–18</span><span>Municipios</span>
        </div>
        {filas.map(f => (
          <div key={f.nombre} className="eco-fila">
            <span className="eco-nombre" title={f.nombre}>
              <i style={{ width: `${((f[orden] ?? 0) / max) * 100}%` }} />{f.nombre}
            </span>
            <span>{FMT(f.focos_2024)}</span><span>{FMT(f.focos_total)}</span><span>{f.dens_1000km2_anio}</span>
            <span style={{ color: f.tendencia_pct > 0 ? '#e0735a' : '#8fb48f' }}>
              {f.tendencia_pct == null ? '—' : `${f.tendencia_pct > 0 ? '+' : ''}${f.tendencia_pct}%`}
            </span>
            <span>{f.municipios.length}</span>
          </div>
        ))}
      </div>
      <div className="lt-pie">{data.fuentes} Tendencia: media anual desde 2019 frente a 2012–2018.</div>
    </div>
  )
}
