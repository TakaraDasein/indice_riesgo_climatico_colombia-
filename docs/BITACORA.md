# Bitácora de transformación

Registro cronológico de decisiones, hallazgos y cambios. Plan completo: [PLAN_TRANSFORMACION.md](PLAN_TRANSFORMACION.md).

---

## 2026-11-27 · Fase 1 — Saneamiento y cimientos

### Hecho
- **Nuevo pipeline** en `pipeline/`, orquestado con `make` y con salidas en `data/warehouse/` (Parquet/GeoParquet):

  | Paso | Script | Salida |
  |---|---|---|
  | Límites MGN (1.122 municipios, área en EPSG:9377) | `p00_limites.py` | `municipios.parquet` |
  | Población DANE 2018–2042 (total, cabecera, rural) | `p05_poblacion.py` | `poblacion.parquet` |
  | Eventos UNGRD 2019–2024 unificados | `p10_eventos_ungrd.py` | `eventos.parquet`, `eventos_rechazados.csv` |
  | IPM 2018 | `p60_vulnerabilidad.py` | `vulnerabilidad.parquet` |
  | Indicadores municipales normalizados | `p80_indicadores.py` | `indicadores.parquet` |
  | Validaciones + reporte | `p99_validar.py` | [reportes/cobertura.md](reportes/cobertura.md) |

- **Todos los joins se hacen por DIVIPOLA** (`common.to_divipola`), ya no por nombre.
- **Normalización:** tasas por 10.000 hab./año (población media del periodo) y densidad por 1.000 km²/año, por categoría.
- **Clasificación de eventos** (`common.EVENTO_A_CATEGORIA`): 8 categorías climáticas que entran al índice, más `geologico` (solo para la línea de tiempo) y `no_climatico` (se excluye).
- **Retirado el stack Flask** (`app.py`, `static/`, `templates/`), que no se desplegaba: Vercel solo sirve `frontend/`.
- Los scripts antiguos pasan a `scripts/legacy/`. Siguen generando los JSON del frontend actual hasta la Fase 2.

### Hallazgos de datos
1. **La API UNGRD (`wwkg-r6te`) tiene 2022 cargado dos veces:** 13.665 filas, con 9.170 copias idénticas en las 71 columnas. El sistema anterior contaba 2022 por partida doble. Ahora se eliminan solo las **copias exactas de fila completa**. Una deduplicación por clave parcial habría borrado eventos reales distintos ocurridos el mismo día en el mismo municipio.
2. La API **solo cubre 2019–2022**. 2023 y 2024 se toman de los XLS oficiales de la UNGRD. `emergencias_2022.xls` está **cifrado**, así que 2022 se toma de la API.
3. **El IPM pasó del 97,7 % al 100 % de cobertura**: los 26 faltantes se debían al join defectuoso, no a falta de datos.
4. **Temperatura:** el 83 % de los valores eran la media nacional imputada. **Se retiró**; se reemplazará en la Fase 3 por ERA5-Land/CHIRPS con cobertura total.
5. **140 eventos rechazados** por DIVIPOLA fuera del MGN (códigos departamentales tipo `05000` o municipios inexistentes) y 1 por DIVIPOLA vacío. El detalle queda en `eventos_rechazados.csv`.
6. **Belén de Bajirá (27493)** aparece en las proyecciones DANE pero no en el MGN 2020. Pendiente de actualizar los límites al MGN 2023+.
7. **2024 tiene el doble de eventos** que los años anteriores (10.575), sobre todo incendios forestales por El Niño 2023–24. Hay que leerlo junto con la línea de tiempo ENSO: no es un error.
8. El ranking cambia mucho al normalizar. Bogotá tiene la mayor cantidad bruta de eventos (308) pero una tasa de 0,07 por 10k hab./año. Municipios pequeños (Balboa, La Peña, Carmen de Apicalá) suben al tope.

### Pendiente / decisiones abiertas
- [ ] Actualizar límites a MGN DANE 2023 (incluye 27493).
- [ ] Desencriptar u obtener `emergencias_2022.xls` para contrastar con la API.
- [ ] Ampliar la serie hacia atrás (consolidado UNGRD 1998–2018) y hacia adelante (2025–2026).
- [ ] Revisar si `RACIONAMIENTO` y `DESABASTECIMIENTO DE AGUA` deben ir en `sequia`. Hoy lo están, pero pueden tener causas no climáticas.
- [ ] Sesgo de reporte: contrastar con amenaza física modelada en la Fase 3.

