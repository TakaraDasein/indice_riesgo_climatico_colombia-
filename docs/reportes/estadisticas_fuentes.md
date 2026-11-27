# Estadísticas por fuente e indicador

_Generado por `pipeline/p86_estadisticas.py`_

## Método

- **correlacion**: ρ de Spearman (correlación de rangos), bilateral; IC 95 % por bootstrap percentil (1000 réplicas, semilla 42). Interpretación de |ρ|: < 0,1 nula · 0,1–0,3 débil · 0,3–0,5 moderada · ≥ 0,5 fuerte. Con n ≈ 1.122 casi todo ρ ≠ 0 tiene p < 0,05: importa la magnitud, no solo la significancia.
- **auc**: AUC-ROC: probabilidad de que un municipio con ≥ 1 emergencia del tipo tenga mayor valor en la capa física que uno sin emergencias (0,5 = azar). IC 95 % bootstrap.
- **vs_componente**: Correlación del indicador con su componente (A, E, V o C): mide cuánto aporta.
- **vs_riesgo**: Correlación con el riesgo final R_aj (para la capacidad se invierte el signo: más capacidad = menos riesgo).
- **vs_inform**: Correlación con el componente equivalente del INFORM Colombia (OCHA, insumos PNUD/DNP/DANE).

## Índice completo

- R_aj vs. INFORM Colombia: ρ = +0.56 [+0.52, +0.60] (n = 1122, fuerte)
- R_aj vs. TCNCC 2017: ρ = +0.11 [+0.04, +0.17] (débil)

## Indicadores

