import { useMemo, useState } from 'react'
import { COLOR_DOMINANTE } from '../utils/vistas'

/**
 * Gráficos del índice v2 alimentados por el GeoJSON en memoria:
 *  - PerfilesDepartamentos: pequeños múltiplos con la mediana de A, E, V y falta de capacidad
 *    por departamento (barras finas, mismo eje 0–100), ordenados por % de municipios en P1.
 *  - TrayectoriaEscenarios: pendiente del n.º de municipios por prioridad Hoy → 2040 → 2100.
 */
const DIMS = [
  { k: 'A', label: 'Amenaza', col: COLOR_DOMINANTE.A, f: p => p.A },
  { k: 'E', label: 'Exposición', col: COLOR_DOMINANTE.E, f: p => p.E },
  { k: 'V', label: 'Vulnerabilidad', col: COLOR_DOMINANTE.V, f: p => p.V },
  { k: 'C', label: 'Falta de capacidad', col: COLOR_DOMINANTE.C, f: p => p.C == null ? null : 1 - p.C },
]
const mediana = a => { const s = a.filter(v => v != null).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null }
const corto = n => n.replace('Archipiélago de San Andrés, Providencia y Santa Catalina', 'San Andrés').replace('Bogotá, D.C.', 'Bogotá')

export function PerfilesDepartamentos({ geojson }) {
  const [hover, setHover] = useState(null)
  const filas = useMemo(() => {
    if (!geojson) return []
    const g = {}
    for (const f of geojson.features) { const p = f.properties; (g[p.departamento] ??= []).push(p) }
    return Object.entries(g).map(([dep, ps]) => ({
      dep, n: ps.length, p1: ps.filter(p => p.cuadrante === 1).length,
      vals: DIMS.map(d => mediana(ps.map(d.f))),
    })).sort((a, b) => b.p1 / b.n - a.p1 / a.n || b.p1 - a.p1)
  }, [geojson])
  if (!filas.length) return null
  return (
    <div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 10, color: 'var(--text-secondary)', marginBottom: 6 }}>
        {DIMS.map(d => <span key={d.k}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: d.col, marginRight: 4 }} />{d.label}</span>)}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px 8px' }}>
        {filas.map(f => (
          <div key={f.dep} onMouseEnter={() => setHover(f.dep)} onMouseLeave={() => setHover(null)}
            title={`${f.dep}: ${f.p1} de ${f.n} municipios en P1\n` + DIMS.map((d, i) => `${d.label}: ${Math.round(f.vals[i] * 100)}`).join('\n')}
            style={{ padding: 4, borderRadius: 4, background: hover === f.dep ? 'var(--bg-hover)' : 'transparent' }}>
            <div style={{ fontSize: 9.5, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{corto(f.dep)}</div>
            <svg viewBox="0 0 60 26" width="100%" aria-label={`Perfil de ${f.dep}`} role="img">
              <line x1={0} x2={60} y1={25.5} y2={25.5} stroke="var(--border-strong)" strokeWidth={0.5} />
              {f.vals.map((v, i) => v != null && (
                <rect key={i} x={3 + i * 14.5} y={25 - v * 24} width={10} height={v * 24} rx={1.5} fill={DIMS[i].col} />
              ))}
            </svg>
            <div style={{ fontSize: 9, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>P1 {f.p1}/{f.n}</div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 10, color: 'var(--text-disabled)', marginTop: 6 }}>
        Mediana de los municipios de cada departamento (percentil nacional 0–100). Orden: % de municipios en P1.
      </p>
    </div>
  )
}

const PRIOR = [
  { c: 1, label: 'P1 · Inversión urgente', col: '#c8452f' },
  { c: 2, label: 'P2 · Acompañamiento', col: '#e0a050' },
  { c: 3, label: 'P3 · Fortalecimiento', col: '#6f86b0' },
]
export function TrayectoriaEscenarios({ geojson }) {
  const [tip, setTip] = useState(null)
  const series = useMemo(() => {
    if (!geojson) return []
    const ps = geojson.features.map(f => f.properties)
    const cuenta = (campo, c) => ps.filter(p => p[campo] === c).length
    return PRIOR.map(s => ({ ...s, v: [cuenta('cuadrante', s.c), cuenta('cuadrante_2040', s.c), cuenta('cuadrante_2100', s.c)] }))
  }, [geojson])
  if (!series.length || series[0].v[1] === 0) return null
  const W = 300, H = 150, ml = 30, mr = 120, mt = 12, mb = 20
  const max = Math.max(...series.flatMap(s => s.v)) * 1.08
  const x = i => ml + i * (W - ml - mr) / 2
  const y = v => H - mb - (v / max) * (H - mt - mb)
  const etiquetas = ['Hoy', '2011–40', '2071–2100']
  // Etiquetas finales sin colisión: se ordenan por altura y se separan ≥ 11 px
  const yLab = {}
  ;[...series].sort((a, b) => y(a.v[2]) - y(b.v[2])).forEach((s, i, arr) => {
    const prev = i ? yLab[arr[i - 1].c] : -Infinity
    yLab[s.c] = Math.max(y(s.v[2]), prev + 11)
  })
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Municipios por prioridad en los escenarios climáticos">
        {[0, 200, 400].filter(t => t < max).map(t => (
          <g key={t}><line x1={ml} x2={W - mr} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={ml - 4} y={y(t) + 3} fontSize={8} textAnchor="end" fill="var(--text-muted)">{t}</text></g>
        ))}
        {etiquetas.map((e, i) => <text key={e} x={x(i)} y={H - 6} fontSize={9} textAnchor="middle" fill="var(--text-secondary)">{e}</text>)}
        {series.map(s => (
          <g key={s.c}>
            <polyline points={s.v.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.col} strokeWidth={2} />
            {s.v.map((v, i) => (
              <g key={i} onMouseEnter={() => setTip({ s, i, v })} onMouseLeave={() => setTip(null)}>
                <circle cx={x(i)} cy={y(v)} r={10} fill="transparent" />
                <circle cx={x(i)} cy={y(v)} r={4} fill={s.col} stroke="var(--bg-surface)" strokeWidth={2} />
              </g>
            ))}
            <text x={x(2) + 8} y={yLab[s.c] + 3} fontSize={9} fill="var(--text-secondary)">{s.label} · {s.v[2]}</text>
          </g>
        ))}
      </svg>
      {tip && (
        <div style={{ position: 'absolute', left: `${(x(tip.i) / W) * 100}%`, top: `${(y(tip.v) / H) * 100}%`, transform: 'translate(-50%, -120%)',
          background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 6, padding: '4px 8px', fontSize: 11,
          color: 'var(--text-primary)', pointerEvents: 'none', whiteSpace: 'nowrap' }}>
          {tip.s.label} · {etiquetas[tip.i]}: <b>{tip.v}</b>
        </div>
      )}
      <p style={{ fontSize: 10, color: 'var(--text-disabled)', margin: '4px 0 0' }}>
        Escenarios IDEAM: solo cambia la amenaza climática (temperatura y lluvia proyectadas). P1 es siempre el 10 % superior, por eso
        se mantiene en 112: lo que cambia es <i>quién</i> entra.
      </p>
    </div>
  )
}
