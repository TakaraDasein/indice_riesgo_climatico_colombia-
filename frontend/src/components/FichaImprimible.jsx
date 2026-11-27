/**
 * Ficha municipal imprimible (→ "Guardar como PDF" del navegador). Pensada para alcaldías,
 * CMGRD y gobernaciones: diagnóstico A·E·V·C, cuadrante y acción, indicadores con fuente,
 * escenarios climáticos, hitos históricos del municipio e instrumentos de financiamiento.
 * Se renderiza en un portal y solo es visible al imprimir (@media print en index.css).
 */
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

const n = (v, d = 1) => (v == null || isNaN(v) ? '—' : Number(v).toLocaleString('es-CO', { maximumFractionDigits: d }))
const CUAD = {
  1: ['Prioridad 1 · Inversión urgente', 'Alto riesgo y baja capacidad de respuesta. Priorizar inversión en adaptación y gestión del riesgo, con apoyo departamental y nacional.'],
  2: ['Prioridad 2 · Acompañamiento técnico', 'Alto riesgo con capacidad media o alta. Actualizar los estudios de riesgo del POT, cofinanciar obras de mitigación y fortalecer los sistemas de alerta.'],
  3: ['Prioridad 3 · Fortalecimiento institucional', 'Riesgo moderado con baja capacidad. Fortalecer el CMGRD, la planeación y la gestión de proyectos antes de que el riesgo aumente.'],
  4: ['Prioridad 4 · Monitoreo', 'Riesgo moderado y capacidad suficiente. Mantener la prevención, el monitoreo y la actualización del PMGRD.'],
}
// Orientaciones generales por componente dominante (no sustituyen los estudios técnicos del municipio)
const ORIENTA = {
  Amenaza: ['Estudios detallados de amenaza para el POT (Decreto 1077/2015)', 'Obras de mitigación y sistemas de alerta temprana', 'Manejo de cuencas y restauración de laderas'],
  'Exposición': ['Ordenamiento del suelo en zonas inundables y de amenaza alta', 'Protección de páramos, humedales y áreas protegidas como infraestructura natural', 'Concertación con autoridades étnico-territoriales'],
  Vulnerabilidad: ['Programas sociales focalizados en hogares con IPM alto', 'Acceso a agua y saneamiento rural; reservorios ante el déficit hídrico', 'Medios de vida agropecuarios resilientes'],
  'Baja capacidad': ['Fortalecer el CMGRD y el Fondo Municipal de Gestión del Riesgo (Ley 1523/2012)', 'Formulación de proyectos (Banco de Proyectos, SGR)', 'Acceso a servicios de salud y rutas de evacuación'],
}
const FINANCIAMIENTO = [
  'Fondo Nacional de Gestión del Riesgo de Desastres (FNGRD · UNGRD)',
  'Sistema General de Regalías — asignaciones ambientales y para la gestión del riesgo',
  'Fondo Adaptación',
  'Corporaciones Autónomas Regionales (transferencias del sector eléctrico, tasas ambientales)',
  'Pago por Servicios Ambientales (Decreto 1007/2018) en páramos y cuencas abastecedoras',
  'Cooperación internacional y fondos climáticos (p. ej. Fondo Verde para el Clima, vía entidades acreditadas)',
]

function Barra({ label, v, color, nota }) {
  return (
    <div className="fp-barra">
      <span>{label}</span>
      <div><i style={{ width: `${(v ?? 0) * 100}%`, background: color }} /></div>
      <b>{v == null ? '—' : Math.round(v * 100)}</b>
      {nota && <em>{nota}</em>}
    </div>
  )
}