---

## 2026-11-27 · Fase 2 — Mapa nuevo y capas

### Hecho
- **Motor de mapa: MapLibre GL** (`frontend/src/components/MapaML.jsx`), que reemplaza a `MapaD3.jsx` con la misma interfaz de props. Trae zoom real, base cartográfica oscura (CARTO), relieve sombreado (Terrarium DEM), bordes departamentales y etiquetas.
- **Panel de capas** (`PanelCapas.jsx`): 4 grupos, con interruptor, opacidad, fuente/año y leyenda oficial (que se lee del servicio `legend`) para las capas ráster. Al activar una capa temática, la coropleta se atenúa. El tooltip muestra también las capas bajo el cursor (p.ej. "Páramos delimitados: Santurbán").
- **Catálogo único de capas** (`pipeline/catalogo_capas.py`) con tres modos:
  - **vector** → se descarga, se cruza y se publica como **PMTiles** (GDAL 3.13, sin tippecanoe) en `frontend/public/tiles/`.
  - **raster** → teselas **en vivo** desde el MapServer oficial (`export`). Se usa para capas de cientos de miles de polígonos. Los servidores del IDEAM permiten CORS (`Access-Control-Allow-Origin: *`).
  - **municipal** → tablas de atributos por municipio.
- **Cliente ArcGIS REST** (`pipeline/arcgis.py`): paginación en paralelo, reintentos y respaldo en Esri JSON para geometrías que el servidor devuelve vacías en GeoJSON.
- **Cruces espaciales** (`p70_cruces.py`): % del área municipal en cada capa vectorial, en EPSG:9377, disolviendo los solapes internos.
- **Exportador** (`p90_exportar.py`): genera todos los JSON del frontend desde el warehouse y **retira `scripts/legacy/`**.

### Capas integradas
| Grupo | Capa | Modo | Fuente |
|---|---|---|---|
| Zonas naturales | Áreas protegidas RUNAP (1.880) | vector | MinAmbiente/SIAC |
| | Páramos delimitados (36) | vector | MinAmbiente OTL |
| | Humedales Ramsar (12) | vector | MinAmbiente OTL |
| | Reservas forestales Ley 2ª (48,1 Mha) | vector | MinAmbiente/SIAC |
| | Bosque seco tropical | vector | IAvH/SIAC |
| | Ecosistemas 2024 (460 mil polígonos) | ráster | IDEAM |
| | Bosque/no bosque 2024 | ráster | IDEAM SMByC |
| | Cambio de bosque 2023–24 | ráster | IDEAM SMByC |
| | Cobertura de la tierra 2024 | ráster | IDEAM |
| Hidrografía y relieve | Relieve sombreado | DEM | Mapzen/AWS |
| | Humedales, capa nacional (149 mil) | vector | IAvH/MinAmbiente |
| | Subzonas hidrográficas 2022 | vector | IDEAM |
| Amenazas | Susceptibilidad a inundación (parcial) | ráster | IDEAM |
| | Áreas inundadas La Niña 2010–11 | vector | IDEAM |
| | Áreas inundadas La Niña 2020–22 | vector | IDEAM |
| Exposición | Resguardos indígenas (959) | vector | ANT vía SIAC |
| | Consejos comunitarios (334) | vector | ANT vía SIAC |

**Tablas municipales nuevas (1.122/1.122 municipios):**
- **TCNCC 2017 (IDEAM):** riesgo, amenaza, vulnerabilidad, sensibilidad y capacidad adaptativa por cambio climático. Son exactamente los componentes del índice A·E·V·C, de fuente oficial.
- **SGC:** % del área municipal en amenaza baja, media, alta y muy alta por movimientos en masa.

**Indicadores nuevos en el mapa:** Riesgo CC (TCNCC), Amenaza por movimientos en masa (SGC), Exposición ecosistémica (% del área en RUNAP, páramo, Ramsar o humedal) y Brecha de capacidad (1 − capacidad adaptativa).
- "Riesgo compuesto" pasa a llamarse **Amenaza observada** y se calcula con tasas por habitante.
- "Índice triangulado" pasa a ser un **Índice preliminar**: 45 % amenaza observada + 30 % IPM + 25 % brecha de capacidad. Es provisional hasta la Fase 3.
- Se retiró "Estrés térmico" (la temperatura estaba imputada en el 83 % de los municipios).

