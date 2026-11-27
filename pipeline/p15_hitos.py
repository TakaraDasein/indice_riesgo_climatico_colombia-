"""15 · Línea de tiempo de eventos relevantes (hitos), episodios ENSO y serie anual.

CRITERIOS DE INCLUSIÓN (un evento entra si cumple al menos uno; ver docs/METODOLOGIA.md):
  Climáticos (DesInventar 1912–2018, UNGRD 2019–2024):
    · ≥ 10 muertos, o ≥ 10.000 afectados/damnificados, o ≥ 500 viviendas destruidas.
    · Registros del mismo día, tipo y departamento se agrupan en un solo hito.
  Sismos (NOAA NCEI Significant Earthquakes + USGS):
    · magnitud ≥ 6,0 con epicentro en Colombia o a ≤ ~100 km (recuadro), o cualquier sismo con víctimas.
  Volcanes (NOAA NCEI Significant Volcanic Eruptions): erupciones con víctimas.
  ENSO (NOAA CPC, ONI): episodios con |ONI| ≥ 0,5 durante ≥ 5 trimestres móviles.
  Respuesta internacional (se enlazan como fuente adicional o entran como hito propio):
    · GLIDE (glidenumber.net, vía HDX) — identificadores globales de desastres, 1985–2026.
    · IFRC — llamamientos de emergencia y operaciones DREF de la Cruz Roja (vía HDX).
Cada hito conserva su(s) fuente(s): cita de prensa (DesInventar), URL NCEI/USGS/GLIDE/IFRC o registro UNGRD.
Desde 2016 la serie de registros es la UNGRD consolidada (p10) y DesInventar solo se usa hasta 2015.

Salida: frontend/public/data/linea_tiempo.json  (+ data/warehouse/hitos.parquet)
"""
import json

import geopandas as gpd
import numpy as np
import pandas as pd
import requests

from common import CATEGORIAS_CLIMATICAS, ROOT, WAREHOUSE

UMBRAL = dict(muertos=10, afectados=10_000, vivdest=500)
NCEI = "https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1"
USGS = "https://earthquake.usgs.gov/fdsnws/event/1/query"
ONI = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt"
BBOX = dict(minlatitude=-5.2, maxlatitude=13.5, minlongitude=-80.5, maxlongitude=-66.0)
NOMBRE = {"inundacion": "Inundación", "avenida_torrencial": "Avenida torrencial", "mov_masa": "Movimiento en masa",
          "tormenta": "Lluvias / vendaval", "sequia": "Sequía", "incendio_forestal": "Incendio forestal",
          "ciclon": "Ciclón tropical", "costero": "Evento costero", "sismo": "Sismo", "volcanico": "Erupción volcánica",
          "tsunami": "Tsunami"}
OUT = ROOT / "frontend" / "public" / "data" / "linea_tiempo.json"


def municipios():
    m = gpd.read_parquet(WAREHOUSE / "municipios.parquet")
    return m, dict(zip(m.cod_dpto, m.departamento)), dict(zip(m.divipola, m.municipio))


