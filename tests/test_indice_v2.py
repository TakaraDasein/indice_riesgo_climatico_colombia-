import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pipeline"))
import p87_indice_v2 as v2  # noqa: E402


def test_glm_recupera_tasa_constante():
    rng = np.random.default_rng(0)
    pob = rng.uniform(1e3, 1e6, 500)
    y = rng.poisson(pob * 1e-4)
    mu = v2.poisson_glm(y.astype(float), np.log(pob)[:, None])
    assert abs(y.sum() / mu.sum() - 1) < 1e-6


def test_bayes_empirico_contrae_hacia_la_media():
    y = pd.Series([0, 10, 1, 50])
    e = pd.Series([0.5, 10, 0.5, 40])
    sir = v2.bayes_empirico(y, e)
    crudo = y / e
    m = y.sum() / e.sum()
    assert ((sir - m).abs() <= (crudo - m).abs() + 1e-12).all()


def test_indice_real_sin_sesgo_de_tamano():
    d = v2.preparar(v2.cargar())
    o = v2.calcular(d)
    assert len(o) == 1122 and o.rank2.min() == 1
    assert abs(d.tasa_climaticos_eb.corr(d.pob_2025, method="spearman")) < 0.2
    assert o[["A", "E", "V", "C"]].apply(lambda s: s.between(0, 1).all()).all()


def test_clasificacion_p1_es_el_10_por_ciento():
    d = v2.preparar(v2.cargar())
    o = v2.calcular(d)
    c = v2.clasificar(o)
    assert (c == 1).sum() == 112
    assert set(c.unique()) == {1, 2, 3, 4}
    assert (o.rank2[c == 1] <= 112).all()
