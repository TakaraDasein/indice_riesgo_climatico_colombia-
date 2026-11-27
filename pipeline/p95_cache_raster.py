"""95 · Descarga y empaqueta las capas ráster para la base de datos estática.

El sitio es 100 % estático: nada se pide en vivo a servidores externos. Este paso
descarga, para Colombia, teselas XYZ 256 px y las empaqueta en PMTiles ráster:

  - Capas temáticas del IDEAM (catalogo_capas.py, modo "raster"), z5–10, vía MapServer/export
  - Relieve (Mapzen Terrain Tiles, codificación Terrarium), z3–10
  - Leyendas oficiales de cada capa ráster (JSON del servicio /legend)

Salidas:
  data/warehouse/raster/<id>/{z}/{x}/{y}.png   caché de descarga (reanudable)
  frontend/public/tiles/<id>.pmtiles           un archivo por capa
  frontend/public/data/leyendas/<id>.json
Uso: python p95_cache_raster.py [id ...]     (id "relieve" para el DEM)
"""
import io
import json
import math
import sqlite3
import sys
from concurrent.futures import ThreadPoolExecutor

import geopandas as gpd
from PIL import Image
from pmtiles.convert import mbtiles_to_pmtiles
from shapely.geometry import box

import arcgis
from catalogo_capas import CAPAS
from common import ROOT, WAREHOUSE

CACHE = WAREHOUSE / "raster"
TILES = ROOT / "frontend" / "public" / "tiles"
LEYENDAS = ROOT / "frontend" / "public" / "data" / "leyendas"
R = 6378137.0
DEM_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
ZOOM = {"tematica": (5, 10), "relieve": (3, 10)}


def tile_bbox_3857(x, y, z):
    span = 2 * math.pi * R / 2 ** z
    xmin = -math.pi * R + x * span
    ymax = math.pi * R - y * span
    return xmin, ymax - span, xmin + span, ymax


def tiles_colombia(z, pais_3857):
    minx, miny, maxx, maxy = pais_3857.bounds
    span = 2 * math.pi * R / 2 ** z
    x0, x1 = int((minx + math.pi * R) // span), int((maxx + math.pi * R) // span)
    y0, y1 = int((math.pi * R - maxy) // span), int((math.pi * R - miny) // span)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            if box(*tile_bbox_3857(x, y, z)).intersects(pais_3857):
                yield x, y


def descargar(capa_id, url_de, zmin, zmax, pais, opaca=False):
    trabajos = [(z, x, y) for z in range(zmin, zmax + 1) for x, y in tiles_colombia(z, pais)]
    print(f"[↓] {capa_id}: {len(trabajos)} teselas z{zmin}–{zmax}")

    def bajar(t):
        z, x, y = t
        dst = CACHE / capa_id / str(z) / str(x) / f"{y}.png"
        if dst.exists():
            return "ya"
        for intento in range(4):
            try:
                r = arcgis.S.get(url_de(z, x, y), timeout=180)
                r.raise_for_status()
                im = Image.open(io.BytesIO(r.content))
                im.load()
                break
            except Exception:  # noqa: BLE001
                if intento == 3:
                    return "error"
        dst.parent.mkdir(parents=True, exist_ok=True)
        if not opaca and im.convert("RGBA").getchannel("A").getbbox() is None:
            dst.write_bytes(b"")  # marcador de tesela vacía (no se empaqueta)
            return "vacia"
        im.save(dst, optimize=True)
        return "ok"

    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(bajar, trabajos))
    print(f"    " + ", ".join(f"{k}={res.count(k)}" for k in ("ok", "ya", "vacia", "error")))
    return res.count("error") == 0


def empaquetar(capa_id, nombre, zmin, zmax, tipo="overlay"):
    """Carpeta XYZ → MBTiles (sqlite, TMS) → PMTiles."""
    mb = CACHE / f"{capa_id}.mbtiles"
    mb.unlink(missing_ok=True)
    con = sqlite3.connect(mb)
    con.execute("CREATE TABLE metadata (name TEXT, value TEXT)")
    con.execute("CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB)")
    con.executemany("INSERT INTO metadata VALUES (?,?)", [
        ("name", nombre), ("format", "png"), ("type", tipo), ("minzoom", str(zmin)), ("maxzoom", str(zmax)),
        ("bounds", "-79.1,-4.3,-66.8,13.6"), ("center", "-73.5,4.5,5")])
    n = 0
    for f in (CACHE / capa_id).rglob("*.png"):
        if f.stat().st_size == 0:
            continue
        z, x, y = int(f.parts[-3]), int(f.parts[-2]), int(f.stem)
        con.execute("INSERT INTO tiles VALUES (?,?,?,?)", (z, x, (2 ** z - 1) - y, f.read_bytes()))
        n += 1
    con.commit()
    con.close()
    dst = TILES / f"{capa_id}.pmtiles"
    dst.unlink(missing_ok=True)
    mbtiles_to_pmtiles(str(mb), str(dst), maxzoom=zmax)
    mb.unlink()
    print(f"[OK] tiles/{dst.name}: {n} teselas, {dst.stat().st_size / 1e6:.1f} MB")


def main(ids):
    TILES.mkdir(parents=True, exist_ok=True)
    LEYENDAS.mkdir(parents=True, exist_ok=True)
    pais = gpd.read_parquet(WAREHOUSE / "municipios.parquet").to_crs(3857).union_all().buffer(20000)

    if not ids or "relieve" in ids:
        zmin, zmax = ZOOM["relieve"]
        if descargar("relieve", lambda z, x, y: DEM_URL.format(z=z, x=x, y=y), zmin, zmax, pais, opaca=True):
            empaquetar("relieve", "Relieve Terrarium", zmin, zmax, tipo="baselayer")

    for c in CAPAS:
        if c["modo"] != "raster" or (ids and c["id"] not in ids):
            continue
        plantilla = arcgis.url_teselas_export(c["url"], c.get("capa_raster")).replace("512,512", "256,256")
        url_de = lambda z, x, y, p=plantilla: p.replace(
            "{bbox-epsg-3857}", ",".join(f"{v:.2f}" for v in tile_bbox_3857(x, y, z)))
        zmin, zmax = ZOOM["tematica"]
        ok = descargar(c["id"], url_de, zmin, zmax, pais)
        if ok:
            empaquetar(c["id"], c["nombre"], zmin, zmax)
        else:
            print(f"[!] {c['id']}: hubo errores; vuelva a correr para completar (es reanudable)")
        # Leyenda oficial
        leg = arcgis._get(f"{c['url']}/legend", {"f": "json"})
        capa = c.get("capa_raster")
        items = [it for l in leg.get("layers", []) if capa is None or l.get("layerId") == capa
                 for it in l.get("legend", []) if it.get("label")]
        (LEYENDAS / f"{c['id']}.json").write_text(json.dumps(
            [{"label": it["label"], "contentType": it["contentType"], "imageData": it["imageData"]} for it in items],
            ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main(set(sys.argv[1:]))
