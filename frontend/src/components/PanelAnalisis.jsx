import { useState, useMemo } from 'react'
import {
  ChevronDown, ChevronUp, BarChart2, BookOpen, FlaskConical, Database,
  TrendingUp, AlertTriangle, Info,
} from 'lucide-react'
import { TIPOS_RIESGO, SCALE_ARRAYS } from '../utils/riesgoColors'

// ── Sección colapsable interna ────────────────────────────────────────────────
function Seccion({ titulo, icon: Icon, abierto, onToggle, children }) {
  return (
    <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: abierto ? 14 : 0 }}>
      <button
        onClick={onToggle}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 7,
          background: 'none', border: 'none', cursor: 'pointer',
          padding: '12px 0', fontFamily: 'var(--font-sans)',
          textAlign: 'left',
        }}
      >
        {Icon && <Icon size={12} strokeWidth={1.8} color="var(--text-muted)" style={{ flexShrink: 0 }} />}
        <span style={{
          flex: 1, fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.07em', color: 'var(--text-secondary)',
        }}>
          {titulo}
        </span>
        {abierto
          ? <ChevronUp size={13} color="var(--text-muted)" strokeWidth={1.8} style={{ flexShrink: 0 }} />
          : <ChevronDown size={13} color="var(--text-muted)" strokeWidth={1.8} style={{ flexShrink: 0 }} />}
      </button>
      {abierto && <div style={{ paddingBottom: 4 }}>{children}</div>}
    </div>
  )
}

// ── Dato estadístico ──────────────────────────────────────────────────────────
function StatRow({ label, value, sub, color }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
      padding: '5px 0', borderBottom: '1px solid var(--border)',
    }}>
      <span style={{ fontSize: 11, color: 'var(--text-secondary)', flex: 1, paddingRight: 8 }}>{label}</span>
      <div style={{ textAlign: 'right' }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: color || 'var(--text-primary)' }}>{value}</span>
        {sub && <span style={{ fontSize: 9, color: 'var(--text-disabled)', marginLeft: 4 }}>{sub}</span>}
      </div>
    </div>
  )
}

// ── Nota de fuente ────────────────────────────────────────────────────────────
function Fuente({ children }) {
  return (
    <div style={{
      marginTop: 8, padding: '6px 10px',
      background: 'var(--bg-elevated)', border: '1px solid var(--border)',
      borderRadius: 6, fontSize: 10, color: 'var(--text-disabled)', lineHeight: 1.5,
    }}>
      {children}
    </div>
  )
}

