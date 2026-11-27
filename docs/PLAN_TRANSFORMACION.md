# Plan de transformación — Herramienta de priorización territorial para la adaptación climática

> **Finalidad:** identificar qué municipios combinan **alta amenaza climática**, **alta exposición ecosistémica y poblacional** y **baja capacidad de respuesta**, para orientar inversión y planificación (PMGRD, POT, proyectos de adaptación, financiamiento climático).

**Usuarios:** alcaldías y CMGRD, gobernaciones, ONG y financiadores, periodistas, academia.

**Preguntas que el sistema debe responder:**
1. ¿Dónde está el riesgo y qué componente lo explica (amenaza, exposición, vulnerabilidad o capacidad)?
2. ¿Qué ecosistemas expuestos amortiguan o amplifican el riesgo (páramos, humedales, bosque)?
3. ¿Cómo cambia el riesgo en escenarios 2040 y 2070?
4. ¿Qué pasó históricamente (línea de tiempo) y qué municipios se repiten?
5. ¿Dónde está la brecha entre riesgo y capacidad, es decir, dónde priorizar?

---

## 0. Principios
- **Todo se une por DIVIPOLA**, nunca por nombre.
- **Ningún dato imputado sin marca:** cada indicador lleva `fuente`, `año`, `cobertura` e `imputado: bool`.
- **Índice transparente:** pesos visibles y ajustables en la UI; cada puntaje se puede descomponer.
- **Reproducible:** un solo comando regenera todo desde las fuentes oficiales.
- **Sin servidor:** el sitio es estático (Vercel/R2) y la complejidad vive en el pipeline.

---

## 1. Arquitectura objetivo

```
fuentes oficiales ──► pipeline (Python + DuckDB + GeoParquet)
                        │  validaciones (pandera)
                        ├─► data/warehouse/*.parquet     (tablas maestras)
                        ├─► tiles/*.pmtiles             (capas vectoriales, tippecanoe)
                        ├─► public/data/indicadores.json (tabla municipal compacta)
                        ├─► public/data/eventos_hito.json (línea de tiempo)
                        └─► public/data/fichas/{divipola}.json
frontend (React + Vite)
   ├─ MapLibre GL  → mapa base, relieve, capas PMTiles, coropletas
   ├─ D3 / Recharts → gráficos, línea de tiempo, descomposición del índice
   └─ DuckDB-WASM (opcional, fase 4) → cruces ad hoc en el navegador
CI: GitHub Actions → actualización mensual de UNGRD/FIRMS/USGS + build + deploy
```

**Decisiones:**
| Tema | Elección | Motivo |
|---|---|---|
| Motor de mapa | **MapLibre GL** (reemplaza D3 para el mapa) | Tiles vectoriales, zoom real, hillshade, activar/desactivar capas, rendimiento |
| Formato de capas | **PMTiles** (un archivo por capa, servido estático) | Sin servidor de tiles; páramos y ecosistemas pesan demasiado para GeoJSON |
| Almacenamiento analítico | **GeoParquet + DuckDB (spatial)** | Cruces espaciales rápidos, sin base de datos que mantener |
| Ráster clima | **Google Earth Engine** o `xarray` + `rasterstats` | Estadística zonal CHIRPS/ERA5 por municipio |
| Orquestación | `Makefile` (o `dvc`) + `pandera` | Simple y con validaciones |
| Legado | **Eliminar** `app.py`, `static/`, `templates/` | Hoy hay dos stacks y solo se despliega uno |
| Datos pesados | Fuera de git → `data/raw` ignorado, tiles en Cloudflare R2 o Vercel Blob | El repo hoy carga ~1.100 JSON y 310 MB en raw |

**Nueva estructura de carpetas:**
```
pipeline/
  00_limites.py         # MGN DANE 2023 (municipios, departamentos)
  10_eventos_ungrd.py   # 1998–hoy, API + XLS
  11_hitos.py           # línea de tiempo curada + USGS + FIRMS
  20_clima.py           # CHIRPS, ERA5-Land, SPEI, escenarios
  30_amenazas.py        # SGC, IDEAM inundación, FIRMS
  40_ecosistemas.py     # RUNAP, páramos, humedales, ecosistemas, bosque
  50_exposicion.py      # población, resguardos, territorios colectivos
  60_vulnerabilidad.py  # IPM, MDM, POT/PMGRD
  70_cruces.py          # % de área por capa y municipio, intersecciones
  80_indice.py          # A × E × V / C, componentes, ranking
  90_exportar.py        # JSON, PMTiles, fichas
  schemas.py            # validaciones pandera
frontend/ (React)
docs/ METODOLOGIA.md, FUENTES.md
```

