"""88 · Escenarios de cambio climático: índice A·E·V·C proyectado a 2011–2040 y 2071–2100.

Fuente: IDEAM, servicio `Escenario_Cambio_Climatico` (escenarios multimodelo de la Comunicación
Nacional de Cambio Climático, referencia 1971–2000):
  · capa 16 / 17  cambio % de la precipitación, 2011–2040 / 2071–2100 (clases 0–70, 70–90, 90–110, 110–130, >130)
  · capa 26 / 27  diferencia de temperatura media (°C), 2011–2040 / 2071–2100 (clases de 1 °C)

MÉTODO
  1. Cada polígono toma el punto medio de su clase (> 130 → 140; 0–70 → 60).
  2. Promedio ponderado por área de la intersección con cada municipio (EPSG:9377).
  3. Se recalcula el índice (misma fórmula y pesos de p85) SUSTITUYENDO las señales climáticas
     observadas de la Amenaza por las proyectadas; todo lo demás (E, V, C) queda constante:
       tmax_tendencia_decada  → ΔT proyectado
       pdsi_pct_meses_sequia  → déficit de lluvia proyectado = max(0, 100 − P%)
       ppt_max_mensual        → exceso de lluvia proyectado  = max(0, P% − 100)
  Es un análisis de sensibilidad a la AMENAZA climática futura, no una proyección de
  población, pobreza ni capacidad.

Salidas: data/warehouse/escenarios.parquet · docs/reportes/escenarios.md
"""
import geopandas as gpd
import numpy as np
import pandas as pd

import arcgis
from common import REPORTS, WAREHOUSE
from p85_indice import CUADRANTES, calcular, cargar, clasificar

B = "https://visualizador.ideam.gov.co/gisserver/rest/services/Escenario_Cambio_Climatico/FeatureServer"
CAPAS = {"ppt_2040": 16, "ppt_2100": 17, "dt_2040": 26, "dt_2100": 27}
MEDIO_PPT = {"0 - 70": 60, "70 - 90": 80, "90 - 110": 100, "110 - 130": 120, "> 130": 140}


def medio(rango: str, var: str) -> float:
    if var.startswith("ppt"):
        return MEDIO_PPT[rango.strip()]
    a, b = [float(x) for x in rango.replace(">", "").split("-")]
    return (a + b) / 2


def zonal(mun) -> pd.DataFrame:
    out = mun[["divipola"]].copy()
    for var, capa in CAPAS.items():
        cache = WAREHOUSE / "capas" / f"escenario_{var}.parquet"
        if cache.exists():
            g = gpd.read_parquet(cache)
        else:
            g = arcgis.descargar(f"{B}/{capa}", simplificar=0.002)
            g = g[g.geometry.notna() & ~g.geometry.is_empty][["rango", "geometry"]]
            g.to_parquet(cache)
        g["v"] = g.rango.map(lambda r: medio(r, var))
        g = g.to_crs(9377)
        g["geometry"] = g.buffer(0)
        x = gpd.overlay(mun, g[["v", "geometry"]], how="intersection", keep_geom_type=True)
        x["a"] = x.area
        w = x.groupby("divipola").apply(lambda t: np.average(t.v, weights=t.a), include_groups=False)
        out[var] = out.divipola.map(w).round(2)
        print(f"[OK] {var}: {out[var].notna().sum()} municipios, media {out[var].mean():.2f}")
    return out


def main():
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")[["divipola", "geometry"]].to_crs(9377)
    esc = zonal(mun)
    base = cargar()
    actual = clasificar(calcular(base))
    res = esc.merge(actual[["divipola", "idx_aevc", "cuadrante", "ranking_nacional"]], on="divipola")
    filas = []
    for p in ("2040", "2100"):
        d = base.merge(esc, on="divipola", how="left")
        d["tmax_tendencia_decada"] = d[f"dt_{p}"]
        d["pdsi_pct_meses_sequia"] = (100 - d[f"ppt_{p}"]).clip(lower=0)
        d["ppt_max_mensual"] = (d[f"ppt_{p}"] - 100).clip(lower=0)
        o = clasificar(calcular(d))[["divipola", "idx_aevc", "cuadrante", "ranking_nacional", "A"]]
        o.columns = ["divipola"] + [f"{c}_{p}" for c in o.columns[1:]]
        res = res.merge(o, on="divipola")
        entran = ((res[f"cuadrante_{p}"] == 1) & (res.cuadrante != 1)).sum()
        salen = ((res[f"cuadrante_{p}"] != 1) & (res.cuadrante == 1)).sum()
        filas.append((p, entran, salen, res[f"idx_aevc_{p}"].corr(res.idx_aevc, method="spearman")))
    res["delta_rank_2100"] = res.ranking_nacional - res.ranking_nacional_2100  # + = sube en prioridad
    res.drop(columns=["idx_aevc", "cuadrante", "ranking_nacional"]).to_parquet(WAREHOUSE / "escenarios.parquet", index=False)

    nom = pd.read_parquet(WAREHOUSE / "indicadores.parquet", columns=["divipola", "municipio", "departamento"])
    r = res.merge(nom, on="divipola")
    md = ["# Escenarios de cambio climático (2011–2040 y 2071–2100)\n", "_Generado por `pipeline/p88_escenarios.py`_\n",
          "Método: ver el encabezado del script. Fuente: IDEAM, escenarios multimodelo (referencia 1971–2000).\n",
          "## Señal climática proyectada (promedio municipal)\n",
          "| Periodo | ΔT media (°C) | Precipitación (% de 1971–2000) | Municipios con P < 90 % | Municipios con P > 110 % |",
          "|---|---:|---:|---:|---:|"]
    for p in ("2040", "2100"):
        md.append(f"| {'2011–2040' if p == '2040' else '2071–2100'} | {r[f'dt_{p}'].mean():.2f} | {r[f'ppt_{p}'].mean():.0f} | "
                  f"{(r[f'ppt_{p}'] < 90).sum()} | {(r[f'ppt_{p}'] > 110).sum()} |")
    md += ["\n## Cambios en la priorización\n", "| Periodo | Entran a P1 | Salen de P1 | ρ con el índice actual |", "|---|---:|---:|---:|"]
    md += [f"| {'2011–2040' if p == '2040' else '2071–2100'} | {e} | {s} | {rho:.2f} |" for p, e, s, rho in filas]
    md += ["\n## Municipios que más suben en prioridad hacia 2071–2100\n",
           "| Municipio | Depto. | Ranking actual → 2100 | ΔT 2100 | P% 2100 | Cuadrante actual → 2100 |", "|---|---|---|---:|---:|---|"]
    for x in r.nlargest(15, "delta_rank_2100").itertuples():
        md.append(f"| {x.municipio} | {x.departamento} | #{x.ranking_nacional} → #{x.ranking_nacional_2100} | "
                  f"+{x.dt_2100:.1f} | {x.ppt_2100:.0f} | P{x.cuadrante} → P{x.cuadrante_2100} |")
    md += ["\n**Limitaciones:** clases gruesas (precipitación en 5 rangos, temperatura en rangos de 1 °C) con muchos "
           "empates; escenarios de una generación anterior a CMIP6; solo cambia la amenaza climática (E, V y C se "
           "mantienen en sus valores actuales)."]
    (REPORTS / "escenarios.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md[4:]))


if __name__ == "__main__":
    main()
