"""85 · Índice de priorización A·E·V·C (marco IPCC AR6) + validación.

Riesgo   R  = media geométrica ponderada de A, E, V        (0–1)
Ajustado Ra = R · (1 − α·C)                                 (α = 0.5)
Todo subindicador se normaliza por rango percentil (0–1] entre los 1.122 municipios:
robusto a valores extremos y sin unidades. Los faltantes se imputan con la mediana
y se cuentan en `n_imputados`.

Ver docs/METODOLOGIA.md para la justificación de cada indicador y peso.

Salidas:
  data/warehouse/indice.parquet
  docs/reportes/validacion_indice.md
"""
import numpy as np
import pandas as pd

from common import REPORTS, ROOT, WAREHOUSE, to_divipola

# ── Definición (indicador, peso, sentido) — sentido +1: más valor = más riesgo ──
COMPONENTES = {
    "A": {  # Amenaza climática (observada + física modelada + clima)
        "tasa_climaticos": (0.20, +1),            # emergencias climáticas UNGRD / 10k hab / año
        "afectados_por_1000hab_anio": (0.10, +1), # personas afectadas UNGRD
        "mm_pct_alta_muy_alta": (0.15, +1),       # SGC: % área amenaza alta + muy alta mov. masa
        "pct_inundada_max": (0.15, +1),           # IDEAM: % área inundada La Niña 2010–11 / 2020–22
        "focos_dens_1000km2_anio": (0.10, +1),    # NASA FIRMS VIIRS 2012–2024
        "pdsi_pct_meses_sequia": (0.10, +1),      # TerraClimate: % meses PDSI ≤ −3 (2000–2024)
        "tmax_tendencia_decada": (0.10, +1),      # TerraClimate: °C/década 1991–2024
        "ppt_max_mensual": (0.10, +1),            # TerraClimate: máximo mensual medio (proxy extremos)
    },
    "E": {  # Exposición poblacional, ecosistémica y étnico-territorial
        "log_pob_2025": (0.30, +1),
        "pct_pob_inundada": (0.25, +1),           # WorldPop ∩ áreas inundadas IDEAM
        "exp_ecosistemica": (0.25, +1),           # máx % RUNAP / páramo / Ramsar / humedal
        "pct_territorio_etnico": (0.20, +1),      # máx % resguardo / consejo comunitario
    },
    "V": {  # Vulnerabilidad / sensibilidad
        "ipm_total": (0.40, +1),
        "pct_rural": (0.15, +1),
        "tcncc_sensibilidad": (0.25, +1),
        "deficit_hidrico": (0.20, +1),
    },
    "C": {  # Capacidad de respuesta (más = mejor)
        "mdm": (0.45, +1),                        # DNP Medición de Desempeño Municipal
        "tcncc_capacidad": (0.30, +1),            # IDEAM TCNCC capacidad adaptativa
        "pct_pob_hospital_1h": (0.25, +1),        # HeiGIT: % población a ≤ 1 h de hospital
    },
}
PESOS_RIESGO = {"A": 1 / 3, "E": 1 / 3, "V": 1 / 3}
ALFA = 0.5
CUADRANTES = {
    1: "Prioridad 1 · Inversión urgente",
    2: "Prioridad 2 · Acompañamiento técnico",
    3: "Prioridad 3 · Fortalecimiento institucional",
    4: "Prioridad 4 · Monitoreo",
}


def rango(s: pd.Series) -> pd.Series:
    return s.rank(pct=True, method="average")


