/**
 * Las 4 preguntas del navegador y sus vistas. Cada vista define:
 *   riesgo  → clave de TIPOS_RIESGO que colorea los municipios (coropleta)
 *   capas   → capas temáticas que se encienden (cuando hay capas, los municipios pasan a contorno)
 *   contorno→ campo de riesgo que colorea el contorno cuando hay capas (por defecto el cuadrante)
 */
export const PREGUNTAS = [
  {
    id: 'priorizar', titulo: '¿Dónde priorizar?', il: 'IlPriorizar',
    texto: 'Municipios según urgencia de inversión en adaptación: riesgo frente a capacidad de respuesta.',
    vistas: [
      { id: 'cuadrante', label: 'Prioridad', icono: 'IcCuadrante', riesgo: 'cuadrante',
        ayuda: 'P1 invertir ya · P2 acompañar · P3 fortalecer la institución · P4 monitorear' },
      { id: 'indice', label: 'Índice', icono: 'IcColombia', riesgo: 'triangulado',
        ayuda: 'Índice A·E·V·C continuo (percentil nacional)' },
      { id: 'bivariado', label: 'Riesgo × capacidad', icono: 'IcDominante', riesgo: 'bivariado',
        ayuda: 'Rojo = riesgo alto · azul = capacidad baja · rosa brillante = ambos' },
    ],
  },
  {
    id: 'porque', titulo: '¿Por qué?', il: 'IlPorQue',
    texto: 'Qué explica el riesgo de cada municipio: amenaza, exposición, vulnerabilidad o falta de capacidad.',
    vistas: [
      { id: 'dominante', label: 'Lo que más pesa', icono: 'IcDominante', riesgo: 'dominante',
        ayuda: 'Color = componente dominante · intensidad = nivel de riesgo' },
      { id: 'A', label: 'Amenaza', icono: 'IcComp', letra: 'A', color: '#c8452f', riesgo: 'comp_A',
        ayuda: 'Emergencias, deslizamientos, inundación, incendios, sequía, calentamiento' },
      { id: 'E', label: 'Exposición', icono: 'IcComp', letra: 'E', color: '#e0a050', riesgo: 'comp_E',
        ayuda: 'Población, población en zonas inundadas, ecosistemas, territorios étnicos' },
      { id: 'V', label: 'Vulnerabilidad', icono: 'IcComp', letra: 'V', color: '#a97bb5', riesgo: 'comp_V',
        ayuda: 'Pobreza multidimensional, ruralidad, sensibilidad, déficit de agua' },
      { id: 'C', label: 'Capacidad', icono: 'IcComp', letra: 'C', color: '#6f86b0', riesgo: 'comp_C',
        ayuda: 'Desempeño municipal, capacidad adaptativa, acceso a hospitales (más = mejor)' },
    ],
  },
  {
    id: 'amenaza', titulo: '¿Qué amenaza?', il: 'IlAmenaza',
    texto: 'Amenazas físicas medidas en el territorio (no solo lo que se reporta).',
    vistas: [
      { id: 'deslizamiento', label: 'Deslizamientos', icono: 'IcDeslizamiento', riesgo: 'mov_masa_sgc',
        ayuda: '% del municipio en amenaza alta o muy alta (SGC)' },
      { id: 'inundacion', label: 'Inundación', icono: 'IcInundacion', riesgo: 'cuadrante',
        capas: ['inund_nina_2010', 'inund_nina_2020'], ayuda: 'Áreas que se inundaron en La Niña 2010–11 y 2020–22 (IDEAM)' },
      { id: 'incendios', label: 'Incendios', icono: 'IcIncendio', riesgo: 'cuadrante',
        capas: ['focos_calor'], ayuda: 'Focos de calor satelitales 2023–2024 (NASA FIRMS)' },
      { id: 'sequia', label: 'Sequía', icono: 'IcSequia', riesgo: 'sequia_fisica',
        ayuda: 'Frecuencia de meses en sequía severa 2000–2024 (TerraClimate)' },
      { id: 'calor', label: 'Calor futuro', icono: 'IcCalor', riesgo: 'calentamiento_2100',
        ayuda: 'Aumento de temperatura proyectado a 2071–2100 (IDEAM)' },
    ],
  },
  {
    id: 'enjuego', titulo: '¿Qué está en juego?', il: 'IlEnJuego',
    texto: 'Lo que el riesgo puede afectar: ecosistemas que regulan el agua, personas y territorios.',
    vistas: [
      { id: 'paramos', label: 'Páramos', icono: 'IcParamo', riesgo: 'cuadrante', capas: ['paramos'],
        ayuda: 'Páramos delimitados (MinAmbiente)' },
      { id: 'protegidas', label: 'Áreas protegidas', icono: 'IcProtegida', riesgo: 'cuadrante', capas: ['runap'],
        ayuda: 'Registro Único Nacional de Áreas Protegidas' },
      { id: 'humedales', label: 'Humedales', icono: 'IcHumedal', riesgo: 'cuadrante', capas: ['humedales', 'ramsar'],
        ayuda: 'Capa nacional de humedales y sitios Ramsar (visibles al acercar)' },
      { id: 'etnico', label: 'Territorios étnicos', icono: 'IcEtnico', riesgo: 'cuadrante', capas: ['resguardos', 'consejos'],
        ayuda: 'Resguardos indígenas y consejos comunitarios (ANT)' },
      { id: 'poblacion', label: 'Población expuesta', icono: 'IcPoblacion', riesgo: 'pob_inundada',
        ayuda: 'Proporción de habitantes en áreas inundadas (WorldPop ∩ IDEAM)' },
    ],
  },
]

export const VISTA_POR_ID = Object.fromEntries(PREGUNTAS.flatMap(p => p.vistas.map(v => [v.id, { ...v, pregunta: p.id }])))

/**
 * Paleta bivariada 3×3 [falta de capacidad][riesgo] para tema oscuro: ambos bajos = gris oscuro
 * (se funde con el fondo); riesgo → rojo, falta de capacidad → azul; ambos altos = rosa brillante,
 * la casilla de prioridad es la que más resalta.
 */
export const BIVARIADO = [
  ['#3b3b3b', '#7d3d33', '#c8452f'],
  ['#3e4c66', '#7a4e6c', '#c95a72'],
  ['#5f86c8', '#9b74c4', '#f07aa8'],
]
export const COLOR_DOMINANTE = { A: '#c8452f', E: '#e0a050', V: '#a97bb5', C: '#6f86b0' }
export const NOMBRE_DOMINANTE = { A: 'Amenaza', E: 'Exposición', V: 'Vulnerabilidad', C: 'Baja capacidad' }