def hitos_registros(dptos, nom_mun):
    """DesInventar (≤2018) + UNGRD (2019+) → hitos por umbral, agrupados por día/tipo/departamento."""
    di = pd.read_parquet(WAREHOUSE / "desinventar.parquet")
    di = di[di.categoria.isin(CATEGORIAS_CLIMATICAS) & (di.anio < 2016)]  # desde 2016: UNGRD consolidada
    di = di.assign(afect=di[["afectados", "damnificados"]].max(axis=1), origen="DesInventar",
                   fuente=di.fuentes.where(di.fuentes != "", "DesInventar (sin cita)"))
    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    ev = ev[ev.categoria.isin(CATEGORIAS_CLIMATICAS)]
    ev = ev.assign(muertos=ev.fallecidos, afect=ev.personas, vivdest=ev.viviendas_destruidas,
                   origen="UNGRD", fuente="UNGRD · " + ev.fuente)
    cols = ["fecha", "categoria", "divipola", "muertos", "afect", "vivdest", "origen", "fuente"]
    r = pd.concat([di[cols], ev[cols]], ignore_index=True).dropna(subset=["fecha"])
    r["dpto"] = r.divipola.str[:2]
    g = r.groupby([r.fecha.dt.date, "categoria", "dpto"]).agg(
        muertos=("muertos", "sum"), afectados=("afect", "sum"), viviendas_destruidas=("vivdest", "sum"),
        municipios=("divipola", lambda s: sorted(set(s.dropna()))), origen=("origen", "first"),
        fuentes=("fuente", lambda s: sorted(set(s))[:5])).reset_index()
    g = g[(g.muertos >= UMBRAL["muertos"]) | (g.afectados >= UMBRAL["afectados"])
          | (g.viviendas_destruidas >= UMBRAL["vivdest"])]
    hitos = []
    for x in g.itertuples():
        mun = [m for m in x.municipios if m in nom_mun]
        lugar = nom_mun[mun[0]] if len(mun) == 1 else f"{len(mun)} municipios"
        hitos.append(dict(
            id=f"{x.fecha}-{x.categoria}-{x.dpto}", fecha=str(x.fecha), anio=int(str(x.fecha)[:4]),
            tipo=x.categoria, titulo=f"{NOMBRE[x.categoria]} · {lugar} ({dptos.get(x.dpto, x.dpto)})",
            muertos=int(x.muertos), afectados=int(x.afectados), viviendas_destruidas=int(x.viviendas_destruidas),
            magnitud=None, municipios=mun, lat=None, lon=None, origen=x.origen,
            fuentes=[{"nombre": f} for f in x.fuentes]))
    return hitos


def hitos_sismos(mun_gdf):
    """NCEI (con víctimas y daños) + USGS M≥6 en el recuadro; se deduplican por fecha ±1 día."""
    ncei = requests.get(f"{NCEI}/earthquakes", params={"country": "COLOMBIA", "minYear": 1900}, timeout=120).json()["items"]
    usgs = requests.get(USGS, params={"format": "geojson", "minmagnitude": 6, "starttime": "1900-01-01",
                                      "orderby": "time-asc", **BBOX}, timeout=120).json()["features"]
    hitos = []
    for e in ncei:
        if not e.get("year") or e["year"] < 1900:
            continue
        mag = e.get("eqMagnitude")
        if not ((mag and mag >= 6) or (e.get("deaths") or 0) >= 1):
            continue
        fecha = f"{e['year']:04d}-{(e.get('month') or 1):02d}-{(e.get('day') or 1):02d}"
        hitos.append(dict(
            id=f"ncei-eq-{e['id']}", fecha=fecha, anio=e["year"], tipo="sismo",
            titulo=f"Sismo M{mag or '?'} · {(e.get('locationName') or '').replace('COLOMBIA: ', '').title()}",
            muertos=int(e.get("deaths") or 0), afectados=int(e.get("injuries") or 0),
            viviendas_destruidas=int(e.get("housesDestroyed") or 0), magnitud=mag,
            lat=e.get("latitude"), lon=e.get("longitude"), origen="NOAA NCEI",
            fuentes=[{"nombre": "NOAA NCEI Significant Earthquake Database",
                      "url": f"https://www.ngdc.noaa.gov/hazel/view/hazards/earthquake/event-more-info/{e['id']}"}]))
    fechas_ncei = {pd.Timestamp(h["fecha"]) for h in hitos}
    for f in usgs:
        p, (lon, lat, _) = f["properties"], f["geometry"]["coordinates"]
        t = pd.to_datetime(p["time"], unit="ms")
        if any(abs((t.normalize() - x).days) <= 1 for x in fechas_ncei):
            continue
        hitos.append(dict(
            id=f"usgs-{f['id']}", fecha=t.strftime("%Y-%m-%d"), anio=t.year, tipo="sismo",
            titulo=f"Sismo M{p['mag']} · {p.get('place') or ''}", muertos=0, afectados=0, viviendas_destruidas=0,
            magnitud=p["mag"], lat=lat, lon=lon, origen="USGS",
            fuentes=[{"nombre": "USGS ComCat", "url": p.get("url")}]))
    # Municipio del epicentro (si cae en tierra colombiana)
    pts = gpd.GeoDataFrame(hitos, geometry=gpd.points_from_xy([h["lon"] for h in hitos], [h["lat"] for h in hitos]), crs=4326)
    j = gpd.sjoin(pts, mun_gdf[["divipola", "geometry"]], how="left", predicate="within")
    j = j[~j.index.duplicated()]
    for h, cod in zip(hitos, j.divipola):
        h["municipios"] = [cod] if isinstance(cod, str) else []
    return hitos


