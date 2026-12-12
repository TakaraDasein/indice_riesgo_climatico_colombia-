"""87 · Índice A·E·V·C v2: correcciones metodológicas + incertidumbre del ranking.

Corrige tres problemas detectados en la auditoría (docs/AUDITORIA.md) del índice v1 (p85):

1. Sesgo de tamaño. Las emergencias por 10 000 hab. favorecen a municipios poco poblados
   (ρ ≈ −0,55 con la población); por km² favorecen a los pequeños en área, y el conteo
   absoluto a los grandes (y a los que reportan más). v2 usa la razón observado/esperado
   (SIR): un GLM de Poisson con log(población) y log(área) da las emergencias esperables
   por tamaño, y la razón se suaviza con Bayes empírico Poisson–Gamma.
2. Doble conteo de la capacidad. En v1 la capacidad C entra dos veces (correlación con V
   y como ajuste multiplicativo R·(1−αC)). En v2 la falta de capacidad (1−C) es una
   dimensión más de la media geométrica, como en INFORM: R2 = MG(A, E, V, 1−C).
3. Ranking sin incertidumbre. Se hace Monte Carlo (pesos Dirichlet + remuestreo de las
   tasas de eventos según Poisson) y se publica, por municipio, el intervalo P5–P95 del
   puesto y la probabilidad de estar en el 10 % superior.

Funciona desde el warehouse si existe y, si no, desde el GeoJSON exportado
(frontend/public/data/municipios.geojson), que contiene todos los indicadores crudos.

Salidas:
  data/warehouse/indice_v2.parquet           (si existe el warehouse)
  frontend/public/data/indice_v2.json        (para el frontend)
  docs/reportes/validacion_indice_v2.md
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
GEOJSON = ROOT / "frontend" / "public" / "data" / "municipios.geojson"
OUT_JSON = ROOT / "frontend" / "public" / "data" / "indice_v2.json"
REPORT = ROOT / "docs" / "reportes" / "validacion_indice_v2.md"
WAREHOUSE = ROOT / "data" / "warehouse"

ANIOS_EVENTOS = 10.75  # 2016-01-01 a 2026-10-05

COMPONENTES = {
    "A": {
        "tasa_climaticos_eb": 0.20,
        "afectados_eb": 0.10,
        "mm_pct_alta_muy_alta": 0.15,
        "pct_inundada_max": 0.15,
        "focos_dens_1000km2_anio": 0.10,
        "pdsi_pct_meses_sequia": 0.10,
        "tmax_tendencia_decada": 0.10,
        "ppt_max_mensual": 0.10,
    },
    "E": {
        "log_pob_2025": 0.30,
        "pct_pob_inundada": 0.25,
        "exp_ecosistemica": 0.25,
        "pct_territorio_etnico": 0.20,
    },
    "V": {
        "ipm_total": 0.45,
        "pct_rural": 0.20,
        "tcncc_sensibilidad": 0.35,
        # deficit_hidrico pasa a A implícitamente vía PDSI: es amenaza, no sensibilidad
    },
    "C": {"mdm": 0.45, "tcncc_capacidad": 0.30, "pct_pob_hospital_1h": 0.25},
}
PESOS_DIM = {"A": 0.25, "E": 0.25, "V": 0.25, "L": 0.25}  # L = 1 − C (falta de capacidad)
N_SIM = 500
SEED = 42


def cargar() -> pd.DataFrame:
    g = json.loads(GEOJSON.read_text(encoding="utf-8"))
    d = pd.DataFrame([f["properties"] for f in g["features"]])
    d["mm_pct_alta_muy_alta"] = d.mm_pct_alta + d.mm_pct_muy_alta
    d["pct_inundada_max"] = d[["pct_inund_nina_2010", "pct_inund_nina_2020"]].max(axis=1)
    d["log_pob_2025"] = np.log10(d.pob_2025.where(d.pob_2025 > 0))
    d["exp_ecosistemica"] = d[["pct_runap", "pct_paramos", "pct_ramsar", "pct_humedales"]].max(axis=1)
    d["pct_territorio_etnico"] = d[["pct_resguardos", "pct_consejos"]].max(axis=1)
    return d.replace([np.inf, -np.inf], np.nan)


def poisson_glm(y: np.ndarray, X: np.ndarray, iters: int = 50) -> np.ndarray:
    """GLM de Poisson log-lineal por IRLS. Devuelve los valores esperados μ."""
    X = np.column_stack([np.ones(len(X)), X])
    beta = np.zeros(X.shape[1])
    beta[0] = np.log(y.mean() + 1e-9)
    for _ in range(iters):
        mu = np.exp(X @ beta)
        z = X @ beta + (y - mu) / mu
        W = mu
        beta_new = np.linalg.solve(X.T @ (W[:, None] * X), X.T @ (W * z))
        if np.max(np.abs(beta_new - beta)) < 1e-8:
            break
        beta = beta_new
    return np.exp(X @ beta)


def bayes_empirico(conteo: pd.Series, esperado: pd.Series) -> pd.Series:
    """Razón observado/esperado suavizada Poisson–Gamma (Marshall, 1991).

    Con `esperado` = μ de un GLM sobre tamaño (población y área), la razón resultante es
    neutral al tamaño del municipio: mide cuántas emergencias hay *más de lo esperable*.
    """
    ok = esperado > 0
    y, e = conteo[ok], esperado[ok]
    m = y.sum() / e.sum()
    s2 = (e * (y / e - m) ** 2).sum() / e.sum()
    a = max(s2 - m / e.mean(), 1e-12)
    w = a / (a + m / esperado)
    return (w * (conteo / esperado) + (1 - w) * m).where(ok)


def esperado_por_tamano(y: pd.Series, d: pd.DataFrame) -> pd.Series:
    X = np.column_stack([np.log(d.pob_media.clip(lower=100)), np.log(d.area_km2.clip(lower=1))])
    return pd.Series(poisson_glm(y.values.astype(float), X), index=d.index)


def preparar(d: pd.DataFrame) -> pd.DataFrame:
    pob = d.pob_media.where(d.pob_media > 0).fillna(d.pob_2025.clip(lower=100))
    d["pob_media"] = pob
    d["eventos_climaticos"] = (d.tasa_climaticos * pob * ANIOS_EVENTOS / 1e4).round().fillna(0)
    d["esp_eventos"] = esperado_por_tamano(d.eventos_climaticos, d)
    d["tasa_climaticos_eb"] = bayes_empirico(d.eventos_climaticos, d.esp_eventos)
    # afectados: muy sobredispersos (un evento puede afectar a miles) → se trabajan en log1p
    afe = np.log1p(d.afectados.fillna(0)).round(1) * 10
    d["afectados_eb"] = bayes_empirico(afe, esperado_por_tamano(afe, d))
    return d


def rango(s: pd.Series) -> pd.Series:
    return s.rank(pct=True, method="average")


def calcular(d: pd.DataFrame, comp=COMPONENTES, pesos=PESOS_DIM, overrides=None) -> pd.DataFrame:
    overrides = overrides or {}
    out = pd.DataFrame({"divipola": d.cod_municipio})
    for c, inds in comp.items():
        tot = 0.0
        for col, w in inds.items():
            x = overrides.get(col, d[col]).astype(float)
            tot = tot + w * rango(x.fillna(x.median()))
        out[c] = tot / sum(inds.values())
    out["L"] = 1 - out.C + 1 / len(out)  # evita log(0)
    sw = sum(pesos.values())
    out["R2"] = np.exp(sum(pesos[k] * np.log(out[k].clip(1e-3)) for k in pesos) / sw)
    out["rank2"] = out.R2.rank(ascending=False, method="min").astype(int)
    return out


def montecarlo(d: pd.DataFrame, n=N_SIM, seed=SEED) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    ranks = np.empty((n, len(d)), dtype=np.int32)
    for i in range(n):
        comp = {k: dict(zip(inds, rng.dirichlet(np.array(list(inds.values())) * 40)))
                for k, inds in COMPONENTES.items()}
        pw = dict(zip(PESOS_DIM, rng.dirichlet(np.ones(4) * 40)))
        # incertidumbre de muestreo de los conteos de eventos (Poisson) → re-suavizado EB
        y = pd.Series(rng.poisson(d.eventos_climaticos), index=d.index)
        eb = bayes_empirico(y, d.esp_eventos)
        ranks[i] = calcular(d, comp, pw, {"tasa_climaticos_eb": eb}).rank2.values
    top = int(round(len(d) * 0.10))
    return pd.DataFrame({
        "rank_p05": np.percentile(ranks, 5, axis=0).astype(int),
        "rank_p50": np.percentile(ranks, 50, axis=0).astype(int),
        "rank_p95": np.percentile(ranks, 95, axis=0).astype(int),
        "p_top10": (ranks <= top).mean(axis=0).round(3),
    })


def main():
    d = preparar(cargar())
    base = calcular(d)
    mc = montecarlo(d)
    o = pd.concat([base, mc], axis=1)
    o["municipio"], o["departamento"], o["pob_2025"] = d.municipio, d.departamento, d.pob_2025
    o["rank_v1"] = d.ranking_nacional
    o["delta_rank"] = o.rank_v1 - o.rank2  # + = sube en v2

    rho = lambda a, b: float(pd.Series(a).corr(pd.Series(b), method="spearman"))
    met = {
        "rho_tasa_pob_v1": rho(d.tasa_climaticos, d.pob_2025),
        "rho_tasa_pob_v2": rho(d.tasa_climaticos_eb, d.pob_2025),
        "rho_A_pob_v1": rho(d.A, d.pob_2025),
        "rho_A_pob_v2": rho(base.A, d.pob_2025),
        "rho_v1_v2": rho(d.R_aj, base.R2),
        "rho_tcncc_v1": rho(d.R_aj, d.tcncc_riesgo),
        "rho_tcncc_v2": rho(base.R2, d.tcncc_riesgo),
        "ancho_mediano_ic": float((o.rank_p95 - o.rank_p05).median()),
        "top10_robustos": int((o.p_top10 >= 0.8).sum()),
        "top112_comunes_v1_v2": int(len(set(o.nsmallest(112, "rank2").divipola) &
                                       set(o.nsmallest(112, "rank_v1").divipola))),
    }

    if WAREHOUSE.exists():
        o.to_parquet(WAREHOUSE / "indice_v2.parquet", index=False)

    cols = ["divipola", "municipio", "departamento", "pob_2025", "A", "E", "V", "C", "R2", "rank2",
            "rank_p05", "rank_p50", "rank_p95", "p_top10", "rank_v1", "delta_rank"]
    rec = o[cols].round({"A": 3, "E": 3, "V": 3, "C": 3, "R2": 4}).to_dict("records")
    OUT_JSON.write_text(json.dumps({"version": 2, "n_sim": N_SIM, "metricas": {k: round(v, 3) for k, v in met.items()},
                                    "municipios": rec}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    f = lambda x: f"{x:.2f}"
    top = o.nsmallest(20, "rank2")
    md = [
        "# Validación del índice A·E·V·C v2\n", "_Generado por `pipeline/p87_indice_v2.py`_\n",
        "## 1. Sesgo de tamaño (razón observado/esperado + Bayes empírico)\n",
        "| Métrica | v1 | v2 |", "|---|---:|---:|",
        f"| ρ tasa de emergencias vs. población | {f(met['rho_tasa_pob_v1'])} | {f(met['rho_tasa_pob_v2'])} |",
        f"| ρ Amenaza A vs. población | {f(met['rho_A_pob_v1'])} | {f(met['rho_A_pob_v2'])} |",
        f"| ρ con riesgo TCNCC 2017 | {f(met['rho_tcncc_v1'])} | {f(met['rho_tcncc_v2'])} |\n",
        "## 2. Cambio de agregación\n",
        f"R2 = media geométrica (A, E, V, 1−C) con pesos iguales. ρ(v1, v2) = **{f(met['rho_v1_v2'])}**; "
        f"del top 112 de v1, **{met['top112_comunes_v1_v2']}** siguen en el top 112 de v2.\n",
        "## 3. Incertidumbre del ranking\n",
        f"{N_SIM} simulaciones (pesos Dirichlet κ=40 + remuestreo Poisson de los conteos de emergencias). "
        f"Ancho mediano del intervalo P5–P95 del puesto: **{met['ancho_mediano_ic']:.0f} puestos**. "
        f"Municipios con P(top 10 %) ≥ 0,8: **{met['top10_robustos']}**.\n",
        "## 4. Top 20 v2\n",
        "| # | Municipio | Depto. | IC 90 % puesto | P(top 10 %) | Puesto v1 |", "|---:|---|---|---|---:|---:|",
    ] + [f"| {r.rank2} | {r.municipio} | {r.departamento} | {r.rank_p05}–{r.rank_p95} | {r.p_top10:.2f} | {r.rank_v1} |"
         for r in top.itertuples()]
    REPORT.write_text("\n".join(md) + "\n", encoding="utf-8")
    print(json.dumps(met, indent=1))


if __name__ == "__main__":
    main()
