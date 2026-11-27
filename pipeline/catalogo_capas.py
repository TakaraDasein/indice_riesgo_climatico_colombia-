"""Catálogo único de capas geográficas.

Tres modos:
  vector     → se descarga (ArcGIS REST), se guarda en GeoParquet, se usa en cruces
               y se publica como PMTiles en frontend/public/tiles/<id>.pmtiles
  raster     → NO se descarga: el frontend pide teselas en vivo al MapServer
               oficial (export), porque son capas muy pesadas (cientos de miles
               de polígonos). Los servidores IDEAM/SGC permiten CORS.
  municipal  → tabla de atributos por municipio (sin geometría) → warehouse

El frontend lee el catálogo exportado en frontend/public/data/capas.json.
"""

IDEAM = "https://visualizador.ideam.gov.co/gisserver/rest/services"
SIAC = "https://services6.arcgis.com/hxAwRYAu9QHliJ8T/ArcGIS/rest/services"
SGC = ("https://geoportal.sgc.gov.co/arcgis/rest/services/Mapa_Nacional_Amenaza_Mov_Masa_100K/"
       "Mapa_Nacional_Amenaza_Movimientos_Masa_100K/MapServer")

GRUPOS = {
    "natural": "Zonas naturales",
    "hidro": "Hidrografía y relieve",
    "amenaza": "Amenazas",
    "exposicion": "Exposición",
}

CAPAS = [
    # ── Zonas naturales ─────────────────────────────────────────────────────
    dict(id="runap", grupo="natural", modo="vector", nombre="Áreas protegidas (RUNAP)",
         fuente="RUNAP · MinAmbiente/PNN", anio="2026",
         url=f"{SIAC}/RUNAP_mayo_2027/FeatureServer/0",
         campos={"ap_nombre": "nombre", "ap_categor": "categoria", "organizaci": "autoridad"},
         simplificar=0.0005, color="#2f7d4f"),
    dict(id="paramos", grupo="natural", modo="vector", nombre="Páramos delimitados",
         fuente="MinAmbiente · OTL Páramo (Ley 1930/2018)", anio="vigente",
         url=f"{SIAC}/OTL_Paramo/FeatureServer/0",
         campos={"uab_nombre_paramo": "nombre"}, simplificar=0.0003, color="#7b5ea7"),
    dict(id="ramsar", grupo="natural", modo="vector", nombre="Humedales Ramsar",
         fuente="MinAmbiente · OTL Humedal Ramsar", anio="vigente",
         url=f"{SIAC}/OTL_Humedal_RAMSAR/FeatureServer/0",
         campos={"etiqueta": "nombre"}, simplificar=0.0005, color="#2a8fbd"),
    dict(id="ley2", grupo="natural", modo="vector", nombre="Reservas forestales Ley 2ª",
         fuente="MinAmbiente · Reservas Forestales Ley 2ª/1959", anio="2026",
         # Nota: la capa OTL_Reserva_Forestal_Ley_2da del SIAC está incompleta (23 fragmentos
         # de 1–300 ha). Esta capa trae las reservas completas (~52 Mha).
         url=f"{SIAC}/Reservas_Forestales_de_Ley_2da_de_1959_/FeatureServer/0",
         campos={"nom_ley2": "nombre", "res_zoni": "zonificacion"}, simplificar=0.001, color="#8a9a3b"),
    dict(id="bosque_seco", grupo="natural", modo="vector", nombre="Bosque seco tropical",
         fuente="IAvH vía SIAC", anio="2014",
         url=f"{SIAC}/Bosque_Seco_Tropical/FeatureServer/0",
         campos={"region": "nombre"}, simplificar=0.0005, maxzoom=10, color="#c08a3e"),
    dict(id="ecosistemas", grupo="natural", modo="raster", nombre="Ecosistemas continentales, marinos y costeros",
         fuente="IDEAM · 1:100.000", anio="2024",
         url=f"{IDEAM}/Estado_Ecosistemas/MapServer", capa_raster=1, opacidad=0.7),
    dict(id="bosque", grupo="natural", modo="raster", nombre="Bosque / no bosque",
         fuente="IDEAM · SMByC", anio="2024",
         url=f"{IDEAM}/Superficie_Bosque/MapServer", capa_raster=16, opacidad=0.7),
    dict(id="deforestacion", grupo="natural", modo="raster", nombre="Cambio de bosque 2023–2024",
         fuente="IDEAM · SMByC", anio="2024",
         url=f"{IDEAM}/Dinamica_Cambio_Cobertura_Bosque/MapServer", capa_raster=15, opacidad=0.9),
    dict(id="cobertura", grupo="natural", modo="raster", nombre="Cobertura de la tierra (Corine)",
         fuente="IDEAM · 1:100.000", anio="2024",
         url=f"{IDEAM}/Estado_Cobertura_Tierra/MapServer", capa_raster=10, opacidad=0.7),

    # ── Hidrografía y relieve ───────────────────────────────────────────────
    dict(id="relieve", grupo="hidro", modo="dem", nombre="Relieve sombreado",
         fuente="Mapzen Terrain Tiles (SRTM/GMTED), descargado z3–10", anio="—"),
    dict(id="humedales", grupo="hidro", modo="vector", nombre="Humedales (capa nacional)",
         fuente="IAvH/MinAmbiente · Capa Nacional de Humedales", anio="2020",
         url=f"{SIAC}/Capa_Nacional_de_Humedales/FeatureServer/0",
         campos={"humedal": "tipo", "nivel_hume": "nivel"}, simplificar=0.0008,
         minzoom=6, maxzoom=10, color="#4aa3c9"),
    dict(id="subzonas", grupo="hidro", modo="vector", nombre="Subzonas hidrográficas",
         fuente="IDEAM · Zonificación hidrográfica", anio="2022",
         url=f"{IDEAM}/Unidades_Analisis/FeatureServer/6",
         campos=None, simplificar=0.001, color="#3a6ea5", tipo_dibujo="linea"),

    # ── Amenazas ────────────────────────────────────────────────────────────
    # Movimientos en masa (SGC): el MapServer nacional no dibuja las zonas de amenaza a
    # escala país (solo grilla y límites). Se usa como indicador municipal
    # (idx_mov_masa_sgc = % área en amenaza alta + muy alta) desde TABLAS_MUNICIPALES.
    # Ráster: el servidor IDEAM no entrega (ni en GeoJSON ni en Esri JSON) las geometrías
    # de los 85 polígonos más grandes (hasta 9 Mha); tampoco los dibuja en export.
    # Limitación de la fuente documentada en docs/BITACORA.md.
    dict(id="susc_inundacion", grupo="amenaza", modo="raster", nombre="Susceptibilidad a inundación (parcial)",
         fuente="IDEAM · 1:500.000", anio="2010",
         url=f"{IDEAM}/Vulnerabilidad_Susceptibilidad_Ambiental/MapServer", capa_raster=1, opacidad=0.7),
    dict(id="inund_nina_2010", grupo="amenaza", modo="vector", nombre="Áreas inundadas La Niña 2010–2011",
         fuente="IDEAM", anio="2011",
         url=f"{IDEAM}/Amenaza_Ambiental/FeatureServer/22",
         campos=None, simplificar=0.0005, maxzoom=10, color="#1f5fbf"),
    dict(id="inund_nina_2020", grupo="amenaza", modo="vector", nombre="Áreas inundadas La Niña 2020–2022",
         fuente="IDEAM", anio="2022",
         url=f"{IDEAM}/Amenaza_Ambiental/FeatureServer/24",
         campos=None, simplificar=0.0005, maxzoom=10, color="#6a4fc9"),

    dict(id="focos_calor", grupo="amenaza", modo="vector", nombre="Focos de calor 2023–2024 (VIIRS)",
         fuente="NASA FIRMS · VIIRS S-NPP 375 m", anio="2024", url=None,
         local="focos_calor", filtro_anio=2023, color="#ff7a2f", tipo_dibujo="punto", minzoom=5),

    # ── Exposición ──────────────────────────────────────────────────────────
    dict(id="resguardos", grupo="exposicion", modo="vector", nombre="Resguardos indígenas",
         fuente="ANT vía SIAC", anio="2024",
         url=f"{SIAC}/Resguardo_Indigena_Formalizado_959/FeatureServer/0",
         campos={"NOMBRE": "nombre", "PUEBLO": "pueblo"}, simplificar=0.0005, color="#b5523b"),
    dict(id="consejos", grupo="exposicion", modo="vector", nombre="Consejos comunitarios (titulados)",
         fuente="ANT vía SIAC", anio="2024",
         url=f"{SIAC}/Consejo_Comunitario_Titulado_334/FeatureServer/0",
         campos={"NOMBRE": "nombre"}, simplificar=0.0005, color="#c9822e"),
]

