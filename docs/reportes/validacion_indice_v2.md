# Validación del índice A·E·V·C v2

_Generado por `pipeline/p87_indice_v2.py`_

## 1. Sesgo de tamaño (razón observado/esperado + Bayes empírico)

| Métrica | v1 | v2 |
|---|---:|---:|
| ρ tasa de emergencias vs. población | -0.55 | 0.06 |
| ρ Amenaza A vs. población | -0.02 | 0.21 |
| ρ con riesgo TCNCC 2017 | 0.11 | 0.13 |

## 2. Cambio de agregación

R2 = media geométrica (A, E, V, 1−C) con pesos iguales. ρ(v1, v2) = **0.99**; del top 112 de v1, **98** siguen en el top 112 de v2.

## 3. Incertidumbre del ranking

500 simulaciones (pesos Dirichlet κ=40 + remuestreo Poisson de los conteos de emergencias). Ancho mediano del intervalo P5–P95 del puesto: **183 puestos**. Municipios con P(top 10 %) ≥ 0,8: **83**.

## 4. Top 20 v2

| # | Municipio | Depto. | IC 90 % puesto | P(top 10 %) | Puesto v1 |
|---:|---|---|---|---:|---:|
| 1 | Carmen del Darién | Chocó | 1–1 | 1.00 | 1 |
| 2 | Sucre | Sucre | 2–8 | 1.00 | 2 |
| 3 | Medio Atrato | Chocó | 2–14 | 1.00 | 9 |
| 4 | Bajo Baudó | Chocó | 2–13 | 1.00 | 18 |
| 5 | Riosucio | Chocó | 2–12 | 1.00 | 11 |
| 6 | Pinillos | Bolívar | 3–18 | 1.00 | 4 |
| 7 | Cumaribo | Vichada | 2–25 | 1.00 | 5 |
| 8 | Majagual | Sucre | 4–20 | 1.00 | 7 |
| 9 | Medio San Juan | Chocó | 4–24 | 1.00 | 24 |
| 10 | María La Baja | Bolívar | 4–24 | 1.00 | 14 |
| 11 | Barranco de Loba | Bolívar | 6–24 | 1.00 | 6 |
| 12 | Achí | Bolívar | 6–23 | 1.00 | 13 |
| 13 | El Litoral del San Juan | Chocó | 6–28 | 1.00 | 25 |
| 14 | La Primavera | Vichada | 4–31 | 1.00 | 3 |
| 15 | Puerto Leguízamo | Putumayo | 6–31 | 1.00 | 21 |
| 16 | Altos del Rosario | Bolívar | 9–35 | 1.00 | 10 |
| 17 | El Banco | Magdalena | 9–34 | 1.00 | 17 |
| 18 | Santa Rosalía | Vichada | 8–50 | 1.00 | 8 |
| 19 | Unguía | Chocó | 8–50 | 1.00 | 33 |
| 20 | Mompós | Bolívar | 12–42 | 1.00 | 19 |
