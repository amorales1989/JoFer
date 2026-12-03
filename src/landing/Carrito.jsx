import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { pesos, mejorPrecio } from '../../shared/precios.js';

const INSTAGRAM = 'https://www.instagram.com/jofer.jf/';

export default function Carrito({ carrito, productos, promos, whatsapp, cargando }) {
  const [abierto, setAbierto] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [cupon, setCupon] = useState('');
  const [cuenta, setCuenta] = useState(null);
  const [error, setError] = useState('');

  // Un producto que el dueño borró u ocultó deja de contar
  const lineas = carrito.lineas
    .map((l) => ({ ...l, producto: productos.find((p) => p.id === l.id) }))
    .filter((l) => l.producto);
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0);
  const clave = JSON.stringify(lineas.map((l) => [l.id, l.talle, l.cantidad]));

  useEffect(() => {
    if (!abierto || !unidades) return;
    let vigente = true;
    setCuenta(null);
    api.pedido({ items: lineas.map(({ id, cantidad }) => ({ id, cantidad })), cupon })
      .then((c) => { if (vigente) { setCuenta(c); if (cupon) setError(''); } })
      .catch((e) => {
        if (!vigente) return;
        setError(e.message);
        if (cupon) setCupon('');
      });
    return () => { vigente = false; };
  }, [abierto, clave, cupon]);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (e) => e.key === 'Escape' && setAbierto(false);
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [abierto]);

  if (cargando || (!unidades && !abierto)) return null;

  const mensaje = () => {
    const l = ['¡Hola! Quiero hacer este pedido:', ''];
    lineas.forEach((x) => l.push(`• ${x.cantidad} x ${x.producto.nombre}${x.talle ? ` (talle ${x.talle})` : ''}${x.producto.precio ? '' : ' (precio a confirmar)'}`));
    l.push('');
    cuenta.descuentos.forEach((d) => l.push(`${d.nombre}: -${pesos(d.monto)}`));
    if (cuenta.descuentoCupon) l.push(`Cupón ${cuenta.cupon}: -${pesos(cuenta.descuentoCupon)}`);
    l.push(`Total: ${pesos(cuenta.total)}${cuenta.aConfirmar ? ' + productos a confirmar' : ''}`);
    return l.join('\n');
  };

  return (
    <>
      {!abierto && (
        <button className="carrito-btn" onClick={() => setAbierto(true)}>
          Mi pedido <b>{unidades}</b>
        </button>
      )}
      {abierto && (
        <div className="carrito" onClick={() => setAbierto(false)} role="dialog" aria-modal="true" aria-label="Mi pedido">
          <div className="carrito__box" onClick={(e) => e.stopPropagation()}>
            <header>
              <h2>Mi pedido</h2>
              <button className="modal__close" onClick={() => setAbierto(false)} aria-label="Cerrar">×</button>
            </header>
            {!unidades && <p className="empty">Todavía no agregaste productos.</p>}
            <ul>
              {lineas.map((l) => (
                <li key={`${l.id}-${l.talle}`}>
                  {l.producto.imagen ? <img src={l.producto.imagen} alt="" /> : <span className="carrito__sinimg" />}
                  <div>
                    <strong>{l.producto.nombre}</strong>
                    <small>
                      {[l.talle && `Talle ${l.talle}`, l.producto.precio ? `${pesos(mejorPrecio(l.producto, promos).precio)} c/u` : 'Precio a confirmar'].filter(Boolean).join(' · ')}
                    </small>
                  </div>
                  <div className="carrito__cant">
                    <button onClick={() => carrito.cambiar(l.id, l.talle, -1)} aria-label={`Quitar un ${l.producto.nombre}`}>−</button>
                    <span>{l.cantidad}</span>
                    <button onClick={() => carrito.cambiar(l.id, l.talle, 1)} aria-label={`Agregar un ${l.producto.nombre}`}>+</button>
                  </div>
                </li>
              ))}
            </ul>
            {unidades > 0 && (
              <footer>
                <form className="carrito__cupon" onSubmit={(e) => { e.preventDefault(); setError(''); setCupon(codigo.trim()); }}>
                  <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Código de descuento" aria-label="Código de descuento" />
                  <button className="btn btn--outline btn--sm">Aplicar</button>
                </form>
                {error && <p className="form-error" role="alert">{error}</p>}
                {cuenta && (
                  <dl>
                    {cuenta.lista !== cuenta.total && <div><dt>Subtotal</dt><dd>{pesos(cuenta.lista)}</dd></div>}
                    {cuenta.descuentos.map((d) => <div key={d.nombre}><dt>{d.nombre}</dt><dd>−{pesos(d.monto)}</dd></div>)}
                    {cuenta.descuentoCupon > 0 && <div><dt>Cupón {cuenta.cupon}</dt><dd>−{pesos(cuenta.descuentoCupon)}</dd></div>}
                    <div className="carrito__total"><dt>Total</dt><dd>{pesos(cuenta.total)}</dd></div>
                    {cuenta.aConfirmar > 0 && <p>Hay productos con precio a confirmar que no están sumados.</p>}
                  </dl>
                )}
                <a
                  className={`btn btn--dark ${cuenta ? '' : 'is-off'}`}
                  href={!cuenta ? undefined : whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje())}` : INSTAGRAM}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {whatsapp ? 'Enviar pedido por WhatsApp' : 'Hacer el pedido por Instagram'}
                </a>
                <button className="carrito__vaciar" onClick={carrito.vaciar}>Vaciar pedido</button>
              </footer>
            )}
          </div>
        </div>
      )}
    </>
  );
}
