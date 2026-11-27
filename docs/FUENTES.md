# Fuentes de datos

Estado: ✅ integrada · 🔜 planificada (fase)

| Estado | Dato | Fuente | Acceso | Periodo / escala | Script |
|---|---|---|---|---|---|
| ✅ | Límites municipales | DANE MGN vía HDX/OCHA (`cod-ab-col`) | https://data.humdata.org/dataset/cod-ab-col | MGN 2020 | `p00_limites.py` |
| ✅ | Población por área | DANE, proyecciones CNPV 2018 | `PPED-AreaMun-2018-2042_VP.xlsx` en dane.gov.co | 2018–2042 | `p05_poblacion.py` |
| ✅ | Emergencias 2019–2022 | UNGRD, datos.gov.co `wwkg-r6te` | API Socrata | 2019–2022 | `p10_eventos_ungrd.py` |
| ✅ | Emergencias 2023–2024 | UNGRD, reportes consolidados XLS | portal.gestiondelriesgo.gov.co | 2023–2024 | `p10_eventos_ungrd.py` |
| ✅ | IPM municipal | DANE, IPM Censal 2018 | dane.gov.co | 2018 | `p60_vulnerabilidad.py` |
| ✅ | Áreas protegidas | RUNAP vía SIAC/MinAmbiente (`RUNAP_mayo_2027`) | services6.arcgis.com/hxAwRYAu9QHliJ8T | vigente | `p20_capas.py` |
| ✅ | Páramos delimitados | MinAmbiente OTL (`OTL_Paramo`) | idem | Ley 1930/2018 | `p20_capas.py` |
| ✅ | Humedales Ramsar | MinAmbiente OTL (`OTL_Humedal_RAMSAR`) | idem | vigente | `p20_capas.py` |
| ✅ | Capa nacional de humedales | IAvH/MinAmbiente | idem | 1:100.000 | `p20_capas.py` |
| ✅ | Reservas forestales Ley 2ª | MinAmbiente | idem | vigente | `p20_capas.py` |
| ✅ | Bosque seco tropical | IAvH vía SIAC | idem | 2014 | `p20_capas.py` |
| ✅ | Resguardos indígenas / consejos comunitarios | ANT vía SIAC | idem | 2024 | `p20_capas.py` |
| ✅ | Ecosistemas 2024 (ráster en vivo) | IDEAM `Estado_Ecosistemas` | visualizador.ideam.gov.co/gisserver | 1:100.000 | frontend |
| ✅ | Bosque/no bosque y cambio (ráster en vivo) | IDEAM SMByC | idem | 1990–2024 | frontend |
| ✅ | Cobertura de la tierra (ráster en vivo) | IDEAM | idem | 2024 | frontend |
| ✅ | Subzonas hidrográficas | IDEAM `Unidades_Analisis/6` | idem | 2022 | `p20_capas.py` |
| ✅ | Áreas inundadas La Niña 2010–11 / 2020–22 | IDEAM `Amenaza_Ambiental/22,24` | idem | — | `p20_capas.py` |
| ⚠️ | Susceptibilidad a inundación | IDEAM (incompleta en el servidor) | idem | 1:500.000 | frontend |
| ✅ | TCNCC 2017: riesgo, amenaza, sensibilidad, capacidad, vulnerabilidad | IDEAM | idem | por municipio | `p20_capas.py` |
| ✅ | Amenaza por movimientos en masa (% de área) | SGC | geoportal.sgc.gov.co | 1:100.000, 2015 | `p20_capas.py` |
| ✅ | Relieve | Mapzen Terrain Tiles (SRTM/GMTED) | AWS Open Data | ~30–90 m | frontend |
| 🔜 | Red de drenaje | IGAC / HydroRIVERS | — | — | — |
| ✅ | Temperatura máx., precipitación, déficit hídrico, PDSI | TerraClimate (Abatzoglou et al. 2018) | thredds.northwestknowledge.net (fileServer, lectura por rangos) | 1991–2024, ~4 km | `p30_clima.py` |
| ✅ | Focos de calor | NASA FIRMS VIIRS S-NPP 375 m | firms.modaps.eosdis.nasa.gov/data/country | 2012–2024 | `p35_incendios.py` |
| ✅ | Población en grilla | WorldPop 2020, 1 km | data.worldpop.org | 2020 | `p50_exposicion.py` |
| ✅ | Desempeño municipal (MDM) | DNP | datos.gov.co `nkjx-rsq7` | 2020 | `p65_capacidad.py` |
| ⚠️ | Precipitación diaria | CHIRPS v2 | data.chc.ucsb.edu (no respondió) | — | pendiente |
| 🔜 F4 | Sismos M ≥ 6 | USGS FDSN / SGC | earthquake.usgs.gov/fdsnws | 1900–hoy | — |
| 🔜 F4 | Índice ENSO (ONI) | NOAA CPC | cpc.ncep.noaa.gov | 1950–hoy | — |
| 🔜 F5 | Escenarios climáticos | IDEAM TCNCC / CHELSA CMIP6 | — | 2040, 2070 | — |

## Notas de calidad
- **UNGRD `wwkg-r6te`:** contiene filas duplicadas exactas (sobre todo en 2022). El pipeline las elimina.
- **UNGRD XLS 2022:** el archivo está cifrado y no se usa.
- **Los eventos UNGRD son reportes, no mediciones:** tienen sesgo hacia municipios con mayor capacidad institucional para reportar.

