"""90 · Exporta los datos estáticos del frontend desde el warehouse.

Reemplaza a scripts/legacy/02_generar_estaticos.py. Genera en frontend/public/:
  data/municipios.geojson     1.122 municipios, geometría simplificada + indicadores
  data/stats.json             resumen nacional
  data/departamentos.json     lista de departamentos
  data/departamentos.geojson  límites departamentales (disueltos del MGN)
  data/series/<divipola>.json eventos por año y categoría
  data/capas.json             catálogo de capas para el panel del mapa
  tiles/<id>.pmtiles          capas vectoriales (GDAL → PMTiles) y ráster (p95)
  data/manifest.json          inventario versionado de la base estática

Compatibilidad: conserva los campos idx_*/nivel_* (escala 0–5) que usan los
componentes actuales, pero ahora calculados con TASAS por habitante (no conteos)
sobre eventos deduplicados 2019–último año. El índice definitivo A·E·V·C llega
en la Fase 3; mientras tanto `idx_triangulado` es un índice preliminar documentado.
"""
import json
import shutil
import subprocess

import geopandas as gpd
import numpy as np
import pandas as pd

from arcgis import url_teselas_export
from catalogo_capas import CAPAS, GRUPOS
from common import ROOT, WAREHOUSE

PUB = ROOT / "frontend" / "public"
DATA = PUB / "data"
TILES = PUB / "tiles"

# Categorías nuevas → categorías que entiende el frontend actual
LEGADO = {
    "inundacion": ["inundacion", "avenida_torrencial"],
    "deslizamiento": ["mov_masa"],
    "incendio": ["incendio_forestal"],
    "sequia": ["sequia"],
    "evento_extremo": ["tormenta", "ciclon", "costero"],
}
PESOS_COMPUESTO = {"inundacion": .25, "deslizamiento": .25, "incendio": .20,
                   "evento_extremo": .15, "sequia": .15}
# Índice preliminar (hasta Fase 3): Amenaza observada, Vulnerabilidad, Capacidad
PESOS_PRELIMINAR = {"idx_riesgo_compuesto": .45, "idx_ipm": .30, "idx_brecha_capacidad": .25}


def a_escala_5(s: pd.Series) -> pd.Series:
    """0–5 relativo al percentil 95 de los municipios con valor > 0."""
    ref = s[s > 0].quantile(0.95)
    return (s.clip(0, ref) / ref * 5).round(2) if ref and ref > 0 else s * 0


def nivel(v) -> str:
    if v is None or pd.isna(v) or v == 0:
        return "Sin datos"
    return "Bajo" if v <= 1 else "Medio" if v <= 2.5 else "Alto" if v <= 4 else "Muy Alto"