def cargar() -> pd.DataFrame:
    w = WAREHOUSE
    d = pd.read_parquet(w / "indicadores.parquet")
    for f in ("tablas_municipales", "cruces", "clima", "incendios", "exposicion", "capacidad", "heigit"):
        p = w / f"{f}.parquet"
        if p.exists():
            d = d.merge(pd.read_parquet(p), on="divipola", how="left")
        else:
            print(f"[!] falta {f}.parquet")
    d["mm_pct_alta_muy_alta"] = d.mm_pct_alta + d.mm_pct_muy_alta
    d["pct_inundada_max"] = d[["pct_inund_nina_2010", "pct_inund_nina_2020"]].max(axis=1)
    # Mapiripana (94663) tiene población 0 en las proyecciones DANE → tasas infinitas: se imputan
    d["log_pob_2025"] = np.log10(d.pob_2025.where(d.pob_2025 > 0))
    d = d.replace([np.inf, -np.inf], np.nan)
    d["exp_ecosistemica"] = d[["pct_runap", "pct_paramos", "pct_ramsar", "pct_humedales"]].max(axis=1)
    d["pct_territorio_etnico"] = d[["pct_resguardos", "pct_consejos"]].max(axis=1)
    return d


def calcular(d: pd.DataFrame, comp=COMPONENTES, pesos=PESOS_RIESGO, alfa=ALFA) -> pd.DataFrame:
    out = pd.DataFrame({"divipola": d.divipola})
    imput = pd.Series(0, index=d.index)
    for c, inds in comp.items():
        tot = 0
        for col, (w, sentido) in inds.items():
            x = d[col].astype(float)
            imput += x.isna()
            r = rango(sentido * x.fillna(x.median()))
            out[f"r_{col}"] = r.round(4)
            tot = tot + w * r
        out[c] = (tot / sum(w for w, _ in inds.values())).round(4)
    sw = sum(pesos.values())
    out["R"] = np.exp(sum(pesos[k] * np.log(out[k].clip(1e-3)) for k in pesos) / sw).round(4)
    out["R_aj"] = (out.R * (1 - alfa * out.C)).round(4)
    out["n_imputados"] = imput.astype(int)
    return out


def clasificar(o: pd.DataFrame) -> pd.DataFrame:
    o["idx_aevc"] = (rango(o.R_aj) * 5).round(2)
    riesgo_alto = o.R >= o.R.quantile(2 / 3)
    cap_baja = o.C < o.C.median()
    o["cuadrante"] = np.select(
        [riesgo_alto & cap_baja, riesgo_alto & ~cap_baja, ~riesgo_alto & cap_baja], [1, 2, 3], 4)
    o["cuadrante_nombre"] = o.cuadrante.map(CUADRANTES)
    contrib = pd.DataFrame({"Amenaza": o.A, "Exposición": o.E, "Vulnerabilidad": o.V, "Baja capacidad": 1 - o.C})
    o["componente_dominante"] = contrib.idxmax(axis=1)
    o["ranking_nacional"] = o.R_aj.rank(ascending=False, method="min").astype(int)
    return o


