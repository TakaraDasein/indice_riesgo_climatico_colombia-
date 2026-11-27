# Validación del índice A·E·V·C

_Generado por `pipeline/p85_indice.py`_

## 1. Contraste con el índice oficial TCNCC 2017

Correlación de Spearman entre `R_aj` y el riesgo TCNCC: **ρ = 0.13**.
Se espera una correlación positiva pero no perfecta: la TCNCC pondera escenarios futuros y este índice incorpora amenaza observada 2019–2024, incendios y exposición ecosistémica.

## 2. Validez predictiva (sin usar eventos UNGRD)

Se recalcula el índice **excluyendo** los dos indicadores de eventos UNGRD y se compara con lo observado en 2024:

- Amenaza física/climática vs. emergencias climáticas 2024 por habitante: **ρ = -0.09**
- Riesgo R (sin eventos) vs. personas afectadas 2024 por habitante: **ρ = 0.12**

Una ρ positiva indica que la amenaza modelada anticipa dónde ocurren las emergencias, independientemente del reporte.

### 2b. Por tipo de amenaza (2019–2024)

AUC: probabilidad de que un municipio con ≥ 1 emergencia de ese tipo tenga un valor mayor en la capa física que uno sin emergencias (0,5 = azar).

| Emergencia UNGRD | Capa física | AUC | ρ conteo | ρ tasa | Municipios con evento |
|---|---|---:|---:|---:|---:|
| incendio_forestal | FIRMS densidad de focos | 0.65 | 0.21 | -0.00 | 963 |
| inundacion | IDEAM área inundada La Niña | 0.61 | 0.28 | 0.10 | 887 |
| mov_masa | SGC amenaza alta/muy alta | 0.74 | 0.44 | 0.51 | 735 |
| sequia | TerraClimate meses PDSI ≤ −3 | 0.59 | 0.17 | 0.09 | 389 |

Lectura: las cuatro capas físicas discriminan por encima del azar. La amenaza por movimientos en masa del SGC es la más predictiva. La prueba agregada (2) es más débil porque mezcla amenazas distintas y porque las tasas por habitante están dominadas por municipios pequeños.

## 3. Sensibilidad a los pesos

300 simulaciones con pesos aleatorios (Dirichlet, concentración 40 alrededor de los pesos por defecto; α ∈ [0,3, 0,7]):

- Correlación de rangos con el índice base: media **0.973**, mínimo 0.898
- De los 261 municipios en Prioridad 1, **77%** permanecen en Prioridad 1 en ≥ 80 % de las simulaciones.

## 4. Distribución por cuadrante

| Cuadrante | Municipios |
|---|---:|
| Prioridad 1 · Inversión urgente | 261 |
| Prioridad 2 · Acompañamiento técnico | 114 |
| Prioridad 3 · Fortalecimiento institucional | 299 |
| Prioridad 4 · Monitoreo | 448 |

| Componente dominante | Municipios |
|---|---:|
| Baja capacidad | 355 |
| Exposición | 316 |
| Amenaza | 256 |
| Vulnerabilidad | 195 |

Municipios con al menos un valor imputado: 23 (máx. 5 indicadores).

## 5. Top 15 nacional (R ajustado por capacidad)

| # | Municipio | Depto. | A | E | V | C | Cuadrante | Dominante |
|---:|---|---|---:|---:|---:|---:|---|---|
| 1 | Sucre | Sucre | 0.71 | 0.80 | 0.81 | 0.12 | 1 | Baja capacidad |
| 2 | Majagual | Sucre | 0.65 | 0.81 | 0.75 | 0.05 | 1 | Baja capacidad |
| 3 | La Primavera | Vichada | 0.64 | 0.72 | 0.82 | 0.05 | 1 | Baja capacidad |
| 4 | Carmen del Darién | Chocó | 0.75 | 0.85 | 0.82 | 0.26 | 1 | Exposición |
| 5 | María La Baja | Bolívar | 0.60 | 0.75 | 0.81 | 0.04 | 1 | Baja capacidad |
| 6 | Pinillos | Bolívar | 0.63 | 0.77 | 0.79 | 0.07 | 1 | Baja capacidad |
| 7 | Barranco de Loba | Bolívar | 0.68 | 0.78 | 0.74 | 0.10 | 1 | Baja capacidad |
| 8 | Cumaribo | Vichada | 0.45 | 0.88 | 0.86 | 0.01 | 1 | Baja capacidad |
| 9 | Altos del Rosario | Bolívar | 0.65 | 0.74 | 0.73 | 0.06 | 1 | Baja capacidad |
| 10 | Medio Atrato | Chocó | 0.73 | 0.77 | 0.61 | 0.04 | 1 | Baja capacidad |
| 11 | El Peñón | Bolívar | 0.71 | 0.65 | 0.76 | 0.08 | 1 | Baja capacidad |
| 12 | Mompós | Bolívar | 0.61 | 0.82 | 0.70 | 0.10 | 1 | Baja capacidad |
| 13 | El Banco | Magdalena | 0.62 | 0.81 | 0.70 | 0.11 | 1 | Baja capacidad |
| 14 | Achí | Bolívar | 0.71 | 0.77 | 0.79 | 0.25 | 1 | Vulnerabilidad |
| 15 | Cicuco | Bolívar | 0.66 | 0.73 | 0.68 | 0.08 | 1 | Baja capacidad |
