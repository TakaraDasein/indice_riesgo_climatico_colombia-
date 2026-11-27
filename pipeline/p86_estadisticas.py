"""86 · Estadísticas por fuente e indicador: cobertura, correlación y método.

Para cada indicador del índice A·E·V·C (p85_indice.COMPONENTES):
  · cobertura (municipios con dato) e imputados
  · ρ de Spearman con su componente, con el riesgo final R_aj y con INFORM Colombia
    (componente equivalente), con p-valor (H0: ρ = 0)
  · intervalo de confianza 95 % de ρ por bootstrap (1.000 réplicas, semilla 42)
Para las capas físicas de amenaza: AUC frente a la presencia de emergencias del mismo
tipo (UNGRD 2016–2026), con IC 95 % bootstrap.

MÉTODO
  Spearman (correlación de rangos): no asume linealidad ni normalidad; coherente con la
  normalización por rango percentil del índice. Se reporta p-valor bilateral (scipy),
  pero con n ≈ 1.122 casi cualquier ρ ≠ 0 es "significativa": la magnitud importa más.
  Interpretación orientativa |ρ|: < 0,1 nula · 0,1–0,3 débil · 0,3–0,5 moderada · ≥ 0,5 fuerte.
  AUC (área bajo la curva ROC): probabilidad de que un municipio con emergencias del tipo
  tenga mayor valor en la capa que uno sin ellas; 0,5 = azar.

Salidas: frontend/public/data/fuentes.json · docs/reportes/estadisticas_fuentes.md
"""
import json

import numpy as np
import pandas as pd
from scipy.stats import spearmanr
from sklearn.metrics import roc_auc_score

from common import REPORTS, ROOT, WAREHOUSE, to_divipola
from p85_indice import COMPONENTES, cargar

RNG = np.random.default_rng(42)
B = 1000

# Metadatos por indicador: fuente, organización, periodo, escala, URL de acceso
META = {
    "tasa_climaticos": ("Emergencias UNGRD por habitante", "UNGRD · OCHA/HDX · datos.gov.co", "2016–2026", "municipal",
                        "https://data.humdata.org/dataset/colombia-desastres-naturales"),
    "afectados_por_1000hab_anio": ("Personas afectadas UNGRD por habitante", "UNGRD · OCHA/HDX", "2016–2026", "municipal",
                                   "https://www.datos.gov.co/d/2343-nuqp"),
    "mm_pct_alta_muy_alta": ("Amenaza por movimientos en masa (% área alta/muy alta)", "Servicio Geológico Colombiano",
                             "2015", "1:100.000", "https://geoportal.sgc.gov.co"),
    "pct_inundada_max": ("Área inundada La Niña 2010–11 / 2020–22", "IDEAM", "2011, 2022", "1:100.000",
                         "https://visualizador.ideam.gov.co/gisserver/rest/services/Amenaza_Ambiental"),
    "focos_dens_1000km2_anio": ("Densidad de focos de calor", "NASA FIRMS VIIRS S-NPP", "2012–2024", "375 m",
                                "https://firms.modaps.eosdis.nasa.gov/country/"),
    "pdsi_pct_meses_sequia": ("Meses en sequía severa (PDSI ≤ −3)", "TerraClimate (U. Idaho)", "2000–2024", "~4 km",
                              "https://www.climatologylab.org/terraclimate.html"),
    "tmax_tendencia_decada": ("Tendencia de temperatura máxima", "TerraClimate (U. Idaho)", "1991–2024", "~4 km",
                              "https://www.climatologylab.org/terraclimate.html"),
    "ppt_max_mensual": ("Precipitación máxima mensual", "TerraClimate (U. Idaho)", "1991–2020", "~4 km",
                        "https://www.climatologylab.org/terraclimate.html"),
    "log_pob_2025": ("Población 2025 (log)", "DANE · proyecciones CNPV 2018", "2025", "municipal",
                     "https://www.dane.gov.co/index.php/estadisticas-por-tema/demografia-y-poblacion/proyecciones-de-poblacion"),
    "pct_pob_inundada": ("Población en áreas inundadas", "WorldPop 2020 ∩ IDEAM", "2020", "1 km", "https://www.worldpop.org"),
    "exp_ecosistemica": ("Exposición ecosistémica (RUNAP, páramo, Ramsar, humedal)", "MinAmbiente/SIAC · IAvH · PNN",
                         "2020–2026", "1:25.000–1:100.000", "https://siac-datosabiertos-mads.hub.arcgis.com"),
    "pct_territorio_etnico": ("Resguardos y consejos comunitarios", "Agencia Nacional de Tierras vía SIAC", "2024",
                              "predial", "https://siac-datosabiertos-mads.hub.arcgis.com"),
    "ipm_total": ("Índice de Pobreza Multidimensional", "DANE · Censo 2018", "2018", "municipal",
                  "https://www.dane.gov.co/index.php/estadisticas-por-tema/pobreza-y-condiciones-de-vida/pobreza-multidimensional"),
    "pct_rural": ("Población rural", "DANE", "2025", "municipal", "https://www.dane.gov.co"),
    "tcncc_sensibilidad": ("Sensibilidad al cambio climático", "IDEAM · TCNCC", "2017", "municipal",
                           "http://www.cambioclimatico.gov.co/3ra-comunicacion-cambio-climatico"),
    "deficit_hidrico": ("Déficit hídrico climático", "TerraClimate (U. Idaho)", "1991–2020", "~4 km",
                        "https://www.climatologylab.org/terraclimate.html"),
    "mdm": ("Medición de Desempeño Municipal", "DNP", "2020", "municipal", "https://www.datos.gov.co/d/nkjx-rsq7"),
    "tcncc_capacidad": ("Capacidad adaptativa al cambio climático", "IDEAM · TCNCC", "2017", "municipal",
                        "http://www.cambioclimatico.gov.co/3ra-comunicacion-cambio-climatico"),
    "pct_pob_hospital_1h": ("Población a ≤ 1 h de hospital", "HeiGIT (OSM + WorldPop) vía HDX", "2026", "municipal",
                            "https://data.humdata.org/dataset/colombia---risk-assessment-indicators"),
}
INFORM_EQ = {"A": "Amenaza Natural", "V": "Vulnerabilidad", "C": "-Falta de Capacidad de Respuesta"}
FUERZA = [(0.1, "nula"), (0.3, "débil"), (0.5, "moderada"), (9, "fuerte")]
COMP_NOMBRE = {"A": "Amenaza", "E": "Exposición", "V": "Vulnerabilidad", "C": "Capacidad"}


