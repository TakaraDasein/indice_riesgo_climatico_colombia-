"""10 · Eventos de emergencia UNGRD unificados, 2016 – oct. 2026.

Una fuente PRINCIPAL por año (para no contar dos veces) y las demás como contraste:
  2016–2018  OCHA Colombia · histórico UNGRD en HDX (`colombia-desastres-naturales`)
  2019–2022  API datos.gov.co `wwkg-r6te` (2022 venía duplicado: se deduplica)
  2023–2024  Reportes XLS UNGRD (`data/raw/ungrd_xls`; 2022.xls cifrado) — contraste: API `rgre-6ak4`
  2025       API datos.gov.co `2343-nuqp` (Emergencias UNGRD V2) — contraste: OCHA
  2026       OCHA (corte 2026-10-05)
Reporte de comparación entre fuentes: docs/reportes/comparacion_fuentes.md

Salidas:
  data/warehouse/eventos.parquet          eventos válidos (DIVIPOLA en límites)
  data/warehouse/eventos_rechazados.csv   filas descartadas con motivo
"""
import pandas as pd
import requests

from common import RAW, ROOT, WAREHOUSE, categorizar, norm_txt, to_divipola

ALIAS = {"BOGOTA D C": "BOGOTA", "BOGOTA DC": "BOGOTA", "SAN ANDRES PROVIDENCIA Y SANTA CATALINA": "SAN ANDRES",
         "ARCHIPIELAGO DE SAN ANDRES PROVIDENCIA Y SANTA CATALINA": "SAN ANDRES", "VALLE": "VALLE DEL CAUCA",
         "NORTE SANTANDER": "NORTE DE SANTANDER", "GUAJIRA": "LA GUAJIRA"}


def clave_nombre(s) -> str:
    """Nombre normalizado para cruzar por texto: sin tildes, sin puntuación ni sufijos."""
    import re
    s = re.sub(r"[^A-Z ]", " ", norm_txt(s))
    s = re.sub(r"\s+", " ", s).strip()
    return ALIAS.get(s, s)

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
    return pd.concat(out, ignore_index=True) if out else pd.DataFrame(columns=["fecha", "evento", "fuente"])


OCHA_URL = ("https://data.humdata.org/dataset/508745d1-be70-462c-bd80-4809a48ad675/resource/"
            "672bf7a0-0996-4bcf-8524-b091ee8a373d/download/historico_ungrd_2016_2026_corte_20261005.xlsx")
OCHA_XLSX = RAW / "ocha" / "historico_ungrd_2016_2026.xlsx"
OCHA_MAP = {"FECHA": "fecha", "DEPARTAMENTO": "departamento", "MUNICIPIO": "municipio", "EVENTO": "evento",
            "CODIFICACION SEGUN DIVIPOLA": "divipola", "MUERTOS": "fallecidos", "HERIDOS": "heridos",
            "DESAPA.": "desaparecidos", "PERSONAS": "personas", "FAMILIAS": "familias",
            "VIV.DESTRU.": "viviendas_destruidas", "VIV.AVER.": "viviendas_averiadas", "HECTAREAS": "hectareas"}
SOCRATA_MAP = {  # Emergencias UNGRD V2 (2343-nuqp) y 2023–2024 (rgre-6ak4)
    "codificaci_n_segun_divipola": "divipola", "muertos": "fallecidos", "desapa": "desaparecidos",
    "viv_destru": "viviendas_destruidas", "viv_aver": "viviendas_averiadas"}


def desde_ocha() -> pd.DataFrame:
    if not OCHA_XLSX.exists():
        OCHA_XLSX.parent.mkdir(parents=True, exist_ok=True)
        OCHA_XLSX.write_bytes(requests.get(OCHA_URL, timeout=300).content)
    d = pd.read_excel(OCHA_XLSX)
    d.columns = [norm_txt(str(c)) for c in d.columns]
    d = dedup_fila_completa(d, "OCHA").rename(columns=OCHA_MAP)
    return d[[c for c in OCHA_MAP.values() if c in d]].assign(fuente="OCHA/HDX histórico UNGRD")


def desde_socrata(dataset: str) -> pd.DataFrame:
    cache = RAW / f"ungrd_{dataset}.parquet"
    if not cache.exists():
        rows, off = [], 0
        while True:
            b = requests.get(f"https://www.datos.gov.co/resource/{dataset}.json",
                             params={"$limit": 50000, "$offset": off, "$order": ":id"}, timeout=180).json()
            rows += b
            off += len(b)
            if len(b) < 50000:
                break
        pd.DataFrame(rows).to_parquet(cache, index=False)
    d = dedup_fila_completa(pd.read_parquet(cache), dataset).rename(columns=SOCRATA_MAP)
    return d[[c for c in ["fecha", "departamento", "municipio", "evento", "divipola", *CAMPOS] if c in d]] \
        .assign(fuente=f"datos.gov.co/{dataset}")


