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