def construir_tabla() -> gpd.GeoDataFrame:
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")
    ind = pd.read_parquet(WAREHOUSE / "indicadores.parquet").drop(
        columns=["municipio", "cod_dpto", "departamento", "area_km2"])
    tab = pd.read_parquet(WAREHOUSE / "tablas_municipales.parquet")
    cru = pd.read_parquet(WAREHOUSE / "cruces.parquet") if (WAREHOUSE / "cruces.parquet").exists() else None
    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    n_anios = (ev.fecha.max() - pd.Timestamp(f"{ev.anio.min()}-01-01")).days / 365.25  # fraccionario

    g = mun.merge(ind, on="divipola", how="left").merge(tab, on="divipola", how="left")
    if cru is not None:
        g = g.merge(cru, on="divipola", how="left")
    for f in ("clima", "incendios", "exposicion", "capacidad", "heigit", "escenarios"):
        if (WAREHOUSE / f"{f}.parquet").exists():
            g = g.merge(pd.read_parquet(WAREHOUSE / f"{f}.parquet"), on="divipola", how="left")
    indice = WAREHOUSE / "indice.parquet"
    if indice.exists():
        ix = pd.read_parquet(indice)
        ix = ix[[c for c in ix.columns if not c.startswith("r_")]]
        g = g.merge(ix, on="divipola", how="left")

    for cat, nuevas in LEGADO.items():
        g[cat] = g[[f"n_{c}" for c in nuevas]].sum(axis=1)
        tasa = g[cat] / n_anios / g.pob_media * 1e4
        g[f"tasa_{cat}"] = tasa.round(3)
        g[f"idx_{cat}"] = a_escala_5(tasa)
    g["total_eventos"] = g[list(LEGADO)].sum(axis=1)

    g["idx_riesgo_compuesto"] = sum(g[f"idx_{c}"] * w for c, w in PESOS_COMPUESTO.items()).round(2)
    g["idx_ipm"] = (g.ipm_total / 100 * 5).round(2)
    # Brecha de capacidad: 1 − capacidad adaptativa TCNCC (0–1) → 0–5
    g["idx_brecha_capacidad"] = ((1 - g.tcncc_capacidad) * 5).round(2)
    if "dt_2100" in g:
        g["idx_calentamiento_2100"] = g["dt_2100"].clip(0, 5)  # °C (0–5) → misma escala
    if "idx_aevc" in g:  # Fase 3: índice A·E·V·C (p85_indice.py) bajo la clave 'triangulado'
        g["idx_triangulado"] = g["idx_aevc"]
        g["idx_cuadrante"] = (5 - g["cuadrante"]).astype(float)  # P1→4 … P4→1
    else:
        g["idx_triangulado"] = sum(g[c] * w for c, w in PESOS_PRELIMINAR.items()).round(2)
    g["idx_tcncc_riesgo"] = (g.tcncc_riesgo * 5).round(2)
    g["idx_mov_masa_sgc"] = ((g.mm_pct_alta + g.mm_pct_muy_alta) / 100 * 5).round(2)
    if "pct_runap" in g:
        eco = g[[c for c in ("pct_runap", "pct_paramos", "pct_ramsar", "pct_humedales") if c in g]].max(axis=1)
        g["idx_exposicion_ecosistemica"] = (eco / 100 * 5).round(2)

    # ── Fase 6 (UX): vistas por componente e indicadores físicos en escala 0–5 ──
    if "A" in g:
        for k in ("A", "E", "V", "C"):
            g[f"idx_comp_{k}"] = (g[k] * 5).round(2)  # A/E/V/C ya son percentiles (0–1]
        g["dominante_cod"] = g["componente_dominante"].map(
            {"Amenaza": "A", "Exposición": "E", "Vulnerabilidad": "V", "Baja capacidad": "C"})
        g["idx_dominante"] = g["idx_triangulado"]  # intensidad = índice; el color lo da el componente
    rk = lambda s: (s.rank(pct=True) * 5).round(2).where(s.notna())
    if "pdsi_pct_meses_sequia" in g:
        g["idx_sequia_fisica"] = rk(g["pdsi_pct_meses_sequia"])
    if "pct_pob_inundada" in g:
        g["idx_pob_inundada"] = rk(g["pct_pob_inundada"].where(g["pct_pob_inundada"] > 0))

    for c in [c for c in g.columns if c.startswith("idx_")]:
        g[c.replace("idx_", "nivel_")] = g[c].map(nivel)
    if "cuadrante" in g:
        g["nivel_cuadrante"] = g["cuadrante"].map({1: "Muy Alto", 2: "Alto", 3: "Medio", 4: "Bajo"})

    g = g.rename(columns={"divipola": "cod_municipio"})
    g["temp_media_anual"] = None  # retirada en Fase 1 (83 % imputada); vuelve en Fase 3
    return g


def exportar_geojson(g: gpd.GeoDataFrame):
    g = g.copy()
    import shapely
    g["geometry"] = g.to_crs(9377).simplify(400).to_crs(4326)  # ~400 m
    g["geometry"] = shapely.set_precision(g.geometry.values, 0.0001)  # ~11 m
    num = g.select_dtypes("number").columns
    g[num] = g[num].round(3).replace({np.nan: None})
    drop = [c for c in g.columns if (c.startswith("n_") and c != "n_imputados") or c in ("pob_rural_media", "idx_aevc", "nivel_aevc")]
    g = g.drop(columns=drop)
    (DATA / "municipios.geojson").write_text(
        g.to_json(drop_id=True, ensure_ascii=False, na="null", separators=(",", ":")), encoding="utf-8")
    dep = g[["departamento", "geometry"]].dissolve("departamento").reset_index()
    dep["geometry"] = dep.to_crs(9377).simplify(500).to_crs(4326)
    (DATA / "departamentos.geojson").write_text(dep.to_json(drop_id=True, ensure_ascii=False), encoding="utf-8")
    # Una etiqueta por departamento (punto interior de la parte más grande; evita "BOLÍVAR" repetido)
    pts = dep.copy()
    pts["geometry"] = [max(getattr(g, "geoms", [g]), key=lambda x: x.area).representative_point() for g in dep.geometry]
    (DATA / "departamentos_etiquetas.geojson").write_text(pts.to_json(drop_id=True, ensure_ascii=False), encoding="utf-8")
    print(f"[OK] municipios.geojson ({(DATA / 'municipios.geojson').stat().st_size / 1e6:.1f} MB)")


