"""Prepara una actualización de la base estática: invalida SOLO los cachés de las fuentes
que cambian con el tiempo, para que `make all` las vuelva a descargar y recalcule la cadena.

Se refrescan: emergencias (OCHA/HDX, UNGRD V2 y 2023–24), focos FIRMS del año actual y el
anterior, GLIDE, IFRC, HeiGIT y las tablas derivadas. Se REUTILIZAN (no se borran): límites,
población, capas vectoriales, ráster/relieve, TerraClimate, DesInventar, MDM, WorldPop.
ONI, NOAA NCEI y USGS se consultan en cada corrida de p15 (no tienen caché).

Uso: python pipeline/actualizar.py   (luego: make all)
"""
from datetime import date

from common import RAW, WAREHOUSE

hoy = date.today().year
CACHES = [
    RAW / "ocha" / "historico_ungrd_2016_2026.xlsx",
    RAW / "ungrd_2343-nuqp.parquet",
    RAW / "ungrd_rgre-6ak4.parquet",
    RAW / "firms" / f"viirs_{hoy}.csv",
    RAW / "firms" / f"viirs_{hoy - 1}.csv",
    RAW / "hdx" / "col_glide_events.csv",
    RAW / "hdx" / "appeals_data_col.csv",
    *[RAW / "hdx" / f"COL_ADM2_{n}.csv" for n in ("vulnerability", "access", "facilities", "coping")],
    *[WAREHOUSE / f for f in ("eventos.parquet", "indicadores.parquet", "incendios.parquet",
                              "focos_calor.parquet", "heigit.parquet", "indice.parquet", "escenarios.parquet")],
]


def main():
    borrados = 0
    for f in CACHES:
        # salvaguarda: solo archivos dentro de data/raw o data/warehouse del proyecto
        if f.is_file() and (RAW in f.parents or WAREHOUSE in f.parents):
            f.unlink()
            borrados += 1
            print(f"  invalidado {f.relative_to(RAW.parent.parent)}")
    print(f"[OK] {borrados} cachés invalidados; ahora ejecute `make all`")


if __name__ == "__main__":
    main()
