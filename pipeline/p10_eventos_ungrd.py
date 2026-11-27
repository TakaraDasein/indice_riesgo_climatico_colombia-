"""10 · Eventos de emergencia UNGRD unificados.

Fuentes:
  - API Socrata datos.gov.co `wwkg-r6te` (2019–2022, con afectación)
  - Reportes XLS UNGRD `data/raw/ungrd_xls/emergencias_YYYY.xls` (2023+)
    (2022.xls está cifrado; 2022 se toma de la API)

Salidas:
  data/warehouse/eventos.parquet          eventos válidos (DIVIPOLA en límites)
  data/warehouse/eventos_rechazados.csv   filas descartadas con motivo
"""
import pandas as pd
import requests

from common import RAW, WAREHOUSE, categorizar, norm_txt, to_divipola

API = "https://www.datos.gov.co/resource/wwkg-r6te.json"
API_CACHE = RAW / "ungrd_api_full.parquet"
CAMPOS = ["fallecidos", "heridos", "desaparecidos", "personas", "familias",
          "viviendas_destruidas", "viviendas_averiadas", "hectareas"]


def desde_api() -> pd.DataFrame:
    if API_CACHE.exists():
        return pd.read_parquet(API_CACHE)
    rows, off = [], 0
    while True:
        b = requests.get(API, params={"$limit": 50000, "$offset": off,
                                      "$order": ":id"}, timeout=120).json()
        rows += b
        off += len(b)
        print(f"  API: {off} filas")
        if len(b) < 50000:
            break
    d = pd.DataFrame(rows)
    d.to_parquet(API_CACHE, index=False)
    return d


def dedup_fila_completa(d: pd.DataFrame, nombre: str) -> pd.DataFrame:
    """La fuente tiene filas idénticas en TODAS las columnas (p.ej. 2022 cargado 2 veces
    en wwkg-r6te). Solo se quitan copias exactas, nunca eventos distintos del mismo día."""
    n = len(d)
    d = d.drop_duplicates()
    print(f"  {nombre}: {n - len(d)} filas duplicadas exactas eliminadas")
    return d


XLS_MAP = {  # primera ocurrencia de cada encabezado
    "FECHA": "fecha", "DEPARTAMENTO": "departamento", "MUNICIPIO": "municipio",
    "EVENTO": "evento", "CODIFICACION SEGUN DIVIPOLA": "divipola",
    "PERSONAS": "personas", "FAMILIAS": "familias", "MUERTOS": "fallecidos",
    "HERIDOS": "heridos", "DESAPA.": "desaparecidos", "VIV.DESTRU.": "viviendas_destruidas",
    "VIV.AVER.": "viviendas_averiadas", "HECTAREAS": "hectareas",
}


def desde_xls() -> pd.DataFrame:
    out = []
    for f in sorted((RAW / "ungrd_xls").glob("emergencias_*.xls")):
        try:
            d = pd.read_excel(f, sheet_name="REPORTE DE EMERGENCIAS", header=None)
        except Exception as e:  # p.ej. 2022 cifrado
            print(f"  [OMITIDO] {f.name}: {e}")
            continue
        h = next(i for i in range(20) if {"FECHA", "EVENTO"} <= set(d.iloc[i].astype(str).map(norm_txt)))
        heads = d.iloc[h].astype(str).map(norm_txt).tolist()
        cols = {}
        for i, c in enumerate(heads):
            if c in XLS_MAP and XLS_MAP[c] not in cols.values():
                cols[i] = XLS_MAP[c]
        x = dedup_fila_completa(d.iloc[h + 1:], f.name).iloc[:, list(cols)].rename(columns=cols)
        x["fuente"] = f"UNGRD {f.name}"
        out.append(x.dropna(subset=["fecha", "evento"]))
        print(f"  XLS {f.name}: {len(out[-1])} filas")
    return pd.concat(out, ignore_index=True) if out else pd.DataFrame()


def main():
    api = dedup_fila_completa(desde_api(), "API")
    api = api[["fecha", "departamento", "municipio", "evento", "divipola", *CAMPOS]].assign(
        fuente="datos.gov.co/wwkg-r6te")
    xls = desde_xls()
    api["fecha"] = pd.to_datetime(api["fecha"], errors="coerce")
    xls["fecha"] = pd.to_datetime(xls["fecha"], errors="coerce")
    # Evitar solapamiento: XLS solo para años que la API no cubre
    xls = xls[xls["fecha"].dt.year > api["fecha"].dt.year.max()]
    ev = pd.concat([api, xls], ignore_index=True)

    for c in CAMPOS:
        ev[c] = pd.to_numeric(ev[c], errors="coerce").fillna(0)
    ev["evento"] = ev["evento"].map(norm_txt)
    ev["categoria"] = ev["evento"].map(categorizar)
    ev["divipola"] = ev["divipola"].map(to_divipola)
    ev["anio"] = ev["fecha"].dt.year

    validos = set(pd.read_parquet(WAREHOUSE / "municipios.parquet", columns=["divipola"]).divipola)
    motivo = pd.Series(pd.NA, index=ev.index, dtype="object")
    motivo[ev["fecha"].isna()] = "fecha_invalida"
    motivo[motivo.isna() & ev["divipola"].isna()] = "divipola_vacio"
    motivo[motivo.isna() & ~ev["divipola"].isin(validos)] = "divipola_fuera_de_mgn"
    rech = ev[motivo.notna()].assign(motivo=motivo[motivo.notna()])
    ev = ev[motivo.isna()]


    cols = ["fecha", "anio", "divipola", "departamento", "municipio", "evento", "categoria", *CAMPOS, "fuente"]
    ev[cols].to_parquet(WAREHOUSE / "eventos.parquet", index=False)
    rech.to_csv(WAREHOUSE / "eventos_rechazados.csv", index=False)
    print(f"[OK] eventos.parquet: {len(ev)} eventos "
          f"{ev.anio.min()}–{ev.anio.max()}; rechazados: {len(rech)}")
    print(rech["motivo"].value_counts().to_string())


if __name__ == "__main__":
    main()