## Fase 4 — fuentes adicionales
| Estado | Dato | Fuente | Acceso | Periodo | Script |
|---|---|---|---|---|---|
| ✅ | Emergencias (histórico consolidado) | OCHA Colombia · UNGRD | HDX `colombia-desastres-naturales` | 2016 – 2026-10-05 | `p10_eventos_ungrd.py` |
| ✅ | Emergencias 2025 / 2023–24 | UNGRD | datos.gov.co `2343-nuqp`, `rgre-6ak4` | 2023–2025 | `p10_eventos_ungrd.py` |
| ✅ | Desastres históricos | DesInventar (UNDRR/OSSO/LA RED) | desinventar.net `DI_export_col.zip` | 1912–2018 | `p12_desinventar.py` |
| ✅ | Sismos y volcanes significativos | NOAA NCEI Hazards API | ngdc.noaa.gov/hazel | 1595–2026 | `p15_hitos.py` |
| ✅ | Sismos M ≥ 6 | USGS ComCat FDSN | earthquake.usgs.gov | 1900–2026 | `p15_hitos.py` |
| ✅ | ENSO (ONI) | NOAA CPC | cpc.ncep.noaa.gov | 1950–2026 | `p15_hitos.py` |
| ✅ | Identificadores de desastres | GLIDE (vía HDX) | HDX `col-glide-events` | 1985–2026 | `p15_hitos.py` |
| ✅ | Llamamientos humanitarios | IFRC (vía HDX) | HDX `ifrc-appeals-data-for-colombia` | 1994–2026 | `p15_hitos.py` |
| ✅ | Acceso a salud, evacuabilidad | HeiGIT (vía HDX) | HDX `colombia---risk-assessment-indicators` | 2026 | `p55_heigit.py` |
| ✅ | Índice de riesgo municipal (validación) | INFORM Colombia · OCHA (insumos PNUD, DNP, DANE) | HDX `indice-inform` | — | `p85_indice.py` |
| 🔜 | Hogares rurales: choques y medios de vida | FAO DIEM (departamental) | HDX | 2022– | — |
| ✗ | Emergencias atendidas por bomberos | DNBC | sin datos abiertos nacionales | — | — |
| ✗ | CARE | — | sin datasets abiertos para Colombia | — | — |
| ✗ | ReliefWeb | OCHA | API requiere `appname` aprobado | — | — |

## Estadística por fuente (correlación y método)
Tabla completa, con IC 95 %, en [reportes/estadisticas_fuentes.md](reportes/estadisticas_fuentes.md). También aparece en la interfaz (Documentación → Fuentes). Se genera con `pipeline/p86_estadisticas.py`.

**Método:**
- **ρ de Spearman** (correlación de rangos, bilateral) entre cada indicador y (a) su componente, (b) el riesgo final `R_aj` y (c) el componente equivalente del **INFORM Colombia** (OCHA, insumos PNUD/DNP/DANE).
- **IC 95 %** por bootstrap percentil (1.000 réplicas, semilla 42).
- Para las capas físicas de amenaza se calcula el **AUC-ROC** frente a la presencia de emergencias UNGRD del mismo tipo (2016–2026).
- Interpretación de |ρ|: < 0,1 nula · 0,1–0,3 débil · 0,3–0,5 moderada · ≥ 0,5 fuerte. Con n ≈ 1.122 casi cualquier ρ ≠ 0 tiene p < 0,05, así que se reporta la magnitud con su IC.

**Resumen:**
| Fuente | Indicador | ρ vs componente | ρ vs INFORM | AUC |
|---|---|---:|---:|---:|
| DANE IPM 2018 | Pobreza multidimensional | +0,84 | +0,82 | — |
| DNP MDM 2020 | Desempeño municipal | +0,83 | +0,34 | — |
| WorldPop ∩ IDEAM | Población en áreas inundadas | +0,74 | — | — |
| HeiGIT | Población a ≤ 1 h de hospital | +0,69 | +0,41 | — |
| UNGRD/OCHA | Afectados por habitante | +0,62 | +0,13 | — |
| SGC | Amenaza por movimientos en masa | +0,27 | −0,10 | **0,77** [0,74–0,80] |
| NASA FIRMS | Focos de calor | +0,37 | +0,23 | **0,70** [0,63–0,77] |
| IDEAM | Áreas inundadas La Niña | +0,39 | +0,17 | 0,60 [0,55–0,65] |
| TerraClimate | Meses en sequía (PDSI) | +0,36 | +0,18 | 0,59 [0,56–0,63] |
| UNGRD/OCHA | Emergencias por habitante | +0,44 | **−0,44** | — |
| IDEAM TCNCC | Sensibilidad | +0,16 | −0,16 | — |
| **Índice completo** | R_aj | — | **+0,56** [0,52–0,60] | — |

**Lecturas:**
- La tasa de emergencias por habitante se correlaciona **negativamente** con el INFORM: los municipios con más capacidad reportan más. Es el sesgo de reporte que justifica dar 70 % del peso de la amenaza a capas físicas.
- La sensibilidad TCNCC aporta poco y contradice la vulnerabilidad del INFORM. **Recomendación:** revisar su peso (hoy 0,25 dentro de V).
