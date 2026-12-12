/**
 * Ilustraciones SVG propias (trazo fino, `currentColor` + un acento) para las 4 preguntas
 * del navegador y sus filtros. Viewbox 64×64 para las preguntas y 32×32 para los filtros.
 */
const T = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }

// ── Preguntas (64×64) ─────────────────────────────────────────────────────────

/** ¿Dónde priorizar? — diana sobre un mapa plegado */
export function IlPriorizar({ acento = '#c8452f', ...p }) {
  return (
    <svg viewBox="0 0 64 64" {...p}>
      <path {...T} d="M6 16 L22 10 L42 16 L58 10 V48 L42 54 L22 48 L6 54 Z" opacity=".55" />
      <path {...T} d="M22 10 V48 M42 16 V54" opacity=".35" />
      <circle cx="34" cy="30" r="13" {...T} stroke={acento} />
      <circle cx="34" cy="30" r="7.5" {...T} stroke={acento} />
      <circle cx="34" cy="30" r="2.6" fill={acento} />
      <path {...T} d="M44 20 L54 10 M50 10 H54 V14" stroke={acento} />
    </svg>
  )
}

/** ¿Por qué? — triángulo A·E·V con capacidad al centro */
export function IlPorQue({ acento = '#e0a050', ...p }) {
  return (
    <svg viewBox="0 0 64 64" {...p}>
      <path {...T} d="M32 8 L56 50 H8 Z" opacity=".55" />
      <circle cx="32" cy="8" r="4.5" fill="#c8452f" />
      <circle cx="56" cy="50" r="4.5" fill="#e0a050" />
      <circle cx="8" cy="50" r="4.5" fill="#a97bb5" />
      <circle cx="32" cy="36" r="7" {...T} stroke="#6f86b0" strokeDasharray="2.5 2.5" />
      <circle cx="32" cy="36" r="2.4" fill={acento} />
      <path {...T} d="M32 13 V29 M51 47 L38 39 M13 47 L26 39" opacity=".4" />
    </svg>
  )
}

/** ¿Qué amenaza? — ladera, agua y llama */
export function IlAmenaza({ acento = '#c8452f', ...p }) {
  return (
    <svg viewBox="0 0 64 64" {...p}>
      <path {...T} d="M4 44 L22 16 L34 32 L42 22 L60 44" opacity=".6" />
      <circle cx="28" cy="38" r="2" fill="currentColor" opacity=".6" />
      <circle cx="33" cy="42" r="1.5" fill="currentColor" opacity=".6" />
      <path {...T} stroke="#4a90d9" d="M4 52 Q10 48 16 52 T28 52 T40 52 T52 52 T62 52" />
      <path {...T} stroke="#4a90d9" d="M8 58 Q14 54 20 58 T32 58 T44 58 T56 58" opacity=".6" />
      <path {...T} stroke={acento} d="M50 36 C46 30 52 26 50 20 C56 24 58 30 55 36 C54 33 52 33 50 36 Z" />
    </svg>
  )
}

/** ¿Qué está en juego? — frailejón, persona y agua */
export function IlEnJuego({ acento = '#7fb487', ...p }) {
  return (
    <svg viewBox="0 0 64 64" {...p}>
      <path {...T} stroke={acento} d="M20 54 V28" />
      <path {...T} stroke={acento} d="M20 28 C14 22 12 16 14 10 M20 28 C26 22 28 16 26 10 M20 28 C20 20 20 14 20 8 M20 30 C14 28 10 24 8 18 M20 30 C26 28 30 24 32 18" />
      <circle cx="44" cy="24" r="4.5" {...T} />
      <path {...T} d="M44 29 V42 M44 33 L37 38 M44 33 L51 38 M44 42 L39 52 M44 42 L49 52" />
      <path {...T} stroke="#4a90d9" d="M4 58 Q12 55 20 58 T36 58 T52 58 T62 58" />
    </svg>
  )
}

// ── Filtros (32×32) ───────────────────────────────────────────────────────────
const F = p => ({ viewBox: '0 0 32 32', width: 22, height: 22, ...p })