// ── Hallazgo clave ────────────────────────────────────────────────────────────
function Hallazgo({ children }) {
  return (
    <div style={{
      display: 'flex', gap: 8, padding: '7px 10px',
      background: 'var(--bg-elevated)', border: '1px solid var(--border)',
      borderRadius: 6, marginBottom: 6,
    }}>
      <TrendingUp size={11} strokeWidth={1.8} color="var(--text-muted)" style={{ marginTop: 2, flexShrink: 0 }} />
      <span style={{ fontSize: 11, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{children}</span>
    </div>
  )
}

// ── Contenido por tipo de mapa ────────────────────────────────────────────────
const CONTENIDO = {
  ipm: {
    descripcion: 'Índice de Pobreza Multidimensional Censal 2018 elaborado por el DANE. Mide privaciones simultáneas en educación, salud, trabajo, condiciones de vivienda y niñez.',
    estadisticas: [
      { label: 'Municipio con menor IPM', value: '4.5%', sub: 'Sabaneta, Ant.' },
      { label: 'Municipio con mayor IPM', value: '94.8%', sub: 'Cumaribo, Vic.' },
      { label: 'Promedio nacional aprox.', value: '~36%', sub: 'estimado' },
      { label: 'Municipios con IPM > 70%', value: '~180', sub: 'municipios' },
      { label: 'Brecha máxima campo/ciudad', value: '> 50 pp', sub: 'en algunos municipios' },
    ],
    hallazgos: [
      'Chocó, La Guajira, Vichada, Vaupés y Amazonas concentran los IPM más altos del país, todos por encima del 75%.',
      'El cinturón metropolitano de Antioquia y la sabana de Bogotá tienen los IPM más bajos (< 15%), contrastando con municipios rurales vecinos.',
      'La brecha urbano-rural es el factor estructural más determinante: las cabeceras pueden tener IPM 40–60 puntos porcentuales menor que la zona rural del mismo municipio.',
      'Los municipios con alto IPM y alta amenaza física (inundaciones o deslizamientos) constituyen los territorios de mayor riesgo compuesto real — véase el Índice Triangulado.',
    ],
    metodologia: [
      { label: 'Dimensiones', value: '5', sub: 'educación, salud, trabajo, vivienda, niñez' },
      { label: 'Variables privación', value: '15', sub: 'indicadores binarios' },
      { label: 'Umbral pobreza', value: '≥ 33%', sub: 'de privaciones simultáneas' },
      { label: 'Normalización (escala 0–5)', value: 'ipm_total / 100 × 5', sub: 'para comparación cruzada' },
    ],
    fuentes: [
      { titulo: 'DANE — Censo Nacional de Población y Vivienda 2018', url: 'https://www.dane.gov.co/index.php/estadisticas-por-tema/pobreza-y-condiciones-de-vida/pobreza-multidimensional' },
      { titulo: 'Datos publicados: IPM Municipal, Cabecera y Rural', url: null },
    ],
  },
  triangulado: {
    descripcion: 'Índice sintético que pondera amenaza física (UNGRD), vulnerabilidad socioeconómica (IPM DANE) y estrés térmico (IDEAM) para identificar los territorios de mayor riesgo climático integral.',
    estadisticas: [
      { label: 'Ponderación IPM', value: '30%' },
      { label: 'Ponderación Inundación', value: '20%' },
      { label: 'Ponderación Deslizamiento', value: '20%' },
      { label: 'Ponderación Temperatura', value: '15%' },
      { label: 'Ponderación Incendio', value: '10%' },
      { label: 'Ponderación Evento Extremo', value: '5%' },
    ],
    hallazgos: [
      'Los municipios con mayor riesgo triangulado no son necesariamente los que registran más eventos UNGRD, sino aquellos donde la alta amenaza coincide con alta pobreza y estrés térmico.',
      'El Pacífico colombiano y las zonas de piedemonte amazónico presentan los valores más altos del índice triangulado.',
      'Las ciudades capitales tienen bajo índice triangulado a pesar de registrar muchos eventos, debido a su menor IPM.',
    ],
    metodologia: [
      { label: 'Escala de todos los índices componentes', value: '0 – 5' },
      { label: 'Fórmula', value: 'Σ(índice × peso)', sub: 'suma ponderada' },
      { label: 'Municipios con datos completos', value: '> 1 100', sub: 'de 1 107 total' },
    ],
    fuentes: [
      { titulo: 'UNGRD — Unidad Nacional para la Gestión del Riesgo (datos.gov.co)', url: null },
      { titulo: 'DANE — IPM Censal 2018', url: null },
      { titulo: 'IDEAM — Normales Climatológicas', url: null },
    ],
  },
  riesgo_compuesto: {
    descripcion: 'Índice compuesto de amenaza física basado exclusivamente en registros históricos de eventos desastrosos del UNGRD (2019–2026). Normalizado al percentil 95 de cada categoría.',
    estadisticas: [
      { label: 'Período de registro', value: '2019–2026', sub: '7 años' },
      { label: 'Total eventos registrados', value: '> 80 000', sub: 'en toda Colombia' },
      { label: 'Tipos de amenaza incluidos', value: '5', sub: 'inund., desli., incend., sequía, ext.' },
      { label: 'Municipios sin eventos', value: '~15%', sub: 'datos en cero' },
    ],
    hallazgos: [
      'Nariño, Cauca y Chocó son los departamentos con mayor riesgo compuesto por la combinación de inundaciones, deslizamientos y eventos extremos.',
      'Las inundaciones son el evento más recurrente a nivel nacional, seguido de los deslizamientos en la región andina.',
      'Los municipios amazónicos tienen pocos registros UNGRD — probablemente por subregistro, no por ausencia real de amenazas.',
    ],
    metodologia: [
      { label: 'Normalización', value: 'Percentil 95', sub: 'como techo del índice' },
      { label: 'Escala', value: '0 – 5', sub: 'continua' },
      { label: 'Categorías ponderadas', value: '5 × 0.2', sub: 'peso igual por categoría' },
    ],
    fuentes: [
      { titulo: 'UNGRD — Consolidado de atención de emergencias · datos.gov.co', url: 'https://www.datos.gov.co/Ambiente-y-Desarrollo-Sostenible/Consolidado-de-Atenci-n-de-Emergencias-/y6sx-fber' },
    ],
  },
  inundacion: {
    descripcion: 'Registros de inundaciones, crecientes súbitas y avenidas torrenciales de la UNGRD entre 2019 y 2026.',
    estadisticas: [
      { label: 'Departamentos más afectados', value: 'Bolívar, Córdoba, Chocó' },
      { label: 'Temporada de mayor incidencia', value: 'Abr–Jun y Sep–Nov', sub: 'ITCZ doble migración' },
    ],
    hallazgos: [
      'Las inundaciones están fuertemente correlacionadas con la presencia de grandes ríos (Magdalena, Cauca, Atrato) y con el fenómeno La Niña.',
      'El Caribe colombiano y la Depresión Momposina concentran los municipios con mayor frecuencia de inundaciones.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'UNGRD', sub: 'Consolidado emergencias' },
      { label: 'Categorías incluidas', value: 'Inundación, Creciente, Avenida' },
    ],
    fuentes: [
      { titulo: 'UNGRD — datos.gov.co', url: null },
    ],
  },
  deslizamiento: {
    descripcion: 'Registros de deslizamientos, movimientos en masa y remoción de suelos reportados a la UNGRD entre 2019 y 2026.',
    estadisticas: [
      { label: 'Región más afectada', value: 'Andes (Risaralda, Caldas, Nariño)' },
      { label: 'Relación lluvia-evento', value: 'Alta', sub: 'detonante principal' },
    ],
    hallazgos: [
      'Los deslizamientos tienen alta correlación espacial con pendientes pronunciadas, deforestación y saturación del suelo.',
      'El corredor cafetero y Nariño presentan las mayores densidades de eventos por área.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'UNGRD', sub: 'Consolidado emergencias' },
      { label: 'Categorías incluidas', value: 'Deslizamiento, Movimiento en masa' },
    ],
    fuentes: [{ titulo: 'UNGRD — datos.gov.co', url: null }],
  },
  incendio: {
    descripcion: 'Registros de incendios forestales y de cobertura vegetal de la UNGRD entre 2019 y 2026.',
    estadisticas: [
      { label: 'Temporada crítica', value: 'Dic–Mar', sub: 'El Niño / sequía' },
      { label: 'Regiones más afectadas', value: 'Boyacá, Meta, Cundinamarca' },
    ],
    hallazgos: [
      'Los incendios forestales se intensifican durante los años de El Niño, especialmente en la Orinoquia y los Andes orientales.',
      'La frontera agrícola y la expansión ganadera aumentan la ignición en zonas de sabana.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'UNGRD', sub: 'Consolidado emergencias' },
      { label: 'Categorías incluidas', value: 'Incendio forestal, Incendio cobertura vegetal' },
    ],
    fuentes: [{ titulo: 'UNGRD — datos.gov.co', url: null }],
  },
  sequia: {
    descripcion: 'Registros de sequías y heladas reportados a la UNGRD entre 2019 y 2026.',
    estadisticas: [
      { label: 'Regiones más afectadas', value: 'Boyacá, Nariño, altiplano cundiboyacense' },
      { label: 'Evento asociado', value: 'El Niño + altitud > 2500 m' },
    ],
    hallazgos: [
      'Las heladas afectan principalmente municipios de alta montaña (> 2500 m) en los departamentos andinos.',
      'Las sequías en el Caribe seco y la Guajira son crónicas y se agravan con El Niño.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'UNGRD', sub: 'Consolidado emergencias' },
      { label: 'Categorías incluidas', value: 'Sequía, Helada' },
    ],
    fuentes: [{ titulo: 'UNGRD — datos.gov.co', url: null }],
  },
  evento_extremo: {
    descripcion: 'Registros de vendavales, granizadas, tormentas eléctricas y temporales de la UNGRD entre 2019 y 2026.',
    estadisticas: [
      { label: 'Evento más frecuente', value: 'Vendaval', sub: 'en casi todos los departamentos' },
      { label: 'Zonas de mayor incidencia', value: 'Eje Cafetero, Llanos, Caribe' },
    ],
    hallazgos: [
      'Los vendavales son el evento extremo más distribuido geográficamente en Colombia.',
      'Las granizadas afectan principalmente el altiplano cundiboyacense y los Andes antioqueños.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'UNGRD', sub: 'Consolidado emergencias' },
      { label: 'Categorías incluidas', value: 'Vendaval, Granizada, Tormenta eléctrica, Temporal' },
    ],
    fuentes: [{ titulo: 'UNGRD — datos.gov.co', url: null }],
  },
  temperatura: {
    descripcion: 'Temperatura media anual derivada de las Normales Climatológicas del IDEAM, interpolada por municipio a partir de estaciones meteorológicas.',
    estadisticas: [
      { label: 'Rango en Colombia', value: '6 °C – 30 °C', sub: 'de Nevados a Costa Caribe' },
      { label: 'Umbral estrés térmico', value: '> 27 °C', sub: 'criterio de alto riesgo' },
      { label: 'Municipios con T > 28 °C', value: '~200', sub: 'Costa, Llanos, Amazonia baja' },
    ],
    hallazgos: [
      'Las temperaturas más altas (> 28 °C) se concentran en la Costa Caribe, Llanos Orientales y llanuras amazónicas.',
      'El estrés térmico combinado con alta pobreza (IPM alto) y escasa infraestructura de salud configura los territorios de mayor vulnerabilidad climática.',
      'El calentamiento proyectado al 2050 elevará entre 1.4 °C y 2.2 °C el promedio en la mayor parte del territorio.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'IDEAM', sub: 'Normales Climatológicas 1981–2010' },
      { label: 'Método de espacialización', value: 'Interpolación estaciones', sub: 'kriging / IDW' },
      { label: 'Normalización (0–5)', value: '(T – 6) / 24 × 5', sub: 'rango 6–30 °C' },
    ],
    fuentes: [
      { titulo: 'IDEAM — Atlas Climatológico de Colombia', url: 'http://atlas.ideam.gov.co' },
    ],
  },
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function PanelAnalisis({ riesgoActivo }) {
  const tipoInfo = TIPOS_RIESGO[riesgoActivo]
  const accentColor = SCALE_ARRAYS[riesgoActivo]?.[3] ?? 'var(--text-secondary)'
  const contenido = CONTENIDO[riesgoActivo] ?? CONTENIDO.riesgo_compuesto

  const [secciones, setSecciones] = useState({
    descripcion: true,
    estadisticas: true,
    hallazgos: true,
    metodologia: false,
    fuentes: false,
  })

  const toggle = (key) => setSecciones(prev => ({ ...prev, [key]: !prev[key] }))

  return (
    <div className="panel-analisis">
      {/* Header */}
      <div className="panel-analisis-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 28, height: 28,
            background: `${accentColor}18`,
            border: `1px solid ${accentColor}40`,
            borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <BarChart2 size={13} strokeWidth={1.5} color={accentColor} />
          </div>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
              Análisis del Mapa
            </div>
            <div style={{ fontSize: 10, color: accentColor, marginTop: 1 }}>
              {tipoInfo?.label}
            </div>
          </div>
        </div>
        <div style={{
          fontSize: 9, color: 'var(--text-disabled)',
          padding: '3px 8px',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          whiteSpace: 'nowrap',
        }}>
          1 107 municipios
        </div>
      </div>

      {/* Cuerpo con scroll */}
      <div className="panel-analisis-body">

        {/* Descripción */}
        <Seccion
          titulo="Descripción"
          icon={Info}
          abierto={secciones.descripcion}
          onToggle={() => toggle('descripcion')}
        >
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6, margin: 0 }}>
            {contenido.descripcion}
          </p>
        </Seccion>

        {/* Estadísticas clave */}
        <Seccion
          titulo="Estadísticas clave"
          icon={TrendingUp}
          abierto={secciones.estadisticas}
          onToggle={() => toggle('estadisticas')}
        >
          <div>
            {contenido.estadisticas.map((s, i) => (
              <StatRow key={i} {...s} color={accentColor} />
            ))}
          </div>
        </Seccion>

        {/* Hallazgos */}
        <Seccion
          titulo="Hallazgos principales"
          icon={AlertTriangle}
          abierto={secciones.hallazgos}
          onToggle={() => toggle('hallazgos')}
        >
          <div>
            {contenido.hallazgos.map((h, i) => (
              <Hallazgo key={i}>{h}</Hallazgo>
            ))}
          </div>
        </Seccion>

        {/* Metodología */}
        <Seccion
          titulo="Metodología"
          icon={FlaskConical}
          abierto={secciones.metodologia}
          onToggle={() => toggle('metodologia')}
        >
          <div>
            {contenido.metodologia.map((m, i) => (
              <StatRow key={i} {...m} />
            ))}
          </div>
        </Seccion>

        {/* Fuentes */}
        <Seccion
          titulo="Fuentes de datos"
          icon={Database}
          abierto={secciones.fuentes}
          onToggle={() => toggle('fuentes')}
        >
          {contenido.fuentes.map((f, i) => (
            <Fuente key={i}>
              <BookOpen size={9} strokeWidth={1.5} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
              {f.titulo}
            </Fuente>
          ))}
        </Seccion>

      </div>

      {/* Footer */}
      <div className="panel-analisis-footer">
        <BarChart2 size={11} strokeWidth={1.5} />
        <span>Plataforma de Riesgos Climáticos Colombia</span>
        <span style={{ color: 'var(--border-strong)' }}>·</span>
        <span>Datos 2018–2026</span>
      </div>
    </div>
  )
}
