/**
 * Línea de tiempo de eventos relevantes (datos: /data/linea_tiempo.json, pipeline/p15_hitos.py).
 *  - Fondo: episodios El Niño (cálido) / La Niña (frío) según ONI, opacidad por intensidad
 *  - Carriles por tipo de evento; radio ∝ √muertos (mínimo visible), contorno si hay ≥ 2 fuentes
 *  - Barras inferiores: personas afectadas por año (DesInventar ≤ 2015, UNGRD 2016+)
 *  - Arrastrar sobre el eje = zoom temporal; doble clic = restablecer
 *  - Clic en un hito → ficha con fuentes; "Ver en el mapa" filtra sus municipios
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'
import { ExternalLink, MapPin, X } from 'lucide-react'

const CARRILES = [
  { id: 'inundacion', label: 'Inundación', color: '#4a90d9', tipos: ['inundacion'] },
  { id: 'avenida', label: 'Avenida torrencial', color: '#2f6db5', tipos: ['avenida_torrencial'] },
  { id: 'mov_masa', label: 'Mov. en masa', color: '#bd7341', tipos: ['mov_masa'] },
  { id: 'tormenta', label: 'Lluvias / viento / ciclón', color: '#9b7ad1', tipos: ['tormenta', 'ciclon', 'costero'] },
  { id: 'seco', label: 'Sequía / incendio', color: '#e0a050', tipos: ['sequia', 'incendio_forestal'] },
  { id: 'sismo', label: 'Sismo / tsunami', color: '#c8452f', tipos: ['sismo', 'tsunami'] },
  { id: 'volcanico', label: 'Volcánico', color: '#e25d8a', tipos: ['volcanico'] },
]
const CARRIL_DE = Object.fromEntries(CARRILES.flatMap(c => c.tipos.map(t => [t, c])))
const FMT = n => (n ?? 0).toLocaleString('es-CO')
const DOMINIO_INICIAL = [new Date(1950, 0, 1), new Date(2027, 0, 1)]

export default function LineaTiempo({ onPanelSelection }) {
  const [data, setData] = useState(null)
  const [dominio, setDominio] = useState(DOMINIO_INICIAL)
  const [sel, setSel] = useState(null)
  const [minMuertos, setMinMuertos] = useState(0)
  const [ocultos, setOcultos] = useState(new Set())
  const contRef = useRef(null)
  const svgRef = useRef(null)
  const [ancho, setAncho] = useState(800)
  const [alto, setAlto] = useState(200)

  useEffect(() => { fetch('/data/linea_tiempo.json').then(r => r.json()).then(setData).catch(() => {}) }, [])
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => { setAncho(e.contentRect.width); setAlto(e.contentRect.height) })
    if (contRef.current) ro.observe(contRef.current)
    return () => ro.disconnect()
  }, [])

  const hitos = useMemo(() => (data?.hitos ?? []).filter(h =>
    CARRIL_DE[h.tipo] && !ocultos.has(CARRIL_DE[h.tipo].id) && (h.muertos ?? 0) >= minMuertos)
    .map(h => ({ ...h, t: new Date(h.fecha) })), [data, ocultos, minMuertos])

  useEffect(() => {
    if (!data || !svgRef.current) return
    const W = ancho, H = Math.max(alto, 150)
    const m = { l: 128, r: 12, t: 8, b: 40 }
    const hBarras = 26
    const x = d3.scaleTime().domain(dominio).range([m.l, W - m.r])
    const carrilesVis = CARRILES.filter(c => !ocultos.has(c.id))
    const y = d3.scaleBand().domain(carrilesVis.map(c => c.id)).range([m.t, H - m.b - hBarras - 6]).padding(0.15)
    const r = d3.scaleSqrt().domain([0, 2000]).range([2.5, 16]).clamp(true)

    const svg = d3.select(svgRef.current).attr('width', W).attr('height', H)
    svg.selectAll('*').remove()

    // ENSO
    svg.append('g').selectAll('rect').data(data.enso).join('rect')
      .attr('x', e => x(new Date(e.inicio + '-01'))).attr('y', m.t)
      .attr('width', e => Math.max(1, x(d3.timeMonth.offset(new Date(e.fin + '-01'), 1)) - x(new Date(e.inicio + '-01'))))
      .attr('height', H - m.b - m.t)
      .attr('fill', e => e.fase === 'nino' ? '#d9534f' : '#4a7fd9')
      .attr('opacity', e => ({ 'débil': 0.06, moderado: 0.1, fuerte: 0.16, 'muy fuerte': 0.24 })[e.intensidad])
      .append('title').text(e => `${e.fase === 'nino' ? 'El Niño' : 'La Niña'} ${e.intensidad} · ${e.inicio} a ${e.fin} · pico ONI ${e.pico}${e.en_curso ? ' · EN CURSO' : ''}`)

    // Carriles
    const gC = svg.append('g')
    gC.selectAll('line').data(carrilesVis).join('line')
      .attr('x1', m.l).attr('x2', W - m.r).attr('y1', c => y(c.id) + y.bandwidth() / 2).attr('y2', c => y(c.id) + y.bandwidth() / 2)
      .attr('stroke', 'rgba(255,255,255,0.06)')
    gC.selectAll('text').data(carrilesVis).join('text')
      .attr('x', m.l - 8).attr('y', c => y(c.id) + y.bandwidth() / 2 + 3).attr('text-anchor', 'end')
      .attr('fill', c => c.color).attr('font-size', 10).text(c => c.label)

    // Serie anual de afectados (barras)
    const serie = data.serie_anual.filter(s => s.anio >= dominio[0].getFullYear() && s.anio <= dominio[1].getFullYear())
    const yb = d3.scaleLinear().domain([0, d3.max(serie, s => s.afectados) || 1]).range([0, hBarras])
    const baseB = H - m.b
    svg.append('g').selectAll('rect').data(serie).join('rect')
      .attr('x', s => x(new Date(s.anio, 0, 1))).attr('width', s => Math.max(1, x(new Date(s.anio + 1, 0, 1)) - x(new Date(s.anio, 0, 1)) - 1))
      .attr('y', s => baseB - yb(s.afectados)).attr('height', s => yb(s.afectados))
      .attr('fill', 'rgba(248,238,228,0.35)')
      .append('title').text(s => `${s.anio}: ${FMT(s.afectados)} personas afectadas · ${FMT(s.muertos)} muertos · ${FMT(s.registros)} registros (${s.fuente})`)
    svg.append('text').attr('x', m.l - 8).attr('y', baseB - 4).attr('text-anchor', 'end')
      .attr('fill', 'var(--text-muted)').attr('font-size', 9).text('Afectados/año')

    // Eje
    svg.append('g').attr('transform', `translate(0,${baseB})`)
      .call(d3.axisBottom(x).ticks(Math.max(4, W / 90)).tickSizeOuter(0))
      .call(g => g.selectAll('text').attr('fill', 'var(--text-muted)').attr('font-size', 10))
      .call(g => g.selectAll('line,path').attr('stroke', 'var(--border-strong)'))

    // Hitos
    const vis = hitos.filter(h => h.t >= dominio[0] && h.t <= dominio[1])
      .sort((a, b) => (b.muertos ?? 0) - (a.muertos ?? 0))
    svg.append('g').selectAll('circle').data(vis).join('circle')
      .attr('cx', h => x(h.t))
      .attr('cy', h => y(CARRIL_DE[h.tipo].id) + y.bandwidth() / 2)
      .attr('r', h => r(h.muertos ?? 0))
      .attr('fill', h => CARRIL_DE[h.tipo].color).attr('fill-opacity', 0.55)
      .attr('stroke', h => sel?.id === h.id ? '#fff' : (h.n_fuentes > 1 ? CARRIL_DE[h.tipo].color : 'none'))
      .attr('stroke-width', h => sel?.id === h.id ? 2 : 1)
      .style('cursor', 'pointer')
      .on('click', (ev, h) => { ev.stopPropagation(); setSel(h) })
      .append('title').text(h => `${h.fecha} · ${h.titulo}\n${FMT(h.muertos)} muertos · ${FMT(h.afectados)} afectados`)

    // Zoom por arrastre (brush) y restablecer con doble clic
    const brush = d3.brushX().extent([[m.l, m.t], [W - m.r, baseB]])
      .on('end', ev => {
        if (!ev.selection) return
        const [a, b] = ev.selection.map(x.invert)
        if (b - a > 1000 * 3600 * 24 * 60) setDominio([a, b])
      })
    const gB = svg.insert('g', ':first-child').call(brush)
    gB.select('.overlay').attr('cursor', 'crosshair')
    svg.on('dblclick', () => setDominio(DOMINIO_INICIAL))
  }, [data, hitos, dominio, ancho, alto, sel, ocultos])

  if (!data) return <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Cargando línea de tiempo…</div>
  const enCurso = data.enso.find(e => e.en_curso)

  return (
    <div className="lt">
      <div className="lt-barra">
        {CARRILES.map(c => (
          <button key={c.id} className={`lt-chip ${ocultos.has(c.id) ? 'off' : ''}`} style={{ '--c': c.color }}
                  onClick={() => setOcultos(o => { const n = new Set(o); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n })}>
            <span />{c.label}
          </button>
        ))}
        <label className="lt-filtro">
          Muertos ≥
          <select value={minMuertos} onChange={e => setMinMuertos(Number(e.target.value))}>
            {[0, 1, 10, 50, 100, 500].map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <span className="lt-ayuda">Arrastra para acercar · doble clic restablece · {hitos.length.toLocaleString('es-CO')} hitos</span>
        {enCurso && (
          <span className="lt-enso" title={`Pico ONI ${enCurso.pico} (NOAA CPC)`}>
            ● El Niño {enCurso.intensidad} en curso desde {enCurso.inicio}
          </span>
        )}
      </div>
      <div className="lt-cuerpo">
        <div ref={contRef} className="lt-grafico"><svg ref={svgRef} /></div>
        {sel && (
          <div className="lt-ficha">
            <button className="lt-cerrar" onClick={() => setSel(null)}><X size={12} /></button>
            <div className="lt-ficha-fecha">{sel.fecha} · {sel.origen}</div>
            <div className="lt-ficha-titulo" style={{ color: CARRIL_DE[sel.tipo]?.color }}>{sel.titulo}</div>
            <div className="lt-ficha-cifras">
              {sel.magnitud != null && <span>{sel.tipo === 'volcanico' ? 'VEI' : 'Magnitud'} <b>{sel.magnitud}</b></span>}
              <span>Muertos <b>{FMT(sel.muertos)}</b></span>
              <span>Afectados <b>{FMT(sel.afectados)}</b></span>
              {sel.viviendas_destruidas > 0 && <span>Viviendas destruidas <b>{FMT(sel.viviendas_destruidas)}</b></span>}
            </div>
            <div className="lt-ficha-fuentes">
              {sel.fuentes.map((f, i) => (
                <div key={i}>
                  {f.url ? <a href={f.url} target="_blank" rel="noreferrer">{f.nombre} <ExternalLink size={9} /></a> : f.nombre}
                  {f.nota && <span className="lt-nota"> · {f.nota}</span>}
                </div>
              ))}
            </div>
            {sel.municipios?.length > 0 && (
              <button className="lt-mapa" onClick={() => onPanelSelection?.(new Set(sel.municipios))}>
                <MapPin size={11} /> Ver {sel.municipios.length} municipio(s) en el mapa
              </button>
            )}
          </div>
        )}
      </div>
      <div className="lt-pie">
        Criterios: {data.criterios.climaticos} {data.criterios.sismos} Fondo: {data.criterios.enso}
      </div>
    </div>
  )
}