### Hallazgos de las fuentes
1. **`OTL_Reserva_Forestal_Ley_2da` (SIAC) está incompleta:** tiene 23 fragmentos de 1 a 300 ha. Se usa `Reservas_Forestales_de_Ley_2da_de_1959_`, que trae 48,1 Mha y coincide con la cifra legal.
2. **Los campos categóricos de la TCNCC están corruptos** en el servicio (`ame_cc` ∈ {0,1} con un dominio de 1 a 5). Solo se usan los valores continuos 0–1.
3. **IDEAM · susceptibilidad a inundación:** el servidor no entrega (ni en GeoJSON, ni en Esri JSON, ni por MapServer) las geometrías de sus 85 polígonos más grandes (hasta 9 Mha), y tampoco las dibuja. Se muestra como ráster parcial y queda **fuera de los cruces**. Pendiente: pedir el shapefile al IDEAM o reemplazarla por modelación propia (Fase 3).
4. **SGC · amenaza por movimientos en masa:** el MapServer nacional no dibuja las zonas de amenaza a escala país. Se usa la tabla municipal de % de área por categoría.
5. Algunos servidores devuelven geometría vacía en `f=geojson` cuando se pide `maxAllowableOffset`; el cliente reintenta sin generalizar y simplifica localmente.

### Rendimiento de las capas en vivo
- El servidor del IDEAM tarda **~3 s por tesela** en ecosistemas y cobertura (son cientos de miles de polígonos renderizados al vuelo). La vista nacional tardaba más de 40 s en completarse.
- Solución: `p95_cache_raster.py` **pre-renderiza las teselas z5–9** (404 por capa) como PNG estáticos en `frontend/public/tiles/r/<id>/`. El frontend usa el caché hasta zoom 9 y el servicio en vivo desde zoom 10. Además, las peticiones en vivo usan teselas de 512 px (4 veces menos solicitudes).
- Las teselas vacías también se guardan (PNG mínimo), porque el rewrite de SPA de Vite/Vercel devuelve `index.html` en las rutas inexistentes.
- **CARTO ahora exige API key** para su mapa base (aparecía la marca de agua "API KEY REQUIRED"). Se retiró: el fondo es oscuro liso + relieve sombreado, y las etiquetas de departamentos y municipios son propias (glyphs de OpenMapTiles).
- MapLibre v6 (ESM) no encuentra su worker con el pre-empaquetado de Vite: se excluye en `optimizeDeps`.

### Verificación (Chromium headless + Playwright)
- Sin errores de consola. Se verificaron: coropleta, cambio de indicador, panel de capas, páramos y RUNAP (PMTiles, respuestas 206), inundaciones de La Niña, resguardos, ecosistemas (export IDEAM 200), relieve (DEM 200), tooltip con capas bajo el cursor y etiquetas.

### Pendiente
- [ ] **Decisión de alojamiento:** `frontend/public/tiles/` pesa ~90 MB de PMTiles más el caché ráster. Hoy está fuera de git (sin commit). Opciones: (a) commitearlo (Vercel lo sirve; repo pesado), (b) Git LFS, (c) Cloudflare R2 + URL en `capas.json` (recomendado).
- [ ] Red de drenaje (ríos): falta una fuente vectorial oficial liviana (IGAC 1:100k es muy pesada). Opciones: HydroRIVERS filtrado por orden, o un servicio IGAC en ráster.
- [ ] Alojamiento de los PMTiles: hoy van en `frontend/public/tiles` (Vercel). Si superan unos 100 MB, moverlos a Cloudflare R2.
- [ ] Mapa de exposición poblacional (WorldPop) → Fase 3.

---

## 2026-11-27 · Base de datos estática (sitio 100 % estático)

**Decisión:** todos los datos se descargan y procesan en el pipeline. El sitio no consulta ningún servicio externo en tiempo de ejecución, y la base solo se actualiza cuando avanza el proyecto (`make` → nueva versión en `manifest.json`).

### Qué se cambió
| Antes (en vivo) | Ahora (estático) |
|---|---|
| Teselas ráster del IDEAM (`MapServer/export`) | `p95_cache_raster.py` descarga z5–10 para Colombia → **PMTiles ráster** (`tiles/<id>.pmtiles`) |
| Leyendas pedidas al servicio `/legend` | `data/leyendas/<id>.json` |
| Relieve desde AWS (Terrarium) | `tiles/relieve.pmtiles` (z3–10, 1.386 teselas) |
| Glyphs de etiquetas (fonts.openmaptiles.org) | `public/fonts/Open Sans Regular/*.pbf` |
| Google Fonts (Bricolage Grotesque) | `@fontsource-variable/bricolage-grotesque` dentro del bundle |