# Tablas municipales (atributos, sin geometría).
# Solo se usan los valores continuos (0–1): el campo categórico de la TCNCC está
# corrupto en el servicio (p.ej. ame_cc ∈ {0,1} con dominio 1–5).
TABLAS_MUNICIPALES = [
    dict(id="tcncc_riesgo", url=f"{IDEAM}/Riesgo_Ambiental/FeatureServer/0",
         campos={"val_riesgo_cc": "tcncc_riesgo"}),
    dict(id="tcncc_amenaza", url=f"{IDEAM}/Amenaza_Ambiental/FeatureServer/16",
         campos={"val_ame_cc": "tcncc_amenaza"}),
    dict(id="tcncc_vulnerabilidad", url=f"{IDEAM}/Vulnerabilidad_Cambio_Climatico/FeatureServer/5",
         campos={"val_vu_cc": "tcncc_vulnerabilidad"}),
    dict(id="tcncc_sensibilidad", url=f"{IDEAM}/Vulnerabilidad_Cambio_Climatico/FeatureServer/6",
         campos={"val_sensibilidad_cc": "tcncc_sensibilidad"}),
    dict(id="tcncc_capacidad", url=f"{IDEAM}/Vulnerabilidad_Cambio_Climatico/FeatureServer/7",
         campos={"val_cap_adap_cc": "tcncc_capacidad"}),
    dict(id="sgc_mov_masa", url=f"{SGC}/3",
         campos={"SUM_BAJA": "mm_pct_baja", "SUM_MEDIA": "mm_pct_media",
                 "SUM_ALTA": "mm_pct_alta", "SUM_MUY_AL": "mm_pct_muy_alta"},
         llave="CODIGO_DAN"),
]
