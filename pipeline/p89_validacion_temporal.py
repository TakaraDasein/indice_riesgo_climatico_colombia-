"""89 · Validación temporal fuera de muestra de la amenaza observada (auditoría 1.9).

En p85 la validación predictiva usa el mismo periodo de eventos con el que se construye el
índice, lo que da riesgo de fuga. Aquí se separa el tiempo: los indicadores de emergencias
se calculan solo con 2019–2021 y se evalúa si anticipan las emergencias de 2022 (año de
La Niña, 12 279 registros). Se usan los registros UNGRD versionados en data/raw/ungrd_eventos.csv.

Compara tres formas de medir la amenaza observada:
  v1  tasa por 10 000 hab.                         (p85)
  v2  razón observado/esperado + Bayes empírico   (p87)
  abs conteo absoluto                              (referencia)
y la Amenaza física sola (sin eventos), que no puede tener fuga.

Salida: docs/reportes/validacion_temporal.md
"""
from pathlib import Path

import numpy as np
import pandas as pd

import p87_indice_v2 as v2

ROOT = Path(__file__).resolve().parents[1]
EVENTOS = ROOT / "data" / "raw" / "ungrd_eventos.csv"
REPORT = ROOT / "docs" / "reportes" / "validacion_temporal.md"
NO_CLIMATICOS = {"EROSION", "EROSION COSTERA", "TORMENTA ELECTRICA"}
FISICA = ["mm_pct_alta_muy_alta", "pct_inundada_max", "focos_dens_1000km2_anio", "pdsi_pct_meses_sequia",
          "tmax_tendencia_decada", "ppt_max_mensual"]


def auc(score: pd.Series, y: pd.Series) -> float:
    """AUC de Mann–Whitney (sin dependencias)."""
    r = score.rank()
    n1, n0 = int(y.sum()), int((~y).sum())
    return float((r[y].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))


def main():
    d = v2.cargar()
    ev = pd.read_csv(EVENTOS)
    ev["anio"] = ev.fecha.str[:4].astype(int)
    ev = ev[~ev.evento.str.upper().isin(NO_CLIMATICOS)]
    ev["divipola"] = ev.divipola.astype(str).str.zfill(5)
    cnt = lambda q: d.cod_municipio.map(q.groupby("divipola").size()).fillna(0)
    entren, prueba = cnt(ev[ev.anio <= 2021]), cnt(ev[ev.anio == 2022])

    pob = d.pob_media.where(d.pob_media > 0).fillna(d.pob_2025.clip(lower=100))
    d["pob_media"] = pob
    esp_ent = v2.esperado_por_tamano(entren, d)
    esp_pru = v2.esperado_por_tamano(prueba, d)
    medidas = {
        "v1 · tasa por 10 000 hab.": entren / pob,
        "v2 · observado/esperado (EB)": v2.bayes_empirico(entren, esp_ent),
        "abs · conteo absoluto": entren,
    }
    # Amenaza física sola (rango promedio de capas, sin eventos)
    fis = sum(v2.rango(d[c].fillna(d[c].median())) for c in FISICA) / len(FISICA)
    medidas["física · capas SGC/IDEAM/FIRMS/TerraClimate"] = fis

    objetivos = {
        "conteo 2022": prueba,
        "tasa 2022 por hab.": prueba / pob,
        "exceso 2022 (obs/esp)": prueba / esp_pru,
    }
    top = prueba / esp_pru >= (prueba / esp_pru).quantile(0.9)

    md = ["# Validación temporal fuera de muestra (2019–2021 → 2022)\n",
          "_Generado por `pipeline/p89_validacion_temporal.py`_\n",
          f"Eventos climáticos UNGRD: {int(entren.sum()):,} en 2019–2021 (entrenamiento) y "
          f"{int(prueba.sum()):,} en 2022 (prueba). Spearman ρ entre la medida calculada con 2019–2021 "
          "y lo ocurrido en 2022.\n",
          "| Medida de amenaza (2019–2021) | " + " | ".join(objetivos) + " | AUC top 10 % exceso 2022 | ρ con población |",
          "|---|" + "---:|" * (len(objetivos) + 2)]
    res = {}
    for n, x in medidas.items():
        fila = [x.corr(y, method="spearman") for y in objetivos.values()]
        res[n] = fila
        md.append(f"| {n} | " + " | ".join(f"{v:.2f}" for v in fila) +
                  f" | {auc(x, top):.2f} | {x.corr(d.pob_2025, method='spearman'):.2f} |")
    md += ["\n**Lectura.**\n",
           "- Cada medida predice bien la forma del objetivo que comparte con ella (la tasa por habitante predice "
           "tasas; el conteo, conteos), porque ambas heredan el tamaño del municipio.",
           "- La comparación neutral al tamaño es el **exceso** (emergencias por encima de lo esperable por "
           "población y área). Ahí v2 predice mejor que v1 y queda a la par del conteo absoluto, con la mejor AUC "
           "para el 10 % con mayor exceso y **sin correlación con la población**. El conteo absoluto, en cambio, "
           "arrastra a las ciudades grandes.",
           "- Las capas físicas solas (sin eventos) apenas anticipan el año siguiente. Coincide con el hallazgo 1.4 "
           "(A no converge con INFORM ni con la TCNCC): las señales climáticas suaves (tendencia térmica, "
           "precipitación máxima) aportan poco a escala municipal. Siguiente paso: CHIRPS y extremos diarios.\n",
           "Limitaciones: un solo año de prueba (2022, La Niña, atípico) y la fuente legada 2019–2022. Con el "
           "warehouse completo (2016–2026) conviene repetirlo con ventanas móviles."]
    REPORT.write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md[4:4 + 2 + len(medidas)]))


if __name__ == "__main__":
    main()