- `p90_exportar.py` **verifica** que ningún JSON publicado apunte a teselas o servicios `http(s)://` (si alguno lo hace, falla) y genera **`data/manifest.json`**: versión (fecha), inventario de archivos con tamaño y hash SHA-256 truncado.
- MapLibre v6: en el build de producción Vite no copiaba el worker. Ahora se importa con `?url` y se registra con `setWorkerUrl`.

### Verificación
Build de producción (`vite preview`) con Playwright **bloqueando toda petición que no sea a localhost**: 0 peticiones externas, 0 errores de consola. Coropleta, capas vectoriales y ráster, leyendas, relieve, etiquetas y tooltip funcionan hasta zoom 10.

### Tamaño de la base estática (~300 MB)
| Archivo | MB |
|---|---:|
| relieve.pmtiles | 83 |
| cobertura.pmtiles | 61 |
| ecosistemas.pmtiles | 53 |
| humedales.pmtiles | 45 |
| inundaciones La Niña (2 capas) | 22 |
| resto de capas | ~25 |
| municipios.geojson + series + JSON | ~8 |

**Límites de alojamiento a tener en cuenta:** GitHub rechaza archivos de más de 100 MB (todos están por debajo). Algunos hosts estáticos limitan el tamaño por archivo (p.ej. Cloudflare Pages, 25 MB). Si se elige uno así, `relieve`, `cobertura`, `ecosistemas` y `humedales` se deben partir (bajar el zoom máximo o dividir por región). Conviene confirmar los límites del host elegido antes de desplegar.

### Actualizar la base
```bash
make            # reanudable: solo descarga lo que falta y re-empaqueta
```
Luego se commitea `frontend/public/` (datos + tiles) y se despliega.

---

## 2026-11-27 · Fase 3 — Clima, amenazas e índice A·E·V·C

### Datos nuevos (todos descargados a la base estática)
| Paso | Fuente | Resultado |
|---|---|---|
| `p30_clima.py` | **TerraClimate** (U. Idaho), ~4 km, mensual 1991–2024: tmax, ppt, déficit hídrico, PDSI | Recorte de Colombia leído por rangos HTTP (`#mode=bytes`), sin bajar los 15 GB globales. 9 indicadores por municipio |
| `p35_incendios.py` | **NASA FIRMS VIIRS S-NPP** 2012–2024 (CSV por país, sin API key) | 1,33 M focos (confianza n/h, type=0); 106 mil en áreas protegidas y 3.165 en páramos. Capa de puntos 2023–24 |
| `p50_exposicion.py` | **WorldPop 2020** 1 km | 5,8 M personas (escala WorldPop) viven en áreas inundadas por La Niña; 721 mil en páramo |
| `p65_capacidad.py` | **DNP · MDM 2020** (datos.gov.co `nkjx-rsq7`) | 1.101 municipios, con DIVIPOLA |
| `p85_indice.py` | — | Índice A·E·V·C, cuadrantes, componente dominante, ranking y validación |

### El índice
- 18 indicadores en 4 componentes; media geométrica de A·E·V ajustada por capacidad (α = 0,5); normalización por rango percentil. Documentado en [METODOLOGIA.md](METODOLOGIA.md).
- **Cuadrantes:** P1 inversión urgente (261), P2 acompañamiento técnico (114), P3 fortalecimiento institucional (299), P4 monitoreo (448).
- **Top nacional:** La Mojana y la Depresión Momposina (Sucre, Majagual, Pinillos, Achí, Mompós), Chocó (Carmen del Darién, Medio Atrato) y Vichada (La Primavera, Cumaribo).
- **Pesos editables en la UI** (`PanelPesos.jsx` + `utils/indiceAEVC.js`). El recálculo en el navegador replica exactamente el pipeline: con los pesos por defecto hay 0 diferencias en índice, cuadrante y ranking en los 1.122 municipios.
- Ficha municipal: nuevas secciones "Priorización A·E·V·C" (cuadrante, acción recomendada, barras A/E/V/C, componente dominante) y "Territorio y clima".