---

## 2. Modelo del índice (marco IPCC AR6)

**Riesgo = f(Amenaza, Exposición, Vulnerabilidad) ajustado por Capacidad**

| Componente | Indicadores (cada uno normalizado a 0–1 por percentil) | Fuente |
|---|---|---|
| **A · Amenaza** | Frecuencia de eventos UNGRD por 10.000 hab. y por km² (inundación, mov. en masa, incendio, sequía, vendaval); afectados/muertos por evento; % del área en amenaza alta por mov. en masa; % del área inundable; densidad de focos de calor; tendencia de precipitación extrema (CHIRPS R95p); SPEI-12 mínimo; anomalía térmica | UNGRD, SGC, IDEAM, FIRMS, CHIRPS, ERA5 |
| **E · Exposición** | Población total y rural; densidad; % del área en páramo, humedal, bosque o área protegida (exposición ecosistémica); resguardos y territorios colectivos; infraestructura crítica (opcional) | DANE, IAvH, RUNAP, IDEAM, ANT |
| **V · Vulnerabilidad** | IPM total/rural; índice de envejecimiento; dependencia agropecuaria; cobertura de acueducto rural; deforestación reciente (degradación del amortiguador natural) | DANE, IDEAM SMByC |
| **C · Capacidad** | Medición de Desempeño Municipal (DNP); PMGRD/POT vigente; categoría municipal; inversión en gestión del riesgo per cápita (FUT/CHIP) | DNP, UNGRD, MinHacienda |

- **Agregación:** media geométrica de A, E y V, multiplicada por (1 − C·α). Pesos por defecto documentados y **editables en la UI**.
- **Salidas por municipio:** puntaje final, puntaje de cada componente, **componente dominante**, ranking nacional y departamental, cuadrante de prioridad.
- **Cuadrantes de priorización** (riesgo vs. capacidad):
  - Alto riesgo + baja capacidad → **Prioridad 1: inversión urgente**
  - Alto riesgo + alta capacidad → acompañamiento técnico
  - Bajo riesgo + baja capacidad → fortalecimiento institucional
  - Bajo riesgo + alta capacidad → monitoreo
- **Escenarios:** recalcular A con proyecciones de temperatura y precipitación 2040/2070 (IDEAM TCNCC o CMIP6 vía CHELSA, SSP2-4.5 y SSP5-8.5).
- **Validación:** contrastar el índice con las pérdidas observadas 2023–2026 (excluidas del cálculo), análisis de sensibilidad de pesos y un mapa de incertidumbre.

---

## 3. Línea de tiempo de eventos relevantes

**Criterio de inclusión ("realmente relevante", documentado):** el evento entra si cumple **al menos uno**:
- ≥ 10 muertos, o ≥ 10.000 afectados, o declaratoria de **calamidad pública / desastre nacional**
- Sismo de **magnitud ≥ 6.0** con epicentro en Colombia o a ≤ 100 km de la frontera, o cualquier sismo con víctimas fatales (catálogo USGS + SGC)
- Episodio **ENSO** fuerte o moderado según el ONI (NOAA), como fondo contextual
- Incendio con ≥ 5.000 ha afectadas, o temporada que generó declaratoria

Cada hito lleva una fuente verificable (UNGRD, SGC, USGS, EM-DAT, NOAA, informe oficial). **Sin fuente no se publica.**

**Esquema `eventos_hito.json`:**
```json
{ "id": "1999-eje-cafetero", "fecha_inicio": "1999-01-25", "fecha_fin": null,
  "tipo": "sismo|inundacion|avenida_torrencial|mov_masa|sequia|incendio|ciclon|volcanico|enso",
  "magnitud": 6.2, "muertos": null, "afectados": null,
  "municipios": ["63001", "..."], "geometria": "Point|Polygon",
  "fuentes": [{ "nombre": "USGS", "url": "..." }], "nota": "..." }
```

