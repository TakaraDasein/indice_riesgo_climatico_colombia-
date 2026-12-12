# Validación temporal fuera de muestra (2019–2021 → 2022)

_Generado por `pipeline/p89_validacion_temporal.py`_

Eventos climáticos UNGRD: 10,542 en 2019–2021 (entrenamiento) y 12,170 en 2022 (prueba). Spearman ρ entre la medida calculada con 2019–2021 y lo ocurrido en 2022.

| Medida de amenaza (2019–2021) | conteo 2022 | tasa 2022 por hab. | exceso 2022 (obs/esp) | AUC top 10 % exceso 2022 | ρ con población |
|---|---:|---:|---:|---:|---:|
| v1 · tasa por 10 000 hab. | 0.25 | 0.53 | 0.38 | 0.75 | -0.47 |
| v2 · observado/esperado (EB) | 0.50 | 0.47 | 0.53 | 0.82 | 0.00 |
| abs · conteo absoluto | 0.60 | 0.34 | 0.52 | 0.79 | 0.39 |
| física · capas SGC/IDEAM/FIRMS/TerraClimate | 0.15 | 0.02 | 0.08 | 0.51 | 0.31 |

**Lectura.**

- Cada medida predice bien la forma del objetivo que comparte con ella (la tasa por habitante predice tasas; el conteo, conteos), porque ambas heredan el tamaño del municipio.
- La comparación neutral al tamaño es el **exceso** (emergencias por encima de lo esperable por población y área). Ahí v2 predice mejor que v1 y queda a la par del conteo absoluto, con la mejor AUC para el 10 % con mayor exceso y **sin correlación con la población**. El conteo absoluto, en cambio, arrastra a las ciudades grandes.
- Las capas físicas solas (sin eventos) apenas anticipan el año siguiente. Coincide con el hallazgo 1.4 (A no converge con INFORM ni con la TCNCC): las señales climáticas suaves (tendencia térmica, precipitación máxima) aportan poco a escala municipal. Siguiente paso: CHIRPS y extremos diarios.

Limitaciones: un solo año de prueba (2022, La Niña, atípico) y la fuente legada 2019–2022. Con el warehouse completo (2016–2026) conviene repetirlo con ventanas móviles.