def validar(d: pd.DataFrame, o: pd.DataFrame) -> list[str]:
    rng = np.random.default_rng(42)
    md = ["# Validación del índice A·E·V·C\n", "_Generado por `pipeline/p85_indice.py`_\n"]

    # 1) Coherencia con la línea base oficial TCNCC 2017
    rho_tcncc = o.R_aj.corr(d.tcncc_riesgo, method="spearman")
    md += ["## 1. Contraste con el índice oficial TCNCC 2017\n",
           f"Correlación de Spearman entre `R_aj` y el riesgo TCNCC: **ρ = {rho_tcncc:.2f}**.",
           "Se espera una correlación positiva pero no perfecta: la TCNCC pondera escenarios futuros y "
           "este índice incorpora amenaza observada 2019–2024, incendios y exposición ecosistémica.\n"]

    # 1b) Contraste con INFORM Colombia (OCHA, con insumos PNUD/DNP/DANE), municipal
    inf_f = ROOT / "data" / "raw" / "hdx" / "resultados-inform.csv"
    if inf_f.exists():
        inf = pd.read_csv(inf_f, encoding="latin-1")
        inf["divipola"] = inf.Divipola.map(to_divipola)
        m = o.merge(inf, on="divipola")
        m_a = m.A.corr(m["Amenaza Natural"], method="spearman")
        m_r = m.R_aj.corr(m["INFORM"], method="spearman")
        cap_col = [c for c in m.columns if c.startswith("Falta de Capacidad de Respuesta") and "(" not in c][0]
        m_c = m.C.corr(-m[cap_col], method="spearman")
        top_n = 112
        sol = len(set(m.nsmallest(top_n, "ranking_nacional").divipola) & set(m.nsmallest(top_n, "PUESTO").divipola))
        md += ["## 1b. Contraste con INFORM Colombia (OCHA/PNUD)\n",
               f"Índice INFORM municipal ({len(m)} municipios emparejados):\n",
               f"- Riesgo `R_aj` vs. INFORM: **ρ = {m_r:.2f}**",
               f"- Amenaza A vs. Amenaza Natural INFORM: **ρ = {m_a:.2f}**",
               f"- Capacidad C vs. (−) Falta de capacidad INFORM: **ρ = {m_c:.2f}**",
               f"- Coincidencia del 10 % superior (top {top_n}): **{sol} municipios ({sol / top_n:.0%})**\n"]
        extra = dict(rho_inform=m_r, rho_inform_amenaza=m_a, rho_inform_capacidad=m_c, top10_coinciden=sol / top_n)
    else:
        extra = {}

    # 2) Capacidad predictiva: índice SIN datos de eventos vs. eventos observados 2024
    sin_obs = {k: {c: v for c, v in inds.items() if c not in ("tasa_climaticos", "afectados_por_1000hab_anio")}
               for k, inds in COMPONENTES.items()}
    o_fis = calcular(d, sin_obs)
    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    ev24 = ev[(ev.anio == 2025) & (ev.categoria != "no_climatico") & (ev.categoria != "geologico")]
    n24 = d.divipola.map(ev24.groupby("divipola").size()).fillna(0)
    afe24 = d.divipola.map(ev24.groupby("divipola").personas.sum()).fillna(0)
    rho_n = o_fis.A.corr(n24 / d.pob_2025, method="spearman")
    rho_a = o_fis.R.corr(afe24 / d.pob_2025, method="spearman")
    md += ["## 2. Validez predictiva (sin usar eventos UNGRD)\n",
           "Se recalcula el índice **excluyendo** los dos indicadores de eventos UNGRD y se compara con lo "
           "observado en 2025:\n",
           f"- Amenaza física/climática vs. emergencias climáticas 2025 por habitante: **ρ = {rho_n:.2f}**",
           f"- Riesgo R (sin eventos) vs. personas afectadas 2025 por habitante: **ρ = {rho_a:.2f}**",
           "\nUna ρ positiva indica que la amenaza modelada anticipa dónde ocurren las emergencias, "
           "independientemente del reporte.\n"]

    # 2b) Validación por tipo de amenaza: ¿la capa física anticipa el tipo de emergencia?
    from sklearn.metrics import roc_auc_score
    pares = {"incendio_forestal": ("focos_dens_1000km2_anio", "FIRMS densidad de focos"),
             "inundacion": ("pct_inundada_max", "IDEAM área inundada La Niña"),
             "mov_masa": ("mm_pct_alta_muy_alta", "SGC amenaza alta/muy alta"),
             "sequia": ("pdsi_pct_meses_sequia", "TerraClimate meses PDSI ≤ −3")}
    md += ["### 2b. Por tipo de amenaza (2016–2026)\n",
           "AUC: probabilidad de que un municipio con ≥ 1 emergencia de ese tipo tenga un valor mayor en la "
           "capa física que uno sin emergencias (0,5 = azar).\n",
           "| Emergencia UNGRD | Capa física | AUC | ρ conteo | ρ tasa | Municipios con evento |",
           "|---|---|---:|---:|---:|---:|"]
    for cat, (col, nom) in pares.items():
        y = d.divipola.map(ev[ev.categoria == cat].groupby("divipola").size()).fillna(0)
        x = d[col].fillna(d[col].median())
        md.append(f"| {cat} | {nom} | {roc_auc_score(y > 0, x):.2f} | {x.corr(y, method='spearman'):.2f} | "
                  f"{x.corr(y / d.pob_2025.where(d.pob_2025 > 0), method='spearman'):.2f} | {(y > 0).sum()} |")
    md += ["\nLectura: las cuatro capas físicas discriminan por encima del azar. La amenaza por movimientos "
           "en masa del SGC es la más predictiva. La prueba agregada (2) es más débil porque mezcla "
           "amenazas distintas y porque las tasas por habitante están dominadas por municipios pequeños.\n"]

    # 3) Sensibilidad de pesos (Dirichlet alrededor de los pesos por defecto)
    base_rank = o.R_aj.rank()
    p1 = set(o.divipola[o.cuadrante == 1])
    rhos, permanencia = [], pd.Series(0, index=o.divipola)
    N = 300
    for _ in range(N):
        comp = {k: dict(zip(inds, [(w, s) for w, s in zip(
            rng.dirichlet(np.array([w for w, _ in inds.values()]) * 40), [s for _, s in inds.values()])]))
            for k, inds in COMPONENTES.items()}
        pw = dict(zip(PESOS_RIESGO, rng.dirichlet(np.array(list(PESOS_RIESGO.values())) * 40)))
        alfa = rng.uniform(0.3, 0.7)
        oi = clasificar(calcular(d, comp, pw, alfa))
        rhos.append(oi.R_aj.rank().corr(base_rank))
        permanencia += oi.set_index("divipola").cuadrante.eq(1).astype(int)
    estables = (permanencia[list(p1)] / N >= 0.8).mean()
    md += ["## 3. Sensibilidad a los pesos\n",
           f"{N} simulaciones con pesos aleatorios (Dirichlet, concentración 40 alrededor de los pesos por "
           "defecto; α ∈ [0,3, 0,7]):\n",
           f"- Correlación de rangos con el índice base: media **{np.mean(rhos):.3f}**, mínimo {np.min(rhos):.3f}",
           f"- De los {len(p1)} municipios en Prioridad 1, **{estables:.0%}** permanecen en Prioridad 1 en ≥ 80 % "
           "de las simulaciones.\n"]

    # 4) Distribución
    md += ["## 4. Distribución por cuadrante\n", "| Cuadrante | Municipios |", "|---|---:|"]
    md += [f"| {CUADRANTES[k]} | {v} |" for k, v in o.cuadrante.value_counts().sort_index().items()]
    md += ["\n| Componente dominante | Municipios |", "|---|---:|"]
    md += [f"| {k} | {v} |" for k, v in o.componente_dominante.value_counts().items()]
    md += [f"\nMunicipios con al menos un valor imputado: {(o.n_imputados > 0).sum()} "
           f"(máx. {o.n_imputados.max()} indicadores).\n"]
    return md, dict(rho_tcncc=rho_tcncc, rho_pred_eventos=rho_n, rho_pred_afectados=rho_a,
                    sens_rho_media=float(np.mean(rhos)), p1_estables=float(estables), **extra)


def main():
    d = cargar()
    o = clasificar(calcular(d))
    o.to_parquet(WAREHOUSE / "indice.parquet", index=False)
    md, met = validar(d, o)
    top = o.merge(d[["divipola", "municipio", "departamento"]], on="divipola").nsmallest(15, "ranking_nacional")
    md += ["## 5. Top 15 nacional (R ajustado por capacidad)\n",
           "| # | Municipio | Depto. | A | E | V | C | Cuadrante | Dominante |", "|---:|---|---|---:|---:|---:|---:|---|---|"]
    md += [f"| {r.ranking_nacional} | {r.municipio} | {r.departamento} | {r.A:.2f} | {r.E:.2f} | {r.V:.2f} | {r.C:.2f} | "
           f"{r.cuadrante} | {r.componente_dominante} |" for r in top.itertuples()]
    (REPORTS / "validacion_indice.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("[OK] indice.parquet + docs/reportes/validacion_indice.md")
    print({k: round(v, 3) for k, v in met.items()})
    print(o.cuadrante.value_counts().sort_index().to_dict())


if __name__ == "__main__":
    main()