**Semilla inicial (a verificar con fuentes en el pipeline, no se publica sin fuente):**
| Año | Evento | Tipo |
|---|---|---|
| 1979 | Sismo y tsunami de Tumaco | sismo |
| 1983 | Sismo de Popayán | sismo |
| 1985 | Erupción del Nevado del Ruiz – Armero | volcánico |
| 1992 | Sismo de Murindó | sismo |
| 1994 | Sismo de Páez | sismo / avalancha |
| 1997–98 | El Niño fuerte | ENSO / sequía |
| 1999 | Sismo del Eje Cafetero | sismo |
| 2010–11 | La Niña – ola invernal | ENSO / inundación |
| 2015 | Avenida torrencial de Salgar | avenida torrencial |
| 2015–16 | El Niño fuerte – sequía e incendios | ENSO / sequía |
| 2017 | Avenida torrencial de Mocoa | avenida torrencial |
| 2020 | Huracán Iota – San Andrés y Providencia | ciclón |
| 2020–23 | La Niña triple | ENSO / inundación |
| 2023 | Sismo de Paratebueno (Meta) | sismo |
| 2023–24 | El Niño – incendios y racionamiento de agua | ENSO / incendio |

Las fuentes automáticas complementan la semilla: **USGS FDSN API** (M ≥ 6.0 en el bbox de Colombia, 1900–hoy), **NOAA ONI**, **NASA FIRMS** y los registros UNGRD por encima del umbral.

**UI de la línea de tiempo:**
- Franja horizontal bajo el mapa con eje de años, bandas ENSO de fondo (rojo = Niño, azul = Niña), marcadores por tipo y tamaño según impacto.
- Al hacer clic en un hito se resaltan sus municipios en el mapa y se abre la ficha del evento con sus fuentes.
- Un brush de rango temporal filtra la coropleta de eventos UNGRD por periodo.
- En la ficha municipal aparecen "Hitos que afectaron este municipio".

---

## 4. Capas del mapa

| Grupo | Capa | Fuente | Formato |
|---|---|---|---|
| **Base** | Relieve sombreado (hillshade) | Copernicus DEM GLO-30 / SRTM | raster-dem (Terrarium tiles) |
| | Límites municipales y departamentales | MGN DANE | PMTiles |
| **Zonas naturales** | Áreas protegidas | RUNAP / PNN | PMTiles |
| | Páramos delimitados | IAvH / MinAmbiente | PMTiles |
| | Humedales | IAvH | PMTiles |
| | Ecosistemas generales | IDEAM / IAvH | PMTiles |
| | Bosque / no bosque y deforestación anual | IDEAM SMByC | PMTiles |
| | Reservas forestales de Ley 2ª | MinAmbiente | PMTiles |
| **Hidrografía** | Zonificación hidrográfica (AH/ZH/SZH) | IDEAM | PMTiles |
| | Red de drenaje principal | IGAC / HydroSHEDS | PMTiles |
| **Amenazas** | Amenaza por movimientos en masa | SGC | PMTiles |
| | Zonas susceptibles a inundación | IDEAM | PMTiles |
| | Focos de calor (últimos 12 meses) | NASA FIRMS | PMTiles / GeoJSON |
| | Sismos M ≥ 6 y fallas activas | USGS / SGC | GeoJSON |
| **Exposición** | Resguardos indígenas, consejos comunitarios | ANT | PMTiles |
| | Centros poblados / densidad de población | DANE / WorldPop | PMTiles / raster |
| **Índice** | Coropletas: riesgo, A, E, V, C, cuadrante, escenarios | Calculado | `feature-state` sobre límites |

**UI de capas:** panel agrupado con interruptores, opacidad por capa, leyenda dinámica y metadatos (fuente, año, escala) en cada capa.

---

## 5. Lectura analítica (cruces)

Se calculan en `70_cruces.py` con DuckDB spatial y quedan como columnas por municipio:
- % del área municipal en páramo, humedal, bosque, área protegida, amenaza alta por mov. en masa y zona inundable
- Hectáreas deforestadas en los 5 años previos × eventos de mov. en masa posteriores
- Focos de calor dentro de áreas protegidas y páramos
- Población en zona inundable o en amenaza alta (WorldPop × capa de amenaza)
- Municipios que **abastecen agua** (páramo, cabecera de cuenca) y a la vez tienen alta amenaza de sequía o incendio → riesgo para terceros
- Recurrencia: municipios con ≥ N hitos relevantes

**Vistas analíticas en la UI:**
1. **Matriz de priorización:** scatter riesgo × capacidad con cuadrantes; un clic filtra el mapa.
2. **Descomposición:** barras apiladas A/E/V/C por municipio, para ver por qué un municipio puntúa alto.
3. **Ecosistemas en riesgo:** ranking de páramos y áreas protegidas por presión (incendio, deforestación).
4. **Comparador** de 2 a 4 municipios.
5. **Escenarios:** selector actual / 2040 / 2070 con mapa de cambio.
6. **Ficha municipal exportable (PDF)** con diagnóstico, componentes, ecosistemas, hitos, recomendaciones tipo (por componente dominante) e instrumentos de financiamiento aplicables.

