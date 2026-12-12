/**
 * Mapa principal — MapLibre GL.
 *
 * Capas, de abajo hacia arriba:
 *   fondo oscuro (sin proveedor con API key) → relieve sombreado (Terrarium DEM) → coropleta municipal
 *   → capas temáticas ráster (servicios IDEAM en vivo) → capas vectoriales (PMTiles)
 *   → bordes municipales/departamentales → etiquetas
 *
 * Mantiene la misma interfaz de props que el antiguo MapaD3.
 */
import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import * as maplibregl from 'maplibre-gl'
// Vite no copia el worker de MapLibre v6 al build: se importa como asset y se registra.
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { Protocol } from 'pmtiles'
import * as d3 from 'd3'
import {
  Zap, Waves, Mountain, Flame, Sun, Wind, Triangle, Users, Home, Layers,
  Leaf, ShieldAlert, Trees, Gauge, Target,
} from 'lucide-react'
import { NIVEL_COLORS_BY_RIESGO, TIPOS_RIESGO, SIN_DATOS_COLOR, SCALE_ARRAYS } from '../utils/riesgoColors'
import PanelCapas from './PanelCapas'
import PanelPesos from './PanelPesos'
import { COLOR_DOMINANTE, BIVARIADO, NOMBRE_DOMINANTE } from '../utils/vistas'

const RIESGO_ICONS = {
  riesgo_compuesto: Zap, triangulado: Triangle, ipm: Users, inundacion: Waves,
  deslizamiento: Mountain, incendio: Flame, sequia: Sun, evento_extremo: Wind,
  tcncc_riesgo: ShieldAlert, mov_masa_sgc: Mountain, exposicion_ecosistemica: Leaf,
  brecha_capacidad: Gauge, bosque: Trees, cuadrante: Target,
}
const MODE_LABELS = { municipios: 'Municipios', calor: 'Mapa de Calor', departamentos: 'Departamentos' }
const COLOMBIA_BOUNDS = [[-79.1, -4.3], [-66.8, 12.6]]
const COLOR_CALOR = d3.scaleSequential([0, 5])
  .interpolator(d3.interpolateRgbBasis(['#f8eee4', '#eebd7b', '#fd7647', '#b84820', '#3f3760']))

// Registrar protocolo pmtiles:// una sola vez
maplibregl.setWorkerUrl(maplibreWorkerUrl)

let protocoloRegistrado = false
function registrarPMTiles() {
  if (protocoloRegistrado) return
  const protocol = new Protocol()
  maplibregl.addProtocol('pmtiles', protocol.tile)
  protocoloRegistrado = true
}

// Todo se sirve desde el propio sitio (base de datos estática): glyphs en /fonts,
// relieve y capas en /tiles/*.pmtiles. No hay llamadas a servidores externos.
const ORIGEN = typeof location !== 'undefined' ? location.origin : ''
// Base de las teselas: por defecto el propio sitio (/tiles). Si la base estática supera el límite
// del hosting (p.ej. Vercel Hobby), los .pmtiles pueden alojarse aparte (Cloudflare R2, bucket S3…)
// definiendo VITE_TILES_BASE=https://…/tiles en el build. El servidor debe permitir CORS y Range.
const TILES = (import.meta.env.VITE_TILES_BASE || `${ORIGEN}/tiles`).replace(/\/$/, '')
const urlTiles = ruta => `pmtiles://${TILES}/${ruta.replace(/^\/?tiles\//, '')}`
const ESTILO_BASE = {
  version: 8,
  glyphs: `${ORIGEN}/fonts/{fontstack}/{range}.pbf`,
  sources: {
    dem: {
      type: 'raster-dem', encoding: 'terrarium', tileSize: 256,
      url: urlTiles('relieve.pmtiles'),
      attribution: 'Relieve: Mapzen Terrain Tiles (SRTM, GMTED)',
    },
  },
  layers: [
    { id: 'fondo', type: 'background', paint: { 'background-color': '#121212' } },
    { id: 'relieve', type: 'hillshade', source: 'dem',
      paint: { 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': '#000000',
               'hillshade-highlight-color': '#5a5a5a', 'hillshade-accent-color': '#1a1a1a' } },
    // marcador de orden: las capas temáticas se insertan antes de este
    { id: 'z-tematicas', type: 'background', paint: { 'background-opacity': 0 } },
    // marcador de orden para bordes y etiquetas propias
    { id: 'etiquetas', type: 'background', paint: { 'background-opacity': 0 } },
  ],
}

