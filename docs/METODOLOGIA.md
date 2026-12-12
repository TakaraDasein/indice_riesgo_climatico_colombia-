# Metodología del índice de priorización A·E·V·C

**Propósito:** ordenar los 1.122 municipios de Colombia según la **urgencia de invertir en adaptación climática y gestión del riesgo**. Se identifican los que combinan alta amenaza climática, alta exposición poblacional y ecosistémica, alta vulnerabilidad y baja capacidad de respuesta.

> Es una herramienta de **priorización relativa**, no de zonificación legal del riesgo. No reemplaza los estudios de amenaza, vulnerabilidad y riesgo exigidos para el POT (Decreto 1807/2014, compilado en el Decreto 1077/2015) ni los PMGRD.

Implementación: `pipeline/p85_indice.py` (servidor) y `frontend/src/utils/indiceAEVC.js` (recálculo con pesos de usuario; replica la misma fórmula). Validación: [reportes/validacion_indice.md](reportes/validacion_indice.md).

---

## 1. Marco conceptual

Se sigue el marco de riesgo del **IPCC AR6 (WGII)**: el riesgo surge de la interacción entre **amenaza**, **exposición** y **vulnerabilidad**. La **capacidad de respuesta** reduce el riesgo efectivo. Es la misma estructura de la Tercera Comunicación Nacional de Cambio Climático (TCNCC, IDEAM 2017), que sirve como línea base de contraste.

```
Índice v2 (oficial desde la auditoría 2026-12, pipeline/p87_indice_v2.py)
L  = 1 − C                                                   falta de capacidad
R  = ( A^wA · E^wE · V^wV · L^wL ) ^ (1 / Σw)                media geométrica ponderada, w = 1/4
Índice (0–5) = rango percentil nacional de R × 5
P1 = puesto ≤ 112 (10 % superior) · P2 = A·E·V ≥ p66,7 y C ≥ mediana · P3 = C < mediana · P4 = resto
```

Cambios respecto a v1 (`p85_indice.py`, `R_aj = R·(1 − 0,5·C)`), ver [AUDITORIA.md](AUDITORIA.md):

- **Amenaza observada sin sesgo de tamaño.** Las emergencias UNGRD y los afectados ya no se dividen por habitante. Se usa la razón observado/esperado: un GLM de Poisson con log(población) y log(área) da lo esperable por tamaño, y la razón se suaviza con Bayes empírico Poisson–Gamma (Marshall, 1991). ρ con la población: −0,55 → 0,06.
- **La capacidad entra una sola vez**, como cuarta dimensión (igual que INFORM), y no como ajuste multiplicativo más criterio de cuadrante.
- **`deficit_hidrico` sale de V**: es amenaza y ya está representada por el PDSI.
- **Incertidumbre publicada:** 500 simulaciones (pesos Dirichlet κ = 40 + remuestreo Poisson de los conteos) dan por municipio el intervalo P5–P95 del puesto y P(top 10 %). Prioridad robusta = P(top 10 %) ≥ 0,8.

**Por qué media geométrica:** el riesgo exige que coincidan los tres factores. Un municipio con amenaza alta pero sin población expuesta no debe puntuar alto. Con la media geométrica, un componente bajo no se compensa del todo con los otros, a diferencia de la suma ponderada del índice anterior.

**Por qué rango percentil:** los indicadores tienen unidades y distribuciones muy distintas (conteos sesgados, porcentajes, °C/década). El rango percentil (0–1] es robusto a valores extremos y no requiere supuestos de distribución. La contrapartida es que el índice es **relativo** (compara municipios entre sí) y no absoluto.

## 2. Indicadores

### A · Amenaza climática
Combina lo **observado** (emergencias reportadas, 30 %) con lo **físico/modelado** (70 %) para reducir el sesgo de reporte.

| Indicador | Peso | Fuente | Nota |
|---|---:|---|---|
| Emergencias climáticas / 10.000 hab / año | 0,20 | UNGRD 2016 – oct. 2026 (OCHA/HDX + datos.gov.co + XLS) | deduplicadas; códigos DIVIPOLA verificados contra el nombre; años fraccionarios |
| Personas afectadas / 1.000 hab / año | 0,10 | ídem | |
| % área en amenaza alta + muy alta por movimientos en masa | 0,15 | SGC 1:100.000 (2015) | |
| % área inundada en La Niña (máx. 2010–11, 2020–22) | 0,15 | IDEAM | |
| Densidad de focos de calor / 1.000 km² / año | 0,10 | NASA FIRMS VIIRS 2012–2024 | confianza nominal/alta, type = 0 |
| % de meses en sequía severa (PDSI ≤ −3), 2000–2024 | 0,10 | TerraClimate | |
| Tendencia de la temperatura máxima (°C/década), 1991–2024 | 0,10 | TerraClimate | regresión lineal sobre medias anuales |
| Precipitación máxima mensual media, 1991–2020 | 0,10 | TerraClimate | aproximación a lluvias extremas (no hay serie diaria) |

