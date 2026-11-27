"""70 · Cruces espaciales: % del área municipal cubierta por cada capa vectorial.

Para cada capa en data/warehouse/capas/*.parquet calcula, por municipio,
pct_<capa> = área(municipio ∩ unión(capa)) / área(municipio) × 100
en proyección equiárea EPSG:9377 (MAGNA-SIRGAS Origen Nacional).
Las superposiciones internas de una capa (p.ej. áreas protegidas solapadas)
se disuelven para no contar dos veces.

Salida: data/warehouse/cruces.parquet
"""
import geopandas as gpd
import pandas as pd

from catalogo_capas import CAPAS
from common import WAREHOUSE

# Capas que no tiene sentido cruzar como % de área
EXCLUIR = {"subzonas", "focos_calor"}


def main():
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")[["divipola", "geometry"]].to_crs(9377)
    mun["area_m2"] = mun.area
    out = mun[["divipola"]].copy()
    for c in CAPAS:
        f = WAREHOUSE / "capas" / f"{c['id']}.parquet"
        if c["modo"] != "vector" or c["id"] in EXCLUIR or not f.exists():
            continue
        capa = gpd.read_parquet(f)[["geometry"]].to_crs(9377)
        capa["geometry"] = capa.buffer(0)
        inter = gpd.overlay(mun[["divipola", "geometry"]], capa, how="intersection", keep_geom_type=True)
        area = inter.dissolve("divipola").area.rename("a")
        pct = (area / mun.set_index("divipola")["area_m2"] * 100).clip(0, 100).round(2)
        out[f"pct_{c['id']}"] = out.divipola.map(pct).fillna(0)
        n = (out[f"pct_{c['id']}"] > 0).sum()
        print(f"[OK] pct_{c['id']}: {n} municipios con presencia")
    out.to_parquet(WAREHOUSE / "cruces.parquet", index=False)
    print(f"[OK] cruces.parquet: {out.shape[1] - 1} variables")


if __name__ == "__main__":
    main()
