import { useEffect, useMemo, useState } from 'react'
import { IlIncertidumbre } from './Ilustraciones'

/**
 * Índice v2 (pipeline/p87_indice_v2.py): intervalo P5–P95 del puesto nacional tras
 * 500 simulaciones (pesos + ruido de muestreo de eventos) y cambio frente al índice v1.
 */
const ROBUSTO = '#c8452f'          // P(top 10 %) ≥ 0,8
const INCIERTO = '#8a8a8a'         // por debajo
const W = 300, ROW = 15, ML = 112, MR = 10, MT = 22

function Tooltip({ t }) {
  if (!t) return null
  return (
    <div style={{
      position: 'absolute', left: Math.min(t.x, 170), top: t.y + 14, zIndex: 5, pointerEvents: 'none',
      background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 6,
      padding: '6px 9px', fontSize: 11, color: 'var(--text-primary)', boxShadow: 'var(--shadow-md)', minWidth: 150,
    }}>
      <div style={{ fontWeight: 700 }}>{t.m.municipio}</div>
      <div style={{ color: 'var(--text-muted)', fontSize: 10, marginBottom: 3 }}>{t.m.departamento}</div>
      <div>Puesto v2: <b>{t.m.rank2}</b> (IC 90 %: {t.m.rank_p05}–{t.m.rank_p95})</div>
      <div>P(top 10 %): <b>{Math.round(t.m.p_top10 * 100)} %</b></div>
      <div>Puesto v1: {t.m.rank_v1}</div>
    </div>
  )
}

function Forest({ filas }) {
  const [tip, setTip] = useState(null)
  const maxR = Math.max(...filas.map(f => f.rank_p95), 112)
  const x = r => ML + ((r - 1) / (maxR - 1)) * (W - ML - MR)
  const H = MT + filas.length * ROW + 6
  const ticks = [1, 50, 112, 200, 300].filter(t => t <= maxR)
  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img"
        aria-label="Intervalo de 90 % del puesto nacional para los 30 municipios con mayor riesgo">
        {ticks.map(t => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={MT - 4} y2={H - 4} stroke="var(--border)" strokeWidth={1} />
            <text x={x(t)} y={MT - 8} fontSize={9} fill="var(--text-muted)" textAnchor="middle">{t}</text>
          </g>
        ))}
        <text x={x(112)} y={H - 1} fontSize={8} fill="var(--text-disabled)" textAnchor="middle">corte top 10 %</text>
        {filas.map((m, i) => {
          const y = MT + i * ROW + ROW / 2
          const c = m.p_top10 >= 0.8 ? ROBUSTO : INCIERTO
          return (
            <g key={m.divipola}
              onMouseEnter={e => { const b = e.currentTarget.ownerSVGElement.getBoundingClientRect(); setTip({ m, x: (x(m.rank2) / W) * b.width, y: (y / H) * b.height }) }}
              onMouseLeave={() => setTip(null)}>
              <rect x={0} y={y - ROW / 2} width={W} height={ROW} fill="transparent" />
              <text x={ML - 6} y={y + 3} fontSize={9.5} fill="var(--text-secondary)" textAnchor="end">
                {m.rank2}. {m.municipio.length > 17 ? m.municipio.slice(0, 16) + '…' : m.municipio}
              </text>
              <line x1={x(m.rank_p05)} x2={x(m.rank_p95)} y1={y} y2={y} stroke={c} strokeWidth={2} strokeLinecap="round" />
              <circle cx={x(m.rank2)} cy={y} r={4} fill={c} stroke="var(--bg-surface)" strokeWidth={2} />
            </g>
          )
        })}
      </svg>
      <Tooltip t={tip} />
    </div>
  )
}

