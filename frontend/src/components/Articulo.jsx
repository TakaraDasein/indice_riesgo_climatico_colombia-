/**
 * Página del artículo científico (IMRyD). Fuente: docs/ARTICULO.md → /data/articulo.md
 * (copiado por pipeline/p90_exportar.py). Índice lateral por secciones e impresión a PDF.
 */
import { useEffect, useMemo, useState } from 'react'
import { marked } from 'marked'
import { ArrowLeft, Map, Printer } from 'lucide-react'

const slug = t => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

export default function Articulo({ onMapa, onInicio }) {
  const [md, setMd] = useState('')
  useEffect(() => { fetch('/data/articulo.md').then(r => r.text()).then(setMd).catch(() => setMd('No se pudo cargar el artículo.')) }, [])

  const { html, secciones } = useMemo(() => {
    const secciones = []
    const renderer = new marked.Renderer()
    renderer.heading = ({ tokens, depth }) => {
      const texto = tokens.map(t => t.raw ?? t.text).join('')
      const id = slug(texto)
      if (depth === 2) secciones.push({ id, texto })
      return `<h${depth} id="${id}">${marked.parseInline(texto)}</h${depth}>`
    }
    return { html: marked.parse(md, { renderer }), secciones }
  }, [md])

  return (
    <div className="articulo-pagina">
      <nav className="articulo-barra">
        <button onClick={onInicio}><ArrowLeft size={14} /> Inicio</button>
        <button onClick={onMapa}><Map size={14} /> Explorar el mapa</button>
        <button onClick={() => window.print()}><Printer size={14} /> Descargar PDF</button>
      </nav>
      <div className="articulo-cuerpo">
        <aside className="articulo-indice">
          <div className="articulo-indice-titulo">Contenido</div>
          {secciones.map(s => <a key={s.id} href={`#/articulo`} onClick={e => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }) }}>{s.texto}</a>)}
        </aside>
        <article className="articulo" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  )
}
