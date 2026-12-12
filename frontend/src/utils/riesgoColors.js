// Definición de tipos de riesgo y sistema de colores
// Principio: color más oscuro = más riesgo, color más claro = menos riesgo

// ── Escalas secuenciales por tipo (Muy Bajo → Bajo → Medio → Alto → Muy Alto) ──
// Index: 0=Sin datos, 1=Bajo, 2=Medio, 3=Alto, 4=Muy Alto
export const SCALE_ARRAYS = {
  riesgo_compuesto: ['#f0ede3', '#c8c4aa', '#9c9483', '#6b6050', '#413931'],
  triangulado:      ['#f5efe0', '#d4c49a', '#b4a070', '#7d6640', '#4a3820'],
  bivariado:        ['#f5efe0', '#d4c49a', '#b4a070', '#7d6640', '#4a3820'],
  // Cuadrantes (categórico): Bajo=P4 Monitoreo, Medio=P3 Fortalecimiento, Alto=P2 Acompañamiento, Muy Alto=P1 Urgente
  cuadrante:        ['#8fa39a', '#6f86b0', '#e0a050', '#c8452f', '#7a2a1c'],
  inundacion:       ['#e8f5e0', '#cde6bd', '#9cac8b', '#5a8a60', '#2d4d35'],
  deslizamiento:    ['#f5e8d8', '#dba878', '#bd7341', '#945220', '#624129'],
  incendio:         ['#fef1e8', '#fdcba0', '#fd7647', '#b84820', '#6b2210'],
  sequia:           ['#faf3e3', '#eebd7b', '#c99040', '#8c5e20', '#4d3010'],
  evento_extremo:   ['#fce8f0', '#f69cb4', '#d55a7b', '#8a3060', '#3f3760'],
  ipm:              ['#eeece5', '#b4b49c', '#808070', '#585548', '#3a3530'],
  temperatura:      ['#fef6ee', '#f5d4a0', '#eebd7b', '#c07040', '#7a3020'],
  tcncc_riesgo:     ['#f3ecf5', '#d6b9dc', '#a97bb5', '#74488a', '#3f2350'],
  mov_masa_sgc:     ['#f5e8d8', '#dba878', '#bd7341', '#945220', '#624129'],
  exposicion_ecosistemica: ['#e9f3ea', '#b9d9bb', '#7fb487', '#467f55', '#204a30'],
  dominante:        ['#2a2a2a', '#555555', '#888888', '#bbbbbb', '#eeeeee'],
  comp_A:           ['#f7e3de', '#e8a596', '#d26a55', '#a83a26', '#5e1a10'],
  comp_E:           ['#faeedd', '#f1cd94', '#e0a050', '#a86e22', '#5a3a0e'],
  comp_V:           ['#f1e8f4', '#d3b6dc', '#a97bb5', '#74488a', '#3f2350'],
  comp_C:           ['#e6ebf3', '#b4c1d8', '#8095bb', '#506696', '#25365c'],
  sequia_fisica:    ['#faf3e3', '#eebd7b', '#c99040', '#8c5e20', '#4d3010'],
  pob_inundada:     ['#e3eef9', '#a9c9ec', '#6aa1db', '#2f6db5', '#173a68'],
  calentamiento_2100: ['#fde9d9', '#f6b989', '#e8804a', '#c04a26', '#7a2412'],
  brecha_capacidad: ['#eef1f5', '#bcc6d4', '#8595ad', '#566682', '#2c3850'],
  departamentos:    ['#f0ede3', '#c8c4aa', '#9c9483', '#6b6050', '#413931'],
}

// Orden canónico de niveles
export const NIVELES_ORDEN = ['Sin datos', 'Bajo', 'Medio', 'Alto', 'Muy Alto']

// Mapeo nivel → índice en SCALE_ARRAYS (0=Bajo, 1=Medio, 2=Alto, 3=Muy Alto)
const NIVEL_TO_IDX = { 'Sin datos': null, 'Bajo': 0, 'Medio': 1, 'Alto': 2, 'Muy Alto': 3 }

// ── Color especial para sin datos ──
export const SIN_DATOS_COLOR = '#4a4a4a'

// ── Color de indicador de selección activa ──
export const SELECTED_INDICATOR = '#f8eee4'

