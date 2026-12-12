import { useState, useEffect, lazy, Suspense } from 'react'
import Portada from './components/Portada'

// Carga por ruta: la portada no descarga MapLibre, d3 ni recharts
const Explorador = lazy(() => import('./Explorador'))
const Articulo = lazy(() => import('./components/Articulo'))

const Cargando = () => <div className="ruta-cargando" style={{ display: 'grid', placeItems: 'center', height: '100vh', color: 'var(--text-muted)', fontSize: 13 }}>Cargando…</div>

/** Enrutamiento por hash (sitio estático): #/ portada · #/mapa explorador · #/articulo artículo */
export default function App() {
  const [ruta, setRuta] = useState(() => window.location.hash.replace(/^#/, '') || '/')
  useEffect(() => {
    const f = () => { setRuta(window.location.hash.replace(/^#/, '') || '/'); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  const ir = r => { window.location.hash = r }
  if (ruta.startsWith('/mapa')) return <Suspense fallback={<Cargando />}><Explorador onInicio={() => ir('/')} /></Suspense>
  if (ruta.startsWith('/articulo')) return <Suspense fallback={<Cargando />}><Articulo onMapa={() => ir('/mapa')} onInicio={() => ir('/')} /></Suspense>
  return <Portada onMapa={() => ir('/mapa')} onArticulo={() => ir('/articulo')} />
}
