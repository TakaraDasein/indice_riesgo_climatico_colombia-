# Auditoría técnica: diciembre de 2026

Alcance: datos y fuentes, análisis y procesamiento, estructura del repositorio, stack y diseño/dataviz.
Estado de partida: commit `b419297`. Severidad: 🔴 alta · 🟠 media · 🟡 baja. ✅ = corregido en esta auditoría.

## Resumen

El proyecto es sólido para lo que se propone: más de 20 fuentes públicas, un marco A·E·V·C (IPCC AR6)
documentado, una validación que se reporta con honestidad y un sitio 100 % estático. Los problemas
de fondo están en **cómo se normaliza la amenaza observada**, en **la doble cuenta de la capacidad** y en
**presentar un ranking exacto donde hay mucha incertidumbre**. Los tres se abordan con un índice v2
(`pipeline/p87_indice_v2.py`), **oficial en producción desde el 2026-12-12**: el mapa, los cuadrantes, las fichas, los escenarios y el recálculo con pesos usan v2. Los valores v1 se conservan en el GeoJSON como `*_v1`.

## 1. Análisis y procesamiento

| # | Hallazgo | Evidencia | Sev. | Acción |
|---|---|---|---|---|
| 1.1 | **Sesgo de tamaño en la amenaza observada.** `tasa_climaticos` (emergencias / 10 000 hab.) favorece a los municipios poco poblados: un municipio de 4 000 hab. con 3 reportes supera a una ciudad con 300. Las alternativas también tienen sesgo: por km² favorece a los pequeños en área (ρ = −0,70) y el conteo absoluto a los grandes (ρ = +0,51). | ρ(tasa, población) = **−0,55** | 🔴 | ✅ v2: razón **observado/esperado** (GLM de Poisson con log población + log área) suavizada con **Bayes empírico** Poisson–Gamma → ρ = **0,06** |
| 1.2 | **La capacidad cuenta dos veces.** C ajusta R (`R·(1−0,5C)`), define los cuadrantes y además está muy correlacionada con V (IPM vs. MDM). | ρ(V, C) = −0,57; ρ(R_aj, C) = −0,77 | 🔴 | ✅ v2: la falta de capacidad (1−C) es una cuarta dimensión de la media geométrica, como en INFORM |
| 1.3 | **El ranking se presenta como exacto.** La validación ya mide la sensibilidad a los pesos, pero la interfaz muestra "puesto 14" sin margen. | IC 90 % mediano = **183 puestos** | 🔴 | ✅ v2: Monte Carlo (pesos Dirichlet + remuestreo Poisson de los conteos), con P5–P95 del puesto y P(top 10 %) por municipio, y un gráfico nuevo |
| 1.4 | La **Amenaza A no se relaciona** con la amenaza natural de INFORM (ρ = 0,00) ni con la de la TCNCC (ρ = −0,05). Puede ser legítimo (A mezcla 8 indicadores), pero no está explicado. | `validacion_indice.md` §1b | 🟠 | Diagnóstico parcial: en la validación temporal las capas físicas solas apenas anticipan el año siguiente (ρ 0,08). Las señales climáticas suaves aportan poco a escala municipal → CHIRPS + extremos diarios (2.2). Pendiente |
| 1.5 | `deficit_hidrico` está en Vulnerabilidad, pero es una variable de amenaza que se solapa con el PDSI. | `p85_indice.py` | 🟠 | ✅ v2: sale de V |
| 1.6 | Los cortes de los cuadrantes (R ≥ p66, C < mediana) son arbitrarios y dejan **284 municipios (25 %) en "Inversión urgente"**: no sirve para priorizar. | §4 validación | 🟠 | ✅ P1 = 10 % superior (112). La ficha muestra P(top 10 %) y marca como robustos los 83 con P ≥ 0,8 |
| 1.7 | La normalización por rango percentil descarta la magnitud y reparte los empates: los 229 municipios con 0 % de área inundada reciben el rango ≈ 0,10, no 0. | `rango()` | 🟡 | Valorar min–max winsorizado (p2–p98) como alternativa en la prueba de sensibilidad |
| 1.8 | Hay deriva entre código y texto en la validación: la variable `ev24` filtra 2025 y el texto dice "amenaza observada 2019–2024", cuando el periodo es 2016–2026. | `p85_indice.py` l. 120–135 | 🟡 | ✅ Corregido |
| 1.9 | La validación predictiva comparte periodo con los insumos de amenaza (2016–2026), así que hay riesgo de fuga. | §2b | 🟡 | ✅ `p89_validacion_temporal.py`: con 2019–2021 → 2022 fuera de muestra, v2 ρ 0,53 / AUC 0,82 frente a v1 ρ 0,38 / AUC 0,75 en exceso de emergencias. Repetir con ventanas móviles cuando esté el warehouse 2016–2026 |

