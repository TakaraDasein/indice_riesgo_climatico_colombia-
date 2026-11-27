"""55 · Acceso a servicios y evacuabilidad — HeiGIT Risk Assessment Indicators (HDX).

Fuente: HeiGIT (Heidelberg Institute for Geoinformation Technology), "Colombia - Risk
Assessment Indicators", 2026, por municipio (ADM2, PCODE = CO + DIVIPOLA), basado en
OpenStreetMap + WorldPop. https://data.humdata.org/dataset/colombia---risk-assessment-indicators

Indicadores:
  pct_pob_hospital_1h     % población a ≤ 1 h de un hospital
  pct_pob_salud_30min     % población a ≤ 30 min de atención primaria
  hospitales, centros_salud_primaria
  rai_pct                 Rural Access Index (% población rural a ≤ 2 km de vía transitable)
  evac_min_rp100          tiempo medio de evacuación (min) ante inundación de retorno 100 años
Salida: data/warehouse/heigit.parquet
"""
import pandas as pd
import requests

from common import RAW, WAREHOUSE, to_divipola

BASE = "https://hot.storage.heigit.org/heigit-hdx-public/risk_assessment_inputs/col/COL_ADM2_{}.csv"
DIR = RAW / "hdx"


def leer(nombre):
    f = DIR / f"COL_ADM2_{nombre}.csv"
    if not f.exists():
        DIR.mkdir(parents=True, exist_ok=True)
        f.write_bytes(requests.get(BASE.format(nombre), timeout=120).content)
    d = pd.read_csv(f)
    d["divipola"] = d.ADM2_PCODE.map(to_divipola)
    return d


def main():
    vul, acc, fac, cop = leer("vulnerability"), leer("access"), leer("facilities"), leer("coping")
    d = vul[["divipola", "total_pop"]].merge(acc, on="divipola").merge(
        fac[["divipola", "hospitals_count", "primary_healthcare_count"]], on="divipola").merge(
        cop[["divipola", "RAI_total_pop", "RP100_evac_time_minutes_mean"]], on="divipola", how="left")
    tot = d.total_pop.where(d.total_pop > 0)
    out = pd.DataFrame({
        "divipola": d.divipola,
        "pct_pob_hospital_1h": (d.access_pop_hospitals_1h / tot * 100).clip(0, 100).round(1),
        "pct_pob_salud_30min": (d.access_pop_primary_healthcare_30min / tot * 100).clip(0, 100).round(1),
        "hospitales": d.hospitals_count, "centros_salud_primaria": d.primary_healthcare_count,
        "rai_pct": d.RAI_total_pop.round(1),
        "evac_min_rp100": d.RP100_evac_time_minutes_mean.round(1),
    })
    out.to_parquet(WAREHOUSE / "heigit.parquet", index=False)
    print(f"[OK] heigit.parquet: {len(out)} municipios")
    print(out.describe().T[["mean", "min", "max"]].round(1).to_string())


if __name__ == "__main__":
    main()
