# Reporte de cobertura de datos

_Generado: 2026-11-27 por `pipeline/p99_validar.py`_

## Cobertura por indicador (de 1.122 municipios)

| Indicador | Municipios | % |
|---|---:|---:|
| Límites (MGN) | 1122 | 100.0% |
| Población DANE 2025 | 1122 | 100.0% |
| IPM 2018 | 1122 | 100.0% |
| ≥1 evento climático | 1108 | 98.8% |

## Eventos UNGRD por año y fuente

| Año | Fuente | Eventos |
|---|---|---:|
| 2016 | OCHA/HDX histórico UNGRD | 3,356 |
| 2017 | OCHA/HDX histórico UNGRD | 2,698 |
| 2018 | OCHA/HDX histórico UNGRD | 2,852 |
| 2019 | datos.gov.co/wwkg-r6te | 4,312 |
| 2020 | datos.gov.co/wwkg-r6te | 3,731 |
| 2021 | datos.gov.co/wwkg-r6te | 3,895 |
| 2022 | datos.gov.co/wwkg-r6te | 4,640 |
| 2023 | UNGRD emergencias_2023.xls | 5,132 |
| 2024 | UNGRD emergencias_2024.xls | 10,575 |
| 2025 | datos.gov.co/2343-nuqp | 6,416 |
| 2026 | OCHA/HDX histórico UNGRD | 4,091 |

## Eventos por categoría

| Categoría | Eventos | Entra al índice |
|---|---:|---|
| incendio_forestal | 24,690 | sí |
| inundacion | 8,242 | sí |
| mov_masa | 7,901 | sí |
| tormenta | 5,195 | sí |
| no_climatico | 3,732 | no |
| geologico | 792 | no |
| sequia | 558 | sí |
| avenida_torrencial | 538 | sí |
| costero | 27 | sí |
| ciclon | 23 | sí |

## Eventos rechazados

| Motivo | Filas |
|---|---:|
| divipola_fuera_de_mgn | 284 |
| divipola_vacio | 4 |

Detalle en `data/warehouse/eventos_rechazados.csv`.

## Municipios sin IPM (0)


## Validaciones

- ✅ Todas las reglas duras pasan