function Cambios({ filas }) {
  const max = Math.max(...filas.map(f => Math.abs(f.delta_rank)))
  return (
    <div>
      {filas.map(m => {
        const sube = m.delta_rank > 0
        const w = (Math.abs(m.delta_rank) / max) * 46
        return (
          <div key={m.divipola} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, padding: '2px 0' }}
            title={`${m.municipio}: puesto ${m.rank_v1} → ${m.rank2}`}>
            <span style={{ flex: 1, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {m.municipio} <span style={{ color: 'var(--text-disabled)' }}>· {m.departamento}</span>
            </span>
            <span style={{ width: 50, display: 'flex', justifyContent: sube ? 'flex-start' : 'flex-end' }}>
              <span style={{ width: w, height: 6, borderRadius: 3, background: sube ? ROBUSTO : INCIERTO }} />
            </span>
            <span style={{ width: 62, textAlign: 'right', color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
              {sube ? '▲' : '▼'} {Math.abs(m.delta_rank)} <span style={{ color: 'var(--text-disabled)' }}>({m.rank2})</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

export default function IncertidumbreRanking() {
  const [data, setData] = useState(null)
  const [tabla, setTabla] = useState(false)
  useEffect(() => { fetch('/data/indice_v2.json').then(r => r.json()).then(setData).catch(() => setData(false)) }, [])
  const top = useMemo(() => data ? [...data.municipios].sort((a, b) => a.rank2 - b.rank2).slice(0, 30) : [], [data])
  const movers = useMemo(() => data ? data.municipios.filter(m => m.rank2 <= 150 || m.rank_v1 <= 150)
    .sort((a, b) => Math.abs(b.delta_rank) - Math.abs(a.delta_rank)).slice(0, 8) : [], [data])
  if (data === false) return <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>No se encontró indice_v2.json (ejecuta pipeline/p87_indice_v2.py).</p>
  if (!data) return <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>Cargando…</p>
  const mt = data.metricas
  return (
    <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
        <IlIncertidumbre width={52} height={52} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
        <p style={{ margin: 0 }}>
          Un puesto no es un número exacto. Tras {data.n_sim} simulaciones, el intervalo típico abarca
          <b style={{ color: 'var(--text-primary)' }}> {Math.round(mt.ancho_mediano_ic)} puestos</b>; solo
          <b style={{ color: 'var(--text-primary)' }}> {mt.top10_robustos}</b> municipios están en el 10 % superior en ≥ 80 % de los casos.
        </p>
      </div>
      <div style={{ display: 'flex', gap: 12, fontSize: 10, margin: '4px 0 2px', alignItems: 'center' }}>
        <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: ROBUSTO, marginRight: 4 }} />Prioridad robusta (P ≥ 80 %)</span>
        <span><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 4, background: INCIERTO, marginRight: 4 }} />Incierta</span>
        <button onClick={() => setTabla(t => !t)} style={{ marginLeft: 'auto', fontSize: 10, background: 'none', border: '1px solid var(--border)', borderRadius: 4, color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px 6px' }}>
          {tabla ? 'Ver gráfico' : 'Ver tabla'}
        </button>
      </div>
      {tabla ? (
        <table style={{ width: '100%', fontSize: 10.5, borderCollapse: 'collapse' }}>
          <thead><tr style={{ color: 'var(--text-muted)', textAlign: 'left' }}><th>#</th><th>Municipio</th><th>IC 90 %</th><th>P top10</th><th>v1</th></tr></thead>
          <tbody>{top.map(m => (
            <tr key={m.divipola} style={{ borderTop: '1px solid var(--border)' }}>
              <td>{m.rank2}</td><td>{m.municipio}</td><td>{m.rank_p05}–{m.rank_p95}</td><td>{Math.round(m.p_top10 * 100)} %</td><td>{m.rank_v1}</td>
            </tr>))}</tbody>
        </table>
      ) : <Forest filas={top} />}
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', margin: '14px 0 4px' }}>
        Mayores cambios al corregir el sesgo de tamaño (v1 → v2)
      </div>
      <Cambios filas={movers} />
      <p style={{ fontSize: 10, color: 'var(--text-disabled)', marginTop: 8 }}>
        v2: emergencias como razón observado/esperado por población y área (GLM Poisson + Bayes empírico);
        riesgo = media geométrica de A, E, V y falta de capacidad. ρ tasa–población: {mt.rho_tasa_pob_v1.toFixed(2)} → {mt.rho_tasa_pob_v2.toFixed(2)}.
      </p>
    </div>
  )
}