def comparar(fuentes: dict[str, pd.DataFrame], principal: dict[int, str]):
    """Eventos climáticos y personas afectadas por año y fuente → reporte markdown."""
    filas = []
    for nombre, d in fuentes.items():
        x = d.assign(anio=pd.to_datetime(d.fecha, errors="coerce").dt.year,
                     cat=d.evento.map(norm_txt).map(categorizar),
                     personas=pd.to_numeric(d.get("personas"), errors="coerce"))
        x = x[~x.cat.isin(["no_climatico", "geologico"])]
        g = x.groupby("anio").agg(eventos=("cat", "size"), personas=("personas", "sum")).reset_index()
        filas.append(g.assign(fuente=nombre))
    t = pd.concat(filas)
    ev = t.pivot_table(index="anio", columns="fuente", values="eventos").fillna(0).astype(int)
    md = ["# Comparación de fuentes de emergencias (eventos climáticos por año)\n",
          "_Generado por `pipeline/p10_eventos_ungrd.py`. En **negrita**, la fuente usada en el sistema._\n",
          "| Año | " + " | ".join(ev.columns) + " |", "|---|" + "---:|" * len(ev.columns)]
    for a, r in ev.iterrows():
        md.append(f"| {a} | " + " | ".join(
            (f"**{v:,}**" if principal.get(a) == c else (f"{v:,}" if v else "—")) for c, v in r.items()) + " |")
    md += ["\nLas diferencias entre fuentes para un mismo año se deben a cortes de fecha distintos, a "
           "duplicados en la fuente (p.ej. `wwkg-r6te` 2022) y a filtros propios de cada consolidado.\n"]
    (ROOT / "docs" / "reportes" / "comparacion_fuentes.md").write_text("\n".join(md) + "\n", encoding="utf-8")


def main():
    api = dedup_fila_completa(desde_api(), "API")
    api = api[["fecha", "departamento", "municipio", "evento", "divipola", *CAMPOS]].assign(
        fuente="datos.gov.co/wwkg-r6te")
    fuentes = {"OCHA/HDX": desde_ocha(), "wwkg-r6te": api, "XLS UNGRD": desde_xls(),
               "rgre-6ak4": desde_socrata("rgre-6ak4"), "2343-nuqp": desde_socrata("2343-nuqp")}
    for d in fuentes.values():
        d["fecha"] = pd.to_datetime(d["fecha"], errors="coerce")
    principal = {**{a: "OCHA/HDX" for a in (2016, 2017, 2018, 2026)},
                 **{a: "wwkg-r6te" for a in range(2019, 2023)},
                 **{a: "XLS UNGRD" for a in (2023, 2024)}, 2025: "2343-nuqp"}
    # Sin XLS locales (p.ej. en GitHub Actions, donde data/raw no se versiona) → API equivalente rgre-6ak4
    if fuentes["XLS UNGRD"].empty:
        print("  [!] Sin XLS UNGRD: 2023–2024 se toman de datos.gov.co/rgre-6ak4")
        principal.update({2023: "rgre-6ak4", 2024: "rgre-6ak4"})
    comparar(fuentes, principal)
    ev = pd.concat([d[d.fecha.dt.year.map(principal) == n] for n, d in fuentes.items()], ignore_index=True)

    for c in CAMPOS:
        ev[c] = pd.to_numeric(ev[c], errors="coerce").fillna(0)
    ev["evento"] = ev["evento"].map(norm_txt)
    ev["categoria"] = ev["evento"].map(categorizar)
    ev["divipola"] = ev["divipola"].map(to_divipola)
    ev["anio"] = ev["fecha"].dt.year

    # ── Verificación código ↔ nombre ─────────────────────────────────────────
    # 2343-nuqp trae la columna DIVIPOLA corrida (autollenado: 20045, 20046, 20047… para
    # municipios de distintos departamentos). Se valida que el código corresponda al
    # departamento del registro; si no, se reasigna por (departamento, municipio) contra el MGN.
    mgn = pd.read_parquet(WAREHOUSE / "municipios.parquet", columns=["divipola", "municipio", "departamento"])
    mgn["d"], mgn["m"] = mgn.departamento.map(clave_nombre), mgn.municipio.map(clave_nombre)
    por_nombre = {(d, m): c for d, m, c in zip(mgn.d, mgn.m, mgn.divipola)}
    nombre_de = dict(zip(mgn.divipola, zip(mgn.d, mgn.m)))
    ev["_d"], ev["_m"] = ev.departamento.map(clave_nombre), ev.municipio.map(clave_nombre)
    # coincide si el código existe y su (depto, municipio) en el MGN es el del registro;
    # solo se reasigna cuando el nombre sí se encuentra en el MGN (si no, se conserva el código)
    coincide = [nombre_de.get(c) == (d, m) for c, d, m in zip(ev.divipola, ev._d, ev._m)]
    reasig = ev.loc[[not x for x in coincide]].apply(lambda r: por_nombre.get((r._d, r._m)), axis=1)
    ok_reasig = reasig.notna()
    ev.loc[reasig.index[ok_reasig], "divipola"] = reasig[ok_reasig]
    ev["divipola_reasignado"] = False
    ev.loc[reasig.index[ok_reasig], "divipola_reasignado"] = True
    print("  DIVIPOLA reasignados por nombre:", ev.groupby("fuente").divipola_reasignado.sum().to_dict())

    validos = set(mgn.divipola)
    motivo = pd.Series(pd.NA, index=ev.index, dtype="object")
    motivo[ev["fecha"].isna()] = "fecha_invalida"
    motivo[motivo.isna() & ev["divipola"].isna()] = "divipola_vacio"
    motivo[motivo.isna() & ~ev["divipola"].isin(validos)] = "divipola_fuera_de_mgn"
    rech = ev[motivo.notna()].assign(motivo=motivo[motivo.notna()])
    ev = ev[motivo.isna()]


    cols = ["fecha", "anio", "divipola", "departamento", "municipio", "evento", "categoria", *CAMPOS, "fuente",
            "divipola_reasignado"]
    ev[cols].to_parquet(WAREHOUSE / "eventos.parquet", index=False)
    rech.to_csv(WAREHOUSE / "eventos_rechazados.csv", index=False)
    print(f"[OK] eventos.parquet: {len(ev)} eventos "
          f"{ev.anio.min()}–{ev.anio.max()}; rechazados: {len(rech)}")
    print(rech["motivo"].value_counts().to_string())


if __name__ == "__main__":
    main()
