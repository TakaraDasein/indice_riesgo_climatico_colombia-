/**
 * Panel de capas del mapa: agrupadas, con interruptor, opacidad, fuente y leyenda.
 * El catálogo viene de /data/capas.json (generado por pipeline/p90_exportar.py).
 */
import { useEffect, useState } from 'react'
import { X, ChevronDown, ChevronRight, Info } from 'lucide-react'

function LeyendaRaster({ url }) {
  const [items, setItems] = useState(null)
  useEffect(() => {
    let vivo = true
    fetch(url).then(r => r.json()).then(d => {
      if (!vivo) return
      setItems((Array.isArray(d) ? d : []).slice(0, 14))
    }).catch(() => vivo && setItems([]))
    return () => { vivo = false }
  }, [url])
  if (!items) return <div className="capa-leyenda-cargando">Cargando leyenda…</div>
  if (!items.length) return null
  return (
    <div className="capa-leyenda">
      {items.map((it, i) => (
        <div key={i} className="capa-leyenda-item">
          <img src={`data:${it.contentType};base64,${it.imageData}`} alt="" width={14} height={14} />
          <span>{it.label}</span>
        </div>
      ))}
    </div>
  )
}

export default function PanelCapas({ catalogo, activas, onToggle, onOpacidad, onCerrar }) {
  const [abiertos, setAbiertos] = useState(() => Object.fromEntries(Object.keys(catalogo.grupos).map(g => [g, true])))
  const porGrupo = Object.entries(catalogo.grupos).map(([g, nombre]) => [g, nombre, catalogo.capas.filter(c => c.grupo === g)])

  return (
    <div className="panel-capas">
      <div className="panel-capas-header">
        <span>Capas del mapa</span>
        <button className="panel-capas-close" onClick={onCerrar} title="Cerrar"><X size={14} /></button>
      </div>
      <div className="panel-capas-body">
        {porGrupo.map(([g, nombre, capas]) => (
          <div key={g} className="capa-grupo">
            <button className="capa-grupo-titulo" onClick={() => setAbiertos(a => ({ ...a, [g]: !a[g] }))}>
              {abiertos[g] ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              {nombre}
              <span className="capa-grupo-n">{capas.filter(c => activas[c.id] != null).length || ''}</span>
            </button>
            {abiertos[g] && capas.map(c => {
              const on = activas[c.id] != null
              return (
                <div key={c.id} className={`capa-item ${on ? 'on' : ''}`}>
                  <label className="capa-fila">
                    <input type="checkbox" checked={on} onChange={() => onToggle(c.id, c.opacidad ?? 0.8)} />
                    <span className="capa-swatch" style={{ background: c.color ?? (c.modo === 'raster' ? 'linear-gradient(135deg,#3b7a3b,#c9b458,#3a6ea5)' : '#777') }} />
                    <span className="capa-nombre">{c.nombre}</span>
                  </label>
                  {on && (
                    <div className="capa-detalle">
                      <input type="range" min="0.1" max="1" step="0.05" value={activas[c.id]}
                             onChange={e => onOpacidad(c.id, Number(e.target.value))} aria-label={`Opacidad ${c.nombre}`} />
                      <div className="capa-fuente"><Info size={10} /> {c.fuente} · {c.anio}{c.minzoom ? ` · visible desde zoom ${c.minzoom}` : ''}</div>
                      {c.leyenda && <LeyendaRaster url={c.leyenda} />}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div className="panel-capas-pie">
        Las capas son oficiales (IDEAM, MinAmbiente/SIAC, SGC, ANT, PNN). Al activarlas, la coropleta se atenúa para dejarlas ver.
      </div>
    </div>
  )
}
