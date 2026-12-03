import { useState } from 'react';
import { mejorPrecio, etiquetasDe, pesos } from '../../shared/precios.js';

// Contorno ondulado del sello (14 ondas)
const ONDA = Array.from({ length: 84 }, (_, i) => {
  const a = (i / 84) * Math.PI * 2;
  const radio = 46.5 + 3 * Math.cos(a * 14);
  return `${i ? 'L' : 'M'}${(50 + radio * Math.cos(a)).toFixed(2)} ${(50 + radio * Math.sin(a)).toFixed(2)}`;
}).join('') + 'Z';

function Sello({ texto }) {
  const esOff = texto.startsWith('-');
  const largo = texto.length > 4;
  return (
    <div className="sello" role="img" aria-label={esOff ? `${texto.slice(1)} de descuento` : `Promo ${texto}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d={ONDA} fill="#fbfaf1" />
        <path d={ONDA} fill="#041282" transform="translate(50 50) scale(.92) translate(-50 -50)" />
        <circle cx="50" cy="50" r="38" fill="none" stroke="#ff7983" strokeWidth="1.4" strokeDasharray="2.5 2.5" />
      </svg>
      <span aria-hidden="true">
        <small>{esOff ? 'Ahorrá' : 'Promo'}</small>
        <b className={largo ? 'es-largo' : ''}>{esOff ? texto.slice(1) : texto}</b>
        {esOff && <small>OFF</small>}
      </span>
    </div>
  );
}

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
        {etiquetas.length > 0 && <Sello texto={etiquetas[0]} />}
        {etiquetas.length > 1 && (
          <div className="producto__tags">{[...new Set(etiquetas.slice(1))].map((e) => <em key={e} className="producto__tag">+ {e}</em>)}</div>
        )}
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
