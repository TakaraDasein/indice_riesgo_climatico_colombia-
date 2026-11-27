/**
 * Fuentes del índice con su estadística: cobertura, peso y ρ de Spearman (IC 95 % bootstrap)
 * contra su componente, el riesgo final y el INFORM Colombia; AUC de las capas físicas.
 * Datos: /data/fuentes.json (pipeline/p86_estadisticas.py).
 */
import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'

const COLOR_F = { nula: '#707070', 'débil': '#b8a77a', moderada: '#e0a050', fuerte: '#8fd18f' }

function Rho({ r }) {
  if (!r) return <span style={{ color: 'var(--text-disabled)' }}>—</span>
  return (
    <span title={`IC 95 %: [${r.ic95[0]}, ${r.ic95[1]}] · n = ${r.n} · p = ${r.p < 1e-4 ? '< 0,0001' : r.p.toFixed(4)} · ${r.fuerza}`}>
      <b style={{ color: COLOR_F[r.fuerza] }}>{r.rho > 0 ? '+' : ''}{r.rho.toFixed(2)}</b>
      <span style={{ color: 'var(--text-disabled)', fontSize: 9 }}> [{r.ic95[0].toFixed(2)}, {r.ic95[1].toFixed(2)}]</span>
    </span>
  )
}

export default function TablaFuentes() {
  const [d, setD] = useState(null)
  useEffect(() => { fetch('/data/fuentes.json').then(r => r.json()).then(setD).catch(() => {}) }, [])
  if (!d) return <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Cargando fuentes…</div>

  const th = { textAlign: 'left', padding: '6px 6px', color: 'var(--text-muted)', fontWeight: 700, fontSize: 10, borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: 'var(--bg-surface)' }
  const td = { padding: '5px 6px', borderBottom: '1px solid var(--border-subtle)', fontSize: 11, verticalAlign: 'top' }
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
        <b style={{ color: 'var(--text-primary)' }}>Índice completo:</b> frente a INFORM Colombia (OCHA, insumos PNUD/DNP/DANE) ρ = <Rho r={d.globales.inform} /> ·
        frente a TCNCC 2017 ρ = <Rho r={d.globales.tcncc} />
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-sans)' }}>
          <thead><tr>
            <th style={th}>Componente</th><th style={th}>Indicador · fuente</th><th style={th}>Periodo · escala</th>
            <th style={th}>Peso</th><th style={th}>Cobertura</th><th style={th}>ρ vs componente</th>
            <th style={th}>ρ vs riesgo</th><th style={th}>ρ vs INFORM</th>
          </tr></thead>
          <tbody>
            {d.indicadores.map(i => (
              <tr key={i.indicador}>
                <td style={{ ...td, color: 'var(--text-muted)' }}>{i.componente}</td>
                <td style={td}>
                  <div style={{ color: 'var(--text-primary)' }}>{i.nombre}</div>
                  <a href={i.url} target="_blank" rel="noreferrer" style={{ color: '#8fb4e8', fontSize: 10, textDecoration: 'none' }}>
                    {i.fuente} <ExternalLink size={9} />
                  </a>
                </td>
                <td style={{ ...td, color: 'var(--text-secondary)', fontSize: 10 }}>{i.periodo}<br />{i.escala}</td>
                <td style={{ ...td, fontFamily: 'var(--font-mono)' }}>{i.peso.toFixed(2)}</td>
                <td style={{ ...td, fontFamily: 'var(--font-mono)', fontSize: 10 }}>{i.cobertura}/1122{i.imputados ? <div style={{ color: 'var(--text-disabled)' }}>{i.imputados} imput.</div> : null}</td>
                <td style={{ ...td, fontFamily: 'var(--font-mono)' }}><Rho r={i.vs_componente} /></td>
                <td style={{ ...td, fontFamily: 'var(--font-mono)' }}><Rho r={i.vs_riesgo} /></td>
                <td style={{ ...td, fontFamily: 'var(--font-mono)' }}>
                  <Rho r={i.vs_inform} />{i.vs_inform && <div style={{ fontSize: 9, color: 'var(--text-disabled)', fontFamily: 'var(--font-sans)' }}>{i.vs_inform.variable_inform}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <div className="section-title">Capas físicas de amenaza vs. emergencias reportadas</div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Capa</th><th style={th}>Fuente</th><th style={th}>Emergencia UNGRD</th><th style={th}>Municipios con evento</th><th style={th}>AUC [IC 95 %]</th></tr></thead>
          <tbody>{d.auc_amenazas.map(a => (
            <tr key={a.capa}>
              <td style={td}>{a.capa}</td><td style={{ ...td, color: 'var(--text-secondary)' }}>{a.fuente}</td>
              <td style={td}>{a.emergencia}</td><td style={{ ...td, fontFamily: 'var(--font-mono)' }}>{a.positivos}</td>
              <td style={{ ...td, fontFamily: 'var(--font-mono)' }}><b>{a.auc.toFixed(2)}</b> <span style={{ color: 'var(--text-disabled)' }}>[{a.ic95[0].toFixed(2)}, {a.ic95[1].toFixed(2)}]</span></td>
            </tr>))}
          </tbody>
        </table>
      </div>

      <div style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5, background: 'var(--bg-elevated)', borderRadius: 8, padding: '10px 12px' }}>
        <div className="section-title" style={{ marginBottom: 4 }}>Método estadístico</div>
        {Object.entries(d.metodo).map(([k, v]) => <div key={k} style={{ marginBottom: 4 }}><b style={{ color: 'var(--text-primary)' }}>{k.replace('_', ' ')}:</b> {v}</div>)}
        <div style={{ marginTop: 6, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {Object.entries(COLOR_F).map(([k, c]) => <span key={k}><b style={{ color: c }}>●</b> {k}</span>)}
        </div>
      </div>
    </div>
  )
}
