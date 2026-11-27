"""05 · Población municipal por área (DANE, proyecciones CNPV 2018, 2018–2042).

Salida: data/warehouse/poblacion.parquet
Columnas: divipola, anio, pob_total, pob_cabecera, pob_rural
"""
import pandas as pd
import requests

from common import RAW, WAREHOUSE, to_divipola, norm_txt

URL = ("https://www.dane.gov.co/files/censo2018/proyecciones-de-poblacion/"
       "Municipal/PPED-AreaMun-2018-2042_VP.xlsx")
XLSX = RAW / "dane" / "PPED-AreaMun-2018-2042_VP.xlsx"


def main():
    if not XLSX.exists():
        XLSX.parent.mkdir(parents=True, exist_ok=True)
        XLSX.write_bytes(requests.get(URL, headers={"User-Agent": "Mozilla/5.0"}, timeout=300).content)

    d = pd.read_excel(XLSX, sheet_name="PobMunicipalxÁrea", header=None)
    h = next(i for i in range(20) if "DPMP" in d.iloc[i].astype(str).tolist())
    d.columns = [norm_txt(str(c)) for c in d.iloc[h]]
    d = d.iloc[h + 1:]
    # Ojo: en el XLSX del DANE los encabezados están corridos; el código municipal
    # (5 dígitos) queda bajo "MPIO" y el nombre bajo "DPMP".
    d = d[["MPIO", "ANO", "AREA GEOGRAFICA", "TOTAL"]].dropna()
    d["divipola"] = d["MPIO"].map(to_divipola)
    d["area"] = d["AREA GEOGRAFICA"].map(norm_txt)
    d["anio"] = d["ANO"].astype(int)
    d["TOTAL"] = pd.to_numeric(d["TOTAL"], errors="coerce")

    d = d.rename(columns={"TOTAL": "valor"})
    etiquetas = {"TOTAL": "pob_total", "CABECERA MUNICIPAL": "pob_cabecera",
                 "CENTROS POBLADOS Y RURAL DISPERSO": "pob_rural"}
    d = d[d["area"].isin(etiquetas)]
    d["var"] = d["area"].map(etiquetas)
    out = (d.groupby(["divipola", "anio", "var"])["valor"].sum()
             .unstack("var").reset_index()[["divipola", "anio", *etiquetas.values()]])
    out.columns.name = None
    out.to_parquet(WAREHOUSE / "poblacion.parquet", index=False)
    print(f"[OK] poblacion.parquet: {out.divipola.nunique()} municipios, años {out.anio.min()}–{out.anio.max()}")


if __name__ == "__main__":
    main()
