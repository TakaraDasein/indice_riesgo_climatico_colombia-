"""00 · Límites municipales (MGN DANE vía HDX/OCHA, 1.122 municipios).

Salida: data/warehouse/municipios.parquet  (GeoParquet, EPSG:4326)
Columnas: divipola, municipio, cod_dpto, departamento, area_km2, geometry
"""
import zipfile

import geopandas as gpd
import requests

from common import RAW, WAREHOUSE, to_divipola

URL = (
    "https://data.humdata.org/dataset/50ea7fee-f9af-45a7-8a52-abb9c790a0b6"
    "/resource/32fba556-0109-4d1c-84cb-c8abddf7775b/download/"
    "col-administrative-divisions-shapefiles.zip"
)
ZIP = RAW / "col-admin-shapefiles.zip"
SHP_DIR = RAW / "shapefiles"


def main():
    if not any(SHP_DIR.glob("*adm2*.shp")):
        if not ZIP.exists():
            print("Descargando límites HDX…")
            ZIP.write_bytes(requests.get(URL, timeout=300).content)
        zipfile.ZipFile(ZIP).extractall(SHP_DIR)

    shp = next(SHP_DIR.glob("*adm2*.shp"))
    g = gpd.read_file(shp)
    g = g.rename(columns={"ADM2_ES": "municipio", "ADM1_ES": "departamento"})
    g["divipola"] = g["ADM2_PCODE"].map(to_divipola)
    g["cod_dpto"] = g["divipola"].str[:2]
    g = g.to_crs(4326)
    # Área en proyección equiárea (MAGNA-SIRGAS / Origen Nacional, EPSG:9377)
    g["area_km2"] = (g.to_crs(9377).area / 1e6).round(2)
    g = g[["divipola", "municipio", "cod_dpto", "departamento", "area_km2", "geometry"]]

    assert g["divipola"].notna().all(), "PCODE inválido en límites"
    assert g["divipola"].is_unique, "DIVIPOLA duplicado en límites"
    g.to_parquet(WAREHOUSE / "municipios.parquet")
    print(f"[OK] municipios.parquet: {len(g)} municipios, {g.area_km2.sum():,.0f} km²")


if __name__ == "__main__":
    main()