## 2. Datos y fuentes

| # | Hallazgo | Sev. | Recomendación |
|---|---|---|---|
| 2.1 | UNGRD tiene **sesgo de reporte**: los municipios con más capacidad reportan más. La corrección 1.1 lo atenúa, pero no lo elimina. | 🟠 | Triangular con DesInventar (ya está en el pipeline) y con EM-DAT o GDACS para los grandes eventos; añadir la covariable "MDM" al GLM de esperados como prueba |
| 2.2 | TerraClimate (~4 km) es demasiado grueso para los municipios andinos pequeños. | 🟠 | CHIRPS v3 (0,05°) para precipitación y extremos (Rx5day, CDD); ERA5-Land para temperatura |
| 2.3 | Los escenarios 2040/2100 usan un solo forzamiento. | 🟠 | CMIP6 NEX-GDDP (SSP2-4.5 y SSP5-8.5, mediana del ensamble y rango) |
| 2.4 | Faltan amenazas: calor extremo (WBGT/días > 35 °C), erosión costera y ascenso del nivel del mar, y ENSO como modulador. | 🟡 | Copernicus/ERA5, el Atlas costero de INVEMAR y el ONI de NOAA |
| 2.5 | Población: hay proyecciones DANE y WorldPop 2020. | 🟡 | GHSL 2025 (R2023A) para exposición construida |
| 2.6 | Mapiripana tiene población 0 en el DANE, lo que provoca tasas infinitas. | 🟡 | Ya se trata; documentarlo en FUENTES.md |

## 3. Estructura del repositorio

| # | Hallazgo | Sev. | Acción |
|---|---|---|---|
| 3.1 | El README menciona `.github/workflows/actualizar-datos.yml`, pero **no existe**. | 🟠 | ✅ CI listo en `docs/ci/ci.yml` (tests + build): moverlo a `.github/workflows/` desde una cuenta con permiso `workflow`. El workflow de actualización mensual sigue pendiente |
| 3.2 | **No había ninguna prueba automatizada.** | 🔴 | ✅ `tests/test_indice_v2.py` (GLM, contracción EB, ausencia de sesgo en los datos reales) + `make test` |
| 3.3 | Repositorio de **671 MB**: hay ~330 MB de `.pmtiles` y ~6 MB de GeoJSON versionados en git. Cada actualización infla el historial. | 🟠 | Mover los tiles a un bucket (R2/S3) con `VITE_TILES_BASE`, que ya está previsto, o usar git LFS |
| 3.4 | `scripts/legacy/` y `data/processed/*.csv` duplican salidas del pipeline nuevo. | 🟡 | Retirarlos (la Fase 2 ya lo prevé) |
| 3.5 | `requirements.txt` sin versiones fijadas ni lockfile. | 🟡 | `uv` + `pyproject.toml` + `uv.lock` |
| 3.6 | Las rutas y los parámetros están dispersos en los scripts. | 🟡 | Un `config.yaml` con pesos, periodos y semillas |

## 4. Stack frontend

