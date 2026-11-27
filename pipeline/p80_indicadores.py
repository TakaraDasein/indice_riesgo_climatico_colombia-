"""80 · Tabla maestra de indicadores municipales (Fase 1: base sin índice final).

Calcula por municipio y categoría climática:
  - n_<cat>          número de eventos 2019–último año
  - tasa_<cat>       eventos por 10.000 habitantes por año (población media del periodo)
  - dens_<cat>       eventos por 1.000 km² por año
  - afectados, fallecidos, viviendas_destruidas (solo eventos climáticos)
  - anios_con_evento (recurrencia: cuántos años distintos tuvo ≥1 evento climático)
Une población y vulnerabilidad (IPM). Cada indicador queda con su metadato en
data/warehouse/diccionario.csv.

Salida: data/warehouse/indicadores.parquet
"""
import geopandas as gpd
import pandas as pd

from common import CATEGORIAS_CLIMATICAS, WAREHOUSE


def main():
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet").drop(columns="geometry")
    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    pob = pd.read_parquet(WAREHOUSE / "poblacion.parquet")
    vul = pd.read_parquet(WAREHOUSE / "vulnerabilidad.parquet")

    a0, a1 = int(ev.anio.min()), int(ev.anio.max())
    # años fraccionarios: el último año puede estar incompleto (p.ej. 2026 hasta el 5 de octubre)
    n_anios = (ev.fecha.max() - pd.Timestamp(f"{a0}-01-01")).days / 365.25
    clim = ev[ev.categoria.isin(CATEGORIAS_CLIMATICAS)]

    conteos = (clim.groupby(["divipola", "categoria"]).size()
                   .unstack(fill_value=0).reindex(columns=CATEGORIAS_CLIMATICAS, fill_value=0)
                   .add_prefix("n_"))
    impacto = clim.groupby("divipola").agg(
        n_climaticos=("evento", "size"),
        afectados=("personas", "sum"),
        fallecidos=("fallecidos", "sum"),
        viviendas_destruidas=("viviendas_destruidas", "sum"),
        hectareas_afectadas=("hectareas", "sum"),
        anios_con_evento=("anio", "nunique"),
    )
    pob_media = (pob[pob.anio.between(a0, a1)].groupby("divipola")
                    .agg(pob_media=("pob_total", "mean"), pob_rural_media=("pob_rural", "mean")))
    pob_actual = pob[pob.anio == 2025].set_index("divipola")[["pob_total", "pob_rural"]]
    pob_actual.columns = ["pob_2025", "pob_rural_2025"]

    df = (mun.set_index("divipola")
            .join([conteos, impacto, pob_media, pob_actual])
            .join(vul.set_index("divipola")))
    cnt_cols = [*conteos.columns, "n_climaticos", "afectados", "fallecidos",
                "viviendas_destruidas", "hectareas_afectadas", "anios_con_evento"]
    df[cnt_cols] = df[cnt_cols].fillna(0)

    df["pct_rural"] = (df.pob_rural_2025 / df.pob_2025 * 100).round(1)
    df["densidad_hab_km2"] = (df.pob_2025 / df.area_km2).round(1)
    for c in ["climaticos", *CATEGORIAS_CLIMATICAS]:
        df[f"tasa_{c}"] = (df[f"n_{c}"] / n_anios / df.pob_media * 1e4).round(3)
        df[f"dens_{c}"] = (df[f"n_{c}"] / n_anios / df.area_km2 * 1e3).round(3)
    df["afectados_por_1000hab_anio"] = (df.afectados / n_anios / df.pob_media * 1e3).round(2)
    df["periodo_eventos"] = f"{a0}-01-01 a {ev.fecha.max():%Y-%m-%d}"

    df.reset_index().to_parquet(WAREHOUSE / "indicadores.parquet", index=False)
    print(f"[OK] indicadores.parquet: {len(df)} municipios × {df.shape[1]} columnas, periodo {a0}–{a1}")


if __name__ == "__main__":
    main()