// ── NIVEL_COLORS_BY_RIESGO: objeto anidado [riesgo][nivel] → color hex ──
export const NIVEL_COLORS_BY_RIESGO = Object.fromEntries(
  Object.entries(SCALE_ARRAYS).map(([riesgo, scale]) => [
    riesgo,
    {
      'Sin datos': SIN_DATOS_COLOR,
      'Bajo':      scale[0],
      'Medio':     scale[1],
      'Alto':      scale[2],
      'Muy Alto':  scale[3],
    },
  ])
)

// ── Helpers ──

/** Obtiene el color de nivel para un tipo de riesgo específico */
export function getNivelColor(riesgo, nivel) {
  return NIVEL_COLORS_BY_RIESGO[riesgo]?.[nivel] ?? SIN_DATOS_COLOR
}

/** Obtiene el background semitransparente para un nivel badge */
export function getNivelBg(riesgo, nivel) {
  const col = getNivelColor(riesgo, nivel)
  return `${col}28`
}

/** Obtiene el color de texto sobre un badge de nivel (claro u oscuro según luminancia) */
export function getNivelTextColor(riesgo, nivel) {
  const col = getNivelColor(riesgo, nivel)
  // Si es sin datos (gris oscuro), usar texto claro
  if (!col || col === SIN_DATOS_COLOR) return '#a0a0a0'
  // Extraer luminancia aproximada del hex
  const r = parseInt(col.slice(1, 3), 16) / 255
  const g = parseInt(col.slice(3, 5), 16) / 255
  const b = parseInt(col.slice(5, 7), 16) / 255
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return lum > 0.55 ? '#262626' : '#f8f8f8'
}

/** Devuelve estilos inline para un badge de nivel (dinámico por riesgo) */
export function nivelBadgeStyle(riesgo, nivel) {
  const col = getNivelColor(riesgo, nivel)
  return {
    background: `${col}28`,
    color: getNivelTextColor(riesgo, nivel),
    border: `1px solid ${col}50`,
  }
}