def hitos_volcanes(mun_gdf):
    items = requests.get(f"{NCEI}/volcanoes", params={"country": "Colombia"}, timeout=120).json()["items"]
    hitos = []
    for e in items:
        if not (e.get("deaths") or 0) and not (e.get("housesDestroyed") or 0):
            continue
        fecha = f"{e['year']:04d}-{(e.get('month') or 1):02d}-{(e.get('day') or 1):02d}"
        hitos.append(dict(
            id=f"ncei-vol-{e['id']}", fecha=fecha, anio=e["year"], tipo="volcanico",
            titulo=f"Erupción · {e.get('name', '').title()}", muertos=int(e.get("deaths") or 0),
            afectados=int(e.get("injuries") or 0), viviendas_destruidas=int(e.get("housesDestroyed") or 0),
            magnitud=e.get("vei"), lat=e.get("latitude"), lon=e.get("longitude"), origen="NOAA NCEI",
            municipios=[], fuentes=[{"nombre": "NOAA NCEI Significant Volcanic Eruptions",
                                     "url": f"https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/event-more-info/{e['id']}"}]))
    return hitos


GLIDE_TIPO = {"FL": "inundacion", "FF": "avenida_torrencial", "LS": "mov_masa", "SL": "mov_masa", "MS": "mov_masa",
              "EQ": "sismo", "VO": "volcanico", "DR": "sequia", "WF": "incendio_forestal", "ST": "tormenta",
              "TC": "ciclon", "CW": "tormenta", "TS": "tsunami"}
IFRC_TIPO = {"Flood": "inundacion", "Flash Flood": "avenida_torrencial", "Landslide": "mov_masa",
             "Earthquake": "sismo", "Volcanic Eruption": "volcanico", "Drought": "sequia", "Fire": "incendio_forestal",
             "Cyclone": "ciclon", "Storm Surge": "costero", "Cold Wave": "tormenta", "Tsunami": "tsunami"}
FAMILIA = {"avenida_torrencial": "inundacion", "tormenta": "inundacion", "mov_masa": "inundacion"}


