"""99 · Validaciones y reporte de cobertura.

Falla (exit 1) si se rompe una regla dura. Escribe docs/reportes/cobertura.md.
"""
import sys
from datetime import date

import pandas as pd

from common import CATEGORIAS_CLIMATICAS, REPORTS, WAREHOUSE

N_MUNICIPIOS = 1122


def main():
    ind = pd.read_parquet(WAREHOUSE / "indicadores.parquet")
    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    rech = pd.read_csv(WAREHOUSE / "eventos_rechazados.csv", dtype=str)

    errores = []
    if len(ind) != N_MUNICIPIOS:
        errores.append(f"Se esperaban {N_MUNICIPIOS} municipios, hay {len(ind)}")
    if not ind.divipola.is_unique:
        errores.append("DIVIPOLA duplicado en indicadores")
    if ind.divipola.str.match(r"^\d{5}$").sum() != len(ind):
        errores.append("DIVIPOLA con formato inválido")
    if ind.pob_2025.isna().any():
        errores.append(f"{ind.pob_2025.isna().sum()} municipios sin población")
    if (ind.filter(like="tasa_") < 0).any().any():
        errores.append("Tasas negativas")

    cob = {
        "Límites (MGN)": ind.divipola.notna().sum(),
        "Población DANE 2025": ind.pob_2025.notna().sum(),
        "IPM 2018": ind.ipm_total.notna().sum(),
        "≥1 evento climático": (ind.n_climaticos > 0).sum(),
    }
    por_anio = ev.groupby(["anio", "fuente"]).size().rename("eventos").reset_index()
    por_cat = ev.categoria.value_counts()
    sin_ipm = ind[ind.ipm_total.isna()][["divipola", "municipio", "departamento"]]

    md = [f"# Reporte de cobertura de datos\n\n_Generado: {date.today()} por `pipeline/p99_validar.py`_\n",
          "## Cobertura por indicador (de 1.122 municipios)\n",
          "| Indicador | Municipios | % |", "|---|---:|---:|"]
    md += [f"| {k} | {v} | {v / N_MUNICIPIOS:.1%} |" for k, v in cob.items()]
    md += ["\n## Eventos UNGRD por año y fuente\n", "| Año | Fuente | Eventos |", "|---|---|---:|"]
    md += [f"| {r.anio} | {r.fuente} | {r.eventos:,} |" for r in por_anio.itertuples()]
    md += ["\n## Eventos por categoría\n", "| Categoría | Eventos | Entra al índice |", "|---|---:|---|"]
    md += [f"| {k} | {v:,} | {'sí' if k in CATEGORIAS_CLIMATICAS else 'no'} |" for k, v in por_cat.items()]
    md += ["\n## Eventos rechazados\n", "| Motivo | Filas |", "|---|---:|"]
    md += [f"| {k} | {v} |" for k, v in rech.motivo.value_counts().items()]
    md += ["\nDetalle en `data/warehouse/eventos_rechazados.csv`.",
           f"\n## Municipios sin IPM ({len(sin_ipm)})\n"]
    md += [f"- {r.divipola} {r.municipio} ({r.departamento})" for r in sin_ipm.itertuples()]
    md += ["\n## Validaciones\n"]
    md += [f"- ❌ {e}" for e in errores] or ["- ✅ Todas las reglas duras pasan"]

    (REPORTS / "cobertura.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print("\n".join(md[:8]))
    if errores:
        print("\n".join(errores))
        sys.exit(1)
    print("[OK] validaciones superadas → docs/reportes/cobertura.md")


if __name__ == "__main__":
    main()
