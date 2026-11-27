"""65 · Capacidad institucional — Medición de Desempeño Municipal (DNP).

Fuente: datos.gov.co `nkjx-rsq7` (DNP — Medición del Desempeño Municipal), indicador
"MDM" (0–100), último año disponible (2020), con DIVIPOLA en `codigo_entidad`.
También guarda los componentes de gestión y resultados.

Salida: data/warehouse/capacidad.parquet
"""
import pandas as pd
import requests

from common import WAREHOUSE, to_divipola

API = "https://www.datos.gov.co/resource/nkjx-rsq7.json"
IND = {"MDM": "mdm", "Componente de gestión": "mdm_gestion", "Componente de resultados": "mdm_resultados"}


def main():
    filas = []
    for ind in IND:
        r = requests.get(API, params={"$where": f"indicador='{ind}'", "$limit": 50000}, timeout=120)
        r.raise_for_status()
        filas += r.json()
    d = pd.DataFrame(filas)
    d["anio"] = d.anio.astype(int)
    ultimo = d.anio.max()
    d = d[d.anio == ultimo]
    d["divipola"] = d.codigo_entidad.map(to_divipola)
    d["dato"] = pd.to_numeric(d.dato, errors="coerce")
    out = d.pivot_table(index="divipola", columns="indicador", values="dato").rename(columns=IND).reset_index()
    grupo = d[d.indicador == "MDM"].set_index("divipola")["etiqueta"] if "etiqueta" in d else None
    if grupo is not None:
        out["mdm_grupo"] = out.divipola.map(grupo)
    out["mdm_anio"] = ultimo
    validos = set(pd.read_parquet(WAREHOUSE / "municipios.parquet", columns=["divipola"]).divipola)
    out = out[out.divipola.isin(validos)]
    out.to_parquet(WAREHOUSE / "capacidad.parquet", index=False)
    print(f"[OK] capacidad.parquet · MDM {ultimo}: {out.mdm.notna().sum()} municipios "
          f"(media {out.mdm.mean():.1f}, rango {out.mdm.min():.1f}–{out.mdm.max():.1f})")


if __name__ == "__main__":
    main()
