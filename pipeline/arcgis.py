"""Cliente mínimo para ArcGIS REST (FeatureServer / MapServer): paginación y reintentos."""
from __future__ import annotations

import json
import time
from concurrent.futures import ThreadPoolExecutor

import geopandas as gpd
import pandas as pd
import requests

S = requests.Session()
S.headers["User-Agent"] = "riesgos-climaticos-colombia/1.0 (pipeline de datos abiertos)"


def _get(url, params, intentos=5):
    for i in range(intentos):
        try:
            r = S.get(url, params=params, timeout=180)
            r.raise_for_status()
            d = r.json()
            if "error" in d:
                raise RuntimeError(d["error"])
            return d
        except Exception as e:  # noqa: BLE001
            if i == intentos - 1:
                raise
            time.sleep(2 ** i)
            print(f"    reintento {i + 1} ({e})")


def info(url):
    return _get(url, {"f": "json"})


def contar(url) -> int:
    return _get(f"{url}/query", {"where": "1=1", "returnCountOnly": "true", "f": "json"})["count"]


def descargar(url, simplificar: float | None = None, geometria=True, hilos=4) -> pd.DataFrame:
    """Descarga todas las entidades de una capa. Devuelve GeoDataFrame (EPSG:4326) o DataFrame."""
    meta = info(url)
    paso = min(int(meta.get("maxRecordCount") or 1000), 2000)
    n = contar(url)
    offsets = range(0, n, paso)
    base = {"where": "1=1", "outFields": "*", "f": "geojson" if geometria else "json",
            "returnGeometry": str(geometria).lower(), "outSR": 4326,
            "resultRecordCount": paso, "orderByFields": meta.get("objectIdField") or "objectid"}
    if simplificar:
        base["maxAllowableOffset"] = simplificar
        base["geometryPrecision"] = 6

    def pagina(off):
        return _get(f"{url}/query", {**base, "resultOffset": off})

    with ThreadPoolExecutor(hilos) as ex:
        paginas = list(ex.map(pagina, offsets))

    if geometria:
        feats = [f for p in paginas for f in p.get("features", [])]
        g = gpd.GeoDataFrame.from_features({"type": "FeatureCollection", "features": feats}, crs=4326)
        vacias = g.geometry.isna() | g.geometry.is_empty
        if vacias.any():
            # Algunos servidores (p.ej. IDEAM) devuelven geometría vacía en f=geojson para
            # polígonos grandes; se reintentan en Esri JSON y se convierten.
            oid = meta.get("objectIdField") or "objectid"
            ids = g.loc[vacias, oid].tolist()
            print(f"    {len(ids)} geometrías vacías en GeoJSON → reintento en Esri JSON")
            geoms = {}
            for i in range(0, len(ids), 20):
                # sin generalización del servidor (colapsa anillos); se simplifica localmente
                q = {k: v for k, v in base.items() if k not in ("maxAllowableOffset", "geometryPrecision")}
                d = _get(f"{url}/query", {**q, "f": "json", "resultOffset": 0,
                                          "where": f"{oid} IN ({','.join(map(str, ids[i:i + 20]))})"})
                for f in d.get("features", []):
                    geo = esri_a_shapely(f.get("geometry"))
                    if geo is not None and simplificar:
                        geo = geo.simplify(simplificar, preserve_topology=True)
                    geoms[f["attributes"][oid]] = geo
            g.loc[vacias, "geometry"] = g.loc[vacias, oid].map(geoms)
        print(f"    {len(g)}/{n} entidades")
        return g
    rows = [f["attributes"] for p in paginas for f in p.get("features", [])]
    print(f"    {len(rows)}/{n} filas")
    return pd.DataFrame(rows)


def esri_a_shapely(geom):
    """Polígono Esri JSON (rings) → shapely. Anillos horarios = exteriores; antihorarios = huecos."""
    from shapely.geometry import LinearRing, MultiPolygon, Polygon
    if not geom or not geom.get("rings"):
        return None
    exteriores, huecos = [], []
    for r in geom["rings"]:
        if len(r) < 4:
            continue
        (huecos if LinearRing(r).is_ccw else exteriores).append(r)
    polys = [Polygon(e) for e in exteriores]
    for h in huecos:
        hp = Polygon(h)
        for i, p in enumerate(polys):
            if p.contains(hp.representative_point()):
                polys[i] = Polygon(p.exterior.coords, [*[x.coords for x in p.interiors], h])
                break
    return MultiPolygon(polys) if len(polys) > 1 else (polys[0] if polys else None)


def url_teselas_export(url_mapserver: str, capa: int | None) -> str:
    """Plantilla de teselas ráster para MapLibre a partir de MapServer/export."""
    layers = f"&layers=show:{capa}" if capa is not None else ""
    return (f"{url_mapserver}/export?bbox={{bbox-epsg-3857}}&bboxSR=3857&imageSR=3857"
            f"&size=512,512&format=png32&transparent=true&dpi=96{layers}&f=image")


if __name__ == "__main__":
    import sys
    print(json.dumps(info(sys.argv[1]), indent=1)[:2000])