// ── Definición de tipos de riesgo ──
// color = step[2] (Medio) de la escala para uso en íconos/tabs activos
export const TIPOS_RIESGO = {
  riesgo_compuesto: {
    label: 'Amenaza Observada',
    icon: 'Zap',
    field: 'idx_riesgo_compuesto',
    nivel: 'nivel_riesgo_compuesto',
    color: '#9c9483',   // Medio de escala olive gray
    scale: SCALE_ARRAYS.riesgo_compuesto,
    description: 'Emergencias UNGRD por habitante (2019–2024), ponderadas por tipo',
  },
  inundacion: {
    label: 'Inundación',
    icon: 'Waves',
    field: 'idx_inundacion',
    nivel: 'nivel_inundacion',
    color: '#9cac8b',   // Medio de escala cool green
    scale: SCALE_ARRAYS.inundacion,
    description: 'Desbordamiento de ríos y lluvias extremas',
  },
  deslizamiento: {
    label: 'Deslizamiento',
    icon: 'Mountain',
    field: 'idx_deslizamiento',
    nivel: 'nivel_deslizamiento',
    color: '#bd7341',   // Medio de escala earth brown
    scale: SCALE_ARRAYS.deslizamiento,
    description: 'Movimientos en masa y remoción de suelos',
  },
  incendio: {
    label: 'Incendio',
    icon: 'Flame',
    field: 'idx_incendio',
    nivel: 'nivel_incendio',
    color: '#fd7647',   // Medio de escala fire orange
    scale: SCALE_ARRAYS.incendio,
    description: 'Incendios forestales y de cobertura vegetal',
  },
  sequia: {
    label: 'Sequía',
    icon: 'Sun',
    field: 'idx_sequia',
    nivel: 'nivel_sequia',
    color: '#c99040',   // Medio de escala dry amber
    scale: SCALE_ARRAYS.sequia,
    description: 'Déficit hídrico y períodos secos prolongados',
  },
  evento_extremo: {
    label: 'Vientos/Temporal',
    icon: 'Wind',
    field: 'idx_evento_extremo',
    nivel: 'nivel_evento_extremo',
    color: '#d55a7b',   // Medio de escala storm purple
    scale: SCALE_ARRAYS.evento_extremo,
    description: 'Vientos fuertes, granizo y tormentas eléctricas',
  },
  triangulado: {
    label: 'Índice A·E·V·C',
    icon: 'Triangle',
    field: 'idx_triangulado',
    nivel: 'nivel_triangulado',
    color: '#b4a070',
    scale: SCALE_ARRAYS.triangulado,
    description: 'Índice de priorización: media geométrica de Amenaza, Exposición y Vulnerabilidad, ajustada por Capacidad de respuesta (IPCC AR6). Percentil nacional ×5',
  },
  dominante: { label: 'Lo que más pesa', icon: 'Triangle', field: 'idx_dominante', nivel: 'nivel_dominante',
    color: '#e0a050', scale: SCALE_ARRAYS.dominante, description: 'Componente dominante del riesgo' },
  comp_A: { label: 'Amenaza (A)', icon: 'Triangle', field: 'idx_comp_A', nivel: 'nivel_comp_A', color: '#d26a55',
    scale: SCALE_ARRAYS.comp_A, description: 'Componente de amenaza del índice (percentil nacional)' },
  comp_E: { label: 'Exposición (E)', icon: 'Triangle', field: 'idx_comp_E', nivel: 'nivel_comp_E', color: '#e0a050',
    scale: SCALE_ARRAYS.comp_E, description: 'Componente de exposición del índice (percentil nacional)' },
  comp_V: { label: 'Vulnerabilidad (V)', icon: 'Triangle', field: 'idx_comp_V', nivel: 'nivel_comp_V', color: '#a97bb5',
    scale: SCALE_ARRAYS.comp_V, description: 'Componente de vulnerabilidad del índice (percentil nacional)' },
  comp_C: { label: 'Capacidad (C)', icon: 'Triangle', field: 'idx_comp_C', nivel: 'nivel_comp_C', color: '#8095bb',
    scale: SCALE_ARRAYS.comp_C, description: 'Capacidad de respuesta (más = mejor)' },
  sequia_fisica: { label: 'Sequía', icon: 'Sun', field: 'idx_sequia_fisica', nivel: 'nivel_sequia_fisica', color: '#c99040',
    scale: SCALE_ARRAYS.sequia_fisica, description: 'Frecuencia de sequía severa (PDSI ≤ −3), 2000–2024 — TerraClimate' },
  pob_inundada: { label: 'Población expuesta', icon: 'Users', field: 'idx_pob_inundada', nivel: 'nivel_pob_inundada', color: '#6aa1db',
    scale: SCALE_ARRAYS.pob_inundada, description: '% de habitantes en áreas inundadas por La Niña (WorldPop ∩ IDEAM)' },
  calentamiento_2100: {
    label: 'Calentamiento 2071–2100',
    icon: 'Thermometer',
    field: 'idx_calentamiento_2100',
    nivel: 'nivel_calentamiento_2100',
    color: '#e8804a',
    scale: SCALE_ARRAYS.calentamiento_2100,
    description: 'Aumento proyectado de la temperatura media (°C) en 2071–2100 frente a 1971–2000 — IDEAM, escenario multimodelo',
  },
  bivariado: {
    label: 'Riesgo × falta de capacidad',
    icon: 'Target',
    field: 'idx_triangulado',
    nivel: 'nivel_triangulado',
    color: '#c8452f',
    scale: SCALE_ARRAYS.bivariado,
    description: 'Mapa bivariado 3×3: terciles del riesgo A·E·V frente a terciles de la falta de capacidad (1 − C)',
  },
  cuadrante: {
    label: 'Cuadrante de Prioridad',
    icon: 'Target',
    field: 'idx_cuadrante',
    nivel: 'nivel_cuadrante',
    color: '#e0a050',
    scale: SCALE_ARRAYS.cuadrante,
    description: 'Riesgo (A·E·V) frente a capacidad de respuesta: P1 inversión urgente, P2 acompañamiento técnico, P3 fortalecimiento institucional, P4 monitoreo',
    nivelLabels: {
      'Muy Alto': 'P1 · Inversión urgente',
      'Alto': 'P2 · Acompañamiento técnico',
      'Medio': 'P3 · Fortalecimiento institucional',
      'Bajo': 'P4 · Monitoreo',
      'Sin datos': 'Sin datos',
    },
  },

  ipm: {
    label: 'Pobreza Multidim.',
    icon: 'Users',
    field: 'idx_ipm',
    nivel: 'nivel_ipm',
    color: '#808070',   // Medio de escala cool olive
    scale: SCALE_ARRAYS.ipm,
    description: 'Índice de Pobreza Multidimensional Censal 2018 (DANE)',
  },
  tcncc_riesgo: {
    label: 'Riesgo CC (TCNCC)',
    icon: 'ShieldAlert',
    field: 'idx_tcncc_riesgo',
    nivel: 'nivel_tcncc_riesgo',
    color: '#a97bb5',
    scale: SCALE_ARRAYS.tcncc_riesgo,
    description: 'Índice de riesgo por cambio climático — Tercera Comunicación Nacional (IDEAM, 2017)',
  },
  mov_masa_sgc: {
    label: 'Amenaza Mov. en Masa',
    icon: 'Mountain',
    field: 'idx_mov_masa_sgc',
    nivel: 'nivel_mov_masa_sgc',
    color: '#bd7341',
    scale: SCALE_ARRAYS.mov_masa_sgc,
    description: '% del área municipal en amenaza alta o muy alta por movimientos en masa (SGC 1:100.000)',
  },
  exposicion_ecosistemica: {
    label: 'Exposición Ecosistémica',
    icon: 'Leaf',
    field: 'idx_exposicion_ecosistemica',
    nivel: 'nivel_exposicion_ecosistemica',
    color: '#7fb487',
    scale: SCALE_ARRAYS.exposicion_ecosistemica,
    description: '% del área municipal en áreas protegidas, páramos o humedales',
  },
  brecha_capacidad: {
    label: 'Brecha de Capacidad',
    icon: 'Gauge',
    field: 'idx_brecha_capacidad',
    nivel: 'nivel_brecha_capacidad',
    color: '#8595ad',
    scale: SCALE_ARRAYS.brecha_capacidad,
    description: '1 − capacidad adaptativa (TCNCC 2017): mayor valor = menor capacidad de respuesta',
},
}

