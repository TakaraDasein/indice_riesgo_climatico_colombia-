# Plataforma de Riesgos Climáticos — Colombia

Plataforma web interactiva para explorar los riesgos climáticos de los **1.122 municipios de Colombia**, construida sobre datos públicos del UNGRD, IDEAM y DANE.

## Tipos de riesgo visualizados

| Riesgo | Fuente | Descripción |
|--------|--------|-------------|
| 🌊 Inundación | UNGRD | Inundaciones, crecientes súbitas, avenidas torrenciales |
| ⛰️ Deslizamiento | UNGRD | Movimientos en masa, deslizamientos, erosión |
| 🔥 Incendio Forestal | UNGRD | Incendios de cobertura vegetal |
| ☀️ Sequía | UNGRD / IDEAM | Sequías, heladas |
| 🌪️ Evento Extremo | UNGRD | Vendavales, temporales, granizadas |
| ⚡ Riesgo Compuesto | Calculado | Índice ponderado de todos los anteriores |

---

## Finalidad

Herramienta de **priorización territorial para la adaptación climática**: identificar qué municipios combinan alta amenaza climática, alta exposición ecosistémica y poblacional, y baja capacidad de respuesta, para orientar inversión y planificación (PMGRD, POT, proyectos de adaptación, financiamiento climático).

> En transformación. Ver [docs/PLAN_TRANSFORMACION.md](docs/PLAN_TRANSFORMACION.md), la [bitácora](docs/BITACORA.md) y la [auditoría de diciembre de 2026](docs/AUDITORIA.md) (índice v2 con corrección del sesgo de tamaño e incertidumbre del ranking).

## Pipeline de datos

```bash
make setup     # crea .venv e instala dependencias
make           # descarga, procesa y valida → data/warehouse/*.parquet
```

El reporte de cobertura se genera en [docs/reportes/cobertura.md](docs/reportes/cobertura.md). Las fuentes están en [docs/FUENTES.md](docs/FUENTES.md).

## Base de datos estática

El sitio es **100 % estático**: todos los datos (indicadores, capas vectoriales y ráster, relieve, leyendas, tipografías) se descargan y procesan con `make` y quedan en `frontend/public/`:

```
frontend/public/
  data/          municipios.geojson, capas.json, series/, leyendas/, manifest.json
  tiles/         *.pmtiles (capas vectoriales y ráster, relieve)
  fonts/         glyphs de etiquetas del mapa
```

El sitio no consulta servicios externos. `data/manifest.json` registra la versión y el inventario (tamaño y hash) de cada archivo. Para actualizar: `make` (reanudable), commit y deploy.

## Actualización y despliegue

```bash
make actualizar   # refresca fuentes que cambian (UNGRD/OCHA, FIRMS, NOAA, GLIDE, IFRC, HeiGIT) y recalcula
```
Automático: `.github/workflows/actualizar-datos.yml` (mensual) abre un Pull Request con los datos nuevos.

Vercel: `vercel.json` compila `frontend/` y sirve `frontend/dist`. Si el plan limita el tamaño de los
estáticos, aloja `frontend/public/tiles/*.pmtiles` en un bucket con CORS + Range y define
`VITE_TILES_BASE` (ver `frontend/.env.example`).

## Frontend

```bash
cd frontend && npm install && npm run dev
```

Se despliega como sitio estático (`npm run build` → `frontend/dist/`, ~300 MB). Los datos los genera `pipeline/p90_exportar.py`.

## Estructura

```
pipeline/          pasos pNN_*.py (ver Makefile)
data/raw/          descargas (ignorado en git)
data/warehouse/    tablas Parquet generadas (ignorado en git)
docs/              plan, bitácora, fuentes, reportes
frontend/          React + Vite
scripts/legacy/    pipeline anterior (se retira en la Fase 2)
```

---

## Fuentes de datos

Catálogo completo, con estado y notas de calidad, en [docs/FUENTES.md](docs/FUENTES.md).

## Índice de riesgo

El índice anterior (promedio ponderado de conteos) está en proceso de reemplazo por un índice **Amenaza × Exposición × Vulnerabilidad, ajustado por Capacidad** (marco IPCC AR6). Ver la sección 2 de [docs/PLAN_TRANSFORMACION.md](docs/PLAN_TRANSFORMACION.md).

## Tecnologías

- **Pipeline:** Python, GeoPandas, DuckDB, GeoParquet, Make
- **Frontend:** React 19, Vite, MapLibre GL + PMTiles, D3, Recharts
- **Despliegue:** Vercel (estático)