def enlazar_respuesta(hitos):
    """Agrega GLIDE e IFRC: como fuente de un hito existente (mismo tipo/familia, ±15 días)
    o como hito nuevo si no hay coincidencia."""
    import html
    hdx = ROOT / "data" / "raw" / "hdx"
    extra = []
    g = pd.read_csv(hdx / "col_glide_events.csv")
    for e in g.itertuples():
        tipo = GLIDE_TIPO.get(e.event)
        if not tipo:
            continue
        extra.append(dict(
            fecha=f"{int(e.year):04d}-{int(e.month or 1):02d}-{int(e.day or 1):02d}", tipo=tipo,
            titulo=f"{NOMBRE[tipo]} · {html.unescape(str(e.location)).strip()}",
            muertos=int(e.killed or 0), afectados=int(max(e.affected or 0, e.homeless or 0)),
            fuente={"nombre": f"GLIDE {e.glidenumber}",
                    "url": f"https://glidenumber.net/glide/public/search/details.jsp?glide={e.docid}",
                    "nota": f"{int(e.killed or 0)} muertos según GLIDE" if e.killed else None}))
    a = pd.read_csv(hdx / "appeals_data_col.csv")
    for e in a.itertuples():
        tipo = IFRC_TIPO.get(getattr(e, "_4"))  # dtype.name
        if not tipo:
            continue
        monto = f"{e.amount_requested:,.0f} CHF solicitados" if e.amount_requested == e.amount_requested else ""
        extra.append(dict(
            fecha=str(e.start_date)[:10], tipo=tipo, titulo=f"{NOMBRE[tipo]} · respuesta IFRC {e.code}",
            muertos=0, afectados=0,
            fuente={"nombre": f"IFRC {e.atype_display} {e.code}", "nota": monto,
                    "url": f"https://go.ifrc.org/emergencies/{int(e.event)}" if e.event == e.event else
                           "https://go.ifrc.org/appeals/all"}))
    nuevos = 0
    for x in extra:
        fx = pd.Timestamp(x["fecha"])
        fam = FAMILIA.get(x["tipo"], x["tipo"])
        cand = [h for h in hitos if FAMILIA.get(h["tipo"], h["tipo"]) == fam
                and abs((pd.Timestamp(h["fecha"]) - fx).days) <= 15]
        if cand:
            h = max(cand, key=lambda h: (h["muertos"], h["afectados"]))
            h["fuentes"].append({k: v for k, v in x["fuente"].items() if v})
        elif x["muertos"] >= 1 or x["afectados"] >= 1000 or x["fuente"]["nombre"].startswith("IFRC"):
            hitos.append(dict(id=f"resp-{x['fuente']['nombre']}", fecha=x["fecha"], anio=fx.year, tipo=x["tipo"],
                              titulo=x["titulo"], muertos=x["muertos"], afectados=x["afectados"],
                              viviendas_destruidas=0, magnitud=None, municipios=[], lat=None, lon=None,
                              origen=x["fuente"]["nombre"].split()[0],
                              fuentes=[{k: v for k, v in x["fuente"].items() if v}]))
            nuevos += 1
    print(f"    GLIDE/IFRC: {len(extra)} registros → {len(extra) - nuevos} enlazados a hitos, {nuevos} hitos nuevos")
    return hitos


def episodios_enso():
    txt = requests.get(ONI, timeout=120).text.splitlines()[1:]
    d = pd.DataFrame([l.split() for l in txt if l.strip()], columns=["SEAS", "YR", "TOTAL", "ANOM"])
    d["YR"], d["ANOM"] = d.YR.astype(int), d.ANOM.astype(float)
    mes = {"DJF": 1, "JFM": 2, "FMA": 3, "MAM": 4, "AMJ": 5, "MJJ": 6, "JJA": 7, "JAS": 8, "ASO": 9, "SON": 10, "OND": 11, "NDJ": 12}
    d["fecha"] = pd.to_datetime(dict(year=d.YR, month=d.SEAS.map(mes), day=1))
    d["fase"] = np.select([d.ANOM >= 0.5, d.ANOM <= -0.5], ["nino", "nina"], "neutral")
    d["bloque"] = (d.fase != d.fase.shift()).cumsum()
    eps = []
    for _, b in d[d.fase != "neutral"].groupby("bloque"):
        if len(b) < 5:
            continue
        pico = b.ANOM.abs().max()
        inten = "muy fuerte" if pico >= 2 else "fuerte" if pico >= 1.5 else "moderado" if pico >= 1 else "débil"
        eps.append(dict(fase=b.fase.iloc[0], inicio=b.fecha.min().strftime("%Y-%m"),
                        fin=b.fecha.max().strftime("%Y-%m"), pico=round(float(b.ANOM.iloc[b.ANOM.abs().argmax()]), 2),
                        intensidad=inten, en_curso=bool(b.index.max() == d.index.max())))
    serie = d[["fecha", "ANOM"]].assign(fecha=d.fecha.dt.strftime("%Y-%m")).rename(columns={"ANOM": "oni"})
    return eps, serie.to_dict("records")


