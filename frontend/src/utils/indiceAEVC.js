/**
 * Recalcula en el navegador el índice A·E·V·C (v2) con pesos elegidos por el usuario.
 * Debe replicar pipeline/p87_indice_v2.py (calcular + clasificar):
 *   L    = 1 − C + 1/n                       (falta de capacidad)
 *   R    = exp( Σ w_k · ln(max(k, 0.001)) / Σ w_k ),  k ∈ {A, E, V, L}
 *   idx  = rango percentil(R) × 5
 *   P1 = 10 % superior de R · P2 = riesgo A·E·V ≥ p66,7 con C ≥ mediana · P3 = C < mediana · P4 = resto
 */
export const PESOS_DEFECTO = { A: 1, E: 1, V: 1, L: 1 }
const DIMS = ['A', 'E', 'V', 'L']

const NIVEL = v => (v == null || isNaN(v) || v === 0) ? 'Sin datos'
  : v <= 1 ? 'Bajo' : v <= 2.5 ? 'Medio' : v <= 4 ? 'Alto' : 'Muy Alto'
const NIVEL_CUAD = { 1: 'Muy Alto', 2: 'Alto', 3: 'Medio', 4: 'Bajo' }
const NOMBRE_CUAD = {
  1: 'Prioridad 1 · Inversión urgente', 2: 'Prioridad 2 · Acompañamiento técnico',
  3: 'Prioridad 3 · Fortalecimiento institucional', 4: 'Prioridad 4 · Monitoreo',
}

function rangoPct(valores) {
  // rango promedio (como pandas rank(pct=True, method='average'))
  const idx = valores.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])
  const out = new Array(valores.length)
  for (let i = 0; i < idx.length;) {
    let j = i
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++
    const r = ((i + 1) + (j + 1)) / 2 / valores.length
    for (let k = i; k <= j; k++) out[idx[k][1]] = r
    i = j + 1
  }
  return out
}

function cuantil(arr, q) {
  const s = [...arr].sort((a, b) => a - b)
  const pos = (s.length - 1) * q
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}

export function esDefecto(p) {
  return Object.keys(PESOS_DEFECTO).every(k => Math.abs((p[k] ?? 0) - PESOS_DEFECTO[k]) < 1e-9)
}

const lg = v => Math.log(Math.max(v, 1e-3))

export function recalcularAEVC(geojson, pesos) {
  if (!geojson || esDefecto(pesos)) return geojson
  const feats = geojson.features
  const n = feats.length
  const ok = feats.map(f => ['A', 'E', 'V', 'C'].every(k => f.properties?.[k] != null))
  const sw = DIMS.reduce((s, k) => s + pesos[k], 0) || 1
  const R = feats.map((f, i) => {
    if (!ok[i]) return null
    const p = { ...f.properties, L: 1 - f.properties.C + 1 / n }
    return Math.exp(DIMS.reduce((s, k) => s + pesos[k] * lg(p[k]), 0) / sw)
  })
  const validos = R.map((v, i) => [v, i]).filter(([v]) => v != null)
  const pct = rangoPct(validos.map(([v]) => v))
  const idx = new Array(n).fill(null)
  validos.forEach(([, i], k) => { idx[i] = Math.round(pct[k] * 500) / 100 })
  const ranking = new Array(n).fill(null)
  ;[...validos].sort((a, b) => b[0] - a[0]).forEach(([, i], k) => { ranking[i] = k + 1 })
  const raev = feats.map((f, i) => ok[i] ? Math.exp((lg(f.properties.A) + lg(f.properties.E) + lg(f.properties.V)) / 3) : null)
  const umbralR = cuantil(raev.filter(v => v != null), 2 / 3)
  const medC = cuantil(feats.filter((_, i) => ok[i]).map(f => f.properties.C), 0.5)
  const corteP1 = Math.round(n * 0.10)

  return {
    ...geojson,
    features: feats.map((f, i) => {
      if (!ok[i]) return f
      const p = f.properties
      const baja = p.C < medC
      const cuad = ranking[i] <= corteP1 ? 1 : (raev[i] >= umbralR && !baja) ? 2 : baja ? 3 : 4
      return {
        ...f,
        properties: {
          ...p,
          R: R[i], R_aj: R[i], ranking_nacional: ranking[i],
          idx_triangulado: idx[i], nivel_triangulado: NIVEL(idx[i]),
          cuadrante: cuad, idx_cuadrante: 5 - cuad, nivel_cuadrante: NIVEL_CUAD[cuad],
          cuadrante_nombre: NOMBRE_CUAD[cuad],
        },
      }
    }),
  }
}

/**
 * Escenario climático (pipeline/p88_escenarios.py): sustituye el índice y el cuadrante
 * actuales por los proyectados a 2011–2040 ('2040') o 2071–2100 ('2100').
 * Solo cambia la amenaza climática; E, V y C se mantienen en sus valores actuales.
 */
export function aplicarEscenario(geojson, escenario) {
  if (!geojson || escenario === 'actual') return geojson
  const s = escenario
  return {
    ...geojson,
    features: geojson.features.map(f => {
      const p = f.properties
      if (p[`idx_aevc_${s}`] == null) return f
      const cuad = p[`cuadrante_${s}`]
      const idx = p[`idx_aevc_${s}`]
      return {
        ...f,
        properties: {
          ...p, idx_triangulado: idx, nivel_triangulado: NIVEL(idx), ranking_nacional: p[`ranking_nacional_${s}`],
          cuadrante: cuad, idx_cuadrante: 5 - cuad, nivel_cuadrante: NIVEL_CUAD[cuad], cuadrante_nombre: NOMBRE_CUAD[cuad],
          A: p[`A_${s}`] ?? p.A, escenario: s,
        },
      }
    }),
  }
}
