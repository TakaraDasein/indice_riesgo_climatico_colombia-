# Priorización municipal para la adaptación al cambio climático en Colombia: un índice de Amenaza, Exposición, Vulnerabilidad y Capacidad (A·E·V·C) construido con datos abiertos y validado frente a emergencias observadas

**Autores:** [Nombre Apellido¹ — por completar], [Nombre Apellido² — por completar]

**Afiliaciones:** ¹ [Institución, ciudad, país — por completar]. ² [Institución — por completar].

**Correspondencia:** [correo — por completar]

**Versión:** base de datos estática v2026-11-27 · código y datos reproducibles con `make` en el repositorio del proyecto.

> **Actualización v2 (diciembre de 2026).** Tras una auditoría metodológica ([docs/AUDITORIA.md](https://github.com/TakaraDasein/indice_riesgo_climatico_colombia-/blob/master/docs/AUDITORIA.md)) el índice oficial es la versión 2. Hay tres cambios: (1) las emergencias se miden como razón observado/esperado según población y área, suavizada con Bayes empírico, lo que elimina el sesgo hacia municipios poco poblados (ρ con la población −0,55 → 0,06); (2) la falta de capacidad es una cuarta dimensión de la media geométrica; (3) cada puesto se publica con su intervalo de 90 %. **Prioridad 1 pasa de 284 a 112 municipios** (10 % superior); 83 son robustos (P ≥ 0,8 en 500 simulaciones). En validación fuera de muestra (2019–2021 → 2022), la medida v2 anticipa mejor el exceso de emergencias que la tasa por habitante (ρ 0,53 frente a 0,38; AUC 0,82 frente a 0,75). Las cifras del cuerpo del artículo corresponden a la versión 1 y se conservan como registro.

---

## Resumen

**Objetivo.** Proponer y validar un índice municipal de priorización para la adaptación al cambio climático en Colombia que identifique los municipios donde coinciden alta amenaza climática, alta exposición de personas y ecosistemas, alta vulnerabilidad y baja capacidad de respuesta.

**Métodos.**
- Se integraron 19 indicadores de 14 fuentes abiertas para los 1.122 municipios: emergencias UNGRD/OCHA 2016–2026, amenaza por movimientos en masa del SGC, áreas inundadas por La Niña (IDEAM), focos de calor VIIRS (NASA FIRMS), clima TerraClimate 1991–2024, población WorldPop, ecosistemas estratégicos (MinAmbiente/SIAC), pobreza multidimensional (DANE), desempeño municipal (DNP) y acceso a hospitales (HeiGIT).
- Los indicadores se normalizaron por rango percentil y se agregaron en cuatro componentes (A, E, V, C).
- El riesgo se calculó como la media geométrica de A, E y V, ajustada por capacidad (marco IPCC AR6), y se clasificó a cada municipio en cuatro cuadrantes de prioridad.
- La validación usó la correlación de Spearman con intervalos bootstrap, AUC-ROC frente a emergencias del mismo tipo, contraste con el índice INFORM Colombia y 300 simulaciones de sensibilidad de pesos.

**Resultados.**
- 284 municipios quedan en Prioridad 1 (alto riesgo y baja capacidad). Se concentran en la Depresión Momposina, el Pacífico, la Orinoquía y la Amazonía.
- El índice converge con INFORM Colombia (ρ = 0,56; IC 95 %: 0,52–0,60) y es estable ante cambios de pesos (ρ medio = 0,975).
- Las capas físicas anticipan las emergencias de su tipo: movimientos en masa AUC = 0,77; incendios 0,70; inundación 0,60; sequía 0,59.
- La tasa de emergencias reportadas por habitante se correlaciona negativamente con INFORM (ρ = −0,44), lo que evidencia un sesgo de reporte.

**Conclusiones.** Un índice transparente, reproducible y basado en datos abiertos permite orientar la inversión en adaptación hacia municipios con baja capacidad institucional, que los registros de emergencias por sí solos subrepresentan.

**Palabras clave:** riesgo climático; adaptación; índice compuesto; priorización territorial; gestión del riesgo de desastres; Colombia; datos abiertos; IPCC AR6.

---

## 1. Introducción

Colombia es un país de alta exposición a amenazas hidrometeorológicas y geológicas. En sus registros oficiales, las emergencias climáticas son la mayoría de los eventos atendidos por el Sistema Nacional de Gestión del Riesgo. Entre enero de 2016 y octubre de 2026 se registraron 51.698 emergencias, de las cuales 47.174 son de origen climático:
- 52 % incendios forestales;
- 18 % inundaciones;
- 17 % movimientos en masa.

La variabilidad interanual asociada al ENSO amplifica estos patrones. A noviembre de 2026 está en curso un episodio El Niño de intensidad muy fuerte, con un índice ONI de +2,46 (NOAA CPC).

La Ley 1523 de 2012 asigna a los municipios la responsabilidad primaria de la gestión del riesgo, a través de los Consejos Municipales de Gestión del Riesgo (CMGRD), los Planes Municipales (PMGRD) y la incorporación del riesgo en los planes de ordenamiento territorial. Sin embargo, los recursos para adaptación son escasos y la capacidad institucional es muy desigual entre municipios. Se necesitan criterios explícitos para decidir **dónde** invertir primero.

Existen antecedentes nacionales e internacionales de índices compuestos de riesgo:
- La **Tercera Comunicación Nacional de Cambio Climático** (TCNCC; IDEAM et al., 2017) calculó índices municipales de amenaza, sensibilidad, capacidad adaptativa y riesgo por cambio climático.
- El **índice INFORM**, adaptado a Colombia por OCHA, combina amenaza, vulnerabilidad y falta de capacidad de respuesta (Marin-Ferrer et al., 2017).
- Los **indicadores de gestión del riesgo del programa BID–IDEA** (Cardona et al., 2005) son antecedente regional.

Estos instrumentos presentan tres limitaciones para la priorización operativa:
1. Se apoyan en información de hace casi una década.
2. Cuando incorporan registros de emergencias, heredan el **sesgo de reporte**: los municipios con más capacidad reportan más.
3. Rara vez documentan una validación frente a eventos observados o un análisis de sensibilidad de sus pesos.

Este trabajo propone un índice municipal de **Amenaza, Exposición, Vulnerabilidad y Capacidad (A·E·V·C)**, siguiendo el marco conceptual del IPCC AR6 (IPCC, 2022). Los objetivos son:
1. Integrar fuentes abiertas recientes, físicas y socioeconómicas.
2. Reducir el sesgo de reporte con capas de amenaza física.
3. Clasificar los municipios en cuadrantes que orienten el **tipo** de intervención.
4. Validar el índice frente a emergencias observadas y frente a un índice independiente.

La hipótesis es que las capas físicas de amenaza anticipan la ocurrencia de emergencias del mismo tipo, y que el índice resultante converge con INFORM Colombia sin depender del volumen de reporte.

## 2. Materiales y métodos

### 2.1 Unidad de análisis y periodo
- **Unidad:** los 1.122 municipios y áreas no municipalizadas del Marco Geoestadístico Nacional (DANE, vía HDX/OCHA).
- **Emergencias:** enero de 2016 – 5 de octubre de 2026. Las tasas anuales usan años fraccionarios.
- **Clima:** 1991–2024.
- **Proyección cartográfica** de los cálculos de área: MAGNA-SIRGAS Origen Nacional (EPSG:9377).

### 2.2 Fuentes de datos
Todas las fuentes son abiertas y se descargan de forma reproducible:
- **Emergencias:** UNGRD vía datos.gov.co (`wwkg-r6te`, `rgre-6ak4`, `2343-nuqp`), reportes consolidados XLS y el histórico consolidado de OCHA Colombia en HDX.
- **Amenaza física:**
  - Mapa Nacional de Amenaza por Movimientos en Masa 1:100.000 (SGC, 2015);
  - áreas afectadas por inundación en La Niña 2010–2011 y 2020–2022 (IDEAM);
  - focos de calor VIIRS S-NPP 375 m 2012–2025 (NASA FIRMS; Schroeder et al., 2014);
  - temperatura máxima, precipitación, déficit hídrico e índice de Palmer de TerraClimate a ~4 km (Abatzoglou et al., 2018).
- **Exposición:**
  - proyecciones de población DANE 2025;
  - población en grilla WorldPop 2020 (Tatem, 2017);
  - áreas protegidas (RUNAP), páramos delimitados, humedales (capa nacional y Ramsar), resguardos indígenas y consejos comunitarios (MinAmbiente/SIAC, ANT).
- **Vulnerabilidad:** Índice de Pobreza Multidimensional censal 2018 (DANE), ruralidad (DANE) y subíndice de sensibilidad de la TCNCC.
- **Capacidad:**
  - Medición de Desempeño Municipal 2020 (DNP);
  - subíndice de capacidad adaptativa de la TCNCC;
  - porcentaje de la población a ≤ 1 h de un hospital (HeiGIT, a partir de OpenStreetMap y WorldPop).
- **Escenarios:** cambio de temperatura media y de precipitación multimodelo 2011–2040 y 2071–2100, con referencia 1971–2000 (IDEAM).
- **Validación externa:** índice INFORM Colombia (OCHA, con insumos de PNUD, DNP y DANE).
- **Contexto histórico:**
  - DesInventar (1912–2018);
  - NOAA NCEI (sismos y erupciones significativas);
  - USGS (sismos M ≥ 6);
  - GLIDE e IFRC;
  - índice ONI (NOAA CPC).

### 2.3 Procesamiento y control de calidad
- Todos los cruces se hicieron por código DIVIPOLA, verificado contra el nombre del municipio y del departamento.
- Se detectaron y corrigieron dos errores en las fuentes:
  - El conjunto `wwkg-r6te` contenía el año 2022 duplicado: 9.170 filas idénticas, que se eliminaron.
  - El conjunto `2343-nuqp` traía la columna DIVIPOLA desplazada como un autollenado: 3.259 registros se reasignaron por nombre.
- Las capas vectoriales se intersecaron con los municipios en proyección equiárea para obtener el porcentaje de área cubierta.
- Las variables climáticas se agregaron por promedio ponderado por área.

### 2.4 Construcción del índice
Cada indicador *x* se transformó a rango percentil *r(x)* ∈ (0, 1]. Los valores faltantes se imputaron con la mediana: 23 municipios tienen al menos un valor imputado. Cada componente es la media ponderada de sus indicadores:

- **A (Amenaza):**
  - emergencias climáticas por 10.000 hab. (0,20);
  - afectados por 1.000 hab. (0,10);
  - % del área en amenaza alta y muy alta por movimientos en masa (0,15);
  - % del área inundada (0,15);
  - densidad de focos de calor (0,10);
  - % de meses con PDSI ≤ −3 (0,10);
  - tendencia de la temperatura máxima (0,10);
  - precipitación máxima mensual (0,10).

  Las capas físicas suman el 70 % del componente, para reducir el sesgo de reporte.
- **E (Exposición):** log de la población (0,30), % de la población en áreas inundadas (0,25), exposición ecosistémica (0,25) y % del territorio étnico (0,20).
- **V (Vulnerabilidad):** IPM (0,40), % rural (0,15), sensibilidad TCNCC (0,25) y déficit hídrico (0,20).
- **C (Capacidad):** MDM (0,45), capacidad adaptativa TCNCC (0,30) y acceso a hospital (0,25).

El riesgo se definió como la media geométrica ponderada *R = (A·E·V)^(1/3)*. Se eligió porque el riesgo requiere la coincidencia de los tres factores y limita la compensación entre componentes (OECD/JRC, 2008). El riesgo ajustado es *R_aj = R·(1 − α·C)*, con α = 0,5. El índice final es el rango percentil nacional de *R_aj*, escalado de 0 a 5.

Los cuadrantes de prioridad combinan el riesgo *R* (alto si está en el tercil superior) con la capacidad *C* (baja si está por debajo de la mediana):
- **P1** — inversión urgente;
- **P2** — acompañamiento técnico;
- **P3** — fortalecimiento institucional;
- **P4** — monitoreo.

El componente dominante es el máximo entre A, E, V y (1 − C).

### 2.5 Validación y análisis estadístico
1. **Convergencia:** correlación de Spearman (Spearman, 1904) de *R_aj* con INFORM Colombia y con el riesgo TCNCC.
2. **Validez por tipo de amenaza:** AUC-ROC (Hanley y McNeil, 1982) de cada capa física frente a la presencia de al menos una emergencia del mismo tipo en 2016–2026.
3. **Validez predictiva:** correlación del índice calculado **sin** indicadores de emergencias con las personas afectadas en 2025.
4. **Sensibilidad:** 300 simulaciones con pesos Dirichlet (concentración 40 alrededor de los pesos por defecto) y α ∈ [0,3; 0,7]. Se midió la estabilidad del ranking y la permanencia en P1.

Los intervalos de confianza del 95 % se estimaron por bootstrap percentil con 1.000 réplicas (Efron y Tibshirani, 1993).

**Escenarios.** Las señales climáticas observadas del componente A se sustituyeron por las proyectadas:
- ΔT;
- déficit de precipitación, max(0, 100 − P %);
- exceso de precipitación, max(0, P % − 100).

E, V y C se mantuvieron constantes.

### 2.6 Implementación
El flujo completo (Python, GeoPandas, DuckDB, GDAL) se ejecuta con `make` y genera una base de datos estática de unos 340 MB. Los resultados se publican en un visor web estático (MapLibre GL, PMTiles) sin dependencias de servicios externos en tiempo de ejecución. Un manifiesto versionado registra el inventario y el hash de cada archivo publicado.

## 3. Resultados

### 3.1 Distribución de la prioridad
- **Cuadrantes:** 284 municipios en P1 (25,3 %), 90 en P2, 277 en P3 y 471 en P4.
- **Componente dominante:** baja capacidad (336 municipios), exposición (331), amenaza (248) y vulnerabilidad (207).
- **Por departamento:** P1 abarca la totalidad de los municipios de Arauca, Guaviare y Vichada, y 29 de los 30 municipios del Chocó.

**Tabla 1.** Diez municipios con mayor riesgo ajustado (percentiles de componente, 0–1).

| # | Municipio | Departamento | A | E | V | C | Componente dominante |
|---:|---|---|---:|---:|---:|---:|---|
| 1 | Carmen del Darién | Chocó | 0,75 | 0,85 | 0,82 | 0,20 | Exposición |
| 2 | Sucre | Sucre | 0,70 | 0,80 | 0,81 | 0,11 | Baja capacidad |
| 3 | La Primavera | Vichada | 0,64 | 0,72 | 0,82 | 0,04 | Baja capacidad |
| 4 | Pinillos | Bolívar | 0,64 | 0,77 | 0,79 | 0,06 | Baja capacidad |
| 5 | Cumaribo | Vichada | 0,48 | 0,88 | 0,86 | 0,03 | Baja capacidad |
| 6 | Barranco de Loba | Bolívar | 0,66 | 0,78 | 0,74 | 0,09 | Baja capacidad |
| 7 | Majagual | Sucre | 0,64 | 0,81 | 0,75 | 0,10 | Baja capacidad |
| 8 | Santa Rosalía | Vichada | 0,69 | 0,65 | 0,78 | 0,03 | Baja capacidad |
| 9 | Medio Atrato | Chocó | 0,74 | 0,77 | 0,61 | 0,04 | Baja capacidad |

### 3.2 Validación
**Tabla 2.** Capas físicas de amenaza frente a emergencias del mismo tipo (2016–2026).

| Capa física | Emergencia | Municipios con evento | AUC [IC 95 %] |
|---|---|---:|---|
| Amenaza por movimientos en masa (SGC) | Movimiento en masa | 829 | 0,77 [0,74–0,80] |
| Densidad de focos de calor (FIRMS) | Incendio forestal | 1.019 | 0,70 [0,63–0,77] |
| Área inundada en La Niña (IDEAM) | Inundación | 998 | 0,60 [0,55–0,65] |
| Meses en sequía severa (TerraClimate) | Sequía | 404 | 0,59 [0,56–0,63] |

- **Convergencia:**
  - El riesgo ajustado se correlacionó con INFORM Colombia con ρ = 0,56 (IC 95 %: 0,52–0,60) y con el riesgo TCNCC con ρ = 0,11 (0,04–0,17).
  - El 26,8 % de los municipios del decil superior coincide entre ambos índices.
  - El componente C se correlacionó con la capacidad de INFORM con ρ = 0,38.
- **Validez predictiva:** el índice calculado sin indicadores de emergencias se correlacionó con las personas afectadas por habitante en 2025 con ρ = 0,34.
- **Sensibilidad:** la correlación media de rangos con el índice base fue de 0,975 (mínimo 0,909). El 79 % de los municipios en P1 permaneció en P1 en al menos el 80 % de las simulaciones.

**Correlaciones por indicador** (detalle en el anexo A):
- **Indicadores más asociados a su componente:** IPM (ρ = 0,84), MDM (0,83), población en áreas inundadas (0,74) y acceso a hospital (0,69).
- **Tasa de emergencias por habitante:** se correlacionó negativamente con INFORM (ρ = −0,44; IC 95 %: −0,49 a −0,39).
- **Sensibilidad TCNCC:** mostró baja asociación con su componente (ρ = 0,16) y una asociación negativa con la vulnerabilidad de INFORM (ρ = −0,16).

### 3.3 Escenarios climáticos
Los escenarios del IDEAM implican un calentamiento medio de +1,5 °C en 2011–2040 y de +3,2 °C en 2071–2100 respecto a 1971–2000. 397 municipios recibirían menos del 90 % de su precipitación de referencia. La priorización resultó estable: ρ = 0,99 con el índice actual, con 12 municipios que entran a P1 y entre 12 y 14 que salen. Los mayores ascensos se dieron en municipios andinos de Nariño, Santander y Boyacá.

### 3.4 Ecosistemas
Entre 2012 y 2025 se detectaron 1.406.865 focos de calor, de los cuales 111.492 ocurrieron dentro de áreas protegidas y 3.261 en páramos. La media anual de focos entre 2019 y 2025, frente a 2012–2018, aumentó:
- 171 % en el páramo de la Sierra Nevada del Cocuy;
- 105 % en el complejo Tota–Bijagual–Mamapacha.

## 4. Discusión

**Concentración territorial.** La prioridad se concentra donde coinciden la amenaza hidroclimática y una capacidad institucional muy baja, no donde se reportan más emergencias.

**Sesgo de reporte.** La correlación negativa entre la tasa de emergencias por habitante y el índice INFORM confirma el sesgo descrito: municipios andinos pequeños y con mayor capacidad registran más emergencias por habitante, mientras los municipios de la Orinoquía y la Amazonía, con mediana de dos emergencias reportadas en diez años, concentran focos de calor y baja capacidad. Un índice basado solo en registros invertiría la prioridad. El peso del 70 % asignado a capas físicas dentro de la amenaza, y su validez por tipo (AUC 0,59–0,77), justifican este diseño.

**Convergencia con INFORM y TCNCC.**
- La convergencia con INFORM (ρ = 0,56) es moderada a fuerte y esperable, porque ambos comparten insumos de vulnerabilidad: el IPM se correlaciona con la vulnerabilidad de INFORM con ρ = 0,82.
- La nula correlación entre los componentes de amenaza se explica por construcción: la amenaza natural de INFORM se basa en afectados registrados, la de este índice en capas físicas.
- La baja correlación con la TCNCC (ρ = 0,11) refleja diferencias de periodo (2017 frente a 2016–2026), de enfoque (escenarios frente a amenaza observada y física) y de componentes. Ambos índices no deben leerse como sustitutos.

**Cuadrantes y componente dominante.** Su principal aporte para la política pública es distinguir el **tipo** de intervención además del orden de prioridad. Allí donde domina la baja capacidad, el fortalecimiento del CMGRD, del fondo municipal de gestión del riesgo y de la formulación de proyectos puede reducir el riesgo más que las obras. Donde domina la exposición, el ordenamiento del suelo y la protección de ecosistemas reguladores (páramos, humedales) son centrales.

**Escenarios.** La estabilidad ante los escenarios (ρ = 0,99) indica que las brechas estructurales de exposición, vulnerabilidad y capacidad dominan la priorización actual. El calentamiento proyectado desplaza la prioridad sobre todo en la zona andina.

**Limitaciones.**
1. El índice es relativo (rangos percentiles), no una estimación absoluta del riesgo.
2. Varias fuentes están desactualizadas: IPM 2018, TCNCC 2017, MDM 2020 y SGC 2015.
3. Las escalas de las capas son heterogéneas (1:25.000 a 1:500.000) y la resolución climática es de ~4 km.
4. No hay lluvia diaria: los extremos se aproximan con máximos mensuales.
5. Los escenarios son de una generación anterior a CMIP6 y en clases gruesas.
6. La capa de susceptibilidad a inundación del IDEAM no pudo integrarse por fallas del servicio.
7. El PDSI de TerraClimate deriva hacia valores negativos con el calentamiento. Por eso se usa solo su orden relativo.
8. El índice no reemplaza los estudios de amenaza, vulnerabilidad y riesgo exigidos para el ordenamiento territorial.

## 5. Conclusiones
1. Es posible construir con datos abiertos un índice municipal de priorización climática reproducible, verificable y actualizable, publicado como base de datos estática.
2. Las capas físicas de amenaza anticipan la ocurrencia de emergencias del mismo tipo (AUC 0,59–0,77) y corrigen el sesgo de reporte de los registros administrativos.
3. 284 municipios (25 %) combinan alto riesgo y baja capacidad. En el 30 % de los municipios del país la baja capacidad de respuesta es el factor dominante del riesgo: allí el fortalecimiento institucional es prioritario.
4. El índice converge con INFORM Colombia y es robusto a la elección de pesos. Se recomienda revisar el peso del subíndice de sensibilidad TCNCC, que aporta poca información.
5. El episodio El Niño en curso y el aumento de incendios en páramos (El Cocuy, Tota) refuerzan la urgencia de proteger los ecosistemas reguladores del agua.

## Referencias

- Abatzoglou, J. T., Dobrowski, S. Z., Parks, S. A., y Hegewisch, K. C. (2018). TerraClimate, a high-resolution global dataset of monthly climate and climatic water balance from 1958–2015. *Scientific Data*, 5, 170191.
- Cardona, O. D., et al. (2005). *Sistema de indicadores para la gestión del riesgo de desastre: Programa para América Latina y el Caribe*. BID – IDEA, Universidad Nacional de Colombia, Manizales.
- Congreso de Colombia. (2012). *Ley 1523 de 2012, por la cual se adopta la política nacional de gestión del riesgo de desastres y se establece el Sistema Nacional de Gestión del Riesgo de Desastres*.
- Efron, B., y Tibshirani, R. J. (1993). *An Introduction to the Bootstrap*. Chapman & Hall/CRC.
- Hanley, J. A., y McNeil, B. J. (1982). The meaning and use of the area under a receiver operating characteristic (ROC) curve. *Radiology*, 143(1), 29–36.
- IDEAM, PNUD, MADS, DNP y Cancillería. (2017). *Tercera Comunicación Nacional de Colombia a la Convención Marco de las Naciones Unidas sobre Cambio Climático*. Bogotá.
- IPCC. (2022). *Climate Change 2022: Impacts, Adaptation and Vulnerability. Contribution of Working Group II to the Sixth Assessment Report of the Intergovernmental Panel on Climate Change*. Cambridge University Press.
- Marin-Ferrer, M., Vernaccini, L., y Poljansek, K. (2017). *INFORM Index for Risk Management: Concept and Methodology, Version 2017* (EUR 28655 EN). Publications Office of the European Union.
- OECD y JRC. (2008). *Handbook on Constructing Composite Indicators: Methodology and User Guide*. OECD Publishing.
- Schroeder, W., Oliva, P., Giglio, L., y Csiszar, I. A. (2014). The New VIIRS 375 m active fire detection data product: Algorithm description and initial assessment. *Remote Sensing of Environment*, 143, 85–96.
- Spearman, C. (1904). The proof and measurement of association between two things. *The American Journal of Psychology*, 15(1), 72–101.
- Tatem, A. J. (2017). WorldPop, open data for spatial demography. *Scientific Data*, 4, 170004.

**Fuentes de datos** (consultadas en noviembre de 2026):
- UNGRD, emergencias (datos.gov.co: `wwkg-r6te`, `rgre-6ak4`, `2343-nuqp`).
- OCHA Colombia, histórico UNGRD 2016–2026 e índice INFORM (HDX).
- DANE, MGN, proyecciones de población e IPM censal 2018.
- DNP, Medición de Desempeño Municipal (`nkjx-rsq7`).
- IDEAM, servicios geográficos (amenaza, ecosistemas, cobertura, escenarios, TCNCC).
- Servicio Geológico Colombiano, mapa nacional de amenaza por movimientos en masa.
- MinAmbiente/SIAC, RUNAP, páramos, humedales y reservas Ley 2ª; Agencia Nacional de Tierras.
- NASA FIRMS (VIIRS S-NPP); Climatology Lab, TerraClimate; WorldPop; HeiGIT.
- NOAA NCEI y CPC; USGS ComCat; GLIDE; IFRC; DesInventar (UNDRR/LA RED/OSSO).

## Agradecimientos
[Por completar. Se reconoce a las entidades que publican datos abiertos: UNGRD, OCHA, DANE, DNP, IDEAM, SGC, MinAmbiente, ANT, NASA, NOAA, USGS, Climatology Lab, WorldPop, HeiGIT y DesInventar.]

## Anexos
- **Anexo A.** Estadística por indicador (ρ de Spearman con IC 95 % frente a su componente, al riesgo y a INFORM): `docs/reportes/estadisticas_fuentes.md` y pestaña "Fuentes" del visor.
- **Anexo B.** Validación completa del índice: `docs/reportes/validacion_indice.md`.
- **Anexo C.** Escenarios: `docs/reportes/escenarios.md`.
- **Anexo D.** Comparación de fuentes de emergencias por año: `docs/reportes/comparacion_fuentes.md`.
- **Anexo E.** Metodología detallada y limitaciones: `docs/METODOLOGIA.md`; bitácora de decisiones y hallazgos de calidad de datos: `docs/BITACORA.md`.