def serie_anual():
    di = pd.read_parquet(WAREHOUSE / "desinventar.parquet")
    di = di[di.categoria.isin(CATEGORIAS_CLIMATICAS)]
    a = di.groupby("anio").agg(registros=("serial", "size"), muertos=("muertos", "sum"),
                               afectados=("afectados", "sum"), damnificados=("damnificados", "sum"))
    a["afectados"] = a[["afectados", "damnificados"]].max(axis=1)
    a = a.drop(columns="damnificados").assign(fuente="DesInventar")
    ev = pd.read_parquet(WAREHOUSE / "eventos.parquet")
    ev = ev[ev.categoria.isin(CATEGORIAS_CLIMATICAS)]
    b = ev.groupby("anio").agg(registros=("evento", "size"), muertos=("fallecidos", "sum"),
                               afectados=("personas", "sum")).assign(fuente="UNGRD")
    s = pd.concat([a[a.index < 2016], b]).reset_index().rename(columns={"index": "anio"})
    s = s[s.anio >= 1950]
    return [{k: (int(v) if isinstance(v, (np.integer, float, np.floating)) and k != "fuente" else v)
             for k, v in r.items()} for r in s.to_dict("records")]


def main():
    mun_gdf, dptos, nom_mun = municipios()
    hitos = hitos_registros(dptos, nom_mun) + hitos_sismos(mun_gdf) + hitos_volcanes(mun_gdf)
    hitos = enlazar_respuesta(hitos)
    for h in hitos:
        h["n_fuentes"] = len(h["fuentes"])
    hitos.sort(key=lambda h: h["fecha"])
    enso, oni = episodios_enso()
    data = {
        "generado": pd.Timestamp.today().strftime("%Y-%m-%d"),
        "criterios": {
            "climaticos": "≥ 10 muertos, o ≥ 10.000 afectados/damnificados, o ≥ 500 viviendas destruidas "
                          "(agrupados por día, tipo y departamento). DesInventar 1912–2018, UNGRD 2019–2024.",
            "sismos": "Magnitud ≥ 6,0 en Colombia o zona cercana, o cualquier sismo con víctimas (NOAA NCEI, USGS).",
            "volcanes": "Erupciones con víctimas o viviendas destruidas (NOAA NCEI).",
            "respuesta": "GLIDE e IFRC se enlazan como fuente adicional al hito del mismo tipo (±15 días) "
                         "o entran como hito propio.",
            "enso": "Episodios con |ONI| ≥ 0,5 durante ≥ 5 trimestres móviles (NOAA CPC). "
                    "Intensidad por pico: débil < 1, moderado 1–1,5, fuerte 1,5–2, muy fuerte ≥ 2.",
        },
        "hitos": hitos, "enso": enso, "oni": oni, "serie_anual": serie_anual(),
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, default=str, separators=(",", ":")), encoding="utf-8")
    pd.DataFrame(hitos).to_parquet(WAREHOUSE / "hitos.parquet", index=False)
    t = pd.DataFrame(hitos)
    print(f"[OK] linea_tiempo.json ({OUT.stat().st_size / 1e6:.1f} MB): {len(hitos)} hitos, {len(enso)} episodios ENSO")
    print(t.groupby("tipo").size().to_string())
    print(t.nlargest(12, "muertos")[["fecha", "titulo", "muertos", "origen"]].to_string(index=False))
    print("ENSO en curso:", [e for e in enso if e["en_curso"]])


if __name__ == "__main__":
    main()