---

## 6. Fases y entregables

### Fase 1 — Saneamiento y cimientos (semana 1–2)
- [ ] Eliminar el stack Flask (`app.py`, `static/`, `templates/`) y actualizar el README.
- [ ] Límites MGN DANE 2023 (1.122 municipios + áreas no municipalizadas).
- [ ] Eventos UNGRD 1998–2026: API + `ungrd_xls/`, deduplicados; columnas de afectados, muertos y viviendas.
- [ ] Join solo por DIVIPOLA; los códigos inválidos o "DEPARTAMENTO" van a una tabla de rechazos.
- [ ] Normalizar por población (proyecciones DANE) y por área.
- [ ] Quitar la temperatura imputada (se reemplaza en la fase 3).
- [ ] Estructura `pipeline/`, `Makefile`, validaciones `pandera`, `data/raw` fuera de git.
- **Criterio de salida:** 1.122 municipios, 0 joins por nombre, reporte de cobertura por indicador.

### Fase 2 — Mapa nuevo y capas (semana 2–4)
- [ ] Migrar el mapa a MapLibre GL, conservando el diseño actual (paleta y tipografía).
- [ ] Generar PMTiles: límites, RUNAP, páramos, humedales, ecosistemas, bosque/deforestación, hidrografía, SGC, inundación, resguardos.
- [ ] Hillshade de fondo.
- [ ] Panel de capas agrupado con opacidad y metadatos.
- **Criterio de salida:** todas las capas se activan y desactivan con fluidez; carga inicial < 3 s.

### Fase 3 — Clima, amenazas e índice (semana 4–7)
- [ ] CHIRPS y ERA5-Land por municipio (1981–hoy): precipitación extrema, SPEI y anomalía térmica.
- [ ] FIRMS (focos de calor) y USGS (sismos).
- [ ] Cruces espaciales (`70_cruces.py`).
- [ ] Índice A·E·V·C, cuadrantes y pesos editables en la UI.
- [ ] `docs/METODOLOGIA.md` + validación con pérdidas reservadas + sensibilidad de pesos.
- **Criterio de salida:** cada puntaje se puede descomponer y la metodología está publicada.

### Fase 4 — Línea de tiempo y lectura analítica (semana 7–9)
- [ ] `11_hitos.py`: semilla curada + USGS + ONI + umbrales UNGRD, con fuentes obligatorias.
- [ ] Componente de línea de tiempo con bandas ENSO, brush y enlace al mapa.
- [ ] Vistas: matriz de priorización, descomposición, ecosistemas en riesgo, comparador.
- **Criterio de salida:** todos los hitos tienen fuente; al hacer clic en un hito se resaltan sus municipios.

### Fase 5 — Escenarios, fichas y operación (semana 9–12)
- [ ] Escenarios 2040/2070 (SSP2-4.5 / SSP5-8.5).
- [ ] Ficha municipal en PDF con recomendaciones por componente dominante e instrumentos de financiamiento (FNGRD, Fondo Adaptación, GCF, regalías, pago por servicios ambientales).
- [ ] GitHub Action mensual: UNGRD + FIRMS + USGS → rebuild → deploy.
- [ ] Tests del pipeline + lint y build en CI.
- [ ] Página "Fuentes y limitaciones".

---

## 7. Riesgos y mitigaciones
| Riesgo | Mitigación |
|---|---|
| Sesgo de reporte UNGRD (las capitales reportan más) | Normalizar y combinar con amenaza física modelada; no usar solo conteos |
| URLs oficiales cambian | Guardar en caché las descargas con checksum en R2; fallback documentado |
| Escala heterogénea de las capas (1:25k vs 1:500k) | Mostrar la escala en los metadatos; los cruces se reportan como aproximados |
| Interpretación errónea del índice | Mostrar siempre la descomposición, la incertidumbre y un aviso de "herramienta de priorización, no de zonificación legal" |
| Peso de los tiles | PMTiles con zoom máximo por capa y simplificación en tippecanoe |

## 8. Próximo paso inmediato
Empezar la **Fase 1**: crear `pipeline/`, migrar los scripts 01–03, integrar `ungrd_xls/` y la API completa, y producir el reporte de cobertura.
