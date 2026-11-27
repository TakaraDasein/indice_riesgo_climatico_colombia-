"""72 · Ecosistemas estratégicos en riesgo: presión por incendios sobre páramos y áreas protegidas.

Para cada páramo delimitado (MinAmbiente OTL) y cada área protegida RUNAP:
  focos_total        focos de calor VIIRS 2012–2024 dentro del polígono (NASA FIRMS)
  focos_2024         focos en 2024 (El Niño 2023–24)
  dens_1000km2_anio  densidad anual
  tendencia_pct      cambio % de la media anual 2019–2024 frente a 2012–2018
  municipios         municipios que intersecta (los que dependen de su regulación hídrica)
Salida: frontend/public/data/ecosistemas_riesgo.json
"""
import json

import geopandas as gpd
import pandas as pd

from common import ROOT, WAREHOUSE

OUT = ROOT / "frontend" / "public" / "data" / "ecosistemas_riesgo.json"


def evaluar(capa: str, campos: list[str], minimo_km2: float) -> list[dict]:
    g = gpd.read_parquet(WAREHOUSE / "capas" / f"{capa}.parquet")
    g = g.dissolve(by=campos, as_index=False)  # un registro por área (une polígonos del mismo nombre)
    g["area_km2"] = g.to_crs(9377).area / 1e6
    g = g[g.area_km2 >= minimo_km2].reset_index(drop=True)
    g["eid"] = g.index
    focos = gpd.read_parquet(WAREHOUSE / "focos_calor.parquet")[["anio", "geometry"]]
    a1 = int(focos.anio.max())
    n_anios, n2 = focos.anio.nunique(), a1 - 2019 + 1
    j = gpd.sjoin(focos, g[["eid", "geometry"]], predicate="within")
    c = j.groupby("eid").agg(focos_total=("anio", "size"),
                             focos_2024=("anio", lambda s: (s == 2024).sum()),
                             p1=("anio", lambda s: s.between(2012, 2018).sum() / 7),
                             p2=("anio", lambda s: s.between(2019, a1).sum() / n2))
    g = g.join(c, on="eid").fillna({"focos_total": 0, "focos_2024": 0, "p1": 0, "p2": 0})
    g["dens_1000km2_anio"] = (g.focos_total / n_anios / g.area_km2 * 1000).round(2)
    g["tendencia_pct"] = ((g.p2 - g.p1) / g.p1.where(g.p1 > 0) * 100).round(0)
    mun = gpd.read_parquet(WAREHOUSE / "municipios.parquet")[["divipola", "geometry"]]
    inter = gpd.sjoin(mun, g[["eid", "geometry"]], predicate="intersects")
    por = inter.groupby("eid").divipola.apply(lambda s: sorted(set(s)))
    g["municipios"] = g.eid.map(por).apply(lambda v: v if isinstance(v, list) else [])
    out = []
    for r in g.sort_values("focos_total", ascending=False).itertuples():
        out.append({"capa": capa, "nombre": " · ".join(str(getattr(r, c)) for c in campos if getattr(r, c)),
                    "area_km2": round(r.area_km2, 1), "focos_total": int(r.focos_total),
                    "focos_2024": int(r.focos_2024), "dens_1000km2_anio": r.dens_1000km2_anio,
                    "tendencia_pct": None if pd.isna(r.tendencia_pct) else float(r.tendencia_pct),
                    "municipios": r.municipios})
    return out


def main():
    paramos = evaluar("paramos", ["nombre"], 1)
    runap = evaluar("runap", ["nombre", "categoria"], 10)
    a1 = int(pd.read_parquet(WAREHOUSE / "focos_calor.parquet", columns=["anio"]).anio.max())
    data = {"periodo": f"2012–{a1}", "fuentes": f"Focos: NASA FIRMS VIIRS 2012–{a1} (confianza n/h). Páramos: MinAmbiente OTL. "
                       "Áreas protegidas: RUNAP (SIAC/MinAmbiente).",
            "paramos": paramos, "areas_protegidas": runap[:300]}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[OK] ecosistemas_riesgo.json: {len(paramos)} páramos, {len(runap)} áreas protegidas")
    for x in paramos[:6]:
        print(f"  páramo {x['nombre'][:40]:40s} focos={x['focos_total']:5d} 2024={x['focos_2024']:4d} tend={x['tendencia_pct']}%")
    for x in runap[:6]:
        print(f"  RUNAP  {x['nombre'][:55]:55s} focos={x['focos_total']:6d} 2024={x['focos_2024']:5d}")


if __name__ == "__main__":
    main()
