"""35 · Focos de calor (NASA FIRMS, VIIRS S-NPP 375 m, 2012 – último año publicado).

Fuente: archivos anuales por país de FIRMS (sin API key):
  https://firms.modaps.eosdis.nasa.gov/data/country/viirs-snpp/<año>/viirs-snpp_<año>_Colombia.csv
Filtros: confianza nominal o alta (descarta "l"), type == 0 (incendio de vegetación
presunto; excluye fuentes estáticas industriales y costa afuera).

Salidas:
  data/warehouse/focos_calor.parquet   puntos (lat, lon, fecha, frp, divipola, en_runap, en_paramo)
  data/warehouse/incendios.parquet     indicadores por municipio
  frontend/public/tiles/focos_calor.pmtiles (vía p90, capa vectorial de puntos 2020–2024)
"""
import io

import geopandas as gpd
import pandas as pd
import requests

from common import RAW, WAREHOUSE

URL = "https://firms.modaps.eosdis.nasa.gov/data/country/viirs-snpp/{a}/viirs-snpp_{a}_Colombia.csv"
ANIOS = range(2012, pd.Timestamp.today().year + 1)  # se omiten los años aún no publicados
DIR = RAW / "firms"


def main():
    DIR.mkdir(parents=True, exist_ok=True)
    partes = []
    for a in ANIOS:
        f = DIR / f"viirs_{a}.csv"
        if not f.exists():
            r = requests.get(URL.format(a=a), timeout=300)
            if r.status_code == 404:
                print(f"  {a}: aún no publicado por FIRMS")
                continue
            r.raise_for_status()
            f.write_bytes(r.content)
        d = pd.read_csv(f)
        partes.append(d)
        print(f"  {a}: {len(d):,} detecciones")
    d = pd.concat(partes, ignore_index=True)
    n0 = len(d)
    d["confidence"] = d["confidence"].astype(str).str.lower()
    d = d[d.confidence.isin(["n", "h", "nominal", "high"])]
    if "type" in d:
        d = d[d["type"] == 0]
    print(f"  filtrado: {n0:,} → {len(d):,} (confianza n/h, type=0)")

    g = gpd.GeoDataFrame(d[["latitude", "longitude", "acq_date", "frp", "daynight"]],
                         geometry=gpd.points_from_xy(d.longitude, d.latitude), crs=4326)
    g["anio"] = pd.to_datetime(g.acq_date).dt.year
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")[["divipola", "area_km2", "geometry"]]
    g = gpd.sjoin(g, mun[["divipola", "geometry"]], how="inner", predicate="within").drop(columns="index_right")
    for capa in ("runap", "paramos"):
        c = gpd.read_parquet(WAREHOUSE / "capas" / f"{capa}.parquet")[["geometry"]]
        dentro = gpd.sjoin(g[["geometry"]], c, how="inner", predicate="within").index.unique()
        g[f"en_{capa}"] = g.index.isin(dentro)
    g.to_parquet(WAREHOUSE / "focos_calor.parquet")

    n_anios = g.anio.nunique()
    ind = g.groupby("divipola").agg(
        focos_total=("frp", "size"),
        focos_frp_medio=("frp", "mean"),
        focos_en_runap=("en_runap", "sum"),
        focos_en_paramo=("en_paramos", "sum"),
        focos_2024=("anio", lambda s: (s == 2024).sum()),
    ).reset_index()
    ind = mun.drop(columns="geometry").merge(ind, on="divipola", how="left").fillna(0)
    ind["focos_dens_1000km2_anio"] = (ind.focos_total / n_anios / ind.area_km2 * 1000).round(2)
    ind = ind.drop(columns="area_km2")
    ind.to_parquet(WAREHOUSE / "incendios.parquet", index=False)
    print(f"[OK] incendios.parquet · {len(g):,} focos; en RUNAP {g.en_runap.sum():,}, en páramo {g.en_paramos.sum():,}")
    print(g.groupby("anio").size().to_string())


if __name__ == "__main__":
    main()
