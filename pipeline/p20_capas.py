"""20 · Descarga de capas geográficas (catalogo_capas.py).

Salidas:
  data/warehouse/capas/<id>.parquet            capas vectoriales (EPSG:4326)
  data/warehouse/tablas_municipales.parquet    TCNCC 2017 + SGC por municipio
Uso: python p20_capas.py [id ...]   (sin argumentos: todas; las existentes se omiten)
"""
import sys

import pandas as pd
from shapely.validation import make_valid

import arcgis
from catalogo_capas import CAPAS, TABLAS_MUNICIPALES
from common import WAREHOUSE, to_divipola

DIR = WAREHOUSE / "capas"
DIR.mkdir(exist_ok=True)


def capas_vectoriales(ids):
    for c in CAPAS:
        if c["modo"] != "vector" or not c.get("url") or (ids and c["id"] not in ids):
            continue
        out = DIR / f"{c['id']}.parquet"
        if out.exists() and not ids:
            print(f"[=] {c['id']} ya existe")
            continue
        print(f"[↓] {c['id']}: {c['nombre']}")
        g = arcgis.descargar(c["url"], simplificar=c.get("simplificar"))
        g = g[g.geometry.notna()]
        g = g[~g.geometry.is_empty]
        g["geometry"] = g.geometry.map(make_valid)
        g = g[g.geom_type.isin(["Polygon", "MultiPolygon", "GeometryCollection"])]
        g = g.explode(index_parts=False)
        g = g[g.geom_type.isin(["Polygon", "MultiPolygon"])]
        campos = c.get("campos")
        if campos:
            presentes = {k: v for k, v in campos.items() if k in g.columns}
            g = g[[*presentes, "geometry"]].rename(columns=presentes)
        else:  # conservar solo columnas cortas/útiles
            keep = [k for k in g.columns if k != "geometry" and not k.lower().startswith(("shape", "objectid", "ruleid", "fid"))][:8]
            g = g[[*keep, "geometry"]]
        g.to_parquet(out)
        print(f"[OK] {out.name}: {len(g)} polígonos")


def tablas_municipales():
    base = None
    for t in TABLAS_MUNICIPALES:
        print(f"[↓] tabla {t['id']}")
        d = arcgis.descargar(t["url"], geometria=False)
        llave = t.get("llave", "cod_mpio")
        campos = t["campos"]
        if campos is None:  # descubrir: primer val_* numérico y su categoría
            val = next(c for c in d.columns if c.startswith("val_"))
            cat = next((c for c in d.columns if c not in (val, llave) and c.endswith("_cc")), None)
            campos = {val: f"{t['id']}", **({cat: f"{t['id']}_cat"} if cat else {})}
        d["divipola"] = d[llave].map(to_divipola)
        d = d[["divipola", *campos]].rename(columns=campos).drop_duplicates("divipola")
        base = d if base is None else base.merge(d, on="divipola", how="outer")
    base.to_parquet(WAREHOUSE / "tablas_municipales.parquet", index=False)
    print(f"[OK] tablas_municipales.parquet: {len(base)} municipios × {base.shape[1] - 1} variables")


if __name__ == "__main__":
    ids = set(sys.argv[1:])
    capas_vectoriales(ids)
    if not ids or "tablas" in ids:
        tablas_municipales()