| Componente | Indicador | Fuente | Periodo | Peso | Cobertura | ρ vs componente [IC95] | ρ vs riesgo [IC95] | ρ vs INFORM [IC95] |
|---|---|---|---|---:|---:|---|---|---|
| Amenaza | Emergencias UNGRD por habitante | UNGRD · OCHA/HDX · datos.gov.co | 2016–2026 | 0.20 | 1122/1122 | +0.44 [+0.40, +0.49] | -0.08 [-0.13, -0.02] | -0.44 [-0.49, -0.39] |
| Amenaza | Personas afectadas UNGRD por habitante | UNGRD · OCHA/HDX | 2016–2026 | 0.10 | 1122/1122 | +0.62 [+0.58, +0.66] | +0.59 [+0.55, +0.64] | +0.13 [+0.07, +0.19] |
| Amenaza | Amenaza por movimientos en masa (% área alta/muy alta) | Servicio Geológico Colombiano | 2015 | 0.15 | 1121/1122 | +0.26 [+0.21, +0.32] | -0.25 [-0.30, -0.18] | -0.10 [-0.15, -0.04] |
| Amenaza | Área inundada La Niña 2010–11 / 2020–22 | IDEAM | 2011, 2022 | 0.15 | 1122/1122 | +0.39 [+0.34, +0.44] | +0.59 [+0.55, +0.63] | +0.17 [+0.11, +0.23] |
| Amenaza | Densidad de focos de calor | NASA FIRMS VIIRS S-NPP | 2012–2024 | 0.10 | 1122/1122 | +0.36 [+0.31, +0.41] | +0.46 [+0.40, +0.51] | +0.23 [+0.17, +0.28] |
| Amenaza | Meses en sequía severa (PDSI ≤ −3) | TerraClimate (U. Idaho) | 2000–2024 | 0.10 | 1120/1122 | +0.36 [+0.31, +0.41] | +0.21 [+0.15, +0.27] | +0.18 [+0.12, +0.24] |
| Amenaza | Tendencia de temperatura máxima | TerraClimate (U. Idaho) | 1991–2024 | 0.10 | 1120/1122 | +0.52 [+0.48, +0.57] | +0.41 [+0.36, +0.46] | +0.28 [+0.23, +0.33] |
| Amenaza | Precipitación máxima mensual | TerraClimate (U. Idaho) | 1991–2020 | 0.10 | 1120/1122 | +0.41 [+0.36, +0.45] | +0.24 [+0.18, +0.29] | +0.02 [-0.04, +0.08] |
| Exposición | Población 2025 (log) | DANE · proyecciones CNPV 2018 | 2025 | 0.30 | 1121/1122 | +0.68 [+0.64, +0.71] | +0.21 [+0.15, +0.26] | — |
| Exposición | Población en áreas inundadas | WorldPop 2020 ∩ IDEAM | 2020 | 0.25 | 1122/1122 | +0.74 [+0.72, +0.77] | +0.62 [+0.58, +0.66] | — |
| Exposición | Exposición ecosistémica (RUNAP, páramo, Ramsar, humedal) | MinAmbiente/SIAC · IAvH · PNN | 2020–2026 | 0.25 | 1122/1122 | +0.61 [+0.57, +0.65] | +0.41 [+0.35, +0.46] | — |
| Exposición | Resguardos y consejos comunitarios | Agencia Nacional de Tierras vía SIAC | 2024 | 0.20 | 1122/1122 | +0.50 [+0.45, +0.53] | +0.43 [+0.39, +0.48] | — |
| Vulnerabilidad | Índice de Pobreza Multidimensional | DANE · Censo 2018 | 2018 | 0.40 | 1122/1122 | +0.84 [+0.82, +0.86] | +0.71 [+0.68, +0.74] | +0.82 [+0.79, +0.84] |
| Vulnerabilidad | Población rural | DANE | 2025 | 0.15 | 1121/1122 | +0.42 [+0.37, +0.47] | +0.15 [+0.09, +0.21] | +0.42 [+0.37, +0.47] |
| Vulnerabilidad | Sensibilidad al cambio climático | IDEAM · TCNCC | 2017 | 0.25 | 1121/1122 | +0.16 [+0.10, +0.21] | +0.06 [-0.00, +0.12] | -0.16 [-0.22, -0.10] |
| Vulnerabilidad | Déficit hídrico climático | TerraClimate (U. Idaho) | 1991–2020 | 0.20 | 1120/1122 | +0.34 [+0.28, +0.39] | +0.24 [+0.18, +0.30] | +0.02 [-0.05, +0.08] |
| Capacidad | Medición de Desempeño Municipal | DNP | 2020 | 0.45 | 1101/1122 | +0.83 [+0.81, +0.85] | +0.53 [+0.48, +0.58] | +0.34 [+0.28, +0.39] |
| Capacidad | Capacidad adaptativa al cambio climático | IDEAM · TCNCC | 2017 | 0.30 | 1121/1122 | +0.61 [+0.57, +0.64] | +0.51 [+0.47, +0.56] | +0.10 [+0.04, +0.16] |
| Capacidad | Población a ≤ 1 h de hospital | HeiGIT (OSM + WorldPop) vía HDX | 2026 | 0.25 | 1122/1122 | +0.69 [+0.66, +0.72] | +0.68 [+0.64, +0.71] | +0.41 [+0.36, +0.46] |

## Capas físicas de amenaza vs. emergencias reportadas (AUC)

| Capa | Fuente | Emergencia UNGRD | Municipios con evento | AUC [IC95] |
|---|---|---|---:|---|
| Amenaza por movimientos en masa (% área alta/muy alta) | Servicio Geológico Colombiano | mov_masa | 829 | 0.77 [0.74, 0.80] |
| Densidad de focos de calor | NASA FIRMS VIIRS S-NPP | incendio_forestal | 1019 | 0.70 [0.63, 0.77] |
| Área inundada La Niña 2010–11 / 2020–22 | IDEAM | inundacion | 998 | 0.60 [0.55, 0.65] |
| Meses en sequía severa (PDSI ≤ −3) | TerraClimate (U. Idaho) | sequia | 404 | 0.59 [0.56, 0.63] |