def fuerza(r):
    return next(n for u, n in FUERZA if abs(r) < u)


def rho_ic(x, y):
    m = x.notna() & y.notna()
    x, y = x[m].to_numpy(), y[m].to_numpy()
    r, p = spearmanr(x, y)
    n = len(x)
    boots = [spearmanr(x[i], y[i])[0] for i in (RNG.integers(0, n, n) for _ in range(B))]
    lo, hi = np.percentile(boots, [2.5, 97.5])
    return dict(rho=round(float(r), 3), p=float(p), ic95=[round(float(lo), 3), round(float(hi), 3)], n=int(n),
                fuerza=fuerza(r))


def auc_ic(y, x):
    y, x = np.asarray(y), np.asarray(x)
    a = roc_auc_score(y, x)
    n = len(y)
    boots = []
    for _ in range(B):
        i = RNG.integers(0, n, n)
        if y[i].min() != y[i].max():
            boots.append(roc_auc_score(y[i], x[i]))
    lo, hi = np.percentile(boots, [2.5, 97.5])
    return dict(auc=round(float(a), 3), ic95=[round(float(lo), 3), round(float(hi), 3)], n=int(n))


def main():
    d = cargar()
    ix = pd.read_parquet(WAREHOUSE / "indice.parquet")
    d = d.merge(ix[["divipola", "A", "E", "V", "C", "R_aj"]], on="divipola")
    inf = pd.read_csv(ROOT / "data" / "raw" / "hdx" / "resultados-inform.csv", encoding="latin-1")
    inf["divipola"] = inf.Divipola.map(to_divipola)
    d = d.merge(inf, on="divipola", how="left")

    indicadores = []
    for comp, inds in COMPONENTES.items():
        for col, (peso, sentido) in inds.items():
            x = d[col].astype(float)
            nombre, org, periodo, escala, url = META[col]
            fila = dict(indicador=col, nombre=nombre, fuente=org, periodo=periodo, escala=escala, url=url,
                        componente=COMP_NOMBRE[comp], peso=peso, cobertura=int(x.notna().sum()),
                        imputados=int(x.isna().sum()),
                        vs_componente=rho_ic(x, d[comp]), vs_riesgo=rho_ic(x * (1 if comp != "C" else -1), d.R_aj))
            eq = INFORM_EQ.get(comp)
            if eq:
                y = -d[eq[1:]] if eq.startswith("-") else d[eq]
                fila["vs_inform"] = {**rho_ic(x, y), "variable_inform": eq.lstrip("-")}
            indicadores.append(fila)

    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    auc = []
    for cat, col in {"mov_masa": "mm_pct_alta_muy_alta", "incendio_forestal": "focos_dens_1000km2_anio",
                     "inundacion": "pct_inundada_max", "sequia": "pdsi_pct_meses_sequia"}.items():
        y = d.divipola.map(ev[ev.categoria == cat].groupby("divipola").size()).fillna(0) > 0
        x = d[col].fillna(d[col].median())
        auc.append(dict(capa=META[col][0], fuente=META[col][1], emergencia=cat, positivos=int(y.sum()),
                        **auc_ic(y, x)))

    globales = dict(
        inform=rho_ic(d.R_aj, d["INFORM"]), tcncc=rho_ic(d.R_aj, d.tcncc_riesgo),
    )
    metodo = {
        "correlacion": "ρ de Spearman (correlación de rangos), bilateral; IC 95 % por bootstrap percentil "
                       f"({B} réplicas, semilla 42). Interpretación de |ρ|: < 0,1 nula · 0,1–0,3 débil · "
                       "0,3–0,5 moderada · ≥ 0,5 fuerte. Con n ≈ 1.122 casi todo ρ ≠ 0 tiene p < 0,05: "
                       "importa la magnitud, no solo la significancia.",
        "auc": "AUC-ROC: probabilidad de que un municipio con ≥ 1 emergencia del tipo tenga mayor valor en la capa "
               "física que uno sin emergencias (0,5 = azar). IC 95 % bootstrap.",
        "vs_componente": "Correlación del indicador con su componente (A, E, V o C): mide cuánto aporta.",
        "vs_riesgo": "Correlación con el riesgo final R_aj (para la capacidad se invierte el signo: más capacidad = menos riesgo).",
        "vs_inform": "Correlación con el componente equivalente del INFORM Colombia (OCHA, insumos PNUD/DNP/DANE).",
    }
    out = dict(metodo=metodo, indicadores=indicadores, auc_amenazas=auc, globales=globales)
    (ROOT / "frontend" / "public" / "data" / "fuentes.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")

    f = lambda r: f"{r['rho']:+.2f} [{r['ic95'][0]:+.2f}, {r['ic95'][1]:+.2f}]"
    md = ["# Estadísticas por fuente e indicador\n", "_Generado por `pipeline/p86_estadisticas.py`_\n",
          "## Método\n", *[f"- **{k}**: {v}" for k, v in metodo.items()],
          f"\n## Índice completo\n",
          f"- R_aj vs. INFORM Colombia: ρ = {f(globales['inform'])} (n = {globales['inform']['n']}, {globales['inform']['fuerza']})",
          f"- R_aj vs. TCNCC 2017: ρ = {f(globales['tcncc'])} ({globales['tcncc']['fuerza']})\n",
          "## Indicadores\n",
          "| Componente | Indicador | Fuente | Periodo | Peso | Cobertura | ρ vs componente [IC95] | ρ vs riesgo [IC95] | ρ vs INFORM [IC95] |",
          "|---|---|---|---|---:|---:|---|---|---|"]
    for i in indicadores:
        vi = f(i["vs_inform"]) if "vs_inform" in i else "—"
        md.append(f"| {i['componente']} | {i['nombre']} | {i['fuente']} | {i['periodo']} | {i['peso']:.2f} | "
                  f"{i['cobertura']}/1122 | {f(i['vs_componente'])} | {f(i['vs_riesgo'])} | {vi} |")
    md += ["\n## Capas físicas de amenaza vs. emergencias reportadas (AUC)\n",
           "| Capa | Fuente | Emergencia UNGRD | Municipios con evento | AUC [IC95] |", "|---|---|---|---:|---|"]
    md += [f"| {a['capa']} | {a['fuente']} | {a['emergencia']} | {a['positivos']} | "
           f"{a['auc']:.2f} [{a['ic95'][0]:.2f}, {a['ic95'][1]:.2f}] |" for a in auc]
    (REPORTS / "estadisticas_fuentes.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md[9:]))


if __name__ == "__main__":
    main()
