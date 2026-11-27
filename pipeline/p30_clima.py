"""30 · Clima observado por municipio (TerraClimate, ~4 km, mensual 1991–2024).

Fuente: Abatzoglou et al. (2018) TerraClimate, Univ. of Idaho. Se lee SOLO el recorte de
Colombia de cada archivo anual con lectura por rangos HTTP (netCDF `#mode=bytes`), sin
descargar los archivos globales (~110 MB c/u).

Variables: tmax (°C), ppt (mm), def (déficit hídrico climático, mm), pdsi (Palmer).

Salidas:
  data/raw/clima/<var>.nc                      cubo Colombia (tiempo, lat, lon)
  data/warehouse/clima_mensual.parquet         serie mensual por municipio (largo)
  data/warehouse/clima.parquet                 indicadores por municipio
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import partial

import geopandas as gpd
import netCDF4
import numpy as np
import pandas as pd
import xarray as xr
from rasterio import features
from rasterio.transform import from_origin

from common import RAW, WAREHOUSE

URL = "http://thredds.northwestknowledge.net:8080/thredds/fileServer/TERRACLIMATE_ALL/data/TerraClimate_{var}_{anio}.nc#mode=bytes"
VARS = ["tmax", "ppt", "def", "pdsi"]
NOMBRE_ARCHIVO = {"pdsi": "PDSI"}  # en el servidor el PDSI va en mayúsculas
ANIOS = range(1991, 2025)
BBOX = dict(n=13.6, s=-4.3, w=-79.1, e=-66.8)
DIR = RAW / "clima"


def bajar_anio(var, anio):
    for intento in range(4):
        try:
            d = netCDF4.Dataset(URL.format(var=NOMBRE_ARCHIVO.get(var, var), anio=anio))
            nombre = var if var in d.variables else next(k for k in d.variables if k.lower() == var)
            lat, lon = d["lat"][:], d["lon"][:]
            iy = np.where((lat <= BBOX["n"]) & (lat >= BBOX["s"]))[0]
            ix = np.where((lon >= BBOX["w"]) & (lon <= BBOX["e"]))[0]
            a = d[nombre][:, iy[0]:iy[-1] + 1, ix[0]:ix[-1] + 1].astype("float32").filled(np.nan)
            out = (np.asarray(lat[iy[0]:iy[-1] + 1]), np.asarray(lon[ix[0]:ix[-1] + 1]), a)
            d.close()
            return out
        except Exception as e:  # noqa: BLE001
            if intento == 3:
                raise
            print(f"    reintento {var} {anio}: {e}")


def descargar(var):
    dst = DIR / f"{var}.nc"
    if dst.exists():
        return
    print(f"[↓] {var} {ANIOS.start}–{ANIOS.stop - 1}")
    # netCDF4 no es seguro entre hilos: se usan procesos
    with ProcessPoolExecutor(4) as ex:
        partes = list(ex.map(partial(bajar_anio, var), ANIOS))
    lat, lon = partes[0][0], partes[0][1]
    cubo = np.concatenate([p[2] for p in partes])
    tiempo = pd.date_range(f"{ANIOS.start}-01-01", periods=cubo.shape[0], freq="MS")
    xr.Dataset({var: (("time", "lat", "lon"), cubo)}, coords={"time": tiempo, "lat": lat, "lon": lon}) \
        .to_netcdf(dst, encoding={var: {"zlib": True, "complevel": 4}})
    print(f"[OK] {dst.name} {cubo.shape}")


def serie_municipal():
    """Media mensual por municipio (rasterizado sobre la grilla de 1/24°)."""
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")[["divipola", "geometry"]]
    ref = xr.open_dataset(DIR / "tmax.nc")
    lat, lon = ref.lat.values, ref.lon.values
    res = abs(lon[1] - lon[0])
    tr = from_origin(lon[0] - res / 2, lat[0] + res / 2, res, res)
    ids = np.arange(1, len(mun) + 1)
    grid = features.rasterize(zip(mun.geometry, ids), out_shape=(len(lat), len(lon)), transform=tr, fill=0)
    # Municipios más pequeños que una celda: se asigna la celda de su centroide
    faltan = set(ids) - set(np.unique(grid))
    centro = {i: mun.geometry.iloc[i - 1].representative_point() for i in faltan}
    print(f"    {len(faltan)} municipios < 1 celda → celda del centroide")

    filas = []
    for var in VARS:
        cubo = xr.open_dataset(DIR / f"{var}.nc")[var].values  # (t, y, x)
        t = pd.date_range(f"{ANIOS.start}-01-01", periods=cubo.shape[0], freq="MS")
        flat = cubo.reshape(cubo.shape[0], -1)
        g = grid.ravel()
        for i in ids:
            if i in faltan:
                p = centro[i]
                y, x = int(np.argmin(abs(lat - p.y))), int(np.argmin(abs(lon - p.x)))
                serie = cubo[:, y, x]
            else:
                serie = np.nanmean(flat[:, g == i], axis=1)
            filas.append(pd.DataFrame({"divipola": mun.divipola.iloc[i - 1], "var": var, "fecha": t, "valor": serie}))
    df = pd.concat(filas, ignore_index=True)
    df.to_parquet(WAREHOUSE / "clima_mensual.parquet", index=False)
    return df


def indicadores(df):
    w = df.pivot_table(index=["divipola", "fecha"], columns="var", values="valor").reset_index()
    w["anio"] = w.fecha.dt.year
    anual = w.groupby(["divipola", "anio"]).agg(tmax=("tmax", "mean"), ppt=("ppt", "sum"),
                                                ppt_max_mes=("ppt", "max"), deficit=("def", "sum"))
    out = []
    for cod, a in anual.groupby(level=0):
        a = a.droplevel(0)
        base = a.loc[1991:2020]
        x = a.index.values
        pend_t = np.polyfit(x, a.tmax.values, 1)[0] * 10
        pend_p = np.polyfit(x, a.ppt.values, 1)[0] * 10 / base.ppt.mean() * 100
        pdsi = w.loc[(w.divipola == cod) & (w.anio >= 2000), "pdsi"]
        out.append(dict(
            divipola=cod,
            tmax_media=round(base.tmax.mean(), 2),
            tmax_tendencia_decada=round(pend_t, 3),
            tmax_anom_2015_2024=round(a.loc[2015:2024].tmax.mean() - base.tmax.mean(), 3),
            ppt_anual=round(base.ppt.mean(), 0),
            ppt_tendencia_pct_decada=round(pend_p, 2),
            ppt_max_mensual=round(base.ppt_max_mes.mean(), 1),
            deficit_hidrico=round(base.deficit.mean(), 0),
            pdsi_pct_meses_sequia=round((pdsi <= -3).mean() * 100, 1),
            pdsi_min_2023_2024=round(w.loc[(w.divipola == cod) & (w.anio >= 2023), "pdsi"].min(), 2),
        ))
    ind = pd.DataFrame(out)
    ind.to_parquet(WAREHOUSE / "clima.parquet", index=False)
    print(f"[OK] clima.parquet: {len(ind)} municipios")
    print(ind.describe().T[["mean", "min", "max"]].round(2).to_string())


if __name__ == "__main__":
    DIR.mkdir(parents=True, exist_ok=True)
    for v in VARS:
        descargar(v)
    if "--solo-descarga" not in sys.argv:
        indicadores(serie_municipal())