### Validación ([reportes/validacion_indice.md](reportes/validacion_indice.md)), reportada tal cual
- **Robustez:** correlación de rangos media de 0,97 en 300 simulaciones de pesos; el 77 % de P1 permanece en P1 en ≥ 80 % de ellas.
- **Por tipo de amenaza** (capa física vs. emergencias UNGRD del mismo tipo, AUC): movimientos en masa SGC **0,74**, incendios FIRMS 0,65, inundación IDEAM 0,61, sequía PDSI 0,59. Todas superan el azar.
- **Débil:** la correlación con la TCNCC 2017 es baja (ρ = 0,13), y la prueba predictiva agregada (amenaza física vs. tasa de emergencias 2024) da ρ = −0,09. Interpretación: la TCNCC pondera escenarios futuros y sensibilidad, y las tasas por habitante están dominadas por municipios pequeños. **No es un aval de precisión:** es una herramienta de priorización relativa.

### Problemas encontrados
1. **CHIRPS** (data.chc.ucsb.edu) no respondió; se reemplazó por TerraClimate.
2. El **OPeNDAP/NCSS de TerraClimate** no funciona (respuestas vacías o malformadas). Se usa `fileServer` con lectura por rangos.
3. **netCDF4 no es seguro entre hilos:** la descarga paralela se caía sin dejar rastro. Se pasó a procesos.
4. En el servidor, el archivo de PDSI se llama `TerraClimate_PDSI_*.nc`, en mayúsculas.
5. El **PDSI de TerraClimate** (referencia 1961–1990) deriva hacia valores negativos con el calentamiento: el 32 % de los meses cae en "sequía severa". Al usar rango percentil el índice solo usa el orden relativo, pero el valor absoluto no debe leerse como frecuencia real de sequía.
6. **WorldPop sobreestima** la población (63 M frente a 52,6 M del DANE): solo se usa la proporción expuesta.
7. **Mapiripana (94663)** tiene población 0 en las proyecciones DANE; sus tasas se imputan.
8. Las islas (San Andrés, Providencia) no tienen celda terrestre en TerraClimate; se imputan con la mediana (23 municipios con al menos un valor imputado).

### Pendiente
- [ ] Lluvia diaria (CHIRPS) cuando el servidor vuelva, para tener índices de extremos reales (R95p, Rx1day).
- [ ] Actualizar la MDM a 2022–2023 si el DNP la publica en datos abiertos.

---

## 2026-11-27 · Fase 4 — Más fuentes, línea de tiempo y lectura analítica

### Fuentes nuevas (a pedido: OCHA, bomberos, UNGRD, PNUD, FAO, CARE)
| Fuente | Qué aporta | Estado |
|---|---|---|
| **OCHA Colombia (HDX)** · histórico UNGRD 2016–2026 (corte 2026-10-05) | Extiende la serie de emergencias a **2016 – oct. 2026** | ✅ integrada (fuente principal 2016–18 y 2026) |
| **UNGRD V2** datos.gov.co `2343-nuqp` (2025) y `rgre-6ak4` (2023–24) | 2025 oficial; contraste 2023–24 | ✅ integrada / contraste |
| **DesInventar** (UNDRR/OSSO) | 54.374 fichas de desastres 1912–2018 con cita de prensa | ✅ línea de tiempo histórica (≤ 2015) |
| **NOAA NCEI** sismos y volcanes significativos | Víctimas y daños por evento, 1595–2026 | ✅ línea de tiempo |
| **USGS ComCat** | Sismos M ≥ 6 en la región | ✅ línea de tiempo |
| **NOAA CPC · ONI** | 43 episodios El Niño / La Niña desde 1950 | ✅ fondo de la línea de tiempo |
| **GLIDE** (vía HDX) | 94 identificadores globales de desastre 1985–2026 | ✅ fuente enlazada a hitos |
| **IFRC** (vía HDX) | 45 llamamientos/DREF de la Cruz Roja | ✅ fuente enlazada a hitos |
| **HeiGIT** Risk Assessment Indicators (vía HDX) | Acceso a hospitales, centros de salud, Rural Access Index, evacuabilidad — por municipio | ✅ componente C del índice |
| **INFORM Colombia** (OCHA, con insumos PNUD/DNP/DANE) | Índice de riesgo municipal independiente | ✅ validación |
| **FAO** (HDX) | DIEM (encuestas de hogares rurales, nivel departamental), FAOSTAT nacional, monitoreo global de inundaciones | 🔜 DIEM evaluable para vulnerabilidad agropecuaria (no municipal) |
| **PNUD** | Solo datos nacionales (Informe de Desarrollo Humano) e infografías OCHA–PNUD 2014; sus indicadores municipales están dentro de INFORM | ↪ vía INFORM |
| **CARE** | No publica datasets abiertos de desastres para Colombia | ✗ no disponible |
| **Bomberos (DNBC)** | No hay datos abiertos nacionales; solo locales (Bucaramanga, Neiva, Corpoboyacá) | ✗ no comparable entre municipios; incendios cubiertos por FIRMS + UNGRD |
| ReliefWeb API | Requiere un `appname` aprobado por OCHA | ✗ pendiente de solicitud |