| # | Hallazgo | Sev. | Acción |
|---|---|---|---|
| 4.1 | `npm run lint` da **8 errores** previos (reglas del React Compiler, `useMemo` sin dependencias, imports no usados). | 🟠 | ✅ 0 errores, 0 avisos |
| 4.2 | Un único bundle JS de **1,98 MB** (567 kB gzip): recharts, d3 y maplibre se cargan siempre. | 🟠 | ✅ Carga por ruta: la portada baja de 1,98 MB a 282 kB (92 kB gzip); el explorador y el artículo se cargan bajo demanda |
| 4.3 | **Dos librerías de gráficos** (recharts + d3) con estilos distintos. | 🟡 | Unificar en d3/SVG propio u Observable Plot, que pesa menos y ya encaja con el estilo del panel nuevo |
| 4.4 | `municipios.geojson` de 5,6 MB se descarga al inicio con 170 propiedades por municipio. | 🟠 | Geometría en PMTiles y atributos en un JSON/Parquet aparte cargado bajo demanda (cada ficha ya tiene `series/`) |
| 4.5 | Estilos inline masivos (FichaMunicipio tiene 1 121 líneas). | 🟡 | Mover a CSS modules o a tokens; dividir el componente |
| 4.6 | Sin TypeScript ni tests de UI. | 🟡 | Migración gradual a TS; una prueba de humo con Playwright en CI |

## 5. Diseño y dataviz

| # | Hallazgo | Acción |
|---|---|---|
| 5.1 | No se comunicaba la incertidumbre. | ✅ **Nuevo gráfico de intervalos** ("¿Qué tan seguro es el ranking?"): puesto y su IC 90 % para el top 30, con color según la robustez, tooltip, vista de tabla accesible y la marca de corte del top 10 % |
| 5.2 | No se veía el efecto de los cambios metodológicos. | ✅ **Gráfico de cambios v1 → v2**: los municipios que más se mueven al corregir el sesgo de tamaño |
| 5.3 | | ✅ **Ilustración nueva** `IlIncertidumbre` (dado + intervalos), con el mismo trazo que las existentes |
| 5.4 | Gráficos nuevos | ✅ (a) **Mapa bivariado** riesgo A·E·V × falta de capacidad, 3×3 con paleta para tema oscuro (la casilla de prioridad es la más brillante); (b) **pequeños múltiplos A·E·V·C por departamento**; (c) **pendiente Hoy → 2040 → 2100** por prioridad; (d) **intervalo del puesto en la ficha** de cada municipio. Pendientes: mapa VSUP y árbol de descomposición |

## Lo que no se pudo ejecutar en esta auditoría (y por qué)

| Punto | Motivo | Qué hace falta |
|---|---|---|
| 2.2–2.5 CHIRPS, CMIP6 NEX-GDDP, calor extremo, costas, GHSL | Descargas de decenas de GB y re-ejecución del warehouse completo, que no está en el repo | Correr `make` con las nuevas fuentes en una máquina con el warehouse |
| 1.4 / 1b Contraste v2 con INFORM | El CSV de INFORM (`data/raw/hdx/`) no está versionado | Re-ejecutar `p85` con los datos crudos |
| 3.3 Teselas fuera de git | Requiere crear un bucket (R2/S3) y sus credenciales | Crear el bucket y definir `VITE_TILES_BASE` en Vercel |
| 3.1 CI activo | El token no tiene el permiso `workflow` | Mover `docs/ci/ci.yml` a `.github/workflows/` |
| 3.5, 4.3–4.6 uv, una sola librería de gráficos, GeoJSON partido, TypeScript | Refactorizaciones grandes sin cambio visible; conviene hacerlas en PR propios | — |

## Hoja de ruta sugerida

1. **Inmediato:** revisar v2 con el equipo → si se adopta, renombrar `p87` como índice oficial, recalcular los cuadrantes con P(top 10 %) y regenerar el artículo.
2. **Corto plazo:** validación temporal (1.9), CHIRPS (2.2), mover los tiles fuera de git (3.3) y code splitting (4.2).
3. **Medio plazo:** escenarios CMIP6 con incertidumbre, mapa bivariado/VSUP y migración a TypeScript.

## Cómo reproducir

```bash
python pipeline/p87_indice_v2.py     # ~8 s, solo necesita frontend/public/data/municipios.geojson
make test
```
Resultados en `docs/reportes/validacion_indice_v2.md` y `frontend/public/data/indice_v2.json`.