export default function FichaImprimible({ m, onListo }) {
  const [hitos, setHitos] = useState(null)
  const [version, setVersion] = useState('')
  useEffect(() => {
    Promise.all([
      fetch('/data/linea_tiempo.json').then(r => r.json()).catch(() => null),
      fetch('/data/manifest.json').then(r => r.json()).catch(() => null),
    ]).then(([lt, man]) => {
      const cod = String(m.cod_municipio)
      setHitos((lt?.hitos ?? []).filter(h => h.municipios?.includes(cod))
        .sort((a, b) => (b.muertos - a.muertos) || (b.afectados - a.afectados)).slice(0, 8))
      setVersion(man?.version ?? '')
    })
  }, [m])
  useEffect(() => { if (hitos) onListo?.() }, [hitos, onListo])

  const c = m.cuadrante
  return createPortal(
    <div className="ficha-print">
      <header>
        <div>
          <h1>{m.municipio}</h1>
          <p>{m.departamento} · DIVIPOLA {String(m.cod_municipio).padStart(5, '0')} · Población 2025: {n(m.pob_2025, 0)} hab.</p>
        </div>
        <div className="fp-meta">Ficha de priorización climática<br />Base de datos v{version} · {new Date().toLocaleDateString('es-CO')}</div>
      </header>

      {c && (
        <section className={`fp-cuad c${c}`}>
          <h2>{CUAD[c][0]} <small>· Ranking nacional #{m.ranking_nacional} de 1.122</small></h2>
          <p>{CUAD[c][1]}</p>
          <p className="fp-dom">Componente dominante: <b>{m.componente_dominante}</b></p>
        </section>
      )}

      <div className="fp-cols">
        <section>
          <h3>Índice A·E·V·C (percentil nacional, 0–100)</h3>
          <Barra label="Amenaza" v={m.A} color="#c8452f" />
          <Barra label="Exposición" v={m.E} color="#e0a050" />
          <Barra label="Vulnerabilidad" v={m.V} color="#a97bb5" />
          <Barra label="Capacidad" v={m.C} color="#6f86b0" nota="más = mejor" />
          <p className="fp-nota">Riesgo = media geométrica de A, E y V, ajustada por capacidad (marco IPCC AR6).</p>

          <h3>Escenarios climáticos (IDEAM, frente a 1971–2000)</h3>
          <table><tbody>
            <tr><td>Calentamiento 2011–2040 / 2071–2100</td><td>+{n(m.dt_2040)} °C / +{n(m.dt_2100)} °C</td></tr>
            <tr><td>Lluvia 2011–2040 / 2071–2100</td><td>{n(m.ppt_2040, 0)} % / {n(m.ppt_2100, 0)} % de la histórica</td></tr>
            <tr><td>Cuadrante proyectado 2040 / 2100</td><td>P{m.cuadrante_2040 ?? '—'} / P{m.cuadrante_2100 ?? '—'}</td></tr>
            <tr><td>Tendencia observada T. máx. (1991–2024)</td><td>{m.tmax_tendencia_decada > 0 ? '+' : ''}{n(m.tmax_tendencia_decada, 2)} °C/década</td></tr>
          </tbody></table>
        </section>

        <section>
          <h3>Indicadores clave</h3>
          <table><tbody>
            <tr><td>Emergencias climáticas 2016–2026 (UNGRD)</td><td>{n(m.n_climaticos ?? m.total_eventos, 0)}</td></tr>
            <tr><td>Personas afectadas / 1.000 hab / año</td><td>{n(m.afectados_por_1000hab_anio, 2)}</td></tr>
            <tr><td>Área en amenaza alta/muy alta por mov. en masa (SGC)</td><td>{n((m.mm_pct_alta ?? 0) + (m.mm_pct_muy_alta ?? 0))} %</td></tr>
            <tr><td>Área inundada en La Niña (IDEAM)</td><td>{n(Math.max(m.pct_inund_nina_2010 ?? 0, m.pct_inund_nina_2020 ?? 0))} %</td></tr>
            <tr><td>Población en zonas inundadas (WorldPop)</td><td>{n(m.pct_pob_inundada)} %</td></tr>
            <tr><td>Focos de calor 2012–2024 (NASA FIRMS)</td><td>{n(m.focos_total, 0)} ({n(m.focos_en_paramo, 0)} en páramo)</td></tr>
            <tr><td>Área en páramo / área protegida</td><td>{n(m.pct_paramos)} % / {n(m.pct_runap)} %</td></tr>
            <tr><td>Resguardos / consejos comunitarios</td><td>{n(m.pct_resguardos)} % / {n(m.pct_consejos)} %</td></tr>
            <tr><td>Pobreza multidimensional (DANE 2018)</td><td>{n(m.ipm_total)} %</td></tr>
            <tr><td>Desempeño municipal MDM (DNP 2020)</td><td>{n(m.mdm)}</td></tr>
            <tr><td>Población a ≤ 1 h de hospital (HeiGIT)</td><td>{n(m.pct_pob_hospital_1h)} %</td></tr>
          </tbody></table>
        </section>
      </div>

      <div className="fp-cols">
        <section>
          <h3>Orientaciones según el componente dominante</h3>
          <ul>{(ORIENTA[m.componente_dominante] ?? []).map(t => <li key={t}>{t}</li>)}</ul>
          <h3>Fuentes de financiamiento a explorar</h3>
          <ul>{FINANCIAMIENTO.map(t => <li key={t}>{t}</li>)}</ul>
        </section>
        <section>
          <h3>Eventos relevantes registrados en el municipio</h3>
          {hitos?.length ? (
            <table><tbody>{hitos.map(h => (
              <tr key={h.id}><td>{h.fecha}</td><td>{h.titulo}</td><td>{n(h.muertos, 0)} m · {n(h.afectados, 0)} af.</td></tr>
            ))}</tbody></table>
          ) : <p className="fp-nota">Sin eventos que superen los umbrales de la línea de tiempo (≥ 10 muertos, ≥ 10.000 afectados o ≥ 500 viviendas destruidas).</p>}
        </section>
      </div>

      <footer>
        Herramienta de priorización relativa entre municipios: no reemplaza los estudios de amenaza, vulnerabilidad y riesgo
        exigidos para el POT ni el PMGRD. Las orientaciones son generales. Fuentes: UNGRD, OCHA/HDX, DANE, DNP, IDEAM (TCNCC,
        escenarios), SGC, MinAmbiente/SIAC, ANT, NASA FIRMS, TerraClimate, WorldPop, HeiGIT, NOAA, DesInventar. Metodología
        y validación: docs/METODOLOGIA.md.
      </footer>
    </div>,
    document.body,
  )
}
