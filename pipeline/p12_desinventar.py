"""12 · Registro histórico de desastres — DesInventar Colombia (UNDRR / OSSO / LA RED).

Fuente: https://www.desinventar.net/DesInventar/download/DI_export_col.zip
Base de datos de pérdidas por desastre a nivel municipal desde 1914, compilada de prensa
y reportes oficiales. Cada ficha cita su fuente (campo `fuentes`).

Se lee el XML (~550 MB) en streaming y se conservan solo las fichas.
Salida: data/warehouse/desinventar.parquet
"""
import xml.etree.ElementTree as ET
import zipfile

import pandas as pd
import requests

from common import RAW, WAREHOUSE, norm_txt, to_divipola

URL = "https://www.desinventar.net/DesInventar/download/DI_export_col.zip"
DIR = RAW / "desinventar"
CAMPOS_NUM = ["fechano", "fechames", "fechadia", "muertos", "heridos", "desaparece", "afectados",
              "damnificados", "vivdest", "vivafec", "evacuados", "nhectareas"]
CAMPOS_TXT = ["serial", "level0", "level1", "name0", "name1", "evento", "lugar", "causa", "fuentes",
              "glide", "magnitud2", "di_comments"]

# Eventos DesInventar → categoría del sistema (climáticas + geológicas para la línea de tiempo)
CATEGORIA = {
    "INUNDACION": "inundacion", "AVENIDA TORRENCIAL": "avenida_torrencial", "ALUVION": "avenida_torrencial",
    "DESLIZAMIENTO": "mov_masa", "LLUVIAS": "tormenta", "VENDAVAL": "tormenta", "TEMPESTAD": "tormenta",
    "GRANIZADA": "tormenta", "TORMENTA ELECTRICA": "tormenta", "HELADA": "tormenta", "NEVADA": "tormenta",
    "SEQUIA": "sequia", "INCENDIO FORESTAL": "incendio_forestal", "HURACAN": "ciclon",
    "MAREJADA": "costero", "CAMBIO LINEA DE COSTA": "costero", "EROSION": "mov_masa",
    "SISMO": "sismo", "ACTIVIDAD VOLCANICA": "volcanico", "TSUNAMI": "tsunami", "MARETAZO": "tsunami",
    "LICUACION": "sismo",
}


def descargar():
    z = DIR / "DI_export_col.zip"
    xml = DIR / "ext" / "DI_export_col.xml"
    if not xml.exists():
        DIR.mkdir(parents=True, exist_ok=True)
        if not z.exists():
            z.write_bytes(requests.get(URL, timeout=600).content)
        zipfile.ZipFile(z).extractall(DIR / "ext")
    return xml


def main():
    xml = descargar()
    filas, en_fichas = [], False
    for ev, el in ET.iterparse(xml, events=("start", "end")):
        if ev == "start" and el.tag == "fichas":
            en_fichas = True
        elif ev == "end" and el.tag == "fichas":
            break
        elif ev == "end" and el.tag == "TR" and en_fichas:
            r = {c: (el.findtext(c) or "").strip() for c in CAMPOS_TXT + CAMPOS_NUM}
            filas.append(r)
            el.clear()
    d = pd.DataFrame(filas)
    for c in CAMPOS_NUM:
        d[c] = pd.to_numeric(d[c], errors="coerce").fillna(0).clip(lower=0)
    d["anio"] = d.fechano.astype(int)
    d["fecha"] = pd.to_datetime(dict(year=d.fechano, month=d.fechames.clip(1, 12).replace(0, 1),
                                     day=d.fechadia.clip(1, 31).replace(0, 1)), errors="coerce")
    d["divipola"] = d.level1.map(to_divipola)
    d["evento_norm"] = d.evento.map(norm_txt)
    d["categoria"] = d.evento_norm.map(CATEGORIA).fillna("otro")
    d["di_comments"] = d.di_comments.str.slice(0, 400)
    d.to_parquet(WAREHOUSE / "desinventar.parquet", index=False)
    print(f"[OK] desinventar.parquet: {len(d):,} fichas {d.anio.min()}–{d.anio.max()}")
    print(d.categoria.value_counts().head(12).to_string())


if __name__ == "__main__":
    main()