def exportar_resumenes(g):
    niveles = g["nivel_riesgo_compuesto"].value_counts().to_dict()
    top = g.sort_values("idx_riesgo_compuesto", ascending=False).head(20)
    stats = {
        "total_municipios": int(len(g)),
        "niveles_riesgo": {k: int(niveles.get(k, 0)) for k in ["Sin datos", "Bajo", "Medio", "Alto", "Muy Alto"]},
        "top_municipios": [dict(cod=r.cod_municipio, nombre=r.municipio, departamento=r.departamento,
                                total_eventos=int(r.total_eventos), idx_riesgo_compuesto=float(r.idx_riesgo_compuesto),
                                nivel=r.nivel_riesgo_compuesto) for r in top.itertuples()],
        "periodo_eventos": g["periodo_eventos"].dropna().iloc[0],
    }
    (DATA / "stats.json").write_text(json.dumps(stats, ensure_ascii=False), encoding="utf-8")
    deps = sorted(g.departamento.dropna().unique().tolist())
    (DATA / "departamentos.json").write_text(json.dumps(deps, ensure_ascii=False), encoding="utf-8")
    if "cuadrante" in g:  # resumen por departamento para el selector ilustrado
        res = []
        for dep, x in g.groupby("departamento"):
            res.append(dict(departamento=dep, municipios=int(len(x)),
                            p1=int((x.cuadrante == 1).sum()), p2=int((x.cuadrante == 2).sum()),
                            p3=int((x.cuadrante == 3).sum()), p4=int((x.cuadrante == 4).sum()),
                            pct_p1=round(float((x.cuadrante == 1).mean() * 100), 1),
                            dominante=x.componente_dominante.mode().iat[0],
                            poblacion=int(x.pob_2025.fillna(0).sum())))
        (DATA / "departamentos_resumen.json").write_text(json.dumps(res, ensure_ascii=False), encoding="utf-8")

    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    inv = {n: cat for cat, ns in LEGADO.items() for n in ns}
    ev["cat"] = ev.categoria.map(inv)
    ev = ev.dropna(subset=["cat"])
    anios = sorted(ev.anio.unique())
    piv = ev.groupby(["divipola", "anio", "cat"]).size().unstack(fill_value=0)
    ser = DATA / "series"
    shutil.rmtree(ser, ignore_errors=True)
    ser.mkdir()
    for cod in g.cod_municipio:
        filas = []
        for a in anios:
            row = piv.loc[(cod, a)] if (cod, a) in piv.index else None
            d = {"año": str(a), **{c: int(row[c]) if row is not None and c in row else 0 for c in LEGADO}}
            d["total"] = sum(d[c] for c in LEGADO)
            filas.append(d)
        (ser / f"{cod}.json").write_text(json.dumps(filas), encoding="utf-8")
    print(f"[OK] stats.json, departamentos.json, series/ ({len(g)} archivos)")


