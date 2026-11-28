/**
 * Navegador por preguntas (reemplaza la lista de 15 "tipos de riesgo").
 *   ¿Dónde priorizar? · ¿Por qué? · ¿Qué amenaza? · ¿Qué está en juego?
 * Cada pregunta tiene su ilustración y sus vistas con icono propio (Ilustraciones.jsx).
 */
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, BookOpen, MapPinned, Home } from 'lucide-react'
import * as Il from './Ilustraciones'
import SelectorDepartamentos from './SelectorDepartamentos'
import { PREGUNTAS } from '../utils/vistas'

function Icono({ v }) {
  const C = Il[v.icono]
  return C ? <C letra={v.letra} color={v.color} /> : null
}

export default function Navegador({
  vistaId, onVista, departamento, onDepartamento, escenario, onEscenario, onOpenDoc, onInicio, resumenDep,
}) {
  const preguntaActiva = PREGUNTAS.find(p => p.vistas.some(v => v.id === vistaId))?.id
  const [abierta, setAbierta] = useState(preguntaActiva ?? 'priorizar')
  const [selector, setSelector] = useState(false)

  return (
    <aside className="nav">
      <button className="nav-marca" onClick={onInicio} title="Volver a la portada">
        <Il.IcColombia width={26} height={26} style={{ color: '#f8eee4' }} />
        <span><b>Riesgo climático</b><small>Priorización municipal · Colombia</small></span>
      </button>

      {/* Departamento ilustrado */}
      <button className="nav-dep" onClick={() => setSelector(true)}>
        <MapPinned size={15} />
        <span className="nav-dep-txt">
          <small>Territorio</small>
          <b>{departamento || 'Toda Colombia'}</b>
          {departamento && resumenDep && <em>{resumenDep.p1} de {resumenDep.municipios} municipios en P1</em>}
        </span>
        <ChevronDown size={14} />
      </button>
      {selector && createPortal(<SelectorDepartamentos valor={departamento} onCambio={onDepartamento} onCerrar={() => setSelector(false)} />, document.body)}

      <div className="nav-preguntas">
        {PREGUNTAS.map(p => {
          const Ilus = Il[p.il]
          const open = abierta === p.id
          const activa = preguntaActiva === p.id
          return (
            <section key={p.id} className={`nav-q ${open ? 'open' : ''} ${activa ? 'activa' : ''}`}>
              <button className="nav-q-cab" onClick={() => { setAbierta(p.id); if (!activa) onVista(p.vistas[0].id) }} aria-expanded={open}>
                <Ilus className="nav-q-il" />
                <span><b>{p.titulo}</b>{open && <small>{p.texto}</small>}</span>
              </button>
              {open && (
                <div className="nav-vistas">
                  {p.vistas.map(v => (
                    <button key={v.id} className={`nav-v ${vistaId === v.id ? 'on' : ''}`} onClick={() => onVista(v.id)} title={v.ayuda}>
                      <Icono v={v} />
                      <span>{v.label}</span>
                    </button>
                  ))}
                </div>
              )}
              {open && <div className="nav-ayuda">{p.vistas.find(v => v.id === vistaId)?.ayuda ?? ''}</div>}
            </section>
          )
        })}
      </div>

      <div className="nav-escenario">
        <small>Clima</small>
        <div className="escenarios">
          {[['actual', 'Hoy'], ['2040', '2040'], ['2100', '2100']].map(([id, l]) => (
            <button key={id} className={escenario === id ? 'on' : ''} onClick={() => onEscenario(id)}
                    title={id === 'actual' ? 'Clima observado' : `Escenario IDEAM ${id === '2040' ? '2011–2040' : '2071–2100'} (cambia la amenaza climática)`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="nav-pie">
        <button onClick={onOpenDoc}><BookOpen size={13} /> Metodología y fuentes</button>
        <a href="#/articulo"><BookOpen size={13} /> Artículo</a>
        <button onClick={onInicio}><Home size={13} /> Inicio</button>
      </div>
    </aside>
  )
}