### E · Exposición
| Indicador | Peso | Fuente |
|---|---:|---|
| log₁₀ población 2025 | 0,30 | DANE (proyecciones CNPV 2018) |
| % de la población en áreas históricamente inundadas | 0,25 | WorldPop 2020 ∩ IDEAM La Niña |
| Exposición ecosistémica: máx. % del área en RUNAP, páramo, Ramsar o humedal | 0,25 | MinAmbiente/SIAC, IAvH |
| % del área en resguardos o consejos comunitarios | 0,20 | ANT |

WorldPop solo se usa como **proporción** de población dentro de cada municipio. Su total (63 M) sobreestima la población del DANE (52,6 M).

### V · Vulnerabilidad / sensibilidad
| Indicador | Peso | Fuente |
|---|---:|---|
| IPM total | 0,40 | DANE, IPM censal 2018 |
| % población rural | 0,15 | DANE 2025 |
| Subíndice de sensibilidad al cambio climático | 0,25 | IDEAM, TCNCC 2017 |
| Déficit hídrico climático anual | 0,20 | TerraClimate 1991–2020 |

### C · Capacidad de respuesta (mayor = mejor)
| Indicador | Peso | Fuente |
|---|---:|---|
| Medición de Desempeño Municipal (MDM) | 0,45 | DNP, 2020 (datos.gov.co `nkjx-rsq7`) |
| Subíndice de capacidad adaptativa | 0,30 | IDEAM, TCNCC 2017 |
| % de la población a ≤ 1 h de un hospital | 0,25 | HeiGIT Risk Assessment Indicators 2026 (OSM + WorldPop, vía HDX) |

## 3. Cuadrantes de prioridad

| | Capacidad baja (< mediana) | Capacidad media/alta |
|---|---|---|
| **Riesgo alto** (R en el tercil superior) | **P1 · Inversión urgente** | **P2 · Acompañamiento técnico** |
| **Riesgo moderado** | **P3 · Fortalecimiento institucional** | **P4 · Monitoreo** |

El cuadrante usa `R` **sin** ajustar por capacidad, para no contar la capacidad dos veces.

**Componente dominante:** el mayor entre A, E, V y (1 − C). Orienta el tipo de intervención:
- Amenaza → obras de mitigación y sistemas de alerta.
- Exposición → reasentamiento, ordenamiento y protección de ecosistemas.
- Vulnerabilidad → programas sociales y acceso al agua.
- Baja capacidad → fortalecimiento institucional.

## 4. Pesos editables
En la interfaz se pueden cambiar los pesos de A, E, V y falta de capacidad. El recálculo ocurre en el navegador con la misma fórmula. La interfaz avisa cuando el escenario no corresponde a los pesos por defecto.

## 5. Validación
Ver [reportes/validacion_indice.md](reportes/validacion_indice.md) (v1), [reportes/validacion_indice_v2.md](reportes/validacion_indice_v2.md) y [reportes/validacion_temporal.md](reportes/validacion_temporal.md) (fuera de muestra 2019–2021 → 2022). Se evalúa:
1. **Coherencia** con el índice oficial TCNCC 2017 y con el **INFORM Colombia** (OCHA, con insumos del PNUD, DNP y DANE), ambos municipales.
2. **Validez predictiva**: el índice recalculado **sin** eventos UNGRD contra las emergencias y personas afectadas en 2024.
3. **Sensibilidad**: 300 simulaciones con pesos aleatorios (Dirichlet) y α ∈ [0,3, 0,7]. Se mide la estabilidad del ranking y la permanencia en P1.

## 6. Limitaciones conocidas
- **Sesgo de reporte UNGRD:** las emergencias dependen de la capacidad municipal de reportar. Se mitiga con el 70 % de amenaza física dentro de A.
- **Desfase temporal:** IPM 2018, TCNCC 2017, MDM 2020 y SGC 2015 son los últimos disponibles en datos abiertos.
- **Escalas heterogéneas** de las capas (1:25.000 a 1:500.000) y resolución climática de ~4 km. Los municipios menores que una celda toman el valor de la celda de su centroide.
- **Susceptibilidad a inundación (IDEAM 1:500k)** no entra en el índice: el servicio no entrega sus polígonos grandes.
- **Sin lluvia diaria:** los extremos se aproximan con máximos mensuales.
- **Escenarios futuros** (2040/2070) quedan para la Fase 5.