### Hallazgos de calidad de datos
1. **`2343-nuqp` (UNGRD V2, 2025) tiene la columna DIVIPOLA corrida** como un autollenado de Excel (20045, 20046, 20047… para municipios de distintos departamentos). Sin corrección, **3.259 eventos** quedaban en el municipio equivocado o fuera del mapa. Ahora `p10` verifica cada código contra (departamento, municipio) del MGN y lo reasigna por nombre si no coincide (columna `divipola_reasignado`). Los rechazados bajaron de 3.523 a 288.
2. Las fuentes coinciden casi exactamente en 2019–2021 (< 1 % de diferencia entre OCHA y `wwkg-r6te`). En 2024 el consolidado OCHA trae ~18 % menos eventos que los XLS UNGRD. Ver [reportes/comparacion_fuentes.md](reportes/comparacion_fuentes.md).
3. Las tasas usan **años fraccionarios**, porque 2026 llega solo hasta el 5 de octubre.
4. Las cifras pueden diferir entre fuentes: el sismo del Chocó de 2026 tiene 111 muertos en GLIDE (reporte temprano) y 335 en NOAA NCEI. La línea de tiempo muestra ambas con su fuente.
5. **Textos de la versión anterior que eran incorrectos** (panel de análisis): afirmaban que "las inundaciones son el evento más recurrente" y que "Nariño, Cauca y Chocó" tienen el mayor riesgo. Con datos: los incendios forestales son el 52 % de las emergencias climáticas, y Huila, Casanare y Cundinamarca tienen la mayor amenaza observada por habitante. Se reemplazaron por cifras calculadas.

### Índice A·E·V·C actualizado
- C ahora incluye el acceso a hospitales (HeiGIT, 25 %).
- **Convergencia con INFORM Colombia: ρ = 0,56.** La validez predictiva sin eventos pasa a ser positiva: ρ = 0,34 frente a las personas afectadas en 2025.
- Robustez: ρ = 0,975; el 79 % de P1 es estable.
- Cuadrantes: P1 284 · P2 90 · P3 277 · P4 471. Top: Carmen del Darién, Sucre (Sucre), La Primavera, Pinillos, Cumaribo.

### Vistas nuevas (panel "Análisis")
- **Línea de tiempo** (`LineaTiempo.jsx`, datos `p15_hitos.py`):
  - 1.158 hitos y 43 episodios ENSO.
  - Criterios de inclusión explícitos, filtros por tipo y número de muertos, zoom por arrastre.
  - Ficha con todas las fuentes enlazadas y botón "Ver en el mapa".
  - Avisa del **El Niño muy fuerte en curso (mayo de 2026, pico ONI +2,46)**.
- **Matriz de priorización** (`MatrizPriorizacion.jsx`): riesgo frente a capacidad, con los mismos cortes del pipeline; el clic en un cuadrante filtra el mapa.
- **Ecosistemas en riesgo** (`EcosistemasRiesgo.jsx`, datos `p72_ecosistemas.py`): presión de incendios sobre 36 páramos y 391 áreas protegidas.
  - El Cocuy +216 % (2019–24 frente a 2012–18), Tota–Bijagual–Mamapacha +108 %, Santurbán–Berlín +109 %.
  - Tinigua y La Macarena, con ~1.000 y ~600 focos en 2024.

### Pendiente
- [ ] Solicitar un `appname` a ReliefWeb para incorporar sus reportes de situación.
- [ ] FAO DIEM (departamental) como contexto de vulnerabilidad agropecuaria.

---

## 2026-11-27 · Fase 5 — Estadística por fuente, escenarios, ficha PDF, actualización y despliegue

