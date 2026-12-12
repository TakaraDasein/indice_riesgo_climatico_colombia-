/**
 * Matriz de priorización: Riesgo (A·E·V, eje Y) vs. Capacidad de respuesta (eje X).
 * Eje Y = riesgo A·E·V (media geométrica, sin capacidad). Líneas de corte de p87_indice_v2.py:
 * A·E·V ≥ p66,7 y C < mediana. P1 (rojo) = 10 % superior del índice v2, que incluye la falta de capacidad.
 * Clic en un punto → ficha. Clic en un cuadrante → filtra esos municipios en el mapa.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import * as d3 from 'd3'

const COLOR = { 1: '#c8452f', 2: '#e0a050', 3: '#6f86b0', 4: '#8fa39a' }
const NOMBRE = { 1: 'P1 · Inversión urgente', 2: 'P2 · Acompañamiento técnico', 3: 'P3 · Fortalecimiento institucional', 4: 'P4 · Monitoreo' }

export default function MatrizPriorizacion({ datos, onSelectMunicipio, municipioSeleccionado, onPanelSelection }) {
  const ref = useRef(null)
  const svgRef = useRef(null)
  const [tam, setTam] = useState({ w: 600, h: 260 })
  const puntos = useMemo(() => datos.filter(d => d.A != null && d.E != null && d.V != null && d.C != null)
    .map(d => ({ ...d, R: Math.cbrt(Math.max(d.A, 1e-3) * Math.max(d.E, 1e-3) * Math.max(d.V, 1e-3)) })), [datos])
  const cortes = useMemo(() => {
    const R = puntos.map(p => p.R).sort(d3.ascending), C = puntos.map(p => p.C).sort(d3.ascending)
    return { r: d3.quantileSorted(R, 2 / 3), c: d3.quantileSorted(C, 0.5) }
  }, [puntos])
  const conteo = useMemo(() => d3.rollup(puntos, v => v.length, p => p.cuadrante), [puntos])

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setTam({ w: e.contentRect.width, h: e.contentRect.height }))
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const { w, h } = tam
    const m = { l: 44, r: 170, t: 10, b: 30 }
    const x = d3.scaleLinear().domain([0, 1]).range([m.l, w - m.r])
    const y = d3.scaleLinear().domain([0, d3.max(puntos, p => p.R) * 1.02 || 1]).range([h - m.b, m.t])
    const svg = d3.select(svgRef.current).attr('width', w).attr('height', h)
    svg.selectAll('*').remove()

    // Cuadrantes (zonas clicables)
    const zonas = [
      { q: 1, x0: 0, x1: cortes.c, y0: cortes.r, y1: y.domain()[1] },
      { q: 2, x0: cortes.c, x1: 1, y0: cortes.r, y1: y.domain()[1] },
      { q: 3, x0: 0, x1: cortes.c, y0: 0, y1: cortes.r },
      { q: 4, x0: cortes.c, x1: 1, y0: 0, y1: cortes.r },
    ]
    svg.append('g').selectAll('rect').data(zonas).join('rect')
      .attr('x', z => x(z.x0)).attr('y', z => y(z.y1)).attr('width', z => x(z.x1) - x(z.x0)).attr('height', z => y(z.y0) - y(z.y1))
      .attr('fill', z => COLOR[z.q]).attr('opacity', 0.07).style('cursor', 'pointer')
      .on('click', (_, z) => onPanelSelection?.(new Set(puntos.filter(p => p.cuadrante === z.q).map(p => String(p.cod_municipio)))))
      .append('title').text(z => `${NOMBRE[z.q]} — clic para filtrar en el mapa`)

    svg.append('g').attr('transform', `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(5))
      .call(g => g.selectAll('text').attr('fill', 'var(--text-muted)').attr('font-size', 10))
      .call(g => g.selectAll('line,path').attr('stroke', 'var(--border-strong)'))
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5))
      .call(g => g.selectAll('text').attr('fill', 'var(--text-muted)').attr('font-size', 10))
      .call(g => g.selectAll('line,path').attr('stroke', 'var(--border-strong)'))
    svg.append('text').attr('x', (m.l + w - m.r) / 2).attr('y', h - 2).attr('text-anchor', 'middle')
      .attr('fill', 'var(--text-secondary)').attr('font-size', 10).text('Capacidad de respuesta C (percentil) →')
    svg.append('text').attr('transform', `translate(11,${(h - m.b) / 2}) rotate(-90)`).attr('text-anchor', 'middle')
      .attr('fill', 'var(--text-secondary)').attr('font-size', 10).text('Riesgo R = (A·E·V)^⅓ →')

    for (const [v, eje] of [[cortes.c, 'x'], [cortes.r, 'y']]) {
      svg.append('line').attr('stroke', 'var(--text-muted)').attr('stroke-dasharray', '3 3')
        .attr('x1', eje === 'x' ? x(v) : m.l).attr('x2', eje === 'x' ? x(v) : w - m.r)
        .attr('y1', eje === 'x' ? m.t : y(v)).attr('y2', eje === 'x' ? h - m.b : y(v))
    }

    const sel = municipioSeleccionado?.cod_municipio
    svg.append('g').selectAll('circle').data(puntos).join('circle')
      .attr('cx', p => x(p.C)).attr('cy', p => y(p.R))
      .attr('r', p => String(p.cod_municipio) === String(sel) ? 6 : 2.6)
      .attr('fill', p => COLOR[p.cuadrante]).attr('fill-opacity', 0.75)
      .attr('stroke', p => String(p.cod_municipio) === String(sel) ? '#fff' : 'none')
      .style('cursor', 'pointer')
      .on('click', (ev, p) => { ev.stopPropagation(); onSelectMunicipio?.(p) })
      .append('title').text(p => `${p.municipio} (${p.departamento})\n#${p.ranking_nacional} · ${p.cuadrante_nombre}\nA ${(p.A * 100).toFixed(0)} · E ${(p.E * 100).toFixed(0)} · V ${(p.V * 100).toFixed(0)} · C ${(p.C * 100).toFixed(0)}`)

    const ley = svg.append('g').attr('transform', `translate(${w - m.r + 14},${m.t + 6})`)
    ;[1, 2, 3, 4].forEach((q, i) => {
      const g = ley.append('g').attr('transform', `translate(0,${i * 20})`).style('cursor', 'pointer')
        .on('click', () => onPanelSelection?.(new Set(puntos.filter(p => p.cuadrante === q).map(p => String(p.cod_municipio)))))
      g.append('circle').attr('r', 4).attr('cy', -3).attr('fill', COLOR[q])
      g.append('text').attr('x', 10).attr('font-size', 10).attr('fill', 'var(--text-secondary)')
        .text(`${NOMBRE[q]} (${conteo.get(q) ?? 0})`)
    })
    ley.append('text').attr('y', 92).attr('font-size', 9).attr('fill', 'var(--text-disabled)')
      .text('Clic en cuadrante o leyenda = filtrar mapa')
  }, [tam, puntos, cortes, conteo, municipioSeleccionado, onSelectMunicipio, onPanelSelection])

  if (!puntos.length) return <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Sin datos del índice.</div>
  return <div ref={ref} style={{ width: '100%', height: '100%', position: 'relative' }}><svg ref={svgRef} style={{ position: 'absolute', inset: 0 }} /></div>
}