function pasaFiltros(props, riesgo, filtros, departamentoFiltro, panelSelection) {
  const tipo = TIPOS_RIESGO[riesgo]
  if (panelSelection && panelSelection.size > 0 && !panelSelection.has(String(props.cod_municipio))) return false
  if (departamentoFiltro && (props.departamento || '').trim().toLowerCase() !== departamentoFiltro.trim().toLowerCase()) return false
  if (filtros?.rango) {
    const v = Number(props[tipo?.field] || 0)
    if (v < filtros.rango[0] || v > filtros.rango[1]) return false
  }
  if (filtros?.niveles?.length > 0 && !filtros.niveles.includes(props[tipo?.nivel] || 'Sin datos')) return false
  return true
}

export default function MapaML({
  geojson, riesgoActivo, mapMode, filtros, municipioSeleccionado,
  departamentoFiltro, panelSelection, onSelectMunicipio, pesos, onPesos, escenario,
  capasVista = [],
}) {
  const contRef = useRef(null)
  const mapRef = useRef(null)
  const tooltipRef = useRef(null)
  const [listo, setListo] = useState(false)
  const [catalogo, setCatalogo] = useState(null)
  const [activas, setActivas] = useState({ relieve: true }) // id → opacidad (0–1) | undefined
  const [panelAbierto, setPanelAbierto] = useState(false)
  const onSelectRef = useRef(onSelectMunicipio)
  onSelectRef.current = onSelectMunicipio

  // Catálogo de capas
  useEffect(() => {
    fetch('/data/capas.json').then(r => r.ok ? r.json() : null).then(setCatalogo).catch(() => setCatalogo(null))
  }, [])

  // ── Inicialización ─────────────────────────────────────────
  useEffect(() => {
    registrarPMTiles()
    const map = new maplibregl.Map({
      container: contRef.current,
      style: ESTILO_BASE,
      bounds: COLOMBIA_BOUNDS,
      fitBoundsOptions: { padding: 20 },
      attributionControl: { compact: true },
      dragRotate: false,
      maxBounds: [[-95, -12], [-55, 20]],
    })
    map.touchZoomRotate.disableRotation()
    mapRef.current = map
    map.on('load', () => setListo(true))
    return () => { map.remove(); mapRef.current = null }
  }, [])

  // ── Datos municipales con color precalculado ───────────────
  const datosColoreados = useMemo(() => {
    if (!geojson) return null
    const tipo = TIPOS_RIESGO[riesgoActivo]
    let colorDepto = null
    if (mapMode === 'departamentos') {
      const conteo = {}
      geojson.features.forEach(f => {
        const d = (f.properties?.departamento || '').trim()
        const n = f.properties?.[tipo?.nivel] || 'Sin datos'
        conteo[d] ??= {}
        conteo[d][n] = (conteo[d][n] || 0) + 1
      })
      colorDepto = Object.fromEntries(Object.entries(conteo).map(([d, c]) => {
        const top = Object.entries(c).filter(([n]) => n !== 'Sin datos').sort((a, b) => b[1] - a[1])[0]?.[0]
        return [d, NIVEL_COLORS_BY_RIESGO[riesgoActivo]?.[top] ?? SIN_DATOS_COLOR]
      }))
    }
    const terciles = (() => {
      const aev = q => q.A == null || q.E == null || q.V == null ? null : Math.cbrt(Math.max(q.A, 1e-3) * Math.max(q.E, 1e-3) * Math.max(q.V, 1e-3))
      const corte = vals => { const s = vals.filter(v => v != null).sort((a, b) => a - b); return [s[Math.floor(s.length / 3)], s[Math.floor(2 * s.length / 3)]] }
      const cr = corte(geojson.features.map(f => aev(f.properties || {})))
      const cl = corte(geojson.features.map(f => f.properties?.C == null ? null : 1 - f.properties.C))
      const t = (v, c) => v == null ? null : v < c[0] ? 0 : v < c[1] ? 1 : 2
      return { r: q => t(aev(q), cr), l: q => t(q.C == null ? null : 1 - q.C, cl) }
    })()
    return {
      type: 'FeatureCollection',
      features: geojson.features.map(f => {
        const p = f.properties || {}
        let color
        if (mapMode === 'calor') {
          const v = p[tipo?.field]
          color = v == null || isNaN(Number(v)) ? SIN_DATOS_COLOR : COLOR_CALOR(Math.max(0, Math.min(5, Number(v))))
        } else if (mapMode === 'departamentos') {
          color = colorDepto[(p.departamento || '').trim()]
        } else if (riesgoActivo === 'bivariado') {
          const r = terciles.r(p), l = terciles.l(p)
          color = r == null || l == null ? SIN_DATOS_COLOR : BIVARIADO[l][r]
        } else if (riesgoActivo === 'dominante') {
          // Color = componente dominante; intensidad = nivel de riesgo (índice 0–5)
          const base = COLOR_DOMINANTE[p.dominante_cod]
          const v = Number(p.idx_triangulado)
          color = base && !isNaN(v) ? d3.interpolateRgb('#262626', base)(0.22 + 0.78 * Math.min(1, v / 5)) : SIN_DATOS_COLOR
        } else {
          color = NIVEL_COLORS_BY_RIESGO[riesgoActivo]?.[p[tipo?.nivel] || 'Sin datos'] ?? SIN_DATOS_COLOR
        }
        const visible = pasaFiltros(p, riesgoActivo, filtros, departamentoFiltro, panelSelection)
        return { ...f, properties: { ...p, _color: color, _vis: visible ? 1 : 0 } }
      }),
    }
  }, [geojson, riesgoActivo, mapMode, filtros, departamentoFiltro, panelSelection])

  // La vista activa decide las capas temáticas (el panel "Capas" sigue permitiendo sumar otras)
  const claveCapas = capasVista.join(',')
  useEffect(() => {
    setActivas(a => {
      const n = { relieve: a.relieve ?? 0.8 }
      for (const id of claveCapas ? claveCapas.split(',') : []) n[id] = a[`_op_${id}`] ?? 0.85
      return n
    })
  }, [claveCapas])

  // Hay alguna capa temática encendida → la coropleta se atenúa para dejarla ver
  const hayTematicas = useMemo(
    () => Object.keys(activas).some(id => id !== 'relieve' && activas[id] != null),
    [activas])

  // ── Capa municipal ────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!listo || !datosColoreados) return
    const src = map.getSource('municipios')
    if (src) { src.setData(datosColoreados); return }

    map.addSource('municipios', { type: 'geojson', data: datosColoreados, promoteId: 'cod_municipio' })
    map.addLayer({
      id: 'mun-fill', type: 'fill', source: 'municipios',
      paint: {
        'fill-color': ['get', '_color'],
        'fill-opacity': ['case', ['==', ['get', '_vis'], 1], 0.82, 0.12],
      },
    }, 'z-tematicas')
    map.addLayer({
      id: 'mun-line', type: 'line', source: 'municipios',
      paint: { 'line-color': 'rgba(255,255,255,0.10)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.2, 9, 0.8] },
    }, 'etiquetas')
    map.addLayer({
      id: 'mun-hover', type: 'line', source: 'municipios',
      paint: { 'line-color': 'rgba(255,255,255,0.7)', 'line-width': 1.2,
               'line-opacity': ['case', ['boolean', ['feature-state', 'hover'], false], 1, 0] },
    }, 'etiquetas')
    map.addLayer({
      id: 'mun-sel', type: 'line', source: 'municipios', filter: ['==', ['get', 'cod_municipio'], ''],
      paint: { 'line-color': '#ffffff', 'line-width': 2.2 },
    }, 'etiquetas')

    map.addLayer({
      id: 'mun-label', type: 'symbol', source: 'municipios', minzoom: 7.5,
      layout: { 'text-field': ['get', 'municipio'], 'text-font': ['Open Sans Regular'], 'text-size': 11,
                'text-max-width': 8 },
      paint: { 'text-color': '#e6e6e6', 'text-halo-color': '#000000', 'text-halo-width': 1.2 },
    })

    fetch('/data/departamentos.geojson').then(r => r.ok ? r.json() : null).then(dep => {
      if (!dep || map.getSource('deptos')) return
      map.addSource('deptos', { type: 'geojson', data: dep })
      map.addLayer({ id: 'depto-line', type: 'line', source: 'deptos',
        paint: { 'line-color': 'rgba(255,255,255,0.35)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 0.6, 9, 1.6] } },
        'etiquetas')
      map.addSource('deptos-etq', { type: 'geojson', data: `${ORIGEN}/data/departamentos_etiquetas.geojson` })
      map.addLayer({ id: 'depto-label', type: 'symbol', source: 'deptos-etq', maxzoom: 7.5,
        layout: { 'text-field': ['upcase', ['get', 'departamento']], 'text-font': ['Open Sans Regular'],
                  'text-size': 10, 'text-letter-spacing': 0.08, 'text-max-width': 7 },
        paint: { 'text-color': 'rgba(255,255,255,0.75)', 'text-halo-color': '#000000', 'text-halo-width': 1.2 } })
    }).catch(() => {})

    // Interacción
    let hoverId = null
    const tooltip = tooltipRef.current
    map.on('mousemove', 'mun-fill', e => {
      const f = e.features?.[0]
      if (!f) return
      if (hoverId !== null) map.setFeatureState({ source: 'municipios', id: hoverId }, { hover: false })
      hoverId = f.id
      map.setFeatureState({ source: 'municipios', id: hoverId }, { hover: true })
      map.getCanvas().style.cursor = 'pointer'
      tooltip.__mostrar?.(e, f.properties)
    })
    map.on('mouseleave', 'mun-fill', () => {
      if (hoverId !== null) map.setFeatureState({ source: 'municipios', id: hoverId }, { hover: false })
      hoverId = null
      map.getCanvas().style.cursor = ''
      tooltip.style.opacity = '0'
    })
    map.on('click', e => {
      const f = map.queryRenderedFeatures(e.point, { layers: ['mun-fill'] })[0]
      onSelectRef.current?.(f ? geojson.features.find(x => x.properties.cod_municipio === f.properties.cod_municipio)?.properties ?? f.properties : null)
    })
  }, [listo, datosColoreados, geojson])

  // Atenuar coropleta cuando hay capas temáticas
  useEffect(() => {
    const map = mapRef.current
    if (!listo || !map.getLayer('mun-fill')) return
    // Con capas encendidas los municipios pasan a CONTORNO de color (relleno casi transparente,
    // solo para conservar el clic y el tooltip): las capas se ven completas, sin competir.
    map.setPaintProperty('mun-fill', 'fill-opacity',
      ['case', ['==', ['get', '_vis'], 1], hayTematicas ? 0.04 : 0.85, 0.06])
    map.setPaintProperty('mun-line', 'line-color', hayTematicas ? ['get', '_color'] : 'rgba(255,255,255,0.10)')
    map.setPaintProperty('mun-line', 'line-width', hayTematicas
      ? ['interpolate', ['linear'], ['zoom'], 4, 0.8, 9, 2]
      : ['interpolate', ['linear'], ['zoom'], 4, 0.2, 9, 0.8])
    map.setPaintProperty('mun-line', 'line-opacity', ['case', ['==', ['get', '_vis'], 1], 1, 0.15])
  }, [listo, hayTematicas, datosColoreados])

  // Volar al departamento seleccionado (o a Colombia)
  useEffect(() => {
    const map = mapRef.current
    if (!listo || !geojson) return
    if (!departamentoFiltro) { map.fitBounds(COLOMBIA_BOUNDS, { padding: 20, duration: 900 }); return }
    const fs = geojson.features.filter(f => (f.properties.departamento || '').toLowerCase() === departamentoFiltro.toLowerCase())
    if (!fs.length) return
    const [[x0, y0], [x1, y1]] = d3.geoBounds({ type: 'FeatureCollection', features: fs })
    map.fitBounds([[x0, y0], [x1, y1]], { padding: 40, duration: 900, maxZoom: 10 })
  }, [listo, departamentoFiltro, geojson])

  // Selección
  useEffect(() => {
    const map = mapRef.current
    if (!listo || !map.getLayer('mun-sel')) return
    map.setFilter('mun-sel', ['==', ['get', 'cod_municipio'], municipioSeleccionado?.cod_municipio ?? ''])
  }, [listo, municipioSeleccionado, datosColoreados])

  // ── Tooltip (se redefine con el riesgo activo) ─────────────
  useEffect(() => {
    const tooltip = tooltipRef.current
    const map = mapRef.current
    tooltip.__mostrar = (e, props) => {
      const tipo = TIPOS_RIESGO[riesgoActivo]
      const nivel = props[tipo?.nivel] || 'Sin datos'
      const col = NIVEL_COLORS_BY_RIESGO[riesgoActivo]?.[nivel] ?? SIN_DATOS_COLOR
      const val = riesgoActivo === 'cuadrante'
        ? (props.ranking_nacional != null ? `#${props.ranking_nacional} nacional` : '—')
        : riesgoActivo === 'ipm'
        ? (props.ipm_total != null ? `${Number(props.ipm_total).toFixed(1)}%` : '—')
        : (props[tipo?.field] != null ? Number(props[tipo.field]).toFixed(2) : '—')
      // Capas temáticas bajo el cursor
      const ids = Object.keys(activas).filter(id => activas[id] != null && map.getLayer(`cap-${id}-fill`)?.type === 'fill')
      const sobre = ids.length
        ? map.queryRenderedFeatures(e.point, { layers: ids.map(id => `cap-${id}-fill`) })
        : []
      const extra = [...new Map(sobre.map(f => {
        const c = catalogo?.capas.find(x => `cap-${x.id}-fill` === f.layer.id)
        const nom = f.properties.nombre || f.properties.tipo || ''
        return [`${c?.id}-${nom}`, `<div class="map-tooltip-row"><span class="map-tooltip-key">${c?.nombre ?? ''}</span><span class="map-tooltip-val">${nom}</span></div>`]
      })).values()].slice(0, 4).join('')
      const barras = props.A != null ? `
        <div class="tt-cuad c${props.cuadrante}">${props.cuadrante_nombre ?? ''}</div>
        <div class="tt-dom">Lo que más pesa: <b style="color:${COLOR_DOMINANTE[props.dominante_cod] ?? '#ccc'}">${NOMBRE_DOMINANTE[props.dominante_cod] ?? '—'}</b></div>
        ${[['A', 'Amenaza'], ['E', 'Exposición'], ['V', 'Vulnerabilidad'], ['C', 'Capacidad']].map(([k, n]) => `
          <div class="tt-barra"><span>${n}</span><i><u style="width:${Math.round(props[k] * 100)}%;background:${COLOR_DOMINANTE[k]}"></u></i><b>${Math.round(props[k] * 100)}</b></div>`).join('')}` : ''
      const mostrarIndicador = !['cuadrante', 'dominante'].includes(riesgoActivo)
      tooltip.innerHTML = `
        <div class="map-tooltip-name">${props.municipio || 'Sin nombre'}</div>
        <div class="map-tooltip-dept">${props.departamento || ''}${props.ranking_nacional ? ` · #${props.ranking_nacional} de 1.122` : ''}</div>
        ${barras}
        ${mostrarIndicador ? `<div class="map-tooltip-sep"></div><div class="map-tooltip-row"><span class="map-tooltip-key">${riesgoActivo === 'ipm' ? 'IPM' : (tipo?.label ?? '')}</span><span class="map-tooltip-val">${val}</span></div>
        <div class="map-tooltip-row"><span class="map-tooltip-key">Nivel</span><span class="map-tooltip-badge" style="background:${col}22;color:${col};border:1px solid ${col}44">${tipo?.nivelLabels?.[nivel] ?? nivel}</span></div>` : ''}
        ${extra ? `<div class="map-tooltip-sep"></div>${extra}` : ''}`
      tooltip.style.left = `${e.originalEvent.clientX}px`
      tooltip.style.top = `${e.originalEvent.clientY}px`
      tooltip.style.opacity = '1'
    }
  }, [riesgoActivo, activas, catalogo])

  // ── Capas temáticas ────────────────────────────────────────
  useEffect(() => {
    const map = mapRef.current
    if (!listo || !catalogo) return
    // relieve
    if (map.getLayer('relieve')) {
      map.setLayoutProperty('relieve', 'visibility', activas.relieve != null ? 'visible' : 'none')
      if (activas.relieve != null) map.setPaintProperty('relieve', 'hillshade-exaggeration', 0.6 * activas.relieve)
    }
    for (const c of catalogo.capas) {
      if (c.modo === 'dem') continue
      const op = activas[c.id]
      const fillId = `cap-${c.id}-fill`
      const lineId = `cap-${c.id}-line`
      if (op == null) {
        for (const id of [fillId, lineId]) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none')
        continue
      }
      if (!map.getSource(`cap-${c.id}`)) {
        if (c.modo === 'raster') {
          map.addSource(`cap-${c.id}`, { type: 'raster', url: urlTiles(c.pmtiles), tileSize: 256, attribution: c.fuente })
          map.addLayer({ id: fillId, type: 'raster', source: `cap-${c.id}` }, 'mun-line')
        } else {
          map.addSource(`cap-${c.id}`, { type: 'vector', url: urlTiles(c.pmtiles), attribution: c.fuente })
          if (c.tipo_dibujo === 'punto') {
            map.addLayer({ id: lineId, type: 'circle', source: `cap-${c.id}`, 'source-layer': c.capa_fuente,
              paint: {
                'circle-color': c.color,
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 9, 2.2, 12, 4],
                'circle-blur': 0.4,
              } }, 'mun-line')
          } else if (c.tipo_dibujo !== 'linea') {
            map.addLayer({ id: fillId, type: 'fill', source: `cap-${c.id}`, 'source-layer': c.capa_fuente,
              paint: { 'fill-color': c.color, 'fill-opacity': 0.45 } }, 'mun-line')
          }
          if (c.tipo_dibujo !== 'punto') {
            map.addLayer({ id: lineId, type: 'line', source: `cap-${c.id}`, 'source-layer': c.capa_fuente,
              paint: { 'line-color': c.color, 'line-width': c.tipo_dibujo === 'linea' ? 1.2 : 0.7 } }, 'mun-line')
          }
        }
      }
      for (const id of [fillId, lineId]) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible')
      if (c.modo === 'raster') {
        for (const id of [fillId, lineId]) if (map.getLayer(id)) map.setPaintProperty(id, 'raster-opacity', op)
      }
      else {
        if (map.getLayer(fillId)) map.setPaintProperty(fillId, 'fill-opacity', 0.55 * op)
        if (c.tipo_dibujo === 'punto') map.setPaintProperty(lineId, 'circle-opacity', op)
        else map.setPaintProperty(lineId, 'line-opacity', Math.min(1, op + 0.2))
      }
    }
  }, [listo, catalogo, activas])

  const alternarCapa = useCallback((id, def = 0.8) => {
    setActivas(a => ({ ...a, [id]: a[id] != null ? undefined : (a[`_op_${id}`] ?? def) }))
  }, [])
  const cambiarOpacidad = useCallback((id, v) => {
    setActivas(a => ({ ...a, [id]: v, [`_op_${id}`]: v }))
  }, [])

  const tipoInfo = TIPOS_RIESGO[riesgoActivo]
  const Icon = RIESGO_ICONS[riesgoActivo] ?? Zap
  const nActivas = Object.keys(activas).filter(k => !k.startsWith('_op_') && activas[k] != null).length

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative', overflow: 'hidden' }}>
      <div ref={contRef} style={{ position: 'absolute', inset: 0 }} />
      <div ref={tooltipRef} className="map-tooltip" style={{ opacity: 0, pointerEvents: 'none' }} />

      <div className="map-info-overlay">
        <div className="map-info-risk-icon" style={{ background: `${SCALE_ARRAYS[riesgoActivo]?.[2] ?? '#4a4a4a'}22` }}>
          <Icon size={14} strokeWidth={1.5} color={SCALE_ARRAYS[riesgoActivo]?.[3] ?? 'var(--text-muted)'} />
        </div>
        <div>
          <div className="map-info-risk-name" style={{ color: SCALE_ARRAYS[riesgoActivo]?.[3] ?? '#a0a0a0' }}>{tipoInfo?.label}</div>
          <div className="map-info-mode-tag">{MODE_LABELS[mapMode]}</div>
        </div>
      </div>

      {pesos && onPesos && (riesgoActivo === 'triangulado' || riesgoActivo === 'cuadrante') && (
        <PanelPesos pesos={pesos} onCambio={onPesos} escenario={escenario} />
      )}

      <button className={`map-layers-btn ${panelAbierto ? 'active' : ''}`} onClick={() => setPanelAbierto(v => !v)} title="Capas del mapa">
        <Layers size={15} strokeWidth={1.6} />
        <span>Capas</span>
        {nActivas > 0 && <span className="map-layers-count">{nActivas}</span>}
      </button>
      {panelAbierto && catalogo && (
        <PanelCapas catalogo={catalogo} activas={activas} onToggle={alternarCapa}
                    onOpacidad={cambiarOpacidad} onCerrar={() => setPanelAbierto(false)} />
      )}

      <div className="map-controls">
        <button className="map-control-btn" onClick={() => mapRef.current?.zoomIn()} title="Acercar">+</button>
        <button className="map-control-btn" onClick={() => mapRef.current?.zoomOut()} title="Alejar">−</button>
        <div className="map-control-divider" />
        <button className="map-control-btn" onClick={() => mapRef.current?.fitBounds(COLOMBIA_BOUNDS, { padding: 20 })} title="Resetear vista">
          <Home size={13} strokeWidth={1.5} />
        </button>
      </div>

      {riesgoActivo === 'bivariado' ? (
        <div className="map-legend">
          <div className="map-legend-title">{hayTematicas ? 'Contorno · ' : ''}Riesgo × falta de capacidad</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, marginTop: 4 }}>
            <div style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)', fontSize: 10, color: 'var(--text-muted)' }}>falta de capacidad →</div>
            <div>
              <div role="img" aria-label="Leyenda bivariada 3 por 3" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 18px)', gap: 2 }}>
                {[2, 1, 0].flatMap(l => [0, 1, 2].map(r => (
                  <span key={`${l}${r}`} style={{ width: 18, height: 18, borderRadius: 2, background: BIVARIADO[l][r] }}
                    title={`Riesgo ${['bajo', 'medio', 'alto'][r]} · falta de capacidad ${['baja', 'media', 'alta'][l]}`} />
                )))}
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>riesgo A·E·V →</div>
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-secondary)', maxWidth: 110, lineHeight: 1.35, marginLeft: 6 }}>
              Rosa brillante (arriba a la derecha): riesgo alto <b>y</b> poca capacidad para responder.
            </div>
          </div>
        </div>
      ) : riesgoActivo === 'dominante' ? (
        <div className="map-legend">
          <div className="map-legend-title">{hayTematicas ? 'Contorno · ' : ''}Lo que más pesa</div>
          {Object.entries(NOMBRE_DOMINANTE).map(([k, n]) => (
            <div key={k} className="legend-dom">
              <span className="legend-dom-barra" style={{ background: `linear-gradient(90deg, #262626, ${COLOR_DOMINANTE[k]})` }} />
              <span className="legend-label">{n}</span>
            </div>
          ))}
          <div className="legend-gradient-labels"><span>riesgo bajo</span><span>alto</span></div>
        </div>
      ) : mapMode === 'calor' ? (
        <div className="map-legend">
          <div className="map-legend-title">{tipoInfo?.label}</div>
          <div className="legend-gradient" />
          <div className="legend-gradient-labels"><span>Bajo (0)</span><span>Alto (5)</span></div>
        </div>
      ) : (
        <div className="map-legend">
          <div className="map-legend-title">{hayTematicas ? 'Contorno · ' : ''}{tipoInfo?.label}</div>
          <div className="legend-items">
            {(riesgoActivo === 'cuadrante'
              ? ['Muy Alto', 'Alto', 'Medio', 'Bajo'].map(n => [n, NIVEL_COLORS_BY_RIESGO.cuadrante[n]])
              : Object.entries(NIVEL_COLORS_BY_RIESGO[riesgoActivo] ?? {}))
              .map(([n, c]) => (
                <div key={n} className="legend-item"><div className="legend-dot" style={{ background: c }} /><span className="legend-label">{tipoInfo?.nivelLabels?.[n] ?? n}</span></div>
              ))}
          </div>
          {hayTematicas && <div className="legend-nota">Las capas se ven completas; los municipios quedan como contorno de color.</div>}
        </div>
      )}
    </div>
  )
}