// ── Shim de compatibilidad (deprecado — usar NIVEL_COLORS_BY_RIESGO) ──
export const NIVEL_COLORS = NIVEL_COLORS_BY_RIESGO.riesgo_compuesto

// ── Shim NIVEL_BG / NIVEL_TEXT_COLORS para componentes no migrados aún ──
export const NIVEL_BG = Object.fromEntries(
  NIVELES_ORDEN.map(n => [n, getNivelBg('riesgo_compuesto', n)])
)
export const NIVEL_TEXT_COLORS = Object.fromEntries(
  NIVELES_ORDEN.map(n => [n, getNivelTextColor('riesgo_compuesto', n)])
)

// ── Colores para comparación multi-municipio ──
// Uno por familia de escala, posición Alto (index 2)
export const COMPARE_COLORS = [
  '#9c9483',  // riesgo_compuesto Medio (olive gray)
  '#bd7341',  // deslizamiento Medio (earth brown)
  '#d55a7b',  // evento_extremo Medio (storm purple)
  '#5a8a60',  // inundacion Alto (cool green)
]

// ── Colores para serie temporal (una línea por tipo de evento) ──
export const SERIE_COLORS = {
  inundacion:     '#5a8a60',  // inundacion Alto
  deslizamiento:  '#945220',  // deslizamiento Alto
  incendio:       '#fd7647',  // incendio Medio (vívido)
  sequia:         '#c99040',  // sequia Medio
  evento_extremo: '#8a3060',  // evento_extremo Alto
}

/**
 * Convierte un índice 0-5 a texto de nivel
 */
export function idxToNivel(idx) {
  if (idx === null || idx === undefined || isNaN(idx)) return 'Sin datos'
  const v = Number(idx)
  if (v <= 0)   return 'Sin datos'
  if (v < 1.5)  return 'Bajo'
  if (v < 2.5)  return 'Medio'
  if (v < 3.5)  return 'Alto'
  return 'Muy Alto'
}

/**
 * Convierte un índice 0-5 a color hex para un tipo de riesgo dado
 */
export function idxToColor(idx, riesgo = 'riesgo_compuesto') {
  const nivel = idxToNivel(idx)
  return getNivelColor(riesgo, nivel)
}