### Estadística por fuente (pedido)
- `p86_estadisticas.py` calcula para cada uno de los 19 indicadores:
  - cobertura e imputados;
  - **ρ de Spearman con IC 95 % bootstrap** (1.000 réplicas) frente a su componente, al riesgo final y al INFORM Colombia;
  - el **AUC** de las capas físicas frente a las emergencias de su tipo.
- Se publica en `data/fuentes.json` (interfaz: Documentación → Fuentes), en [reportes/estadisticas_fuentes.md](reportes/estadisticas_fuentes.md) y en el resumen de [FUENTES.md](FUENTES.md).
- **Lecturas:**
  - La tasa de emergencias por habitante se correlaciona **negativamente** con el INFORM (ρ = −0,44): es el sesgo de reporte.
  - La sensibilidad TCNCC aporta poco (ρ = 0,16) y contradice la vulnerabilidad del INFORM. **Recomendación pendiente de decisión:** revisar su peso.

### Escenarios climáticos (`p88_escenarios.py`)
- Escenarios multimodelo del IDEAM (referencia 1971–2000): ΔT y % de precipitación para 2011–2040 y 2071–2100, promediados por área en cada municipio.
- El índice se recalcula **sustituyendo** las señales climáticas observadas de A por las proyectadas.
- Resultados:
  - **+1,5 °C (2011–2040) y +3,2 °C (2071–2100)** de media; 397 municipios con menos del 90 % de la lluvia histórica.
  - La priorización es estable (ρ = 0,99): 11–12 municipios entran o salen de P1. Los que más suben son andinos de Nariño, Santander y Boyacá.
- En la UI: selector **Actual / 2011–40 / 2071–2100** en el panel del índice, e indicador "Calentamiento 2071–2100". Reporte: [reportes/escenarios.md](reportes/escenarios.md).
- Limitaciones: clases gruesas y escenarios anteriores a CMIP6; solo cambia la amenaza.

### Ficha municipal en PDF (`FichaImprimible.jsx`)
- Botón "PDF" en la ficha → informe A4 (vista de impresión, "Guardar como PDF"). Funciona en un sitio estático, sin servidor.
- Contenido:
  - cuadrante, acción y ranking;
  - barras A/E/V/C, escenarios y 11 indicadores con fuente;
  - orientaciones por componente dominante y fuentes de financiamiento (FNGRD, SGR, Fondo Adaptación, CAR, PSA, fondos climáticos);
  - eventos históricos del municipio y aviso de que no reemplaza los estudios del POT/PMGRD.
- Verificado con Sucre (Sucre): una página A4.

### Actualización automática
- `pipeline/actualizar.py` invalida **solo** los cachés de fuentes que cambian (lista explícita de archivos); `make actualizar` = eso + `make all`.
- FIRMS detecta los años publicados (se agregó **2025**: 1,41 M focos en total). Con 2025, las tendencias de los páramos se recalcularon: El Cocuy +171 %, Tota +105 %.
- Si faltan los XLS UNGRD (no se versionan), 2023–2024 se toman de `rgre-6ak4`.
- **GitHub Actions** `.github/workflows/actualizar-datos.yml`: el día 5 de cada mes (o manualmente) corre `make actualizar` y las validaciones, y **abre un Pull Request** con los datos nuevos para revisión. Requiere activar "Allow GitHub Actions to create and approve pull requests".