export const IcCuadrante = p => (
  <svg {...F(p)}><rect x="4" y="4" width="11" height="11" rx="2" fill="#c8452f" /><rect x="17" y="4" width="11" height="11" rx="2" fill="#e0a050" />
    <rect x="4" y="17" width="11" height="11" rx="2" fill="#6f86b0" /><rect x="17" y="17" width="11" height="11" rx="2" fill="#8fa39a" /></svg>
)
export const IcDominante = p => (
  <svg {...F(p)}><path d="M16 4 L28 26 H4 Z" {...T} opacity=".5" /><path d="M16 4 L22 15 H10 Z" fill="#c8452f" />
    <path d="M22 15 L28 26 H16 Z" fill="#e0a050" opacity=".8" /><path d="M10 15 L16 26 H4 Z" fill="#a97bb5" opacity=".8" /></svg>
)
export const IcComp = ({ letra, color, ...p }) => (
  <svg {...F(p)}><circle cx="16" cy="16" r="12" fill={color} opacity=".18" /><circle cx="16" cy="16" r="12" {...T} stroke={color} />
    <text x="16" y="21" textAnchor="middle" fontSize="13" fontWeight="700" fill={color} fontFamily="inherit">{letra}</text></svg>
)
export const IcDeslizamiento = p => (
  <svg {...F(p)}><path {...T} d="M3 26 L14 8 L22 18 L29 26" /><path {...T} stroke="#bd7341" d="M14 8 C16 14 18 17 24 21" />
    <circle cx="21" cy="24" r="1.8" fill="#bd7341" /><circle cx="25.5" cy="25" r="1.3" fill="#bd7341" /><circle cx="17.5" cy="22" r="1.2" fill="#bd7341" /></svg>
)
export const IcInundacion = p => (
  <svg {...F(p)}><path {...T} d="M8 18 V12 L16 6 L24 12 V18" /><path {...T} d="M13 18 V14 H19 V18" opacity=".6" />
    <path {...T} stroke="#4a90d9" d="M3 20 Q7 17 11 20 T19 20 T27 20 T31 20" /><path {...T} stroke="#4a90d9" d="M3 26 Q7 23 11 26 T19 26 T27 26 T31 26" /></svg>
)
export const IcIncendio = p => (
  <svg {...F(p)}><path {...T} d="M6 28 L10 18 L14 28 Z M18 28 L23 15 L28 28 Z" opacity=".55" />
    <path {...T} stroke="#ff7a2f" d="M15 22 C11 17 16 13 14 6 C20 10 23 16 20 22 C19 19 17 19 15 22 Z" /></svg>
)
export const IcSequia = p => (
  <svg {...F(p)}><circle cx="23" cy="9" r="4" {...T} stroke="#e0a050" /><path {...T} stroke="#e0a050" d="M23 2 V3 M30 9 H29 M28 4 L27 5 M28 14 L27 13" />
    <path {...T} d="M3 20 H29 M7 20 L10 25 L8 29 M16 20 L14 24 L17 28 M24 20 L22 23 L25 26" /></svg>
)
export const IcCalor = p => (
  <svg {...F(p)}><path {...T} d="M14 5 A3 3 0 0 1 20 5 V18 A6 6 0 1 1 14 18 Z" /><circle cx="17" cy="23" r="3.2" fill="#e8804a" />
    <path {...T} stroke="#e8804a" d="M17 20 V11" /><path {...T} d="M24 8 H27 M24 12 H26" opacity=".6" /></svg>
)
export const IcParamo = p => (
  <svg {...F(p)}><path {...T} stroke="#7b5ea7" d="M13 29 V15" /><path {...T} stroke="#7b5ea7" d="M13 15 C9 12 8 8 9 4 M13 15 C17 12 18 8 17 4 M13 15 V3 M13 16 C9 15 6 12 5 9 M13 16 C17 15 20 12 21 9" />
    <path {...T} d="M18 29 L24 20 L30 29" opacity=".5" /></svg>
)
export const IcProtegida = p => (
  <svg {...F(p)}><path {...T} stroke="#2f7d4f" d="M16 3 L27 7 V15 C27 22 22 27 16 29 C10 27 5 22 5 15 V7 Z" />
    <path {...T} stroke="#2f7d4f" d="M11 18 C11 12 16 10 21 10 C21 16 18 20 11 18 Z M11 18 L17 13" /></svg>
)
export const IcHumedal = p => (
  <svg {...F(p)}><path {...T} stroke="#4aa3c9" d="M3 24 Q8 21 13 24 T23 24 T31 24" /><path {...T} stroke="#4aa3c9" d="M6 29 Q11 26 16 29 T26 29" opacity=".6" />
    <path {...T} stroke="#7fb487" d="M10 22 V8 M14 22 V11 M20 22 V6 M24 22 V12" /><ellipse cx="20" cy="6" rx="1.4" ry="3" fill="#a07a50" /></svg>
)
export const IcEtnico = p => (
  <svg {...F(p)}><path {...T} stroke="#b5523b" d="M4 18 L16 5 L28 18" /><path {...T} stroke="#b5523b" d="M7 15 V28 H25 V15" />
    <path {...T} d="M14 28 V21 H18 V28" opacity=".6" /><path {...T} d="M10 10 L8 7 M22 10 L24 7" opacity=".5" /></svg>
)
export const IcPoblacion = p => (
  <svg {...F(p)}><circle cx="10" cy="8" r="3" {...T} /><circle cx="21" cy="8" r="3" {...T} /><path {...T} d="M5 20 C5 14 15 14 15 20 M16 20 C16 14 26 14 26 20" />
    <path {...T} stroke="#4a90d9" d="M2 25 Q7 22 12 25 T22 25 T30 25" /></svg>
)
export const IcColombia = p => (
  <svg {...F(p)}><path {...T} d="M11 3 L19 5 L21 10 L27 12 L28 19 L23 24 L22 29 L17 26 L13 28 L9 22 L4 19 L6 12 L5 7 Z" /></svg>
)

/** ¿Qué tan seguro es el puesto? — dado con barras de intervalo */
export function IlIncertidumbre({ acento = '#c8452f', ...p }) {
  return (
    <svg viewBox="0 0 64 64" {...p}>
      <rect x="6" y="8" width="22" height="22" rx="4" {...T} opacity=".6" transform="rotate(-10 17 19)" />
      <circle cx="13" cy="15" r="1.6" fill="currentColor" opacity=".6" />
      <circle cx="21" cy="23" r="1.6" fill="currentColor" opacity=".6" />
      <path {...T} d="M36 16 H58 M40 28 H54 M34 40 H60 M42 52 H50" opacity=".35" />
      <path {...T} d="M36 13 V19 M58 13 V19 M34 37 V43 M60 37 V43" opacity=".35" />
      <circle cx="46" cy="16" r="3" fill={acento} />
      <circle cx="47" cy="28" r="3" fill={acento} />
      <circle cx="45" cy="40" r="3" fill="currentColor" opacity=".7" />
      <circle cx="46" cy="52" r="3" fill="currentColor" opacity=".7" />
      <path {...T} d="M8 48 Q16 36 24 48 T40 48" stroke={acento} opacity=".8" />
    </svg>
  )
}
