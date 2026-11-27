"""60 · Vulnerabilidad socioeconómica — IPM Censal 2018 (DANE).

Entrada: data/processed/ipm_municipios.csv (generado por scripts/03_descargar_fuentes.py
         a partir de data/raw/ipm_censal_2018.xlsx).
Salida:  data/warehouse/vulnerabilidad.parquet
"""
import pandas as pd

from common import ROOT, WAREHOUSE, to_divipola


def main():
    ipm = pd.read_csv(ROOT / "data" / "processed" / "ipm_municipios.csv", dtype=str)
    ipm["divipola"] = ipm["cod_municipio"].map(to_divipola)
    for c in ("ipm_total", "ipm_cabecera", "ipm_rural"):
        ipm[c] = pd.to_numeric(ipm[c], errors="coerce")
    out = ipm[["divipola", "ipm_total", "ipm_cabecera", "ipm_rural"]].dropna(subset=["divipola"])
    out = out.drop_duplicates("divipola")
    out.to_parquet(WAREHOUSE / "vulnerabilidad.parquet", index=False)
    print(f"[OK] vulnerabilidad.parquet: {out.ipm_total.notna().sum()} municipios con IPM")


if __name__ == "__main__":
    main()
