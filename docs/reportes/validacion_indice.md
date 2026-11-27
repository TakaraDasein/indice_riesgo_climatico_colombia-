# Validación del índice A·E·V·C

_Generado por `pipeline/p85_indice.py`_

## 1. Contraste con el índice oficial TCNCC 2017

Correlación de Spearman entre `R_aj` y el riesgo TCNCC: **ρ = 0.11**.
Se espera una correlación positiva pero no perfecta: la TCNCC pondera escenarios futuros y este índice incorpora amenaza observada 2019–2024, incendios y exposición ecosistémica.

## 1b. Contraste con INFORM Colombia (OCHA/PNUD)

Índice INFORM municipal (1122 municipios emparejados):

- Riesgo `R_aj` vs. INFORM: **ρ = 0.56**
- Amenaza A vs. Amenaza Natural INFORM: **ρ = 0.00**
- Capacidad C vs. (−) Falta de capacidad INFORM: **ρ = 0.38**
- Coincidencia del 10 % superior (top 112): **30 municipios (27%)**

## 2. Validez predictiva (sin usar eventos UNGRD)

Se recalcula el índice **excluyendo** los dos indicadores de eventos UNGRD y se compara con lo observado en 2025:

- Amenaza física/climática vs. emergencias climáticas 2025 por habitante: **ρ = 0.13**
- Riesgo R (sin eventos) vs. personas afectadas 2025 por habitante: **ρ = 0.34**

Una ρ positiva indica que la amenaza modelada anticipa dónde ocurren las emergencias, independientemente del reporte.

### 2b. Por tipo de amenaza (2016–2026)

AUC: probabilidad de que un municipio con ≥ 1 emergencia de ese tipo tenga un valor mayor en la capa física que uno sin emergencias (0,5 = azar).

| Emergencia UNGRD | Capa física | AUC | ρ conteo | ρ tasa | Municipios con evento |
|---|---|---:|---:|---:|---:|
| incendio_forestal | FIRMS densidad de focos | 0.70 | 0.23 | 0.00 | 1019 |
| inundacion | IDEAM área inundada La Niña | 0.60 | 0.32 | 0.09 | 998 |
| mov_masa | SGC amenaza alta/muy alta | 0.77 | 0.49 | 0.56 | 829 |
| sequia | TerraClimate meses PDSI ≤ −3 | 0.59 | 0.19 | 0.10 | 404 |

Lectura: las cuatro capas físicas discriminan por encima del azar. La amenaza por movimientos en masa del SGC es la más predictiva. La prueba agregada (2) es más débil porque mezcla amenazas distintas y porque las tasas por habitante están dominadas por municipios pequeños.

## 3. Sensibilidad a los pesos

300 simulaciones con pesos aleatorios (Dirichlet, concentración 40 alrededor de los pesos por defecto; α ∈ [0,3, 0,7]):

- Correlación de rangos con el índice base: media **0.975**, mínimo 0.909
- De los 284 municipios en Prioridad 1, **79%** permanecen en Prioridad 1 en ≥ 80 % de las simulaciones.

## 4. Distribución por cuadrante

| Cuadrante | Municipios |
|---|---:|
| Prioridad 1 · Inversión urgente | 284 |
| Prioridad 2 · Acompañamiento técnico | 90 |
| Prioridad 3 · Fortalecimiento institucional | 277 |
| Prioridad 4 · Monitoreo | 471 |

| Componente dominante | Municipios |
|---|---:|
| Baja capacidad | 336 |
| Exposición | 331 |
| Amenaza | 248 |
| Vulnerabilidad | 207 |

Municipios con al menos un valor imputado: 23 (máx. 5 indicadores).

## 5. Top 15 nacional (R ajustado por capacidad)

| # | Municipio | Depto. | A | E | V | C | Cuadrante | Dominante |
|---:|---|---|---:|---:|---:|---:|---|---|
| 1 | Carmen del Darién | Chocó | 0.75 | 0.85 | 0.82 | 0.20 | 1 | Exposición |
| 2 | Sucre | Sucre | 0.70 | 0.80 | 0.81 | 0.11 | 1 | Baja capacidad |
| 3 | La Primavera | Vichada | 0.64 | 0.72 | 0.82 | 0.04 | 1 | Baja capacidad |
| 4 | Pinillos | Bolívar | 0.64 | 0.77 | 0.79 | 0.06 | 1 | Baja capacidad |
| 5 | Cumaribo | Vichada | 0.48 | 0.88 | 0.86 | 0.03 | 1 | Baja capacidad |
| 6 | Barranco de Loba | Bolívar | 0.66 | 0.78 | 0.74 | 0.09 | 1 | Baja capacidad |
| 7 | Majagual | Sucre | 0.64 | 0.81 | 0.75 | 0.10 | 1 | Baja capacidad |
| 8 | Santa Rosalía | Vichada | 0.69 | 0.65 | 0.78 | 0.03 | 1 | Baja capacidad |
| 9 | Medio Atrato | Chocó | 0.74 | 0.77 | 0.61 | 0.04 | 1 | Baja capacidad |
| 10 | Altos del Rosario | Bolívar | 0.65 | 0.74 | 0.73 | 0.07 | 1 | Baja capacidad |
| 11 | Riosucio | Chocó | 0.70 | 0.84 | 0.74 | 0.22 | 1 | Exposición |
| 12 | El Peñón | Bolívar | 0.69 | 0.65 | 0.76 | 0.08 | 1 | Baja capacidad |
| 13 | Achí | Bolívar | 0.69 | 0.77 | 0.79 | 0.22 | 1 | Vulnerabilidad |
| 14 | María La Baja | Bolívar | 0.57 | 0.75 | 0.81 | 0.12 | 1 | Baja capacidad |
| 15 | Hatillo de Loba | Bolívar | 0.62 | 0.70 | 0.77 | 0.11 | 1 | Baja capacidad |
