import { useState } from 'react'
import {
  ChevronDown, ChevronUp, BarChart2, BookOpen, FlaskConical, Database,
  TrendingUp, AlertTriangle, Info, Target,
} from 'lucide-react'
import { TIPOS_RIESGO, SCALE_ARRAYS } from '../utils/riesgoColors'
import IncertidumbreRanking from './IncertidumbreRanking'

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
    descripcion: 'Índice de priorización territorial para la adaptación climática (marco IPCC AR6). Combina Amenaza (emergencias UNGRD + amenaza física SGC/IDEAM + incendios FIRMS + clima TerraClimate), Exposición (población, población en zonas inundadas, ecosistemas, territorios étnicos) y Vulnerabilidad (IPM, ruralidad, sensibilidad, déficit hídrico) mediante media geométrica, ajustada por Capacidad de respuesta (MDM DNP + TCNCC + acceso a hospitales HeiGIT).',
    estadisticas: [
      { label: 'Indicadores', value: '19', sub: 'en 4 componentes, 14 fuentes' },
      { label: 'Convergencia con INFORM Colombia (OCHA/PNUD)', value: 'ρ = 0,56', sub: 'índice municipal independiente' },
      { label: 'Capa física más predictiva', value: 'AUC 0,74', sub: 'SGC vs. deslizamientos reportados' },
    ],
    hallazgos: [
      'El top nacional lo encabezan La Mojana y la Depresión Momposina (Sucre, Majagual, Achí, Pinillos, Mompós), además de Chocó y Vichada: amenaza de inundación alta, exposición alta y capacidad muy baja.',
      'En 336 municipios el componente dominante es la baja capacidad de respuesta: allí la inversión en fortalecimiento institucional reduce más el riesgo que las obras.',
      'Los pesos se pueden ajustar con el panel "Pesos del índice" sobre el mapa. El recálculo es inmediato y queda marcado como escenario personalizado.',
    ],
    metodologia: [
      { label: 'Fórmula', value: 'R = (A·E·V)^(1/3) · (1 − 0,5·C)', sub: 'media geométrica' },
      { label: 'Normalización', value: 'Rango percentil', sub: 'índice relativo entre municipios' },
      { label: 'Estabilidad ante cambios de pesos', value: 'ρ = 0,975', sub: '300 simulaciones' },
    ],
    fuentes: [
      { titulo: 'Metodología completa — docs/METODOLOGIA.md', url: null },
      { titulo: 'Validación — docs/reportes/validacion_indice.md', url: null },
    ],
  },
  cuadrante: {
    descripcion: 'Clasifica cada municipio según su riesgo (A·E·V, sin ajuste) frente a su capacidad de respuesta. Riesgo alto = tercil superior nacional; capacidad baja = por debajo de la mediana. Orienta el TIPO de intervención y no solo el orden.',
    estadisticas: [
      { label: 'P1 · Inversión urgente', value: '284', sub: 'riesgo alto + capacidad baja' },
      { label: 'P2 · Acompañamiento técnico', value: '90', sub: 'riesgo alto + capacidad media/alta' },
      { label: 'P3 · Fortalecimiento institucional', value: '277', sub: 'riesgo moderado + capacidad baja' },
      { label: 'P4 · Monitoreo', value: '471', sub: '' },
    ],
    hallazgos: [
      'El 79 % de los municipios en P1 se mantiene en P1 en al menos el 80 % de las simulaciones con pesos aleatorios: es un grupo robusto.',
      'P1 coincide con la Mojana, el Pacífico, la Orinoquía y la Amazonía, donde la emergencia recurrente se suma a la baja capacidad institucional.',
      'P2 (riesgo alto con capacidad) agrupa capitales y municipios andinos donde el instrumento clave es el POT con estudios de riesgo detallados.',
    ],
    metodologia: [
      { label: 'Riesgo alto', value: 'R ≥ percentil 66,7' },
      { label: 'Capacidad baja', value: 'C < mediana', sub: 'MDM 45 % + TCNCC 30 % + acceso a hospital 25 %' },
    ],
    fuentes: [{ titulo: 'Metodología — docs/METODOLOGIA.md (sección 3)', url: null }],
  },
  riesgo_compuesto: {
    descripcion: 'Índice compuesto de amenaza física basado exclusivamente en emergencias UNGRD 2016–2026 (deduplicadas), expresadas como tasa por 10.000 habitantes y normalizadas al percentil 95 de cada categoría.',
    estadisticas: [
      { label: 'Período de registro', value: '2016–2026', sub: 'hasta oct. 2026' },
      { label: 'Eventos climáticos', value: '47.174', sub: 'de 51.698 emergencias' },
      { label: 'Tipos de amenaza incluidos', value: '5', sub: 'inund., desli., incend., sequía, ext.' },
      { label: 'Municipios sin eventos', value: '14', sub: '1,2 % de 1.122' },
    ],
    hallazgos: [
      'Huila, Casanare y Cundinamarca tienen la mayor amenaza observada promedio por habitante (2016–2026).',
      'Los incendios forestales son el 52 % de las emergencias climáticas reportadas, seguidos de inundaciones (18 %) y movimientos en masa (17 %); el pico de 2024 coincide con El Niño 2023–24.',
      'Amazonía y Orinoquía tienen una mediana de 2 emergencias reportadas por municipio en 10 años, pese a concentrar focos de calor (FIRMS): es un indicio de subregistro, que el índice A·E·V·C compensa con amenaza física.',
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
    descripcion: 'Registros de inundaciones, crecientes súbitas y avenidas torrenciales de la UNGRD entre 2016 y 2026.',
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
    descripcion: 'Registros de deslizamientos, movimientos en masa y remoción de suelos reportados a la UNGRD entre 2016 y 2026.',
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
    descripcion: 'Registros de incendios forestales y de cobertura vegetal de la UNGRD entre 2016 y 2026.',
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
    descripcion: 'Registros de sequías y heladas reportados a la UNGRD entre 2016 y 2026.',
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
    descripcion: 'Registros de vendavales, granizadas, tormentas eléctricas y temporales de la UNGRD entre 2016 y 2026.',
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
  tcncc_riesgo: {
    descripcion: 'Índice de riesgo por cambio climático de la Tercera Comunicación Nacional de Cambio Climático (IDEAM, PNUD, MADS, DNP, Cancillería, 2017). Combina amenaza (cambios proyectados de temperatura y precipitación) con vulnerabilidad (sensibilidad y capacidad adaptativa) en 113 indicadores.',
    estadisticas: [
      { label: 'Cobertura', value: '1.122', sub: 'todos los municipios' },
      { label: 'Mayor riesgo (depto. promedio)', value: 'Bogotá, San Andrés, Vaupés', sub: 'valor relativo 0–1' },
      { label: 'Escala', value: '0–1', sub: 'mostrado ×5 en el mapa' },
    ],
    hallazgos: [
      'Bogotá aparece con riesgo alto por su concentración de población, infraestructura y demanda de servicios ecosistémicos, no por amenaza física local.',
      'Los municipios con mayor riesgo relativo (Pacoa y Papunahua en Vaupés, San Andrés) combinan amenaza climática con una capacidad adaptativa muy baja.',
      'Es la línea base oficial con la que se contrastará el índice A·E·V·C propio de la Fase 3.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'IDEAM · TCNCC', sub: '2017' },
      { label: 'Servicio', value: 'Riesgo_Ambiental/FeatureServer/0', sub: 'visualizador.ideam.gov.co' },
      { label: 'Nota de calidad', value: 'Categorías del servicio corruptas', sub: 'se usa el valor continuo' },
    ],
    fuentes: [{ titulo: 'IDEAM — Tercera Comunicación Nacional de Cambio Climático', url: 'http://www.cambioclimatico.gov.co/3ra-comunicacion-cambio-climatico' }],
  },
  mov_masa_sgc: {
    descripcion: 'Porcentaje del área municipal en zonas de amenaza ALTA o MUY ALTA por movimientos en masa según el Mapa Nacional de Amenaza del Servicio Geológico Colombiano (1:100.000). A diferencia de los eventos UNGRD, es una amenaza física modelada y no depende de la capacidad de reporte.',
    estadisticas: [
      { label: 'Municipios con > 50 % en amenaza alta', value: '509', sub: 'de 1.122' },
      { label: 'Municipios con > 80 %', value: '235', sub: '' },
      { label: 'Departamentos más expuestos', value: 'Chocó 91 %', sub: 'N. Santander 69 %, Huila 63 %' },
    ],
    hallazgos: [
      'La amenaza física es estructural en la región Andina y el Pacífico: casi la mitad de los municipios tiene más de la mitad de su territorio en amenaza alta o muy alta.',
      'Al cruzarla con los eventos UNGRD se ven municipios con amenaza alta y pocos reportes, un posible subregistro.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'SGC', sub: 'Mapa Nacional de Amenaza por Mov. en Masa, 2015' },
      { label: 'Cálculo', value: '(% alta + % muy alta) / 100 × 5', sub: 'escala 0–5' },
    ],
    fuentes: [{ titulo: 'SGC — Geoportal', url: 'https://geoportal.sgc.gov.co' }],
  },
  exposicion_ecosistemica: {
    descripcion: 'Proporción del territorio municipal cubierta por ecosistemas estratégicos: áreas protegidas (RUNAP), páramos delimitados, humedales Ramsar y la capa nacional de humedales. Se toma el máximo de esos porcentajes. Indica cuánto patrimonio natural está expuesto a la amenaza climática y cuánto depende el municipio de la regulación ecosistémica.',
    estadisticas: [
      { label: 'Municipios con páramo', value: '400', sub: '122 con > 20 % de su área' },
      { label: 'Municipios con áreas protegidas', value: '776', sub: 'RUNAP 2026' },
      { label: 'Municipios con > 50 % ecosistémico', value: '164', sub: '' },
    ],
    hallazgos: [
      'Los municipios de páramo son fuente de agua para gran parte de la población andina: su exposición a incendios y sequía tiene efectos aguas abajo.',
      'Al activar la capa "Páramos delimitados" o "Áreas protegidas" en el panel de capas se ve el polígono exacto sobre el municipio.',
    ],
    metodologia: [
      { label: 'Cálculo', value: 'máx(% RUNAP, % páramo, % Ramsar, % humedal)', sub: 'intersección en EPSG:9377' },
      { label: 'Fuentes', value: 'MinAmbiente/SIAC, IAvH, PNN', sub: 'capas OTL oficiales' },
    ],
    fuentes: [{ titulo: 'SIAC — Datos abiertos MinAmbiente', url: 'https://siac-datosabiertos-mads.hub.arcgis.com' }],
  },
  brecha_capacidad: {
    descripcion: 'Inverso de la capacidad adaptativa al cambio climático de la TCNCC (IDEAM, 2017): 1 − capacidad. Un valor alto indica menor capacidad institucional, económica, social y de infraestructura para responder. Es el componente que define dónde la inversión en adaptación es más urgente.',
    estadisticas: [
      { label: 'Menor capacidad (depto. promedio)', value: 'Amazonas, Vaupés, Guainía', sub: 'y San Andrés' },
      { label: 'Cobertura', value: '1.122', sub: 'municipios' },
    ],
    hallazgos: [
      'La brecha de capacidad se concentra en la Amazonía y la Orinoquía, donde además los eventos UNGRD están subreportados.',
      'Combinada con la amenaza observada, define el cuadrante "alto riesgo + baja capacidad", la prioridad 1 de inversión.',
    ],
    metodologia: [
      { label: 'Fuente', value: 'IDEAM · TCNCC 2017', sub: 'Subíndice de capacidad adaptativa' },
      { label: 'Cálculo', value: '(1 − capacidad) × 5', sub: 'escala 0–5' },
    ],
    fuentes: [{ titulo: 'IDEAM — Tercera Comunicación Nacional', url: 'http://www.cambioclimatico.gov.co/3ra-comunicacion-cambio-climatico' }],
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
    incertidumbre: true,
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
          1.122 municipios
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

        {/* Incertidumbre del ranking (índice v2) */}
        <Seccion
          titulo="¿Qué tan seguro es el ranking?"
          icon={Target}
          abierto={secciones.incertidumbre}
          onToggle={() => toggle('incertidumbre')}
        >
          <IncertidumbreRanking />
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
        <span>Eventos UNGRD 2016–2026</span>
      </div>
    </div>
  )
}
