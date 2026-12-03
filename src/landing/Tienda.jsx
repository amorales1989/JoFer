import { useState } from 'react';
import { mejorPrecio, etiquetasDe, pesos } from '../../shared/precios.js';

const talles = (p) => (p.talles || '').split(',').map((t) => t.trim()).filter(Boolean);

export default function Tienda({ seccion, productos, categorias, promos, carrito, cargando }) {
  const [filtro, setFiltro] = useState(null);
  const conProductos = categorias.filter((c) => productos.some((p) => p.categoria_id === c.id));
  const visibles = filtro ? productos.filter((p) => p.categoria_id === filtro) : productos;

  return (
    <section id={seccion.ancla} className="tienda">
      <div className="wrap">
        <div className="section-head">
          <h2 className="section-title">{seccion.titulo}</h2>
          {seccion.texto && <p className="section-sub">{seccion.texto}</p>}
          {conProductos.length > 1 && (
            <div className="chips">
              {[{ id: null, nombre: 'Todo' }, ...conProductos].map((c) => (
                <button key={c.id ?? 'todo'} aria-pressed={filtro === c.id} className={`chip ${filtro === c.id ? 'is-active' : ''}`} onClick={() => setFiltro(c.id)}>
                  {c.nombre}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibles.length ? (
          <div className="productos">
            {visibles.map((p) => <Producto key={p.id} p={p} promos={promos} carrito={carrito} />)}
          </div>
        ) : (
          <p className="empty">{cargando ? 'Cargando…' : 'La tienda abre pronto.'}</p>
        )}
      </div>
    </section>
  );
}

function Producto({ p, promos, carrito }) {
  const opciones = talles(p);
  const [talle, setTalle] = useState(opciones[0] || '');
  const [agregado, setAgregado] = useState(false);
  const { precio, promo } = mejorPrecio(p, promos);
  const off = promo && Math.round((1 - precio / p.precio) * 100);
  const etiquetas = [...(off > 0 ? [`-${off}%`] : []), ...(p.precio ? etiquetasDe(p, promos) : [])];

  const agregar = () => {
    carrito.cambiar(p.id, opciones.includes(talle) ? talle : opciones[0] || '', 1);
    setAgregado(true);
    setTimeout(() => setAgregado(false), 1400);
  };

  return (
    <article className="producto">
      <div className="producto__img">
        {p.imagen ? <img src={p.imagen} alt={p.nombre} loading="lazy" /> : <span>JOFER</span>}
        {etiquetas.length > 0 && <div className="producto__tags">{etiquetas.map((e) => <em key={e} className="producto__tag">{e}</em>)}</div>}
      </div>
      <div className="producto__body">
        <h3>{p.nombre}</h3>
        {p.descripcion && <p>{p.descripcion}</p>}
        {opciones.length > 0 && (
          <label className="producto__talle">
            Talle
            <select value={talle} onChange={(e) => setTalle(e.target.value)}>{opciones.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
        )}
        <div className="producto__foot">
          {p.precio > 0 ? (
            <strong>{promo && <s>{pesos(p.precio)}</s>} {pesos(precio)}</strong>
          ) : (
            <small>Precio a consultar</small>
          )}
          <button className="btn btn--dark btn--sm" onClick={agregar}>{agregado ? 'Agregado ✓' : 'Agregar'}</button>
        </div>
      </div>
    </article>
  );
}
