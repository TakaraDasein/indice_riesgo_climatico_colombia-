/**
 * Editor de pesos del índice A·E·V·C. Visible cuando el indicador activo es el índice
 * o el cuadrante de prioridad. Los cambios recalculan el mapa en el navegador.
 */
import { useState } from 'react'
import { SlidersHorizontal, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react'
import { PESOS_DEFECTO, esDefecto } from '../utils/indiceAEVC'

const CONTROLES = [
  { k: 'A', label: 'Amenaza', min: 0, max: 3, step: 0.1, ayuda: 'Eventos UNGRD, SGC, inundaciones, incendios, sequía, tendencia térmica' },
  { k: 'E', label: 'Exposición', min: 0, max: 3, step: 0.1, ayuda: 'Población, población en zonas inundadas, ecosistemas, territorios étnicos' },
  { k: 'V', label: 'Vulnerabilidad', min: 0, max: 3, step: 0.1, ayuda: 'IPM, ruralidad, sensibilidad TCNCC' },
  { k: 'L', label: 'Falta de capacidad', min: 0, max: 3, step: 0.1, ayuda: '1 − capacidad (desempeño municipal, capacidad adaptativa TCNCC, acceso a hospital)' },
]

const ESCENARIOS = [
  { id: 'actual', label: 'Actual' },
  { id: '2040', label: '2011–40' },
  { id: '2100', label: '2071–2100' },
]

export default function PanelPesos({ pesos, onCambio, escenario = 'actual', onEscenario }) {
  const total = pesos.A + pesos.E + pesos.V + pesos.L || 1
  const [abierto, setAbierto] = useState(false)
  return (
    <div className={`panel-pesos ${abierto ? '' : 'plegado'}`}>
      <div className="panel-pesos-header">
        <button className="panel-pesos-toggle" onClick={() => setAbierto(v => !v)} aria-expanded={abierto}>
          <SlidersHorizontal size={13} /> <span>Pesos del índice</span>
          {!esDefecto(pesos) && <span className="panel-pesos-badge">personalizado</span>}
          {abierto ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
        {!esDefecto(pesos) && (
          <button className="panel-pesos-reset" onClick={() => onCambio(PESOS_DEFECTO)} title="Restaurar pesos por defecto">
            <RotateCcw size={11} /> Restaurar
          </button>
        )}
      </div>
      {onEscenario && (
        <div className="escenarios" role="group" aria-label="Escenario climático">
          {ESCENARIOS.map(e => (
            <button key={e.id} className={escenario === e.id ? 'on' : ''} onClick={() => onEscenario(e.id)}>{e.label}</button>
          ))}
        </div>
      )}
      {abierto && escenario !== 'actual' && (
        <div className="panel-pesos-nota">Escenario IDEAM ({escenario === '2040' ? '2011–2040' : '2071–2100'}): solo cambia la
          amenaza climática (ΔT y lluvia proyectadas); los pesos editables aplican al escenario actual.</div>
      )}
      {abierto && escenario === 'actual' && CONTROLES.map(c => (
        <div key={c.k} className="peso-fila" title={c.ayuda}>
          <div className="peso-etiqueta">
            <span>{c.label}</span>
            <span className="peso-valor">
              {`${Math.round((pesos[c.k] / total) * 100)}%`}
            </span>
          </div>
          <input type="range" min={c.min} max={c.max} step={c.step} value={pesos[c.k]}
                 onChange={e => onCambio({ ...pesos, [c.k]: Number(e.target.value) })} aria-label={c.label} />
        </div>
      ))}
      {abierto && escenario === 'actual' && <div className="panel-pesos-nota">
        R = media geométrica ponderada de A, E, V y (1 − C) · P1 = 10 % superior. {esDefecto(pesos) ? 'Pesos por defecto (validados).' : 'Escenario personalizado: no es el índice oficial del sistema.'}
      </div>}
    </div>
  )
}
