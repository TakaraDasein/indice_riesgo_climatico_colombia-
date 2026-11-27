"""Utilidades compartidas del pipeline: rutas, normalización de texto y DIVIPOLA."""
from __future__ import annotations

import re
import unicodedata
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
WAREHOUSE = ROOT / "data" / "warehouse"
REPORTS = ROOT / "docs" / "reportes"
for _d in (WAREHOUSE, REPORTS):
    _d.mkdir(parents=True, exist_ok=True)


def norm_txt(s) -> str:
    """Mayúsculas, sin tildes, espacios colapsados."""
    if not isinstance(s, str):
        return ""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", s).strip().upper()


def to_divipola(x) -> str | None:
    """Convierte 5001, '5001', 5001.0, 'CO05001', '05001' → '05001'. None si no es válido."""
    if x is None or (isinstance(x, float) and pd.isna(x)):
        return None
    s = str(x).strip().upper().removeprefix("CO")
    s = re.sub(r"\.0+$", "", s)
    if not s.isdigit():
        return None
    s = s.zfill(5)
    return s if len(s) == 5 else None


# ── Clasificación de eventos UNGRD ──────────────────────────────────────────
# Categoría climática → entra al índice. 'geologico' → solo línea de tiempo.
# 'no_climatico' → se conserva en el warehouse pero no se usa en el índice.
EVENTO_A_CATEGORIA = {
    "INUNDACION": "inundacion",
    "CRECIENTE SUBITA": "inundacion",
    "AVENIDA TORRENCIAL": "avenida_torrencial",
    "MOVIMIENTO EN MASA": "mov_masa",
    "DESLIZAMIENTO": "mov_masa",
    "EROSION": "mov_masa",
    "REMOCION EN MASA": "mov_masa",
    "INCENDIO FORESTAL": "incendio_forestal",
    "INCENDIO DE COBERTURA VEGETAL": "incendio_forestal",
    "SEQUIA": "sequia",
    "DESABASTECIMIENTO DE AGUA": "sequia",
    "RACIONAMIENTO": "sequia",
    "VENDAVAL": "tormenta",
    "TEMPORAL": "tormenta",
    "LLUVIAS": "tormenta",
    "GRANIZADA": "tormenta",
    "TORMENTA ELECTRICA": "tormenta",
    "HELADA": "tormenta",
    "ONDA TROPICAL": "ciclon",
    "CICLON TROPICAL: DEPRESION/TORMENTA/HURACAN": "ciclon",
    "CICLON, TROPICAL, DEPRESION/TORMENTA/HURACAN": "ciclon",
    "EROSION COSTERA": "costero",
    "OLEAJE": "costero",
    "SISMO": "geologico",
    "ACTIVACION VOLCANICA": "geologico",
    "DIAPIRISMO": "geologico",
}

CATEGORIAS_CLIMATICAS = [
    "inundacion", "avenida_torrencial", "mov_masa", "incendio_forestal",
    "sequia", "tormenta", "ciclon", "costero",
]


def categorizar(evento: str) -> str:
    return EVENTO_A_CATEGORIA.get(norm_txt(evento), "no_climatico")