def exportar_capas():
    TILES.mkdir(exist_ok=True)
    catalogo = []
    for c in CAPAS:
        item = {k: c.get(k) for k in ("id", "grupo", "modo", "nombre", "fuente", "anio", "color",
                                      "opacidad", "minzoom", "tipo_dibujo")}
        item["grupo_nombre"] = GRUPOS[c["grupo"]]
        if c["modo"] in ("raster", "dem"):
            # Empaquetadas por p95_cache_raster.py (base estática, sin servicios en vivo)
            pm = TILES / f"{c['id']}.pmtiles"
            if not pm.exists():
                print(f"[!] {c['id']}: falta tiles/{pm.name} (correr p95_cache_raster.py); se omite")
                continue
            item["pmtiles"] = f"/tiles/{pm.name}"
            if (DATA / "leyendas" / f"{c['id']}.json").exists():
                item["leyenda"] = f"/data/leyendas/{c['id']}.json"
        elif c["modo"] == "vector":
            src = WAREHOUSE / "capas" / f"{c['id']}.parquet"
            if c.get("local"):  # capa generada en el pipeline (p.ej. focos FIRMS)
                pts = gpd.read_parquet(WAREHOUSE / f"{c['local']}.parquet")
                pts = pts[pts.anio >= c.get("filtro_anio", 0)][["acq_date", "frp", "geometry"]]
                src = WAREHOUSE / "capas" / f"{c['id']}.parquet"
                pts.to_parquet(src)
            if not src.exists():
                print(f"[!] {c['id']} sin descargar; se omite")
                continue
            dst = TILES / f"{c['id']}.pmtiles"
            dst.unlink(missing_ok=True)
            subprocess.run(["ogr2ogr", "-f", "PMTiles", str(dst), str(src), "-nln", c["id"],
                            "-dsco", f"MINZOOM={c.get('minzoom', 4)}", "-dsco", f"MAXZOOM={c.get('maxzoom', 12)}",
                            "-t_srs", "EPSG:3857"], check=True, capture_output=True)
            item["pmtiles"] = f"/tiles/{c['id']}.pmtiles"
            item["capa_fuente"] = c["id"]
            print(f"[OK] tiles/{dst.name} ({dst.stat().st_size / 1e6:.1f} MB)")
        catalogo.append(item)
    (DATA / "capas.json").write_text(
        json.dumps({"grupos": GRUPOS, "capas": catalogo}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[OK] capas.json ({len(catalogo)} capas)")


def exportar_manifiesto():
    """Inventario versionado de la base de datos estática (todo lo que sirve el sitio)."""
    import hashlib
    from datetime import date

    archivos = []
    for f in sorted([*DATA.rglob("*"), *TILES.rglob("*"), *(PUB / "fonts").rglob("*")]):
        if f.is_file() and f.name != "manifest.json" and "series" not in f.parts:
            archivos.append({"ruta": "/" + f.relative_to(PUB).as_posix(), "bytes": f.stat().st_size,
                             "sha256": hashlib.sha256(f.read_bytes()).hexdigest()[:16]})
    n_series = len(list((DATA / "series").glob("*.json")))
    man = {
        "version": date.today().isoformat(),
        "descripcion": "Base de datos estática de la plataforma. Se regenera con `make` y "
                       "solo cambia cuando avanza el proyecto; el sitio no consulta servicios externos.",
        "total_bytes": sum(a["bytes"] for a in archivos),
        "series_municipales": n_series,
        "archivos": archivos,
    }
    (DATA / "manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"[OK] manifest.json: {len(archivos)} archivos + {n_series} series, {man['total_bytes'] / 1e6:.0f} MB")


def verificar_estatico():
    """Falla si algún JSON publicado CARGA datos externos (teselas, leyendas, glyphs).
    Los enlaces `url` de fuentes citadas (NOAA, GLIDE, IFRC…) son referencias para el
    usuario, no dependencias de funcionamiento, y se permiten."""
    import re
    malos = []
    for f in DATA.glob("*.json"):
        if f.name == "manifest.json":
            continue
        for m in re.findall(r'"(?:tiles|tiles_cache|pmtiles|leyenda|glyphs)"\s*:\s*"(https?://[^"]+)"', f.read_text(encoding="utf-8")):
            malos.append(f"{f.name}: {m[:80]}")
    if malos:
        raise SystemExit("Dependencias externas en datos publicados:\n" + "\n".join(malos))
    print("[OK] sin dependencias externas en los datos publicados")


def exportar_articulo():
    """Publica el artículo científico (docs/ARTICULO.md) para la página #/articulo."""
    src = ROOT / "docs" / "ARTICULO.md"
    if src.exists():
        shutil.copyfile(src, DATA / "articulo.md")
        print("[OK] articulo.md")


def main():
    exportar_articulo()
    g = construir_tabla()
    exportar_geojson(g)
    exportar_resumenes(g)
    exportar_capas()
    verificar_estatico()
    exportar_manifiesto()


if __name__ == "__main__":
    main()