### Despliegue (Vercel)
- `vercel.json`: caché de 1 día con revalidación para `/tiles`, `/data` y `/fonts`, y CORS en `/tiles`.
- **Tamaño:** la base estática pesa ~331 MB. Los límites de Vercel ([docs](https://vercel.com/docs/limits)) indican 100 MB de archivos estáticos en Hobby y 1 GB en Pro. En Hobby, alojar los `.pmtiles` aparte (Cloudflare R2, S3) y definir `VITE_TILES_BASE` en el build (ver `frontend/.env.example`); el servidor debe permitir CORS y `Range`.
- **Seguridad:** la URL del remoto `origin` contiene un token personal de GitHub en texto plano. Hay que revocarlo y quitarlo de la URL.

### Despliegue real (2026-11-27)
- Push a `master` (`8b6f630`) → Vercel (plan **Hobby**, proyecto `indice-riesgo-climatico-colombia`, vinculado al repo) compiló y publicó **READY** con los 339 MB de la base estática. El límite de 100 MB que documenta Vercel para Hobby no aplicó a este despliegue desde Git. `VITE_TILES_BASE` queda como plan B si en el futuro se excede algún límite.
- Verificado en https://indice-riesgo-climatico-colombia.vercel.app: todos los archivos (incluido `relieve.pmtiles`, 83 MB) responden `206` a peticiones Range; prueba de navegador sin peticiones externas ni errores.
- Seguridad: se quitó el token personal de GitHub que estaba incrustado en la URL del remoto; git usa ahora la sesión de `gh` (llavero). **El token debe revocarse en GitHub** (no se puede desde la API).
- El workflow `.github/workflows/actualizar-datos.yml` **no se subió**: GitHub exige el permiso `workflow` (`gh auth refresh -h github.com -s workflow`). El archivo queda local, sin versionar.

---

## 2026-11-27 · Fase 6 — Rediseño UX, portada y artículo científico

### Diagnóstico (a partir de capturas de uso real)
- 15 botones de "tipo de riesgo" de naturaleza distinta (amenazas reportadas, insumos, índices y escenario) al mismo nivel.
- La vista por defecto era "Amenaza observada", el indicador más sesgado (ρ = −0,44 frente a INFORM).
- Las capas ráster y los colores municipales competían: al encender una capa, la coropleta desaparecía.
- La triangulación A·E·V·C no se veía en el mapa.
- Cuatro paneles fijos dejaban el mapa en un tercio de la pantalla.

### Cambios
- **Navegador por preguntas** (`Navegador.jsx`, `utils/vistas.js`): ¿Dónde priorizar? · ¿Por qué? · ¿Qué amenaza? · ¿Qué está en juego?
  - Cada pregunta y cada filtro tiene una **ilustración SVG propia** (`Ilustraciones.jsx`).
  - La vista por defecto es el **cuadrante de prioridad**.
- **Triangulación visible:** vista "Lo que más pesa", donde el color es el componente dominante y la intensidad el nivel de riesgo. Hay vistas A/E/V/C por separado, y el **tooltip con barras A/E/V/C** aparece en todas las vistas.
- **Modo contorno:** al encender capas (páramos, inundaciones, incendios, etc.) los municipios pasan a contorno coloreado por su prioridad, y la capa se ve completa.
- **Selector de departamentos ilustrado** (`SelectorDepartamentos.jsx`): siluetas reales del MGN coloreadas por % de municipios en P1, con orden por prioridad o alfabético. Al elegir uno, el mapa vuela al departamento y lo filtra. Datos: `departamentos_resumen.json`.
- **Layout:**
  - El mapa ocupa el ancho completo.
  - La ficha no reserva espacio cerrada.
  - La "Lectura de esta vista" (panel de análisis) queda plegada.
  - Una sola etiqueta por departamento (`departamentos_etiquetas.geojson`).
- **Portada** (`#/`, `Portada.jsx`): alerta El Niño en curso, propósito, cifras clave, mapa departamental interactivo y las 4 preguntas.
- **Artículo científico** (`#/articulo`, fuente `docs/ARTICULO.md`, IMRyD):
  - título, autores y afiliaciones (**por completar**), resumen, palabras clave;
  - introducción, materiales y métodos, resultados, discusión y conclusiones;
  - 12 referencias bibliográficas, fuentes de datos, agradecimientos y anexos;
  - índice lateral y descarga en PDF.
- Enrutamiento por hash (`#/`, `#/mapa`, `#/articulo`), compatible con el hosting estático.
- Verificado en el build de producción sin internet: portada → mapa → ¿Por qué? → selector → Boyacá + páramos → artículo, sin peticiones externas ni errores.


## 2026-12-12 · Auditoría e índice v2 en producción
- Índice A·E·V·C v2 (`p87_indice_v2.py`) oficial: emergencias como razón observado/esperado (GLM Poisson + Bayes empírico), falta de capacidad como 4.ª dimensión, P1 = 10 % superior (112; antes 284), intervalo del puesto por municipio. Los valores v1 quedan en el GeoJSON como `*_v1`.
- Validación temporal fuera de muestra (`p89_validacion_temporal.py`).
- Frontend: mapa bivariado, perfiles por departamento, pendiente de escenarios, incertidumbre del ranking (panel y ficha), carga por ruta, lint en 0.
- Detalle y pendientes: [AUDITORIA.md](AUDITORIA.md).
