"""50 · Exposición poblacional (WorldPop 2020, 1 km, ajustada a ONU).

Población que vive dentro de las áreas históricamente inundadas (IDEAM, La Niña
2010–11 ∪ 2020–22) y dentro de páramos, por municipio.

Fuente: WorldPop (2018) Global High Resolution Population, 1 km aggregated, COL 2020.
Salida: data/warehouse/exposicion.parquet
"""
import geopandas as gpd
import numpy as np
import pandas as pd
import rasterio
import requests
from rasterio import features

from common import RAW, WAREHOUSE

URL = "https://data.worldpop.org/GIS/Population/Global_2000_2020_1km/2020/COL/col_ppp_2020_1km_Aggregated.tif"
TIF = RAW / "worldpop" / "col_ppp_2020_1km_Aggregated.tif"


def main():
    if not TIF.exists():
        TIF.parent.mkdir(parents=True, exist_ok=True)
        TIF.write_bytes(requests.get(URL, timeout=300).content)
    with rasterio.open(TIF) as src:
        pop = src.read(1).astype("float64")
        pop[pop < 0] = 0
        tr, shape = src.transform, src.shape

    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")[["divipola", "geometry"]]
    ids = np.arange(1, len(mun) + 1)
    grid = features.rasterize(zip(mun.geometry, ids), out_shape=shape, transform=tr, fill=0)

    def mascara(capas):
        geoms = pd.concat([gpd.read_parquet(WAREHOUSE / "capas" / f"{c}.parquet").geometry for c in capas])
        return features.rasterize(((g, 1) for g in geoms), out_shape=shape, transform=tr, fill=0, all_touched=False) == 1

    inund = mascara(["inund_nina_2010", "inund_nina_2020"])
    paramo = mascara(["paramos"])

    tot = np.bincount(grid.ravel(), weights=pop.ravel(), minlength=len(ids) + 1)
    en_inund = np.bincount(grid.ravel(), weights=(pop * inund).ravel(), minlength=len(ids) + 1)
    en_paramo = np.bincount(grid.ravel(), weights=(pop * paramo).ravel(), minlength=len(ids) + 1)
    out = pd.DataFrame({
        "divipola": mun.divipola.values,
        "wp_pob_2020": tot[1:].round(0),
        "pob_en_zona_inundada": en_inund[1:].round(0),
        "pob_en_paramo": en_paramo[1:].round(0),
    })
    out["pct_pob_inundada"] = (out.pob_en_zona_inundada / out.wp_pob_2020.replace(0, np.nan) * 100).round(2).fillna(0)
    out.to_parquet(WAREHOUSE / "exposicion.parquet", index=False)
    print(f"[OK] exposicion.parquet · población WorldPop {out.wp_pob_2020.sum() / 1e6:.1f} M; "
          f"en zonas inundadas {out.pob_en_zona_inundada.sum() / 1e6:.2f} M; en páramo {out.pob_en_paramo.sum() / 1e3:.0f} mil")


if __name__ == "__main__":
    main()
