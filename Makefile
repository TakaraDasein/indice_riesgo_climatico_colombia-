PY := .venv/bin/python
W  := data/warehouse

.PHONY: indice-v2 validacion-temporal test all setup clean-warehouse validar capas exportar cache-raster lineatiempo ecosistemas estadisticas actualizar

all: $(W)/indicadores.parquet validar cache-raster lineatiempo ecosistemas estadisticas exportar indice-v2 validacion-temporal

setup:
	python3 -m venv .venv && .venv/bin/pip install -r requirements.txt

$(W)/municipios.parquet: pipeline/p00_limites.py
	$(PY) pipeline/p00_limites.py

$(W)/poblacion.parquet: pipeline/p05_poblacion.py
	$(PY) pipeline/p05_poblacion.py

$(W)/eventos.parquet: pipeline/p10_eventos_ungrd.py $(W)/municipios.parquet
	$(PY) pipeline/p10_eventos_ungrd.py

$(W)/vulnerabilidad.parquet: pipeline/p60_vulnerabilidad.py
	$(PY) pipeline/p60_vulnerabilidad.py

$(W)/indicadores.parquet: pipeline/p80_indicadores.py $(W)/municipios.parquet $(W)/poblacion.parquet $(W)/eventos.parquet $(W)/vulnerabilidad.parquet
	$(PY) pipeline/p80_indicadores.py

validar: $(W)/indicadores.parquet
	$(PY) pipeline/p99_validar.py

clean-warehouse:
	rm -rf $(W)

# ── Fase 2: capas geográficas, cruces y exportación al frontend ──
capas $(W)/tablas_municipales.parquet: pipeline/p20_capas.py pipeline/catalogo_capas.py
	$(PY) pipeline/p20_capas.py

$(W)/cruces.parquet: pipeline/p70_cruces.py $(W)/municipios.parquet $(W)/tablas_municipales.parquet
	$(PY) pipeline/p70_cruces.py

# ── Fase 3: clima, incendios, exposición, capacidad e índice A·E·V·C ──
$(W)/clima.parquet: pipeline/p30_clima.py $(W)/municipios.parquet
	$(PY) pipeline/p30_clima.py

$(W)/incendios.parquet: pipeline/p35_incendios.py $(W)/municipios.parquet
	$(PY) pipeline/p35_incendios.py

$(W)/exposicion.parquet: pipeline/p50_exposicion.py $(W)/cruces.parquet
	$(PY) pipeline/p50_exposicion.py

$(W)/capacidad.parquet: pipeline/p65_capacidad.py
	$(PY) pipeline/p65_capacidad.py

$(W)/heigit.parquet: pipeline/p55_heigit.py
	$(PY) pipeline/p55_heigit.py

$(W)/desinventar.parquet: pipeline/p12_desinventar.py
	$(PY) pipeline/p12_desinventar.py

# Fase 4: línea de tiempo y ecosistemas en riesgo
lineatiempo: $(W)/desinventar.parquet $(W)/eventos.parquet pipeline/p15_hitos.py
	$(PY) pipeline/p15_hitos.py

ecosistemas: $(W)/incendios.parquet pipeline/p72_ecosistemas.py
	$(PY) pipeline/p72_ecosistemas.py

estadisticas: $(W)/indice.parquet pipeline/p86_estadisticas.py
	$(PY) pipeline/p86_estadisticas.py

$(W)/indice.parquet: $(W)/heigit.parquet pipeline/p85_indice.py $(W)/indicadores.parquet $(W)/cruces.parquet $(W)/clima.parquet $(W)/incendios.parquet $(W)/exposicion.parquet $(W)/capacidad.parquet
	$(PY) pipeline/p85_indice.py

exportar: $(W)/indicadores.parquet $(W)/tablas_municipales.parquet $(W)/cruces.parquet $(W)/indice.parquet $(W)/escenarios.parquet pipeline/p90_exportar.py
	$(PY) pipeline/p90_exportar.py

# ── Fase 5: escenarios y actualización ──
$(W)/escenarios.parquet: $(W)/indice.parquet pipeline/p88_escenarios.py
	$(PY) pipeline/p88_escenarios.py

# Invalida solo los cachés de fuentes que cambian (ver pipeline/actualizar.py) y recalcula todo
actualizar:
	$(PY) pipeline/actualizar.py
	$(MAKE) all

# Ráster (IDEAM z5–10 + relieve z3–10) → PMTiles locales. Lento la 1ª vez (~40 min);
# es reanudable y luego solo empaqueta lo ya descargado.
cache-raster:
	$(PY) pipeline/p95_cache_raster.py

# ── Auditoría 2026-12: índice v2 (sesgo de tamaño corregido + incertidumbre) ──
# Lee el GeoJSON exportado: corre después de `exportar`.
indice-v2: frontend/public/data/municipios.geojson pipeline/p87_indice_v2.py
	$(PY) pipeline/p87_indice_v2.py

validacion-temporal: indice-v2 pipeline/p89_validacion_temporal.py
	$(PY) pipeline/p89_validacion_temporal.py

test:
	$(PY) -m pytest -q tests
