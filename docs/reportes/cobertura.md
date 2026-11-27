# Reporte de cobertura de datos

_Generado: 2026-11-27 por `pipeline/p99_validar.py`_

## Cobertura por indicador (de 1.122 municipios)

| Indicador | Municipios | % |
|---|---:|---:|
| Límites (MGN) | 1122 | 100.0% |
| Población DANE 2025 | 1122 | 100.0% |
| IPM 2018 | 1122 | 100.0% |
| ≥1 evento climático | 1106 | 98.6% |

## Eventos UNGRD por año y fuente

| Año | Fuente | Eventos |
|---|---|---:|
| 2019 | datos.gov.co/wwkg-r6te | 4,312 |
| 2020 | datos.gov.co/wwkg-r6te | 3,731 |
| 2021 | datos.gov.co/wwkg-r6te | 3,895 |
| 2022 | datos.gov.co/wwkg-r6te | 4,639 |
| 2023 | UNGRD emergencias_2023.xls | 5,132 |
| 2024 | UNGRD emergencias_2024.xls | 10,575 |

## Eventos por categoría

| Categoría | Eventos | Entra al índice |
|---|---:|---|
| incendio_forestal | 15,682 | sí |
| inundacion | 4,733 | sí |
| mov_masa | 4,725 | sí |
| no_climatico | 3,117 | no |
| tormenta | 2,994 | sí |
| sequia | 477 | sí |
| avenida_torrencial | 419 | sí |
| geologico | 94 | no |
| ciclon | 23 | sí |
| costero | 20 | sí |

## Eventos rechazados

| Motivo | Filas |
|---|---:|
| divipola_fuera_de_mgn | 140 |
| divipola_vacio | 1 |

Detalle en `data/warehouse/eventos_rechazados.csv`.

## Municipios sin IPM (0)


## Validaciones

- ✅ Todas las reglas duras pasan
