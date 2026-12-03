// Precios, promos y cupones. Lo usan el servidor (que es quien decide) y la landing (para mostrar).
export const hoyArgentina = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });

export const vigente = (p, hoy = hoyArgentina()) => !!p.activa && (!p.desde || p.desde <= hoy) && (!p.hasta || hoy <= p.hasta);

export const alcanza = (promo, producto) => {
  if (promo.alcance === 'todos') return true;
  if (promo.alcance === 'categoria') return promo.categoria_id != null && promo.categoria_id === producto.categoria_id;
  return (promo.producto_ids || []).includes(producto.id);
};

// Acepta 25000, 25.000 y $25.000. Devuelve null si no es un entero claro (25,50 o 25.00, por ejemplo)
export function leerEntero(v) {
  const s = String(v ?? '').trim().replace(/^\$\s*/, '');
  if (!s) return 0;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(s)) return null;
  const n = Number(s.replace(/\./g, ''));
  return Number.isSafeInteger(n) ? n : null;
}

export const pesos = (n) => `$${Math.round(n).toLocaleString('es-AR')}`;

// El mejor descuento directo de una unidad: los descuentos no se acumulan entre sí
export function mejorPrecio(producto, promos) {
  let mejor = { precio: producto.precio, promo: null };
  for (const promo of promos) {
    if (!alcanza(promo, producto)) continue;
    let precio = null;
    if (promo.tipo === 'porcentaje') precio = Math.round(producto.precio * (1 - promo.valor / 100));
    if (promo.tipo === 'precio') precio = promo.valor;
    if (precio != null && precio >= 0 && precio < mejor.precio) mejor = { precio, promo };
  }
  return mejor;
}

const etiqueta = (p) => (p.tipo === 'nxm' ? `${p.lleva}x${p.paga}` : p.tipo === 'combo' ? 'Combo' : p.nombre);
export const etiquetasDe = (producto, promos) =>
  promos.filter((p) => ['nxm', 'combo'].includes(p.tipo) && alcanza(p, producto)).map(etiqueta);

// items: [{ id, cantidad }]. Cada unidad entra en una sola promo. Los combos y NxM se aplican
// sobre precio de lista, y solo si convienen más que el descuento directo.
export function calcular(items, productos, promos, cupon = null) {
  const porId = new Map(productos.map((p) => [p.id, p]));
  const resto = new Map();
  let aConfirmar = 0;
  for (const { id, cantidad } of items) {
    const p = porId.get(id);
    if (!p) continue;
    if (!p.precio) aConfirmar += cantidad;
    else resto.set(id, (resto.get(id) || 0) + cantidad);
  }
  let lista = 0;
  for (const [id, n] of resto) lista += porId.get(id).precio * n;

  const ahorros = new Map();
  const anotar = (nombre, monto) => monto > 0 && ahorros.set(nombre, (ahorros.get(nombre) || 0) + monto);
  const directo = (id) => mejorPrecio(porId.get(id), promos).precio;

  for (const promo of promos.filter((p) => p.tipo === 'combo')) {
    const ids = [...new Set(promo.producto_ids || [])];
    if (ids.length < 2 || !ids.every((id) => resto.get(id) > 0)) continue;
    if (promo.valor >= ids.reduce((s, id) => s + directo(id), 0)) continue;
    const veces = Math.min(...ids.map((id) => resto.get(id)));
    ids.forEach((id) => resto.set(id, resto.get(id) - veces));
    anotar(promo.nombre, (ids.reduce((s, id) => s + porId.get(id).precio, 0) - promo.valor) * veces);
  }

  for (const promo of promos.filter((p) => p.tipo === 'nxm' && p.lleva > p.paga && p.paga > 0)) {
    const unidades = [...resto]
      .flatMap(([id, n]) => (alcanza(promo, porId.get(id)) ? Array(n).fill(id) : []))
      .sort((a, b) => porId.get(b).precio - porId.get(a).precio);
    for (let i = 0; i + promo.lleva <= unidades.length; i += promo.lleva) {
      const grupo = unidades.slice(i, i + promo.lleva);
      const precios = grupo.map((id) => porId.get(id).precio);
      const pagado = precios.slice(0, promo.paga).reduce((a, b) => a + b, 0);
      if (pagado >= grupo.reduce((s, id) => s + directo(id), 0)) continue;
      grupo.forEach((id) => resto.set(id, resto.get(id) - 1));
      anotar(promo.nombre, precios.reduce((a, b) => a + b, 0) - pagado);
    }
  }

  for (const [id, n] of resto) {
    const { precio, promo } = mejorPrecio(porId.get(id), promos);
    if (promo) anotar(promo.nombre, (porId.get(id).precio - precio) * n);
  }

  const descuentos = [...ahorros].map(([nombre, monto]) => ({ nombre, monto }));
  const subtotal = lista - descuentos.reduce((s, d) => s + d.monto, 0);
  let descuentoCupon = 0;
  if (cupon && subtotal >= (cupon.minimo || 0)) {
    descuentoCupon = cupon.tipo === 'porcentaje' ? Math.round((subtotal * cupon.valor) / 100) : Math.min(cupon.valor, subtotal);
  }
  return { lista, descuentos, subtotal, descuentoCupon, total: subtotal - descuentoCupon, aConfirmar };
}
